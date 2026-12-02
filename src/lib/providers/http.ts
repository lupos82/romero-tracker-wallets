/** Peticiones HTTP con tiempo máximo, un reintento y ritmo mínimo por servicio (para respetar los límites gratuitos). */
const MIN_GAP: Record<string, number> = { 'api.routescan.io': 650, 'api.trongrid.io': 1100, 'lite-api.jup.ag': 350, 'solana-rpc.publicnode.com': 250 }
const lastCall = new Map<string, Promise<void>>()

async function pace(host: string) {
  const gap = MIN_GAP[host] ?? 120
  const prev = lastCall.get(host) ?? Promise.resolve()
  let release!: () => void
  const mine = new Promise<void>(r => (release = r))
  lastCall.set(host, prev.then(() => mine))
  await prev
  setTimeout(release, gap)
}

export class ProviderError extends Error {
  constructor(message: string, public status?: number, public host?: string) { super(message) }
}

export async function fetchJson<T = any>(url: string, init?: RequestInit & { timeoutMs?: number }, attempt = 0): Promise<T> {
  const host = new URL(url).host
  await pace(host)
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), init?.timeoutMs ?? 20000)
  try {
    const r = await fetch(url, { ...init, signal: ac.signal })
    if ((r.status === 429 || r.status >= 500) && attempt < 3) {
      await new Promise(res => setTimeout(res, (r.status === 429 ? 2000 : 1200) * (attempt + 1)))
      return fetchJson<T>(url, init, attempt + 1)
    }
    if (r.status === 404) throw new ProviderError('not_found', 404, host)
    if (!r.ok) throw new ProviderError(r.status === 429 ? 'rate_limited' : `http_${r.status}`, r.status, host)
    return (await r.json()) as T
  } catch (e) {
    if (e instanceof ProviderError) throw e
    if (attempt < 1) { await new Promise(res => setTimeout(res, 800)); return fetchJson<T>(url, init, attempt + 1) }
    throw new ProviderError('network', undefined, host)
  } finally { clearTimeout(timer) }
}

export const postJson = <T = any>(url: string, body: unknown) => fetchJson<T>(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

/** Convierte una cantidad entera en unidades mínimas a texto decimal exacto (sin pérdida de precisión). */
export function fromRaw(raw: string | number | bigint, decimals: number): string {
  let v: bigint
  try { v = BigInt(typeof raw === 'number' ? Math.round(raw).toString() : String(raw).split('.')[0]) } catch { return '0' }
  const neg = v < 0n; if (neg) v = -v
  const s = v.toString().padStart(decimals + 1, '0')
  const int = s.slice(0, s.length - decimals) || '0'
  const frac = decimals ? s.slice(s.length - decimals).replace(/0+$/, '') : ''
  return (neg ? '-' : '') + int + (frac ? '.' + frac : '')
}
export const isZero = (dec: string) => !/[1-9]/.test(dec)
