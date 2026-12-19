import { CHAINS } from '../chains'
import { fetchJson, fromRaw, isZero, postJson } from './http'
import type { ChainSource, Holding, Move } from './types'

/**
 * Redes añadidas en la v1.4. Todas usan servicios públicos, gratuitos y sin clave:
 *  - XRP Ledger: xrplcluster.com (nodo público de la comunidad).
 *  - Stellar: Horizon (Stellar Development Foundation).
 *  - Internet Computer: ledger-api.internetcomputer.org (DFINITY).
 *  - Hyperliquid: api.hyperliquid.xyz (HyperCore) y rpc.hyperliquid.xyz (HyperEVM).
 *  - XPR Network: proton.eosusa.io (nodo e historial Hyperion).
 *  - XDC Network: rpc.xinfin.network (solo saldo).
 *  - Qubic: rpc.qubic.org.
 */
const lc = (s?: string | null) => (s ?? '').toLowerCase()

// ---------------------------------------------------------------- XRP Ledger
const XRPL = 'https://xrplcluster.com/'
const xrplCall = async (method: string, params: Record<string, unknown>) => {
  const r = await postJson<any>(XRPL, { method, params: [params] })
  const res = r?.result
  if (res?.error === 'actNotFound') return null
  if (res?.status !== 'success') throw new Error(res?.error || 'xrpl_error')
  return res
}
/** Códigos de moneda del XRPL: 3 letras o 40 hex (texto codificado). */
function xrplCurrency(code: string): string {
  if (!/^[0-9A-F]{40}$/i.test(code)) return code
  const txt = code.match(/../g)!.map(h => parseInt(h, 16)).filter(b => b > 0).map(b => String.fromCharCode(b)).join('')
  return /^[\x20-\x7E]+$/.test(txt) ? txt.trim() : code.slice(0, 8)
}
const RIPPLE_EPOCH = 946684800
export const xrp: ChainSource = {
  async balances(address) {
    const info = await xrplCall('account_info', { account: address, ledger_index: 'validated' })
    if (!info) return [] // cuenta sin activar: sin saldo
    const out: Holding[] = []
    const xrpAmt = fromRaw(info.account_data?.Balance ?? '0', 6)
    if (!isZero(xrpAmt)) out.push({ chain: 'xrp', contract: null, symbol: 'XRP', name: 'XRP', decimals: 6, amount: xrpAmt })
    let marker: unknown
    for (let i = 0; i < 5; i++) {
      const lines = await xrplCall('account_lines', { account: address, ledger_index: 'validated', limit: 200, ...(marker ? { marker } : {}) })
      for (const l of lines?.lines ?? []) {
        if (!(Number(l.balance) > 0)) continue
        const sym = xrplCurrency(l.currency)
        out.push({ chain: 'xrp', contract: `${sym}.${l.account}`, symbol: sym, name: sym, decimals: 15, amount: String(l.balance) })
      }
      marker = lines?.marker
      if (!marker) break
    }
    return out
  },
  async moves(address, cursor) {
    const res = await xrplCall('account_tx', { account: address, limit: 30, ...(cursor ? { marker: cursor } : {}) })
    if (!res) return { moves: [], cursor: null }
    const moves: Move[] = []
    for (const t of res.transactions ?? []) {
      const x = t.tx ?? t.tx_json ?? {}
      if (x.TransactionType !== 'Payment') continue
      const d = t.meta?.delivered_amount ?? x.Amount ?? x.DeliverMax
      const dir = x.Destination === address ? 'in' : x.Account === address ? 'out' : null
      if (!dir || d == null) continue
      const isXrp = typeof d === 'string'
      const sym = isXrp ? 'XRP' : xrplCurrency(d.currency)
      moves.push({
        id: `xrp:${x.hash ?? t.hash}`, chain: 'xrp', address, hash: x.hash ?? t.hash, ts: ((x.date ?? 0) + RIPPLE_EPOCH) * 1000, dir,
        contract: isXrp ? null : `${sym}.${d.issuer}`, symbol: sym, name: isXrp ? 'XRP' : sym, decimals: isXrp ? 6 : 15,
        amount: isXrp ? fromRaw(d, 6) : String(d.value), from: x.Account, to: x.Destination,
        status: t.meta?.TransactionResult === 'tesSUCCESS' ? 'ok' : 'failed',
      })
    }
    return { moves, cursor: res.marker ?? null }
  },
}

// ---------------------------------------------------------------- Stellar
const HORIZON = 'https://horizon.stellar.org'
export const stellar: ChainSource = {
  async balances(address) {
    let a: any
    try { a = await fetchJson<any>(`${HORIZON}/accounts/${address}`) } catch (e: any) { if (e?.status === 404) return []; throw e }
    const out: Holding[] = []
    for (const b of a.balances ?? []) {
      if (!(Number(b.balance) > 0)) continue
      if (b.asset_type === 'native') out.push({ chain: 'stellar', contract: null, symbol: 'XLM', name: 'Stellar', decimals: 7, amount: b.balance })
      else if (b.asset_code) out.push({ chain: 'stellar', contract: `${b.asset_code}-${b.asset_issuer}`, symbol: b.asset_code, name: b.asset_code, decimals: 7, amount: b.balance })
    }
    return out
  },
  async moves(address, cursor) {
    const url = (cursor as string | null) ?? `${HORIZON}/accounts/${address}/payments?order=desc&limit=50`
    let r: any
    try { r = await fetchJson<any>(url) } catch (e: any) { if (e?.status === 404) return { moves: [], cursor: null }; throw e }
    const recs: any[] = r?._embedded?.records ?? []
    const moves: Move[] = []
    for (const p of recs) {
      let from = p.from, to = p.to, amount = p.amount, code = p.asset_code, issuer = p.asset_issuer, native = p.asset_type === 'native'
      if (p.type === 'create_account') { from = p.funder; to = p.account; amount = p.starting_balance; native = true }
      else if (!['payment', 'path_payment_strict_send', 'path_payment_strict_receive'].includes(p.type)) continue
      const dir = to === address ? 'in' : from === address ? 'out' : null
      if (!dir || amount == null) continue
      moves.push({
        id: `stellar:${p.id}`, chain: 'stellar', address, hash: p.transaction_hash, ts: Date.parse(p.created_at), dir,
        contract: native ? null : `${code}-${issuer}`, symbol: native ? 'XLM' : code, name: native ? 'Stellar' : code, decimals: 7,
        amount: String(amount), from, to, status: p.transaction_successful === false ? 'failed' : 'ok',
      })
    }
    return { moves, cursor: recs.length >= 50 ? r?._links?.next?.href ?? null : null }
  },
}

// ---------------------------------------------------------------- Internet Computer
/** SHA-224 (el navegador no lo trae de serie) para convertir un «principal» en identificador de cuenta. */
function sha224(data: Uint8Array): Uint8Array {
  const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2])
  const H = new Uint32Array([0xc1059ed8, 0x367cd507, 0x3070dd17, 0xf70e5939, 0xffc00b31, 0x68581511, 0x64f98fa7, 0xbefa4fa4])
  const len = data.length, total = ((len + 9 + 63) >> 6) << 6
  const m = new Uint8Array(total); m.set(data); m[len] = 0x80
  const dv = new DataView(m.buffer); dv.setUint32(total - 4, len * 8); dv.setUint32(total - 8, Math.floor(len / 0x20000000))
  const W = new Uint32Array(64)
  const r = (x: number, n: number) => (x >>> n) | (x << (32 - n))
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4)
    for (let i = 16; i < 64; i++) { const s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10); W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0 }
    let [a, b, c, d, e, f, g, h] = H
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h
  }
  const out = new Uint8Array(28); const ov = new DataView(out.buffer)
  for (let i = 0; i < 7; i++) ov.setUint32(i * 4, H[i])
  return out
}
function crc32(b: Uint8Array): number {
  let c = ~0
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) }
  return ~c >>> 0
}
/** Identificador de cuenta ICP (64 hex) a partir de un «principal» (xxxxx-xxxxx-…) o tal cual si ya lo es. */
export function icpAccountId(input: string): string {
  const v = input.trim()
  if (/^[0-9a-f]{64}$/.test(v)) return v
  const b32 = v.replace(/-/g, '').toUpperCase()
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = 0, val = 0; const bytes: number[] = []
  for (const ch of b32) { val = (val << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { bytes.push((val >>> (bits - 8)) & 255); bits -= 8 } }
  const principal = Uint8Array.from(bytes.slice(4)) // los 4 primeros bytes son la suma de control
  const msg = new Uint8Array([0x0a, ...new TextEncoder().encode('account-id'), ...principal, ...new Uint8Array(32)])
  const h = sha224(msg)
  const crc = crc32(h)
  return [crc >>> 24, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255, ...h].map(x => x.toString(16).padStart(2, '0')).join('')
}
const ICP_API = 'https://ledger-api.internetcomputer.org'
export const icp: ChainSource = {
  async balances(address) {
    const id = icpAccountId(address)
    let a: any
    try { a = await fetchJson<any>(`${ICP_API}/accounts/${id}`) } catch (e: any) { if (e?.status === 404) return []; throw e }
    const amt = fromRaw(a?.balance ?? '0', 8)
    return isZero(amt) ? [] : [{ chain: 'icp', contract: null, symbol: 'ICP', name: 'Internet Computer', decimals: 8, amount: amt }]
  },
  async moves(address, cursor) {
    const id = icpAccountId(address), offset = Number(cursor ?? 0)
    let r: any
    try { r = await fetchJson<any>(`${ICP_API}/accounts/${id}/transactions?limit=50&offset=${offset}`) } catch (e: any) { if (e?.status === 404) return { moves: [], cursor: null }; throw e }
    const blocks: any[] = r?.blocks ?? []
    const moves: Move[] = []
    for (const b of blocks) {
      const dir = b.to_account_identifier === id ? 'in' : b.from_account_identifier === id ? 'out' : null
      if (!dir || !b.amount || b.amount === '0') continue
      moves.push({ id: `icp:${b.block_height}`, chain: 'icp', address, hash: b.transaction_hash, ts: Number(b.created_at) * 1000, dir, contract: null, symbol: 'ICP', name: 'Internet Computer', decimals: 8, amount: fromRaw(b.amount, 8), from: b.from_account_identifier ?? '', to: b.to_account_identifier ?? '', status: 'ok' })
    }
    const next = offset + blocks.length
    return { moves, cursor: blocks.length >= 50 && next < Number(r?.total ?? 0) ? next : null }
  },
}

// ---------------------------------------------------------------- Hyperliquid
const HL = 'https://api.hyperliquid.xyz/info'
const HL_EVM = 'https://rpc.hyperliquid.xyz/evm'
export const hyperliquid: ChainSource = {
  async balances(address) {
    const user = lc(address)
    const [spot, stake, perp, evm] = await Promise.all([
      postJson<any>(HL, { type: 'spotClearinghouseState', user }),
      postJson<any>(HL, { type: 'delegatorSummary', user }).catch(() => null),
      postJson<any>(HL, { type: 'clearinghouseState', user }).catch(() => null),
      postJson<any>(HL_EVM, { jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [address, 'latest'] }).catch(() => null),
    ])
    const out: Holding[] = []
    // HYPE en HyperEVM (la parte compatible con Ethereum).
    if (evm?.result) { const a = fromRaw(BigInt(evm.result), 18); if (!isZero(a)) out.push({ chain: 'hyperliquid', contract: null, symbol: 'HYPE', name: 'HYPE (HyperEVM)', decimals: 18, amount: a }) }
    // Saldos de contado en HyperCore (HYPE, USDC y otros tokens).
    for (const b of spot?.balances ?? []) {
      if (!(Number(b.total) > 0)) continue
      out.push({ chain: 'hyperliquid', contract: `core:${b.coin}`, symbol: b.coin, name: b.coin === 'HYPE' ? 'HYPE' : b.coin === 'USDC' ? 'USD Coin' : b.coin, decimals: 8, amount: String(b.total) })
    }
    // HYPE en staking (delegado, sin delegar y retiradas pendientes).
    if (stake) {
      const s = Number(stake.delegated ?? 0) + Number(stake.undelegated ?? 0) + Number(stake.totalPendingWithdrawal ?? 0)
      if (s > 0) out.push({ chain: 'hyperliquid', contract: 'staked:HYPE', symbol: 'HYPE', name: 'HYPE en staking', decimals: 8, amount: String(s) })
    }
    // Valor de la cuenta de futuros (en USDC).
    const av = Number(perp?.marginSummary?.accountValue ?? 0)
    if (av > 0) out.push({ chain: 'hyperliquid', contract: 'perp:USDC', symbol: 'USDC', name: 'Cuenta de futuros (USDC)', decimals: 6, amount: String(av) })
    return out
  },
  async moves(address) {
    const user = lc(address)
    const list: any[] = await postJson<any[]>(HL, { type: 'userNonFundingLedgerUpdates', user, startTime: 0 })
    const moves: Move[] = []
    for (const u of list ?? []) {
      const d = u.delta ?? {}
      let dir: 'in' | 'out' | null = null, token = d.token ?? 'USDC', amount = d.amount ?? d.usdc
      if (d.type === 'deposit') dir = 'in'
      else if (d.type === 'withdraw') dir = 'out'
      else if (d.type === 'send' || d.type === 'spotTransfer' || d.type === 'internalTransfer' || d.type === 'subAccountTransfer') dir = lc(d.destination) === user ? 'in' : lc(d.user) === user ? 'out' : null
      else continue // movimientos internos entre contado y futuros, staking, etc.
      if (!dir || amount == null || !(Math.abs(Number(amount)) > 0)) continue
      moves.push({
        id: `hyperliquid:${u.hash}:${token}:${d.type}`, chain: 'hyperliquid', address, hash: u.hash, ts: u.time, dir,
        contract: `core:${token}`, symbol: token, name: token, decimals: 8, amount: String(Math.abs(Number(amount))),
        from: d.type === 'deposit' ? '' : d.user ?? '', to: d.destination ?? '', status: 'ok',
      })
    }
    return { moves: moves.sort((a, b) => b.ts - a.ts), cursor: null }
  },
}

// ---------------------------------------------------------------- XPR Network (antes Proton)
const XPR = 'https://proton.eosusa.io'
export const xprNetwork: ChainSource = {
  async balances(account) {
    const out: Holding[] = []
    const xpr: string[] = await postJson<string[]>(`${XPR}/v1/chain/get_currency_balance`, { code: 'eosio.token', account, symbol: 'XPR' }).catch(e => { if (e?.status === 500) return []; throw e })
    const x = (xpr ?? [])[0]
    if (x) { const amt = x.split(' ')[0]; if (!isZero(amt)) out.push({ chain: 'xpr', contract: null, symbol: 'XPR', name: 'XPR Network', decimals: 4, amount: amt }) }
    try {
      const t = await fetchJson<any>(`${XPR}/v2/state/get_tokens?account=${encodeURIComponent(account)}&limit=200`)
      for (const k of t?.tokens ?? []) {
        if (k.contract === 'eosio.token' && k.symbol === 'XPR') continue
        if (!(Number(k.amount) > 0)) continue
        out.push({ chain: 'xpr', contract: `${k.contract}:${k.symbol}`, symbol: k.symbol, name: k.symbol, decimals: Number(k.precision ?? 4), amount: String(k.amount) })
      }
    } catch { /* solo XPR */ }
    return out
  },
  async moves(account, cursor) {
    const skip = Number(cursor ?? 0)
    const r = await fetchJson<any>(`${XPR}/v2/history/get_actions?account=${encodeURIComponent(account)}&filter=*:transfer&limit=50&skip=${skip}&sort=desc`)
    const acts: any[] = r?.actions ?? []
    const moves: Move[] = []
    for (const a of acts) {
      const d = a.act?.data ?? {}
      const dir = d.to === account ? 'in' : d.from === account ? 'out' : null
      if (!dir || !d.quantity) continue
      const [amt, sym] = String(d.quantity).split(' ')
      const native = a.act.account === 'eosio.token' && sym === 'XPR'
      if (isZero(amt)) continue
      moves.push({
        id: `xpr:${a.trx_id}:${a.global_sequence ?? a.action_ordinal ?? ''}`, chain: 'xpr', address: account, hash: a.trx_id, ts: Date.parse(a.timestamp + 'Z'), dir,
        contract: native ? null : `${a.act.account}:${sym}`, symbol: sym, name: native ? 'XPR Network' : sym, decimals: (amt.split('.')[1] ?? '').length,
        amount: amt, from: d.from, to: d.to, status: 'ok',
      })
    }
    return { moves, cursor: acts.length >= 50 ? skip + acts.length : null }
  },
}

// ---------------------------------------------------------------- XDC Network (solo saldo)
const XDC_RPC = 'https://rpc.xinfin.network'
export const xdc: ChainSource = {
  async balances(address) {
    const r = await postJson<any>(XDC_RPC, { jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [address, 'latest'] })
    if (!r?.result) throw new Error('rpc_error')
    const a = fromRaw(BigInt(r.result), 18)
    return isZero(a) ? [] : [{ chain: 'xdc', contract: null, symbol: 'XDC', name: CHAINS.xdc.native.name, decimals: 18, amount: a }]
  },
}

// ---------------------------------------------------------------- Qubic
const QUBIC = 'https://rpc.qubic.org'
export const qubic: ChainSource = {
  async balances(id) {
    const r = await fetchJson<any>(`${QUBIC}/v1/balances/${id}`)
    const b = String(r?.balance?.balance ?? '0')
    return isZero(b) ? [] : [{ chain: 'qubic', contract: null, symbol: 'QUBIC', name: 'Qubic', decimals: 0, amount: b }]
  },
  async moves(id, cursor) {
    // Las páginas vienen de la más antigua a la más reciente: se empieza por la última.
    const base = `${QUBIC}/v2/identities/${id}/transfers?startTick=0&endTick=4294967295&pageSize=50`
    let page = cursor as number | null
    let r: any
    if (page == null) {
      const first = await fetchJson<any>(`${base}&page=1`)
      const total = Number(first?.pagination?.totalPages ?? 1)
      page = Math.max(1, total)
      r = page === 1 ? first : await fetchJson<any>(`${base}&page=${page}`)
    } else r = await fetchJson<any>(`${base}&page=${page}`)
    const moves: Move[] = []
    for (const g of r?.transactions ?? []) for (const t of g.transactions ?? []) {
      const tx = t.transaction ?? {}
      const dir = tx.destId === id ? 'in' : tx.sourceId === id ? 'out' : null
      if (!dir || !tx.amount || tx.amount === '0') continue
      moves.push({ id: `qubic:${tx.txId}`, chain: 'qubic', address: id, hash: tx.txId, ts: Number(t.timestamp), dir, contract: null, symbol: 'QUBIC', name: 'Qubic', decimals: 0, amount: String(tx.amount), from: tx.sourceId, to: tx.destId, status: t.moneyFlew === false ? 'failed' : 'ok' })
    }
    return { moves: moves.sort((a, b) => b.ts - a.ts), cursor: page > 1 ? page - 1 : null }
  },
}
