/**
 * Almacenamiento local en modo invitado; memoria aislada y sincronización opcional de
 * wallets/preferencias con Firebase en modo cuenta.
 */
const P = 'rtw:'

export function load<T>(key: string, fallback: T): T {
  try { const v = window.RTWAccount ? window.RTWAccount.getItem(key) : localStorage.getItem(P + key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
export function save(key: string, value: unknown) {
  try { const data = JSON.stringify(value); if (window.RTWAccount) window.RTWAccount.setItem(key, data); else localStorage.setItem(P + key, data) } catch { /* almacenamiento lleno o bloqueado: se sigue funcionando en memoria */ }
}
export function wipeAll() {
  try { if (window.RTWAccount) window.RTWAccount.clear(); else Object.keys(localStorage).filter(k => k.startsWith(P)).forEach(k => localStorage.removeItem(k)) } catch { /* nada */ }
}

/** Caché persistente por espacio de nombres (metadatos de tokens, precios históricos, tipos de cambio). */
const caches = new Map<string, Record<string, unknown>>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
function ns(name: string) {
  if (!caches.has(name)) caches.set(name, load<Record<string, unknown>>('c:' + name, {}))
  return caches.get(name)!
}
export function cacheGet<T>(name: string, key: string): T | undefined { return ns(name)[key] as T | undefined }
export function cacheSet(name: string, key: string, value: unknown) {
  ns(name)[key] = value
  clearTimeout(timers.get(name))
  timers.set(name, setTimeout(() => save('c:' + name, ns(name)), 400))
}
