import { fetchJson, fromRaw, postJson } from './http'
import { cacheGet, cacheSet } from '../storage'
import { currentPrices } from '../prices'
import type { ChainSource, Holding, Move } from './types'

/**
 * Solana:
 *  - Saldos y datos de tokens: API pública de Jupiter (lite-api.jup.ag, sin clave).
 *  - Movimientos: nodo RPC público de PublicNode (sin clave).
 */
const JUP = 'https://lite-api.jup.ag'
const RPC = 'https://solana-rpc.publicnode.com'
const SOL_MINT = 'So11111111111111111111111111111111111111112'

interface Meta { symbol: string; name: string; decimals: number; logo?: string }
async function mintMeta(mint: string): Promise<Meta | null> {
  const hit = cacheGet<Meta>('meta', `solana:${mint}`)
  if (hit) return hit
  try {
    const r = await fetchJson<any[]>(`${JUP}/tokens/v2/search?query=${mint}`)
    const t = (r ?? []).find(x => x.id === mint)
    if (!t) return null
    const m = { symbol: t.symbol || '?', name: t.name || t.symbol || 'Token', decimals: Number(t.decimals ?? 0), logo: t.icon || undefined }
    cacheSet('meta', `solana:${mint}`, m)
    return m
  } catch { return null }
}

const rpc = (method: string, params: unknown[]) => postJson<any>(RPC, { jsonrpc: '2.0', id: 1, method, params }).then(r => { if (r?.error) throw new Error(r.error.message); return r.result })

/** El nodo público solo conserva los últimos días de Solana: se calcula desde qué fecha hay datos. */
async function historyStart(): Promise<number | undefined> {
  const hit = cacheGet<{ at: number; from: number }>('meta', 'solana:historyFrom')
  if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.from
  try {
    const first: number = await rpc('getFirstAvailableBlock', [])
    for (const off of [2000, 20000, 60000]) {
      try { const t: number | null = await rpc('getBlockTime', [first + off]); if (t) { cacheSet('meta', 'solana:historyFrom', { at: Date.now(), from: t * 1000 }); return t * 1000 } } catch { /* siguiente */ }
    }
  } catch { /* desconocido */ }
  return undefined
}

export const solana: ChainSource = {
  async balances(address) {
    const r = await fetchJson<Record<string, any>>(`${JUP}/ultra/v1/balances/${address}`)
    if ((r as any)?.error) throw new Error(String((r as any).error))
    const out: Holding[] = []
    const items = Object.entries(r ?? {}).filter(([, b]) => String(b?.amount ?? '0') !== '0')
    let known: Record<string, { symbol?: string; decimals?: number }> = {}
    try { known = await currentPrices(items.filter(([k]) => k !== 'SOL').map(([k]) => `solana:${k}`)) } catch { /* se usa Jupiter */ }
    let lookups = 0
    for (const [key, b] of items) {
      const raw = String(b.amount)
      if (key === 'SOL') { out.push({ chain: 'solana', contract: null, symbol: 'SOL', name: 'Solana', decimals: 9, amount: fromRaw(raw, 9) }); continue }
      const k = known[`solana:${key}`]
      let m: Meta | null = cacheGet<Meta>('meta', `solana:${key}`) ?? null
      if (!m && lookups < 15) { lookups++; m = await mintMeta(key) }
      if (!m && k?.decimals != null) m = { symbol: k.symbol ?? key.slice(0, 4), name: k.symbol ?? 'Token SPL', decimals: k.decimals }
      const derived = b.uiAmount && Number(raw) ? Math.round(Math.log10(Number(raw) / b.uiAmount)) : null
      const dec = m?.decimals ?? derived
      if (dec == null) continue // sin forma fiable de saber los decimales: no se inventa la cantidad
      out.push({ chain: 'solana', contract: key, symbol: m?.symbol ?? key.slice(0, 4), name: m?.name ?? 'Token SPL', decimals: dec, amount: fromRaw(raw, dec), logo: m?.logo })
    }
    return out
  },
  async moves(address, cursor) {
    const [sigs, from] = await Promise.all([rpc('getSignaturesForAddress', [address, { limit: 20, ...(cursor ? { before: cursor } : {}) }]) as Promise<any[]>, cursor ? Promise.resolve(undefined) : historyStart()])
    const moves: Move[] = []
    for (const s of sigs) {
      let tx: any
      try { tx = await rpc('getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]) } catch { continue }
      if (!tx?.meta) continue
      const ts = (tx.blockTime ?? s.blockTime ?? 0) * 1000
      const status = tx.meta.err ? 'failed' : 'ok'
      const keys: string[] = (tx.transaction?.message?.accountKeys ?? []).map((k: any) => (typeof k === 'string' ? k : k.pubkey))
      const i = keys.indexOf(address)
      if (i >= 0) {
        let delta = BigInt(tx.meta.postBalances[i]) - BigInt(tx.meta.preBalances[i])
        if (i === 0) delta += BigInt(tx.meta.fee ?? 0) // la comisión no es un envío
        if (delta !== 0n) {
          // Contraparte: la cuenta con la variación opuesta más parecida.
          let other = ''
          keys.forEach((k, j) => { if (j !== i && !other) { const d = BigInt(tx.meta.postBalances[j]) - BigInt(tx.meta.preBalances[j]); if ((delta > 0n && d < 0n) || (delta < 0n && d > 0n)) other = k } })
          const dir = delta > 0n ? 'in' : 'out'
          moves.push({ id: `solana:${s.signature}:native`, chain: 'solana', address, hash: s.signature, ts, dir, contract: null, symbol: 'SOL', name: 'Solana', decimals: 9, amount: fromRaw(delta < 0n ? -delta : delta, 9), from: dir === 'in' ? other : address, to: dir === 'in' ? address : other, status })
        }
      }
      // Tokens SPL: variación de los saldos cuyo propietario es la dirección.
      const sum = (arr: any[], owner: string) => { const m = new Map<string, { raw: bigint; dec: number }>(); for (const b of arr ?? []) if (b.owner === owner) { const x = m.get(b.mint); const raw = BigInt(b.uiTokenAmount?.amount ?? '0'); m.set(b.mint, { raw: (x?.raw ?? 0n) + raw, dec: b.uiTokenAmount?.decimals ?? 0 }) } return m }
      const pre = sum(tx.meta.preTokenBalances, address), post = sum(tx.meta.postTokenBalances, address)
      for (const mint of new Set([...pre.keys(), ...post.keys()])) {
        if (mint === SOL_MINT) continue
        const d = (post.get(mint)?.raw ?? 0n) - (pre.get(mint)?.raw ?? 0n)
        if (d === 0n) continue
        const dec = post.get(mint)?.dec ?? pre.get(mint)?.dec ?? 0
        const dir = d > 0n ? 'in' : 'out'
        const owners = new Set<string>([...(tx.meta.preTokenBalances ?? []), ...(tx.meta.postTokenBalances ?? [])].filter((b: any) => b.mint === mint && b.owner && b.owner !== address).map((b: any) => b.owner))
        const other = [...owners][0] ?? ''
        const meta = await mintMeta(mint)
        moves.push({ id: `solana:${s.signature}:${mint}`, chain: 'solana', address, hash: s.signature, ts, dir, contract: mint, symbol: meta?.symbol ?? mint.slice(0, 4), name: meta?.name ?? 'Token SPL', decimals: dec, amount: fromRaw(d < 0n ? -d : d, dec), from: dir === 'in' ? other : address, to: dir === 'in' ? address : other, status })
      }
    }
    return { moves, cursor: sigs.length >= 20 ? sigs[sigs.length - 1].signature : null, historyFrom: from }
  },
}
