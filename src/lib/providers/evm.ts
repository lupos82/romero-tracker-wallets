import { CHAINS, type ChainId } from '../chains'
import { fetchJson, fromRaw, isZero, postJson } from './http'
import type { ChainSource, Holding, Move, MovePage } from './types'

const lc = (s?: string | null) => (s ?? '').toLowerCase()

// ---------------------------------------------------------------------------
// Blockscout (Polygon, Arbitrum, Optimism, Base): API pública, sin clave.
// ---------------------------------------------------------------------------
const BLOCKSCOUT: Partial<Record<ChainId, string>> = {
  polygon: 'https://polygon.blockscout.com',
  arbitrum: 'https://arbitrum.blockscout.com',
  optimism: 'https://explorer.optimism.io',
  base: 'https://base.blockscout.com',
}

function blockscout(chain: ChainId): ChainSource {
  const base = BLOCKSCOUT[chain]!
  const nat = CHAINS[chain].native
  return {
    async balances(address) {
      const out: Holding[] = []
      let coin = '0'
      try { const a = await fetchJson<any>(`${base}/api/v2/addresses/${address}`); coin = a?.coin_balance ?? '0' }
      catch (e: any) { if (e?.status !== 404) throw e }
      const native = fromRaw(coin || '0', nat.decimals)
      if (!isZero(native)) out.push({ chain, contract: null, symbol: nat.symbol, name: nat.name, decimals: nat.decimals, amount: native })
      let tokens: any[] = []
      try { tokens = await fetchJson<any[]>(`${base}/api/v2/addresses/${address}/token-balances`, { timeoutMs: 45000 }) }
      catch (e: any) { if (e?.status !== 404) throw e }
      for (const t of tokens ?? []) {
        const tk = t.token ?? {}
        if (tk.type !== 'ERC-20' || !t.value || t.value === '0') continue
        const dec = Number(tk.decimals ?? 18)
        out.push({ chain, contract: lc(tk.address_hash ?? tk.address), symbol: tk.symbol || '?', name: tk.name || tk.symbol || 'Token', decimals: dec, amount: fromRaw(t.value, dec), logo: tk.icon_url || undefined })
      }
      return out
    },
    async moves(address, cursor) {
      const c = (cursor as { tt: any; tx: any } | null) ?? { tt: {}, tx: {} }
      const me = lc(address)
      const q = (p: any) => (p && Object.keys(p).length ? '&' + new URLSearchParams(p as Record<string, string>).toString() : '')
      const [tt, tx] = await Promise.all([
        c.tt ? fetchJson<any>(`${base}/api/v2/addresses/${address}/token-transfers?type=ERC-20${q(c.tt)}`).catch(e => (e?.status === 404 ? { items: [] } : Promise.reject(e))) : null,
        c.tx ? fetchJson<any>(`${base}/api/v2/addresses/${address}/transactions?${q(c.tx).slice(1)}`).catch(e => (e?.status === 404 ? { items: [] } : Promise.reject(e))) : null,
      ])
      const moves: Move[] = []
      for (const it of tt?.items ?? []) {
        const tk = it.token ?? {}; const from = lc(it.from?.hash); const to = lc(it.to?.hash)
        const dec = Number(it.total?.decimals ?? tk.decimals ?? 18)
        if (from !== me && to !== me) continue
        moves.push({ id: `${chain}:${it.transaction_hash}:${it.log_index}`, chain, address, hash: it.transaction_hash, ts: Date.parse(it.timestamp), dir: to === me ? 'in' : 'out', contract: lc(tk.address_hash ?? tk.address), symbol: tk.symbol || '?', name: tk.name || tk.symbol || 'Token', decimals: dec, amount: fromRaw(it.total?.value ?? '0', dec), from: it.from?.hash ?? '', to: it.to?.hash ?? '', status: 'ok' })
      }
      for (const it of tx?.items ?? []) {
        if (!it.value || it.value === '0') continue
        const from = lc(it.from?.hash); const to = lc(it.to?.hash)
        moves.push({ id: `${chain}:${it.hash}:native`, chain, address, hash: it.hash, ts: Date.parse(it.timestamp), dir: to === me ? 'in' : 'out', contract: null, symbol: nat.symbol, name: nat.name, decimals: nat.decimals, amount: fromRaw(it.value, nat.decimals), from: it.from?.hash ?? '', to: it.to?.hash ?? '', status: it.status === 'error' || it.result === 'error' ? 'failed' : it.status ? 'ok' : 'pending' })
      }
      const next = { tt: c.tt ? tt?.next_page_params ?? null : null, tx: c.tx ? tx?.next_page_params ?? null : null }
      return { moves, cursor: next.tt || next.tx ? next : null }
    },
  }
}

// ---------------------------------------------------------------------------
// Routescan (Ethereum y Avalanche): API pública, sin clave (2 peticiones/s).
// ---------------------------------------------------------------------------
const RS = 'https://api.routescan.io'
function routescan(chain: ChainId, chainId: number): ChainSource {
  const RS_BASE = `${RS}/v2/network/mainnet/evm/${chainId}`
  const nat = CHAINS[chain].native
  const abs = (n?: string) => (n ? (String(n).startsWith('http') ? n : RS + n) : null)
  return {
    async balances(address) {
      const out: Holding[] = []
      const b = await fetchJson<any>(`${RS_BASE}/etherscan/api?module=account&action=balance&address=${address}`)
      if (b?.status === '0' && b?.message !== 'OK' && !/^\d+$/.test(String(b?.result))) throw new Error('rpc_error')
      const native = fromRaw(b?.result ?? '0', 18)
      if (!isZero(native)) out.push({ chain, contract: null, symbol: nat.symbol, name: nat.name, decimals: 18, amount: native })
      let url: string | null = `${RS_BASE}/address/${address}/erc20-holdings?limit=100`
      for (let i = 0; url && i < 10; i++) {
        const r: any = await fetchJson<any>(url)
        for (const t of r?.items ?? []) {
          if (!t.tokenQuantity || t.tokenQuantity === '0') continue
          const dec = Number(t.tokenDecimals ?? 18)
          out.push({ chain, contract: lc(t.tokenAddress), symbol: t.tokenSymbol || '?', name: t.tokenName || t.tokenSymbol || 'Token', decimals: dec, amount: fromRaw(t.tokenQuantity, dec) })
        }
        url = abs(r?.link?.next)
      }
      return out
    },
    async moves(address, cursor) {
      const c = (cursor as { tt: string | null; tx: string | null } | null) ?? { tt: `${RS_BASE}/address/${address}/erc20-transfers?limit=25`, tx: `${RS_BASE}/address/${address}/transactions?limit=25` }
      const me = lc(address)
      const [tt, tx] = await Promise.all([c.tt ? fetchJson<any>(c.tt) : null, c.tx ? fetchJson<any>(c.tx) : null])
      const moves: Move[] = []
      for (const it of tt?.items ?? []) {
        const from = lc(it.from); const to = lc(it.to); if (from !== me && to !== me) continue
        const dec = Number(it.tokenDecimals ?? 18)
        moves.push({ id: `${chain}:${it.txHash}:${it.logIndex}`, chain, address, hash: it.txHash, ts: Date.parse(it.timestamp ?? it.createdAt), dir: to === me ? 'in' : 'out', contract: lc(it.tokenAddress), symbol: it.tokenSymbol || '?', name: it.tokenName || it.tokenSymbol || 'Token', decimals: dec, amount: fromRaw(it.amount ?? '0', dec), from: it.from, to: it.to, status: 'ok' })
      }
      for (const it of tx?.items ?? []) {
        if (!it.value || it.value === '0') continue
        const to = lc(it.to)
        moves.push({ id: `${chain}:${it.id}:native`, chain, address, hash: it.id, ts: Date.parse(it.timestamp), dir: to === me ? 'in' : 'out', contract: null, symbol: nat.symbol, name: nat.name, decimals: 18, amount: fromRaw(it.value, 18), from: it.from, to: it.to, status: it.status === false || it.status === 0 || it.status === '0' ? 'failed' : 'ok' })
      }
      const next = { tt: c.tt ? abs(tt?.link?.next) : null, tx: c.tx ? abs(tx?.link?.next) : null }
      return { moves, cursor: next.tt || next.tx ? next : null }
    },
  }
}

// ---------------------------------------------------------------------------
// RPC público (BNB Chain; y Base como respaldo de saldos): saldo nativo + tokens más habituales.
// En BNB Chain no existe una fuente gratuita y sin clave del historial.
// ---------------------------------------------------------------------------
const RPC: Partial<Record<ChainId, string>> = { bsc: 'https://bsc-rpc.publicnode.com', base: 'https://base-rpc.publicnode.com' }
const POPULAR: Partial<Record<ChainId, string[]>> = {
  bsc: ['0x55d398326f99059fF775485246999027B3197955', '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56', '0xc5f0f7b66764F6ec8C8Dff7BA683102295E16409', '0x2170Ed0880ac9A755fd29B2688956BD959F933F8', '0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c', '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82', '0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3', '0x1D2F0da169ceB9fC7B3144628dB156f3F6c60dBE', '0xbA2aE424d960c26247Dd6c32edC70B295c744C43', '0x3EE2200Efb3400fAbB9AacF31297cBdD1d435D47', '0xF8A0BF9cF54Bb92F17374d9e9A321E6a111a51bD', '0x7083609fCE4d1d8Dc0C979AAb8c869Ea2C873402', '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', '0xBf5140A22578168FD562DCcF235E5D43A02ce9B1', '0x4338665CBB7B2485A8855A139b75D5e34AB0DB94'],
  base: ['0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', '0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA', '0x4200000000000000000000000000000000000006', '0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf', '0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42', '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb', '0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2', '0x940181a94A35A4569E4529A3CDfB74e38FD98631', '0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22', '0xc1CBa3fCea344f92D9239c08C0568f6F2F0ee452'],
}
const pad = (a: string) => a.toLowerCase().replace('0x', '').padStart(64, '0')
function abiString(hex: string): string {
  const h = (hex || '').replace('0x', '')
  if (h.length === 64) { // bytes32
    return decodeURIComponent(h.replace(/(00)+$/, '').replace(/../g, '%$&')).replace(/\0/g, '')
  }
  if (h.length < 128) return ''
  const len = parseInt(h.slice(64, 128), 16)
  const data = h.slice(128, 128 + len * 2)
  try { return decodeURIComponent(data.replace(/../g, '%$&')) } catch { return '' }
}
function rpcSource(chain: ChainId): ChainSource {
  const url = RPC[chain]!
  return {
    async balances(address) {
      const tokens = POPULAR[chain] ?? []
      const calls = [{ jsonrpc: '2.0', id: 0, method: 'eth_getBalance', params: [address, 'latest'] }, ...tokens.map((t, i) => ({ jsonrpc: '2.0', id: i + 1, method: 'eth_call', params: [{ to: t, data: '0x70a08231' + pad(address) }, 'latest'] }))]
      const res = await postJson<any[]>(url, calls)
      const byId = new Map((Array.isArray(res) ? res : []).map(r => [r.id, r]))
      if (!byId.get(0)?.result) throw new Error('rpc_error')
      const out: Holding[] = []
      const nat = CHAINS[chain].native
      const native = fromRaw(BigInt(byId.get(0).result), 18)
      if (!isZero(native)) out.push({ chain, contract: null, symbol: nat.symbol, name: nat.name, decimals: 18, amount: native })
      const held = tokens.map((t, i) => ({ t, raw: byId.get(i + 1)?.result })).filter(x => x.raw && x.raw !== '0x' && BigInt(x.raw) > 0n)
      if (held.length) {
        const meta = await postJson<any[]>(url, held.flatMap((h, i) => [
          { jsonrpc: '2.0', id: i * 3, method: 'eth_call', params: [{ to: h.t, data: '0x313ce567' }, 'latest'] },
          { jsonrpc: '2.0', id: i * 3 + 1, method: 'eth_call', params: [{ to: h.t, data: '0x95d89b41' }, 'latest'] },
          { jsonrpc: '2.0', id: i * 3 + 2, method: 'eth_call', params: [{ to: h.t, data: '0x06fdde03' }, 'latest'] },
        ]))
        const m = new Map((meta ?? []).map(r => [r.id, r.result]))
        held.forEach((h, i) => {
          const dec = m.get(i * 3) ? Number(BigInt(m.get(i * 3))) : 18
          const symbol = abiString(m.get(i * 3 + 1)) || '?'
          out.push({ chain, contract: lc(h.t), symbol, name: abiString(m.get(i * 3 + 2)) || symbol, decimals: dec, amount: fromRaw(BigInt(h.raw), dec) })
        })
      }
      return out
    },
  }
}

/** Saldos de la fuente principal; si no responde, los de la de respaldo (historial solo de la principal). */
function withFallback(main: ChainSource, backup: ChainSource): ChainSource {
  return { ...main, async balances(address) { try { return await main.balances(address) } catch { return backup.balances(address) } } }
}

// ---------------------------------------------------------------------------
// BNB Chain: historial con NodeReal (MegaNode, plan gratuito) a través de nuestro
// intermediario en Cloudflare (workers/bsc/worker.js), que guarda la clave. Público, sin clave en la app.
// ---------------------------------------------------------------------------
export const BSC_PROXY = 'https://rtw-bsc.vrarp82.workers.dev'
type NrCursor = { in: string | null; out: string | null }
function nodereal(): ChainSource['moves'] {
  const nat = CHAINS.bsc.native
  return async (address, cursor) => {
    const c = (cursor as NrCursor | null) ?? { in: '', out: '' }
    const me = lc(address)
    const page = async (dir: 'in' | 'out', key: string | null) => {
      if (key === null) return null
      const params: Record<string, unknown> = { [dir === 'in' ? 'toAddress' : 'fromAddress']: address, category: ['20', 'external'], order: 'desc', maxCount: '0x64' }
      if (key) params.pageKey = key
      const r = await postJson<any>(BSC_PROXY, { method: 'nr_getAssetTransfers', params: [params] })
      if (r?.error) throw new Error(typeof r.error === 'string' ? r.error : r.error.message || 'nodereal')
      return r?.result ?? { transfers: [], pageKey: '' }
    }
    const [a, b] = await Promise.all([page('in', c.in), page('out', c.out)])
    const moves: Move[] = []; const seen = new Set<string>()
    for (const t of [...(a?.transfers ?? []), ...(b?.transfers ?? [])]) {
      const native = t.category === 'external' || !t.contractAddress
      let raw = 0n
      try { raw = BigInt(t.value || '0x0') } catch { /* valor raro */ }
      if (raw === 0n) continue
      const from = lc(t.from); const to = lc(t.to)
      if (from !== me && to !== me) continue
      const dec = native ? nat.decimals : Number(t.decimal ?? 18)
      const id = native ? `bsc:${t.hash}:native` : `bsc:${t.hash}:${t.logIndex ?? 0}`
      const dir: 'in' | 'out' = to === me ? 'in' : 'out'
      const key = id + dir; if (seen.has(key)) continue; seen.add(key)
      moves.push({ id, chain: 'bsc', address, hash: t.hash, ts: Number(t.blockTimeStamp ?? t.blockTimestamp ?? 0) * 1000, dir, contract: native ? null : lc(t.contractAddress), symbol: native ? nat.symbol : t.asset || '?', name: native ? nat.name : t.name || t.asset || 'Token', decimals: dec, amount: fromRaw(raw, dec), from: t.from ?? '', to: t.to ?? '', status: t.receiptsStatus === 0 ? 'failed' : 'ok' })
    }
    const next: NrCursor = { in: a && a.pageKey ? a.pageKey : null, out: b && b.pageKey ? b.pageKey : null }
    return { moves, cursor: next.in || next.out ? next : null }
  }
}

export const EVM_SOURCES: Record<string, ChainSource> = {
  ethereum: routescan('ethereum', 1), polygon: blockscout('polygon'), arbitrum: blockscout('arbitrum'), optimism: blockscout('optimism'),
  avalanche: routescan('avalanche', 43114), bsc: { ...rpcSource('bsc'), moves: nodereal() }, base: withFallback(blockscout('base'), rpcSource('base')),
}
export type { MovePage }
