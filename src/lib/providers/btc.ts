import { fetchJson, fromRaw } from './http'
import type { ChainSource, Move } from './types'

/** Bitcoin vía mempool.space (respaldo: blockstream.info). Ambos públicos, gratuitos y sin clave. */
const HOSTS = ['https://mempool.space/api', 'https://blockstream.info/api']

async function get<T>(path: string): Promise<T> {
  let last: unknown
  for (const h of HOSTS) {
    try { return await fetchJson<T>(h + path) } catch (e) { last = e }
  }
  throw last
}

export const bitcoin: ChainSource = {
  async balances(address) {
    const a = await get<any>(`/address/${address}`)
    const c = a.chain_stats ?? {}, m = a.mempool_stats ?? {}
    const sats = (c.funded_txo_sum ?? 0) - (c.spent_txo_sum ?? 0) + (m.funded_txo_sum ?? 0) - (m.spent_txo_sum ?? 0)
    return sats > 0 ? [{ chain: 'bitcoin', contract: null, symbol: 'BTC', name: 'Bitcoin', decimals: 8, amount: fromRaw(sats, 8) }] : []
  },
  async moves(address, cursor) {
    const path = cursor ? `/address/${address}/txs/chain/${cursor}` : `/address/${address}/txs`
    const txs = await get<any[]>(path)
    const moves: Move[] = []
    for (const tx of txs) {
      let inp = 0, out = 0
      for (const v of tx.vin ?? []) if (v.prevout?.scriptpubkey_address === address) inp += v.prevout.value
      for (const v of tx.vout ?? []) if (v.scriptpubkey_address === address) out += v.value
      const net = out - inp
      if (net === 0) continue
      const dir = net > 0 ? 'in' : 'out'
      const other = dir === 'in'
        ? (tx.vin ?? []).map((v: any) => v.prevout?.scriptpubkey_address).find((x: string) => x && x !== address) ?? ''
        : (tx.vout ?? []).map((v: any) => v.scriptpubkey_address).find((x: string) => x && x !== address) ?? ''
      moves.push({
        id: `bitcoin:${tx.txid}`, chain: 'bitcoin', address, hash: tx.txid,
        ts: tx.status?.block_time ? tx.status.block_time * 1000 : Date.now(),
        dir, contract: null, symbol: 'BTC', name: 'Bitcoin', decimals: 8, amount: fromRaw(Math.abs(net), 8),
        from: dir === 'in' ? other : address, to: dir === 'in' ? address : other,
        status: tx.status?.confirmed ? 'ok' : 'pending',
      })
    }
    // Paginación: 25 confirmadas por página; se continúa desde la última confirmada.
    const confirmed = txs.filter(t => t.status?.confirmed)
    const next = confirmed.length >= 25 ? confirmed[confirmed.length - 1].txid : null
    return { moves, cursor: next }
  },
}
