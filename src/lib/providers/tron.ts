import { fetchJson, fromRaw, isZero, postJson } from './http'
import { cacheGet, cacheSet } from '../storage'
import { currentPrices } from '../prices'
import type { ChainSource, Holding, Move, MovePage } from './types'

/** Tron vía TronGrid (API pública, sin clave; límite gratuito por IP). */
const TG = 'https://api.trongrid.io'
/** Respaldo gratuito y sin clave si TronGrid está saturado (solo saldos, no historial). */
const PN = 'https://tron-rpc.publicnode.com'
const OFFICIAL_TRC20 = ['TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', 'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8', 'TXDk8mbtRbXeYuMNS83CfKPaYYT8XWv9Hz']
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

async function sha256(b: Uint8Array) { return new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource)) }
/** Convierte una dirección hexadecimal de Tron (41…) al formato habitual T… */
export async function hexToBase58(hex: string): Promise<string> {
  if (!hex) return ''
  const h = hex.startsWith('0x') ? '41' + hex.slice(2) : hex
  const bytes = new Uint8Array(h.match(/../g)!.map(x => parseInt(x, 16)))
  const check = (await sha256(await sha256(bytes))).slice(0, 4)
  const all = new Uint8Array([...bytes, ...check])
  let n = BigInt('0x' + [...all].map(b => b.toString(16).padStart(2, '0')).join(''))
  let s = ''
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n }
  for (const b of all) { if (b === 0) s = '1' + s; else break }
  return s
}

interface Meta { symbol: string; name: string; decimals: number }
async function tokenMeta(contract: string, owner: string, host = TG): Promise<Meta> {
  const key = `tron:${contract}`
  const hit = cacheGet<Meta>('meta', key)
  if (hit) return hit
  const call = (fn: string) => postJson<any>(`${host}/wallet/triggerconstantcontract`, { owner_address: owner, contract_address: contract, function_selector: fn, visible: true }).then(r => r?.constant_result?.[0] ?? '')
  const str = (hex: string) => { if (hex.length < 128) return ''; const len = parseInt(hex.slice(64, 128), 16); try { return decodeURIComponent(hex.slice(128, 128 + len * 2).replace(/../g, '%$&')) } catch { return '' } }
  const d = await call('decimals()'); const s = await call('symbol()')
  if (!d) throw new Error('no_meta')
  const meta = { decimals: parseInt(d, 16), symbol: str(s) || '?', name: str(s) || 'Token' }
  cacheSet('meta', key, meta)
  return meta
}

/** Convierte una dirección T… al formato hexadecimal de 20 bytes que usan los contratos. */
async function base58ToHex20(addr: string): Promise<string> {
  let n = 0n
  for (const ch of addr) { const i = B58.indexOf(ch); if (i < 0) throw new Error('bad_address'); n = n * 58n + BigInt(i) }
  const hex = n.toString(16).padStart(50, '0') // 25 bytes: 41 + 20 bytes + 4 de control
  return hex.slice(2, 42)
}

/**
 * Cuenta sin activar (recibió tokens pero nunca TRX): TronGrid no devuelve sus datos,
 * así que se pregunta directamente a cada contrato: los oficiales y los vistos en sus movimientos.
 */
/** Saldo de un token TRC-20 preguntando directamente a su contrato. */
async function balanceOf(host: string, address: string, contract: string): Promise<bigint> {
  const param = (await base58ToHex20(address)).padStart(64, '0')
  const r = await postJson<any>(`${host}/wallet/triggerconstantcontract`, { owner_address: address, contract_address: contract, function_selector: 'balanceOf(address)', parameter: param, visible: true })
  const hex = r?.constant_result?.[0]
  return hex && !/^0*$/.test(hex) ? BigInt('0x' + hex) : 0n
}
/** Contratos de tokens que ya se han visto en esta dirección (para el respaldo). */
const rememberHeld = (address: string, contracts: string[]) => { if (contracts.length) cacheSet('meta', `tron:held:${address}`, [...new Set(contracts)].slice(0, 30)) }

/** Lee los saldos de una lista de contratos y arma los activos con sus datos (decimales, símbolo). */
async function holdingsFromContracts(host: string, address: string, contracts: string[], seen: { address: string; symbol?: string; decimals?: number; name?: string }[] = []): Promise<Holding[]> {
  const out: Holding[] = []
  for (const c of contracts) {
    const raw = await balanceOf(host, address, c)
    if (raw === 0n) continue
    const info = seen.find(t => t.address === c)
    let m: Meta | undefined = info?.decimals != null ? { decimals: Number(info.decimals), symbol: info.symbol || '?', name: info.name || info.symbol || 'Token' } : cacheGet<Meta>('meta', `tron:${c}`)
    if (!m) { try { m = await tokenMeta(c, address, host) } catch { continue } }
    out.push({ chain: 'tron', contract: c, symbol: m.symbol, name: m.name, decimals: m.decimals, amount: fromRaw(raw, m.decimals) })
  }
  return out
}

/**
 * Cuenta sin activar (recibió tokens pero nunca TRX): TronGrid no devuelve sus datos,
 * así que se pregunta directamente a cada contrato: los oficiales y los vistos en sus movimientos.
 */
async function balancesOfInactive(address: string): Promise<Holding[]> {
  let seen: { address: string; symbol?: string; decimals?: number; name?: string }[] = []
  try {
    const r = await fetchJson<any>(`${TG}/v1/accounts/${address}/transactions/trc20?limit=50&only_confirmed=true`)
    seen = (r?.data ?? []).map((t: any) => t.token_info).filter((t: any) => t?.address)
  } catch { /* se usan los oficiales */ }
  const contracts = [...new Set([...OFFICIAL_TRC20, ...seen.map(t => t.address)])].slice(0, 12)
  const out = await holdingsFromContracts(TG, address, contracts, seen)
  rememberHeld(address, out.map(h => h.contract!))
  return out
}

/** Respaldo con PublicNode: TRX de la cuenta y tokens oficiales o ya vistos en esta dirección. */
async function balancesViaPublicNode(address: string): Promise<Holding[]> {
  const acc = await postJson<any>(`${PN}/wallet/getaccount`, { address, visible: true })
  const out: Holding[] = []
  const trx = fromRaw(acc?.balance ?? 0, 6)
  if (!isZero(trx)) out.push({ chain: 'tron', contract: null, symbol: 'TRX', name: 'Tron', decimals: 6, amount: trx })
  const held = cacheGet<string[]>('meta', `tron:held:${address}`) ?? []
  out.push(...await holdingsFromContracts(PN, address, [...new Set([...OFFICIAL_TRC20, ...held])].slice(0, 20)))
  return out
}

export const tron: ChainSource = {
  async balances(address) {
    try { return await balancesViaTronGrid(address) }
    catch (e: any) {
      // TronGrid saturado o sin respuesta: se intenta con el servicio de respaldo.
      if (e?.message === 'rate_limited' || e?.message === 'network' || /^http_5/.test(e?.message ?? '')) {
        try { return await balancesViaPublicNode(address) } catch { /* se informa del error original */ }
      }
      throw e
    }
  },
  async moves(address, cursor) { return movesViaTronGrid(address, cursor) },
}

async function balancesViaTronGrid(address: string): Promise<Holding[]> {
  {
    const r = await fetchJson<any>(`${TG}/v1/accounts/${address}`)
    const acc = r?.data?.[0]
    if (!acc) return balancesOfInactive(address) // cuenta sin activar: se consulta a los contratos
    const out: Holding[] = []
    const trx = fromRaw(acc.balance ?? 0, 6)
    if (!isZero(trx)) out.push({ chain: 'tron', contract: null, symbol: 'TRX', name: 'Tron', decimals: 6, amount: trx })
    const entries = (acc.trc20 ?? []).map((e: Record<string, string>) => Object.entries(e)[0] as [string, string]).filter(([, raw]: [string, string]) => raw && raw !== '0')
    // Datos de cada token: primero DefiLlama (una sola consulta); para tokens desconocidos, el propio contrato (máx. 15).
    let known: Record<string, { symbol?: string; decimals?: number }> = {}
    try { known = await currentPrices(entries.map(([c]: [string, string]) => `tron:${c}`)) } catch { /* se consulta el contrato */ }
    let lookups = 0
    for (const [contract, raw] of entries) {
      const k = known[`tron:${contract}`]
      let m: Meta | undefined = k?.decimals != null ? { decimals: k.decimals, symbol: k.symbol ?? '?', name: k.symbol ?? 'Token' } : cacheGet<Meta>('meta', `tron:${contract}`)
      if (!m && lookups < 8) { lookups++; try { m = await tokenMeta(contract, address) } catch { /* sin datos */ } }
      if (!m) continue // token sin precio ni datos legibles (casi siempre spam): no se muestra cantidad inventada
      out.push({ chain: 'tron', contract, symbol: m.symbol, name: m.name, decimals: m.decimals, amount: fromRaw(raw, m.decimals) })
    }
    rememberHeld(address, out.filter(h => h.contract).map(h => h.contract!))
    return out
  }
}

async function movesViaTronGrid(address: string, cursor: unknown | null): Promise<MovePage> {
  {
    const c = (cursor as { tt: string | null | undefined; tx: string | null | undefined } | null) ?? { tt: undefined, tx: undefined }
    const q = (fp?: string | null) => (fp ? `&fingerprint=${encodeURIComponent(fp)}` : '')
    // Una consulta detrás de otra: TronGrid limita mucho las consultas simultáneas sin clave.
    const tt = c.tt !== null ? await fetchJson<any>(`${TG}/v1/accounts/${address}/transactions/trc20?limit=50&only_confirmed=true${q(c.tt)}`) : null
    const tx = c.tx !== null ? await fetchJson<any>(`${TG}/v1/accounts/${address}/transactions?limit=50&only_confirmed=true${q(c.tx)}`) : null
    const moves: Move[] = []
    for (const it of tt?.data ?? []) {
      if (it.from !== address && it.to !== address) continue
      const ti = it.token_info ?? {}; const dec = Number(ti.decimals ?? 6)
      moves.push({ id: `tron:${it.transaction_id}:${ti.address}:${it.from}:${it.to}:${it.value}`, chain: 'tron', address, hash: it.transaction_id, ts: it.block_timestamp, dir: it.to === address ? 'in' : 'out', contract: ti.address ?? null, symbol: ti.symbol || '?', name: ti.name || ti.symbol || 'Token', decimals: dec, amount: fromRaw(it.value ?? '0', dec), from: it.from, to: it.to, status: 'ok' })
    }
    for (const it of tx?.data ?? []) {
      const ct = it.raw_data?.contract?.[0]
      if (ct?.type !== 'TransferContract') continue
      const v = ct.parameter?.value ?? {}
      const [from, to] = await Promise.all([hexToBase58(v.owner_address), hexToBase58(v.to_address)])
      if (from !== address && to !== address) continue
      moves.push({ id: `tron:${it.txID}:native`, chain: 'tron', address, hash: it.txID, ts: it.block_timestamp ?? it.raw_data?.timestamp, dir: to === address ? 'in' : 'out', contract: null, symbol: 'TRX', name: 'Tron', decimals: 6, amount: fromRaw(v.amount ?? 0, 6), from, to, status: it.ret?.[0]?.contractRet && it.ret[0].contractRet !== 'SUCCESS' ? 'failed' : 'ok' })
    }
    const next = { tt: c.tt === null ? null : tt?.meta?.fingerprint ?? null, tx: c.tx === null ? null : tx?.meta?.fingerprint ?? null }
    return { moves, cursor: next.tt || next.tx ? next : null }
  }
}
