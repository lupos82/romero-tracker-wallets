/**
 * Almacenamiento: en modo invitado, el navegador (localStorage); con cuenta, lo gestiona
 * public/account-sync.js (solo sincroniza la lista de wallets y las preferencias).
 */
const P = 'rtw:'

export function load<T>(key: string, fallback: T): T {
  try { const v = window.RTWAccount ? window.RTWAccount.getItem(key) : localStorage.getItem(P + key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
export function save(key: string, value: unknown) {
  try { const v = JSON.stringify(value); if (window.RTWAccount) window.RTWAccount.setItem(key, v); else localStorage.setItem(P + key, v) } catch { /* almacenamiento lleno o bloqueado: se sigue funcionando en memoria */ }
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

/**
 * Datos solo de este dispositivo, separados por cuenta (no se sincronizan):
 * se usan para el historial diario del patrimonio.
 */
const scopeKey = (key: string) => `${P}local:${window.RTWAccount?.uid ?? 'guest'}:${key}`
export function loadLocal<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(scopeKey(key)); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
export function saveLocal(key: string, value: unknown) {
  try { localStorage.setItem(scopeKey(key), JSON.stringify(value)) } catch { /* nada */ }
}
