export type Currency = 'EUR' | 'USD'

let lang: 'es' | 'en' = 'es'
let eurRate: number | null = null
export const setFormatLang = (l: 'es' | 'en') => { lang = l }
/** Euros por cada dólar (tipo del BCE). Lo fija la aplicación al cargar el tipo de cambio. */
export const setEurRate = (r: number | null) => { eurRate = r }
const loc = () => (lang === 'es' ? 'es-ES' : 'en-US')

const cache = new Map<string, Intl.NumberFormat>()
const get = (min: number, max: number) => {
  const k = loc() + min + ':' + max
  if (!cache.has(k)) cache.set(k, new Intl.NumberFormat(loc(), { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions))
  return cache.get(k)!
}

export const conv = (usd: number, cur: Currency) => (cur === 'EUR' ? (eurRate == null ? NaN : usd * eurRate) : usd)
export const sym = (cur: Currency) => (cur === 'EUR' ? '€' : '$')

type Opts = { compact?: boolean; dp?: number; sign?: boolean }
/** Importe ya expresado en la moneda indicada (sin conversión). */
export function fiat(v: number | null | undefined, cur: Currency, opts: Opts = {}) {
  if (v == null || Number.isNaN(v)) return '—'
  const s = opts.sign ? (v > 0 ? '+' : v < 0 ? '−' : '') : v < 0 ? '−' : ''
  const a = Math.abs(v)
  const k = lang === 'es' ? ' k' : 'K', M = lang === 'es' ? ' M' : 'M', B = lang === 'es' ? ' mil M' : 'B'
  if (opts.compact) {
    const d = opts.dp ?? 2
    if (a >= 1e9) return `${s}${sym(cur)}${get(d, d).format(a / 1e9)}${B}`
    if (a >= 1e6) return `${s}${sym(cur)}${get(d, d).format(a / 1e6)}${M}`
    if (a >= 1e4) return `${s}${sym(cur)}${get(Math.min(d, 1), Math.min(d, 1)).format(a / 1e3)}${k}`
    if (opts.dp == null) return `${s}${sym(cur)}${get(0, 0).format(a)}`
  }
  const dp = opts.dp ?? (a < 1 ? 4 : a < 100 ? 2 : 0)
  return `${s}${sym(cur)}${get(dp, dp).format(a)}`
}
/** Importe en dólares convertido a la moneda indicada con el tipo de cambio actual. */
export const money = (usd: number | null | undefined, cur: Currency, opts: Opts = {}) => (usd == null ? '—' : fiat(conv(usd, cur), cur, opts))

/** Cantidad de criptoactivo para mostrar (las exportaciones usan la cifra exacta). */
export function amount(n: number, maxDp?: number) {
  const a = Math.abs(n)
  const dp = maxDp ?? (a === 0 ? 0 : a < 0.001 ? 8 : a < 1 ? 6 : a < 100 ? 4 : 2)
  return get(0, dp).format(n)
}
export const pct = (n: number, dp = 1) => `${get(dp, dp).format(n)} %`
export const short = (s: string, a = 6, b = 4) => (s.length <= a + b + 1 ? s : `${s.slice(0, a)}…${s.slice(-b)}`)

export function ago(ts: number, now = Date.now()) {
  const m = Math.round((now - ts) / 60000)
  const es = lang === 'es'
  if (m < 1) return es ? 'ahora mismo' : 'just now'
  if (m < 60) return es ? `hace ${m} min` : `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return es ? `hace ${h} h` : `${h} h ago`
  const d = Math.round(h / 24)
  if (d < 31) return es ? `hace ${d} d` : `${d} d ago`
  return dshort(ts, true)
}
const TZ = 'Europe/Madrid'
export function dt(ts: number) {
  return new Intl.DateTimeFormat(loc(), { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(ts)
}
export function dshort(ts: number, year = false) {
  return new Intl.DateTimeFormat(loc(), { timeZone: TZ, day: '2-digit', month: 'short', ...(year ? { year: 'numeric' } : {}) }).format(ts)
}
export function hm(ts: number) { return new Intl.DateTimeFormat(loc(), { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(ts) }
export function dayLong(ts: number) { return new Intl.DateTimeFormat(loc(), { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }).format(ts) }
/** Fecha AAAA-MM-DD en hora de Madrid (para filtros y exportaciones). */
export function ymd(ts: number) { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ts) }
