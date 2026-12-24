/**
 * Valoración de la cartera en una fecha (por ejemplo, a 31 de diciembre).
 *
 * - Foto diaria: cada día que la app actualiza todas las redes sin errores, se guarda en
 *   este dispositivo una foto de los saldos (cantidades). Se conservan los últimos 40 días,
 *   todos los fines de mes y todos los 31 de diciembre.
 * - Para una fecha sin foto, se reconstruye: saldo actual − entradas posteriores + salidas
 *   posteriores. Las comisiones de red no están en los movimientos, así que la moneda
 *   principal de cada red queda como «aproximada». Sin historial completo: «no disponible».
 * - Precio: el de mercado al final de ese día (DefiLlama). Cambio a euros: el del BCE de ese día.
 * Nunca se inventa un dato: cada fila dice cómo se ha obtenido.
 */
import { useEffect } from 'react'
import { CHAINS, type ChainId } from './chains'
import { ymd } from './format'
import { histKey, historicalPrices, llamaId, ratesOnDays } from './prices'
import { useAssetInfo, useWalletStatus } from './portfolio'
import { loadLocal, saveLocal } from './storage'
import { sourcesOf, useApp, MAX_MOVES_PER_SOURCE } from './store'

export interface FotoRow { w: string; a: string; c: ChainId; k: string | null; s: string; n: string; d: number; q: string }
export interface Foto { at: number; rows: FotoRow[] }
const KEY = 'fotos'

export const readFotos = () => loadLocal<Record<string, Foto>>(KEY, {})

/** Último instante del día AAAA-MM-DD en hora de Madrid. */
export function madridEndOfDay(day: string): number {
  const guess = Date.parse(day + 'T23:59:59Z')
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(guess))
  const g = (t: string) => Number(parts.find(x => x.type === t)?.value)
  const asIfUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'))
  return guess - (asIfUtc - guess)
}

const isMonthEnd = (d: string) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.getUTCDate() === 1 }

/** Guarda la foto del día cuando todas las redes han respondido. */
export function useFotoRecorder() {
  const { lastRefresh, refreshing, wallets, shared, snaps } = useApp()
  const status = useWalletStatus()
  const info = useAssetInfo()
  useEffect(() => {
    if (shared || refreshing || !lastRefresh || !wallets.length) return
    if (wallets.some(w => { const s = status(w); return s.loading || s.errors.length || s.neverLoaded.length })) return
    const rows: FotoRow[] = []
    for (const s of sourcesOf(wallets)) for (const h of snaps[s.key]?.holdings ?? []) {
      if (info(h).spam) continue
      rows.push({ w: s.walletId, a: s.address, c: s.chain, k: h.contract, s: h.symbol, n: h.name, d: h.decimals, q: h.amount })
    }
    const today = ymd(lastRefresh)
    const limit = ymd(Date.now() - 40 * 864e5)
    const all = readFotos(); all[today] = { at: lastRefresh, rows }
    for (const d of Object.keys(all)) if (d < limit && !isMonthEnd(d)) delete all[d]
    saveLocal(KEY, all)
  }, [lastRefresh, refreshing]) // eslint-disable-line react-hooks/exhaustive-deps
}

export type Method = 'actual' | 'foto' | 'reconstruido' | 'aproximado' | 'no-disponible'
export interface ValRow { walletId: string; address: string; chain: ChainId; contract: string | null; symbol: string; name: string; qty: number | null; priceUsd: number | null; usd: number | null; eur: number | null; method: Method }
export interface Valuation { day: string; endTs: number; eurRate: number | null; rows: ValRow[]; fotoAt: number | null; totalEur: number; totalUsd: number; missing: number }

const tokKey = (chain: ChainId, contract: string | null) => `${chain}:${contract ? contract.toLowerCase() : '-'}`

export function useValuation() {
  const app = useApp()
  const info = useAssetInfo()
  return async (day: string, opts: { walletIds?: Set<string>; onProgress?: (msg: string) => void } = {}): Promise<Valuation> => {
    const endTs = madridEndOfDay(day)
    const today = ymd(Date.now())
    if (day > today) throw new Error('future')
    const inScope = (wid: string) => !opts.walletIds || opts.walletIds.has(wid)
    let rows: ValRow[] = []
    let fotoAt: number | null = null
    const foto = readFotos()[day]

    if (day === today) {
      for (const s of sourcesOf(app.wallets)) {
        if (!inScope(s.walletId)) continue
        const snap = app.snaps[s.key]
        if (!snap?.holdings) { rows.push({ walletId: s.walletId, address: s.address, chain: s.chain, contract: null, symbol: CHAINS[s.chain].native.symbol, name: CHAINS[s.chain].native.name, qty: null, priceUsd: null, usd: null, eur: null, method: 'no-disponible' }); continue }
        for (const h of snap.holdings) if (!info(h).spam) rows.push({ walletId: s.walletId, address: s.address, chain: s.chain, contract: h.contract, symbol: h.symbol, name: h.name, qty: Number(h.amount), priceUsd: null, usd: null, eur: null, method: 'actual' })
      }
    } else if (foto) {
      fotoAt = foto.at
      for (const r of foto.rows) if (inScope(r.w)) rows.push({ walletId: r.w, address: r.a, chain: r.c, contract: r.k, symbol: r.s, name: r.n, qty: Number(r.q), priceUsd: null, usd: null, eur: null, method: 'foto' })
    } else {
      opts.onProgress?.('moves')
      await app.loadMovesUntil(endTs)
      for (const s of sourcesOf(app.wallets)) {
        if (!inScope(s.walletId)) continue
        const snap = app.snaps[s.key]
        const src = app.msrc[s.key]
        const hasHist = CHAINS[s.chain].history
        const oldest = src?.moves.length ? Math.min(...src.moves.map(m => m.ts)) : Infinity
        const covered = hasHist && !!src?.loadedAt && !src.error && (src.done || src.cursor == null || oldest <= endTs) && !(src.moves.length >= MAX_MOVES_PER_SOURCE && oldest > endTs)
        if (!snap?.holdings || !covered) {
          const list = snap?.holdings?.filter(h => !info(h).spam) ?? []
          if (!list.length) rows.push({ walletId: s.walletId, address: s.address, chain: s.chain, contract: null, symbol: CHAINS[s.chain].native.symbol, name: CHAINS[s.chain].native.name, qty: null, priceUsd: null, usd: null, eur: null, method: 'no-disponible' })
          for (const h of list) rows.push({ walletId: s.walletId, address: s.address, chain: s.chain, contract: h.contract, symbol: h.symbol, name: h.name, qty: null, priceUsd: null, usd: null, eur: null, method: 'no-disponible' })
          continue
        }
        const q = new Map<string, { contract: string | null; symbol: string; name: string; qty: number }>()
        for (const h of snap.holdings) q.set(tokKey(s.chain, h.contract), { contract: h.contract, symbol: h.symbol, name: h.name, qty: Number(h.amount) })
        for (const m of src!.moves) {
          if (m.ts <= endTs || m.status !== 'ok') continue
          const k = tokKey(m.chain, m.contract)
          const cur = q.get(k) ?? { contract: m.contract, symbol: m.symbol, name: m.name, qty: 0 }
          cur.qty += m.dir === 'in' ? -Number(m.amount) : Number(m.amount)
          q.set(k, cur)
        }
        for (const t of q.values()) {
          if (info({ chain: s.chain, contract: t.contract, symbol: t.symbol, name: t.name }).spam) continue
          if (Math.abs(t.qty) < 1e-12) continue
          rows.push({ walletId: s.walletId, address: s.address, chain: s.chain, contract: t.contract, symbol: t.symbol, name: t.name, qty: Math.max(0, t.qty), priceUsd: null, usd: null, eur: null, method: t.contract ? 'reconstruido' : 'aproximado' })
        }
      }
    }

    // Precios y cambio a euros de ese día.
    opts.onProgress?.('prices')
    const priced = rows.filter(r => r.qty != null)
    let priceOf: (r: ValRow) => number | null
    if (day === today) {
      priceOf = r => app.priceOf(r.chain, r.contract)
    } else {
      const hp = await historicalPrices(priced.map(r => ({ id: llamaId(r.chain, r.contract), ts: endTs })))
      priceOf = r => hp[histKey(llamaId(r.chain, r.contract), endTs)] ?? null
    }
    const eurRate = day === today && app.fx ? app.fx.rate : ((await ratesOnDays([day], 'EUR'))[day] ?? null)
    for (const r of rows) {
      if (r.qty == null) continue
      // Una imitación de un token conocido nunca tiene valor.
      if (info(r).spam && r.contract) continue
      r.priceUsd = priceOf(r)
      r.usd = r.priceUsd != null ? r.qty * r.priceUsd : null
      r.eur = r.usd != null && eurRate != null ? r.usd * eurRate : null
    }
    rows = rows.filter(r => r.qty == null || r.qty > 0)
    rows.sort((a, b) => (b.eur ?? -1) - (a.eur ?? -1))
    const totalUsd = rows.reduce((t, r) => t + (r.usd ?? 0), 0)
    const totalEur = rows.reduce((t, r) => t + (r.eur ?? 0), 0)
    return { day, endTs, eurRate, rows, fotoAt, totalEur, totalUsd, missing: rows.filter(r => r.method === 'no-disponible' || (r.qty != null && r.usd == null)).length }
  }
}
