import { CHAINS, type ChainId } from './chains'
import { fetchJson } from './providers/http'
import { cacheGet, cacheSet } from './storage'

/**
 * Precios: DefiLlama (coins.llama.fi), público, gratuito y sin clave.
 * Tipo de cambio EUR/USD: Frankfurter (datos del Banco Central Europeo), público y sin clave.
 */
const LLAMA = 'https://coins.llama.fi'
const FX = 'https://api.frankfurter.dev/v1'
/** Por debajo de esta confianza, DefiLlama no considera fiable el precio. */
export const MIN_CONFIDENCE = 0.8

export const llamaId = (chain: ChainId, contract: string | null) => (contract ? CHAINS[chain].priceIds?.[contract] ?? `${CHAINS[chain].llamaChain}:${contract}` : CHAINS[chain].native.llama)

export interface Price { usd: number; confidence: number; ts: number; symbol?: string; decimals?: number }

/** Precios actuales. Devuelve solo los que DefiLlama conoce. */
export async function currentPrices(ids: string[]): Promise<Record<string, Price>> {
  const uniq = [...new Set(ids)]
  const out: Record<string, Price> = {}
  for (let i = 0; i < uniq.length; i += 60) {
    const chunk = uniq.slice(i, i + 60)
    const r = await fetchJson<any>(`${LLAMA}/prices/current/${chunk.map(encodeURIComponent).join(',')}?searchWidth=4h`)
    for (const [id, c] of Object.entries<any>(r?.coins ?? {})) out[id] = { usd: Number(c.price), confidence: Number(c.confidence ?? 1), ts: Number(c.timestamp) * 1000, symbol: c.symbol, decimals: c.decimals != null ? Number(c.decimals) : undefined }
  }
  return out
}

const hourKey = (id: string, ts: number) => `${id}@${Math.floor(ts / 3600000)}`

/** Precio histórico (USD) en el momento de cada movimiento. null = no disponible (nunca se usa el precio de hoy). */
export async function historicalPrices(reqs: { id: string; ts: number }[]): Promise<Record<string, number | null>> {
  const out: Record<string, number | null> = {}
  const missing = new Map<string, number[]>()
  for (const { id, ts } of reqs) {
    const k = hourKey(id, ts)
    const hit = cacheGet<number | null>('hist', k)
    if (hit !== undefined) { out[k] = hit; continue }
    const arr = missing.get(id) ?? []
    const sec = Math.floor(ts / 1000)
    if (!arr.includes(sec)) arr.push(sec)
    missing.set(id, arr)
  }
  // Se agrupan las peticiones para no superar la longitud máxima de la URL.
  const batches: Record<string, number[]>[] = []
  let cur: Record<string, number[]> = {}, n = 0
  for (const [id, tss] of missing) for (const t of tss) {
    (cur[id] ??= []).push(t); n++
    if (n >= 40) { batches.push(cur); cur = {}; n = 0 }
  }
  if (n) batches.push(cur)
  for (const b of batches) {
    let r: any
    try { r = await fetchJson<any>(`${LLAMA}/batchHistorical?coins=${encodeURIComponent(JSON.stringify(b))}&searchWidth=6h`) } catch { continue }
    for (const [id, tss] of Object.entries(b)) {
      const got: { timestamp: number; price: number; confidence?: number }[] = r?.coins?.[id]?.prices ?? []
      for (const t of tss) {
        const best = got.reduce<{ d: number; p: number | null }>((acc, p) => { const d = Math.abs(p.timestamp - t); return d < acc.d && (p.confidence ?? 1) >= MIN_CONFIDENCE ? { d, p: p.price } : acc }, { d: 6 * 3600 + 1, p: null })
        const k = hourKey(id, t * 1000)
        out[k] = best.p
        // Se guarda también la ausencia, pero solo para fechas de más de 2 días (los recientes pueden aparecer luego).
        if (best.p != null || Date.now() - t * 1000 > 2 * 864e5) cacheSet('hist', k, best.p)
      }
    }
  }
  return out
}
export const histKey = hourKey

/** source: «live» = tipo de mercado en vivo (Coinbase); «ecb» = tipo oficial diario del BCE. */
export interface Fx { rate: number; date: string; rates?: Record<string, number>; source?: 'live' | 'ecb' }
const LIVE_FX = 'https://api.coinbase.com/v2/exchange-rates?currency=USD'
const FX_CODES = ['EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'MXN', 'BRL', 'PLN', 'SEK', 'NOK', 'DKK', 'CZK', 'CNY']
/**
 * Tipos de cambio actuales por cada dólar (rate = euros por dólar).
 * Primero el tipo de mercado en vivo (Coinbase, público y sin clave): el del BCE se publica
 * una vez al día y, si el euro se mueve, un EURC valdría p. ej. 0,996 € en vez de ~1 €.
 * Si Coinbase no responde, se usa el del BCE (Frankfurter).
 */
export async function eurPerUsdNow(): Promise<Fx> {
  try {
    const r = await fetchJson<any>(LIVE_FX)
    const rates: Record<string, number> = {}
    for (const c of FX_CODES) { const v = Number(r?.data?.rates?.[c]); if (Number.isFinite(v) && v > 0) rates[c] = v }
    if (rates.EUR > 0.5 && rates.EUR < 1.5) return { rate: rates.EUR, date: new Date().toISOString().slice(0, 10), rates, source: 'live' }
  } catch { /* se usa el BCE */ }
  return ecbNow()
}
async function ecbNow(): Promise<Fx> {
  const r = await fetchJson<any>(`${FX}/latest?from=USD`)
  const rates: Record<string, number> = {}
  for (const [k, v] of Object.entries<any>(r?.rates ?? {})) if (Number.isFinite(Number(v))) rates[k] = Number(v)
  if (!rates.EUR) throw new Error('fx')
  return { rate: rates.EUR, date: r.date, rates, source: 'ecb' }
}

const day = (ts: number) => new Date(ts).toISOString().slice(0, 10)
/** Tipos de cambio diarios del BCE para un conjunto de fechas (si es festivo, el último día hábil anterior). */
export async function eurPerUsdOn(timestamps: number[]): Promise<Record<string, number | null>> {
  return ratesOnDays(timestamps.map(day), 'EUR')
}
/** Tipos del BCE (unidades por dólar) para días AAAA-MM-DD y cualquier moneda. */
export async function ratesOnDays(dayList: string[], to: string): Promise<Record<string, number | null>> {
  const days = [...new Set(dayList)].sort()
  const out: Record<string, number | null> = {}
  const ck = (d: string) => (to === 'EUR' ? d : `${to}:${d}`)
  const need = days.filter(d => { const h = cacheGet<number>('fx', ck(d)); if (h !== undefined) { out[d] = h; return false } return true })
  if (need.length) {
    const start = new Date(Date.parse(need[0]) - 7 * 864e5).toISOString().slice(0, 10)
    const end = need[need.length - 1]
    try {
      const r = await fetchJson<any>(`${FX}/${start}..${end}?from=USD&to=${to}`)
      const series = Object.entries<any>(r?.rates ?? {}).map(([d, v]) => [d, Number(v[to])] as const).sort()
      for (const d of need) {
        let rate: number | null = null
        for (const [sd, v] of series) { if (sd <= d) rate = v; else break }
        out[d] = rate
        if (rate != null && Date.now() - Date.parse(d) > 2 * 864e5) cacheSet('fx', ck(d), rate)
      }
    } catch { for (const d of need) out[d] = null }
  }
  return out
}
export const fxDay = day
