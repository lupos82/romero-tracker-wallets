import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CHAINS, type ChainId, type Family } from './chains'
import { isCurrency, setFormatLang, setRates, type Currency } from './format'
import { currentPrices, eurPerUsdNow, eurPerUsdOn, fxDay, histKey, historicalPrices, llamaId, MIN_CONFIDENCE, ratesOnDays, type Fx, type Price } from './prices'
import { cleanGroup, cleanTags, type TagValue } from './tags'
import { SOURCES, type Holding, type Move } from './providers'
import { load, loadLocal, save, saveLocal, wipeAll } from './storage'
import { readShared } from './share'

export type Lang = 'es' | 'en'
export type WalletKind = 'ledger' | 'trezor' | 'metamask' | 'trust' | 'phantom' | 'exchange' | 'other'
export const KIND_LABEL: Record<WalletKind, string> = { ledger: 'Ledger', trezor: 'Trezor', metamask: 'MetaMask', trust: 'Trust Wallet', phantom: 'Phantom', exchange: 'Exchange', other: 'Otra' }

export interface WalletAddress { address: string; family: Family; chains: ChainId[] }
/** notes: comentarios de los movimientos (clave = id del movimiento), p. ej. «Pago de factura 123». */
/** group: grupo opcional («Personal», «Empresa»…). tags: etiqueta de cada movimiento (clave = id del movimiento). */
export interface Wallet { id: string; name: string; kind: WalletKind; addresses: WalletAddress[]; createdAt: number; notes?: Record<string, string>; group?: string; tags?: Record<string, TagValue> }
/** holdings = null → nunca se ha podido consultar (no se muestra como saldo cero). */
export interface Snapshot { holdings: Holding[] | null; updatedAt: number | null; error: string | null }
export interface MoveSource { moves: Move[]; cursor: unknown | null; done: boolean; error: string | null; loadedAt: number | null; historyFrom?: number }
export interface HistValue { usd: number | null; eur: number | null }
export interface Toast { id: number; title: string; body?: string; kind?: 'ok' | 'info' | 'error' }
interface Settings { theme: 'dark' | 'light'; currency: Currency; lang: Lang; hideSmall: boolean; hideSpam: boolean; notice: boolean }

export const srcKey = (chain: ChainId, address: string) => `${chain}|${address}`
export const sourcesOf = (ws: Wallet[]) => ws.flatMap(w => w.addresses.flatMap(a => a.chains.map(c => ({ key: srcKey(c, a.address), chain: c, address: a.address, walletId: w.id }))))
export const assetKey = (chain: ChainId, contract: string | null) => `${chain}:${contract ?? 'native'}`

function cleanNotes(v: unknown): Record<string, string> | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
  const out: Record<string, string> = {}
  for (const [k, t] of Object.entries(v as Record<string, unknown>).slice(0, 2000)) if (typeof t === 'string' && t.trim() && k.length <= 200) out[k] = t.trim().slice(0, 200)
  return Object.keys(out).length ? out : undefined
}

export function parseHash() {
  const h = window.location.hash.replace(/^#/, '') || '/inicio'
  const [path, q] = h.split('?')
  return { path: path || '/inicio', params: new URLSearchParams(q || '') }
}

export const T = {
  es: { home: 'Inicio', wallets: 'Mis wallets', moves: 'Movimientos', export: 'Exportar', settings: 'Configuración', settingsShort: 'Ajustes', tutorial: 'Tutorial', add: 'Añadir wallet', refresh: 'Actualizar', total: 'Valor total' },
  en: { home: 'Home', wallets: 'My wallets', moves: 'Activity', export: 'Export', settings: 'Settings', settingsShort: 'Settings', tutorial: 'Tutorial', add: 'Add wallet', refresh: 'Refresh', total: 'Total value' },
}

const AUTO_REFRESH_MS = 10 * 60 * 1000
const COOLDOWN_S = 60
export const MAX_MOVES_PER_SOURCE = 3000

interface Ctx extends Settings {
  /** true = vista compartida de solo lectura (no se puede editar ni se guarda nada). */
  shared: boolean
  /** true = no se puede editar (vista compartida, o cuenta abierta sin conexión). */
  readonly: boolean
  /** false = el dispositivo no tiene conexión a internet. */
  online: boolean
  /** Momento de la visita anterior en este dispositivo: lo recibido después se marca como «Nuevo» (null = primera visita). */
  newSince: number | null
  markSeen: () => void
  setTheme: (t: 'dark' | 'light') => void; setCurrency: (c: Currency) => void; setLang: (l: Lang) => void
  setHideSmall: (b: boolean) => void; setHideSpam: (b: boolean) => void; setNotice: (b: boolean) => void
  t: typeof T.es; L: (es: string, en: string) => string
  route: { path: string; params: URLSearchParams }; go: (to: string) => void; setParam: (k: string, v: string | null) => void
  toasts: Toast[]; toast: (t: Omit<Toast, 'id'>) => void
  wallets: Wallet[]; snaps: Record<string, Snapshot>; msrc: Record<string, MoveSource>; prices: Record<string, Price>
  fx: Fx | null; hist: Record<string, HistValue>; lastRefresh: number | null
  /** Valor histórico de un movimiento en la moneda principal (con el cambio de su fecha). */
  histIn: (v: HistValue | undefined, ts: number) => number | null
  /** Unidades de la moneda principal por dólar en un día AAAA-MM-DD (null si aún no se conoce). */
  fxOnDay: (day: string) => number | null
  ensureFx: (days: string[]) => void
  busy: Set<string>; refreshing: boolean; cooldown: number; loadingMoves: boolean
  refresh: () => void; refreshWallet: (id: string) => Promise<void>
  addWallet: (name: string, kind: WalletKind, a: WalletAddress, group?: string) => Promise<string>
  addAddress: (walletId: string, a: WalletAddress) => Promise<void>
  setNote: (walletId: string, moveId: string, text: string) => void
  setTag: (walletId: string, moveId: string, tag: TagValue | null) => void
  setGroup: (walletId: string, group: string) => void
  renameWallet: (id: string, name: string) => void; removeWallet: (id: string) => void; removeAddress: (id: string, address: string) => void
  loadMoreMoves: (walletId?: string) => Promise<void>; loadAllMoves: (walletId?: string, onProgress?: (n: number) => void) => Promise<void>
  /** Carga movimientos antiguos hasta cubrir la fecha ts en todas las redes con historial (para reconstruir saldos). */
  loadMovesUntil: (ts: number, onProgress?: (n: number) => void) => Promise<void>
  priceOf: (chain: ChainId, contract: string | null) => number | null
  exportBackup: () => string; importBackup: (json: string) => number; wipe: () => void
}
const C = createContext<Ctx>(null!)
export const useApp = () => useContext(C)

const errText = (e: any) => (e?.message === 'rate_limited' ? 'rate_limited' : e?.message === 'network' ? 'network' : String(e?.message ?? 'error'))

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const x = items[i++]; await fn(x) } }))
}

export function AppProvider({ children }: { children: ReactNode }) {
  const init = parseHash()
  // Vista compartida de solo lectura: las wallets vienen en el enlace y no se guarda nada.
  const [shared] = useState<Wallet[] | null>(() => readShared(window.location.hash))
  // Cuenta abierta sin conexión: se ve la última copia guardada, sin poder editar.
  const readonly = !!shared || window.RTWAccount?.mode === 'cloud-offline'
  const [online, setOnline] = useState(() => navigator.onLine !== false)
  // Visita anterior: se lee al abrir y se guarda la de ahora para la próxima vez.
  const [newSince, setNewSince] = useState<number | null>(() => {
    if (shared) return null
    const prev = loadLocal<number | null>('seen', null)
    saveLocal('seen', Date.now())
    return typeof prev === 'number' ? prev : null
  })
  const markSeen = useCallback(() => { const t = Date.now(); setNewSince(t); if (!shared) saveLocal('seen', t) }, [shared])
  const saved = load<Partial<Settings>>('settings', {})
  const [settings, setSettings] = useState<Settings>({ theme: (init.params.get('theme') as 'light') || saved.theme || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), currency: isCurrency(saved.currency) ? saved.currency : 'EUR', lang: saved.lang ?? (navigator.language?.startsWith('es') ? 'es' : navigator.language ? 'en' : 'es'), hideSmall: saved.hideSmall ?? true, hideSpam: saved.hideSpam ?? true, notice: saved.notice ?? true })
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => setSettings(s => ({ ...s, [k]: v }))
  const [route, setRoute] = useState(init)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [wallets, setWallets] = useState<Wallet[]>(() => shared ?? load('wallets', []))
  const [snaps, setSnaps] = useState<Record<string, Snapshot>>(() => (shared ? {} : load('snaps', {})))
  const [msrc, setMsrc] = useState<Record<string, MoveSource>>(() => (shared ? {} : load('moves', {})))
  const [prices, setPrices] = useState<Record<string, Price>>(() => load('prices', {}))
  const [fx, setFx] = useState<Fx | null>(() => load('fx', null))
  const [hfx, setHfx] = useState<Record<string, number | null>>({})
  const [hist, setHist] = useState<Record<string, HistValue>>(() => (shared ? {} : load('histv', {})))
  const [lastRefresh, setLastRefresh] = useState<number | null>(() => (shared ? null : load('lastRefresh', null)))
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [refreshing, setRefreshing] = useState(false)
  const [loadingMoves, setLoadingMoves] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  setRates(fx ? { ...(fx.rates ?? {}), EUR: fx.rate } : null)
  setFormatLang(settings.lang)
  // Referencias para leer el estado más reciente dentro de procesos asíncronos.
  const R = useRef({ wallets, snaps, msrc, prices, fx, hist, hfx })
  R.current = { wallets, snaps, msrc, prices, fx, hist, hfx }

  useEffect(() => { if (!shared) save('settings', settings); setFormatLang(settings.lang); document.documentElement.lang = settings.lang }, [settings])
  useEffect(() => { document.documentElement.classList.toggle('dark', settings.theme === 'dark') }, [settings.theme])
  const persist = !readonly
  useEffect(() => { if (persist) save('wallets', wallets) }, [wallets]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (persist) save('snaps', snaps) }, [snaps]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (persist) save('moves', msrc) }, [msrc]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (persist) save('prices', prices) }, [prices]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (persist) save('fx', fx) }, [fx]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (persist) save('histv', hist) }, [hist]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (persist) save('lastRefresh', lastRefresh) }, [lastRefresh]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = () => setRoute(parseHash()); window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on) }, [])
  useEffect(() => { const on = () => setOnline(true), off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) } }, [])
  useEffect(() => { if (cooldown <= 0) return; const t = setTimeout(() => setCooldown(c => c - 1), 1000); return () => clearTimeout(t) }, [cooldown])

  const L = useCallback((es: string, en: string) => (settings.lang === 'es' ? es : en), [settings.lang])
  const go = useCallback((to: string) => { window.location.hash = to; document.getElementById('main')?.scrollTo({ top: 0 }) }, [])
  const setParam = useCallback((k: string, v: string | null) => { const { path, params } = parseHash(); if (v == null) params.delete(k); else params.set(k, v); const q = params.toString(); window.location.hash = path + (q ? '?' + q : '') }, [])
  const toast = useCallback((t: Omit<Toast, 'id'>) => { const id = Date.now() + Math.random(); setToasts(x => [...x, { ...t, id }]); setTimeout(() => setToasts(x => x.filter(y => y.id !== id)), 5000) }, [])
  const mark = (keys: string[], on: boolean) => setBusy(b => { const n = new Set(b); keys.forEach(k => (on ? n.add(k) : n.delete(k))); return n })

  // ---------- Precios ----------
  const updatePrices = useCallback(async (extra: { chain: ChainId; contract: string | null }[] = []) => {
    const ids = new Set<string>()
    Object.entries(R.current.snaps).forEach(([k, s]) => { const chain = k.split('|')[0] as ChainId; s.holdings?.forEach(h => ids.add(llamaId(chain, h.contract))) })
    extra.forEach(x => ids.add(llamaId(x.chain, x.contract)))
    if (!ids.size) return
    try { const p = await currentPrices([...ids]); setPrices(old => ({ ...old, ...p })); R.current.prices = { ...R.current.prices, ...p } } catch { /* se mantienen los últimos precios */ }
  }, [])
  const priceOf = useCallback((chain: ChainId, contract: string | null) => { const p = prices[llamaId(chain, contract)]; return p && p.confidence >= MIN_CONFIDENCE && Number.isFinite(p.usd) ? p.usd : null }, [prices])

  const updateHist = useCallback(async () => {
    const all = Object.values(R.current.msrc).flatMap(s => s.moves)
    const todo = all.filter(m => !R.current.hist[m.id] || (R.current.hist[m.id].usd == null && Date.now() - m.ts < 3 * 864e5))
    if (!todo.length) return
    const unknown = todo.filter(m => !R.current.prices[llamaId(m.chain, m.contract)])
    if (unknown.length) await updatePrices(unknown.map(m => ({ chain: m.chain, contract: m.contract })))
    const priced = todo.filter(m => { const p = R.current.prices[llamaId(m.chain, m.contract)]; return p && p.confidence >= MIN_CONFIDENCE })
    const hp = await historicalPrices(priced.map(m => ({ id: llamaId(m.chain, m.contract), ts: m.ts })))
    const fxs = await eurPerUsdOn(priced.map(m => m.ts))
    const out: Record<string, HistValue> = {}
    for (const m of todo) {
      const p = hp[histKey(llamaId(m.chain, m.contract), m.ts)]
      if (p == null) { out[m.id] = { usd: null, eur: null }; continue }
      const usd = p * Number(m.amount); const r = fxs[fxDay(m.ts)]
      out[m.id] = { usd, eur: r != null ? usd * r : null }
    }
    setHist(h => ({ ...h, ...out })); R.current.hist = { ...R.current.hist, ...out }
  }, [updatePrices])

  // ---------- Saldos y movimientos ----------
  const fetchBalances = useCallback(async (list: { key: string; chain: ChainId; address: string }[]) => {
    mark(list.map(x => x.key), true)
    let ok = 0, fail = 0
    await pool(list, 4, async ({ key, chain, address }) => {
      try {
        const holdings = await SOURCES[chain].balances(address)
        ok++
        { const n = { ...R.current.snaps, [key]: { holdings, updatedAt: Date.now(), error: null } }; R.current.snaps = n; setSnaps(n) }
      } catch (e) {
        fail++
        { const prev = R.current.snaps[key]; const n = { ...R.current.snaps, [key]: { holdings: prev?.holdings ?? null, updatedAt: prev?.updatedAt ?? null, error: errText(e) } }; R.current.snaps = n; setSnaps(n) }
      } finally { mark([key], false) }
    })
    return { ok, fail }
  }, [])

  const mergeMoves = (key: string, moves: Move[], cursor: unknown | null, first: boolean, historyFrom?: number) => {
    {
      const s = R.current.msrc
      const prev = s[key]
      const map = new Map((prev?.moves ?? []).map(m => [m.id, m]))
      moves.forEach(m => map.set(m.id, m))
      const merged = [...map.values()].sort((a, b) => b.ts - a.ts).slice(0, MAX_MOVES_PER_SOURCE)
      // En la primera página se conserva el cursor de páginas antiguas ya cargadas.
      const keepCursor = first && prev?.loadedAt
      const next: MoveSource = { moves: merged, cursor: keepCursor ? prev.cursor : cursor, done: keepCursor ? prev.done : cursor == null, error: null, loadedAt: Date.now(), historyFrom: historyFrom ?? prev?.historyFrom }
      const n = { ...s, [key]: next }; R.current.msrc = n; setMsrc(n)
    }
  }
  const fetchFirstMoves = useCallback(async (list: { key: string; chain: ChainId; address: string }[]) => {
    const hl = list.filter(x => CHAINS[x.chain].history && SOURCES[x.chain].moves)
    await pool(hl, 3, async ({ key, chain, address }) => {
      try { const p = await SOURCES[chain].moves!(address, null); mergeMoves(key, p.moves, p.cursor, true, p.historyFrom) }
      catch (e) { const s = R.current.msrc; const prev = s[key]; const n = { ...s, [key]: { moves: prev?.moves ?? [], cursor: prev?.cursor ?? null, done: prev?.done ?? false, error: errText(e), loadedAt: prev?.loadedAt ?? null, historyFrom: prev?.historyFrom } }; R.current.msrc = n; setMsrc(n) }
    })
  }, [])

  const syncList = useCallback(async (list: { key: string; chain: ChainId; address: string }[]) => {
    try { const f = await eurPerUsdNow(); setFx(f); R.current.fx = f } catch { /* se mantiene el último tipo de cambio */ }
    const res = await fetchBalances(list)
    await updatePrices()
    await fetchFirstMoves(list)
    await updateHist()
    setLastRefresh(Date.now())
    return res
  }, [fetchBalances, updatePrices, fetchFirstMoves, updateHist])

  const runRefresh = useCallback(async (manual: boolean) => {
    const list = sourcesOf(R.current.wallets)
    if (!list.length) return
    if (navigator.onLine === false) {
      if (manual) toast({ title: settings.lang === 'es' ? 'Sin conexión' : 'You are offline', body: settings.lang === 'es' ? 'Ves los últimos datos guardados. Se actualizarán cuando vuelvas a tener internet.' : 'You are seeing the last saved data. It will update when you are back online.', kind: 'info' })
      return
    }
    setRefreshing(true)
    try {
      const { ok, fail } = await syncList(list)
      setLastRefresh(Date.now())
      if (manual || fail) toast(fail ? { title: settings.lang === 'es' ? 'Actualización incompleta' : 'Partial update', body: settings.lang === 'es' ? `${ok} consultas correctas, ${fail} sin respuesta. Donde ha fallado, mostramos los últimos datos guardados.` : `${ok} queries OK, ${fail} without response. Where it failed we show the last saved data.`, kind: 'error' } : { title: settings.lang === 'es' ? 'Saldos actualizados' : 'Balances updated', kind: 'ok' })
    } finally { setRefreshing(false) }
  }, [syncList, toast, settings.lang])

  const refresh = useCallback(() => { if (cooldown > 0 || refreshing) return; if (navigator.onLine !== false) setCooldown(COOLDOWN_S); runRefresh(true) }, [cooldown, refreshing, runRefresh])
  // Al recuperar la conexión, se actualiza si los datos son antiguos.
  useEffect(() => { if (online && R.current.wallets.length && (!lastRefresh || Date.now() - lastRefresh > AUTO_REFRESH_MS) && !refreshing) runRefresh(false) }, [online]) // eslint-disable-line react-hooks/exhaustive-deps
  // Al abrir la aplicación: solo se consulta si los datos tienen más de 10 minutos.
  useEffect(() => { if (wallets.length && (!lastRefresh || Date.now() - lastRefresh > AUTO_REFRESH_MS)) runRefresh(false) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const refreshWallet = useCallback(async (id: string) => { await syncList(sourcesOf(R.current.wallets.filter(w => w.id === id))) }, [syncList])

  const addWallet = useCallback(async (name: string, kind: WalletKind, a: WalletAddress, group?: string) => {
    if (readonly) return ''
    const g = cleanGroup(group)
    const w: Wallet = { id: Math.random().toString(36).slice(2, 10), name: name.trim(), kind, addresses: [a], createdAt: Date.now(), ...(g ? { group: g } : {}) }
    const n = [...R.current.wallets, w]; R.current.wallets = n; setWallets(n)
    await syncList(sourcesOf([w]))
    return w.id
  }, [syncList])
  const addAddress = useCallback(async (walletId: string, a: WalletAddress) => {
    if (readonly) return
    const n = R.current.wallets.map(w => (w.id === walletId ? { ...w, addresses: [...w.addresses, a] } : w)); R.current.wallets = n; setWallets(n)
    await syncList(a.chains.map(c => ({ key: srcKey(c, a.address), chain: c, address: a.address })))
  }, [syncList])
  const renameWallet = useCallback((id: string, name: string) => { if (readonly) return; const n = R.current.wallets.map(w => (w.id === id ? { ...w, name: name.trim() || w.name } : w)); R.current.wallets = n; setWallets(n) }, [])
  const setNote = useCallback((walletId: string, moveId: string, text: string) => {
    if (readonly) return
    const t = text.trim().slice(0, 200)
    const n = R.current.wallets.map(w => {
      if (w.id !== walletId) return w
      const notes = { ...(w.notes ?? {}) }
      if (t) notes[moveId] = t; else delete notes[moveId]
      return { ...w, notes }
    })
    R.current.wallets = n; setWallets(n)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const setTag = useCallback((walletId: string, moveId: string, tag: TagValue | null) => {
    if (readonly) return
    const n = R.current.wallets.map(w => {
      if (w.id !== walletId) return w
      const tags = { ...(w.tags ?? {}) }
      if (tag) tags[moveId] = tag; else delete tags[moveId]
      return { ...w, tags }
    })
    R.current.wallets = n; setWallets(n)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const setGroup = useCallback((id: string, group: string) => {
    if (readonly) return
    const g = cleanGroup(group)
    const n = R.current.wallets.map(w => { if (w.id !== id) return w; const { group: _old, ...rest } = w; return g ? { ...rest, group: g } : rest })
    R.current.wallets = n; setWallets(n)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const removeWallet = useCallback((id: string) => { if (readonly) return; const n = R.current.wallets.filter(w => w.id !== id); R.current.wallets = n; setWallets(n) }, [])
  const removeAddress = useCallback((id: string, address: string) => { if (readonly) return; const n = R.current.wallets.map(w => (w.id === id ? { ...w, addresses: w.addresses.filter(a => a.address !== address) } : w)).filter(w => w.addresses.length); R.current.wallets = n; setWallets(n) }, [])

  const loadPage = useCallback(async (walletId?: string) => {
    const list = sourcesOf(R.current.wallets.filter(w => !walletId || w.id === walletId)).filter(x => CHAINS[x.chain].history)
    let more = 0
    await pool(list, 3, async ({ key, chain, address }) => {
      const s = R.current.msrc[key]
      if (!s?.loadedAt) { try { const p = await SOURCES[chain].moves!(address, null); mergeMoves(key, p.moves, p.cursor, true, p.historyFrom); if (p.cursor) more++ } catch { /* se reintenta luego */ } return }
      if (s.done || s.cursor == null) return
      try { const p = await SOURCES[chain].moves!(address, s.cursor); mergeMoves(key, p.moves, p.cursor, false); if (p.cursor) more++ }
      catch (e) { const n = { ...R.current.msrc, [key]: { ...R.current.msrc[key], error: errText(e) } }; R.current.msrc = n; setMsrc(n) }
    })
    return more
  }, [])
  const loadMoreMoves = useCallback(async (walletId?: string) => { setLoadingMoves(true); try { await loadPage(walletId); await updateHist() } finally { setLoadingMoves(false) } }, [loadPage, updateHist])
  const loadAllMoves = useCallback(async (walletId?: string, onProgress?: (n: number) => void) => {
    setLoadingMoves(true)
    try { for (let i = 0; i < 40; i++) { onProgress?.(i + 1); if (!(await loadPage(walletId))) break } await updateHist() } finally { setLoadingMoves(false) }
  }, [loadPage, updateHist])

  const loadMovesUntil = useCallback(async (ts: number, onProgress?: (n: number) => void) => {
    const pending = () => sourcesOf(R.current.wallets).filter(x => CHAINS[x.chain].history && SOURCES[x.chain].moves).filter(x => {
      const m = R.current.msrc[x.key]
      if (!m?.loadedAt) return true
      if (m.done || m.cursor == null) return false
      const oldest = m.moves.length ? Math.min(...m.moves.map(mv => mv.ts)) : Infinity
      return oldest > ts && m.moves.length < MAX_MOVES_PER_SOURCE
    })
    setLoadingMoves(true)
    try { for (let i = 0; i < 60 && pending().length; i++) { onProgress?.(i + 1); if (!(await loadPage())) break } }
    finally { setLoadingMoves(false) }
  }, [loadPage])
  const exportBackup = useCallback(() => JSON.stringify({ app: 'romero-tracker-wallets', version: 1, exportedAt: new Date().toISOString(), wallets: R.current.wallets, settings }, null, 2), [settings])
  const importBackup = useCallback((json: string) => {
    if (readonly) return 0
    const d = JSON.parse(json)
    if (d?.app !== 'romero-tracker-wallets' || !Array.isArray(d.wallets)) throw new Error('invalid')
    const valid: Wallet[] = d.wallets.filter((w: any) => w && typeof w.name === 'string' && Array.isArray(w.addresses)).map((w: any) => ({ id: String(w.id || Math.random().toString(36).slice(2, 10)), name: String(w.name).slice(0, 60), kind: (w.kind in KIND_LABEL ? w.kind : 'other') as WalletKind, createdAt: Number(w.createdAt) || Date.now(), notes: cleanNotes(w.notes), tags: cleanTags(w.tags), group: cleanGroup(w.group), addresses: w.addresses.filter((a: any) => typeof a.address === 'string' && Array.isArray(a.chains)).map((a: any) => ({ address: a.address, family: a.family, chains: a.chains.filter((c: string) => c in CHAINS) })) }))
    const existing = new Set(R.current.wallets.flatMap(w => w.addresses.map(a => a.address.toLowerCase())))
    const fresh = valid.map(w => ({ ...w, addresses: w.addresses.filter(a => !existing.has(a.address.toLowerCase())) })).filter(w => w.addresses.length)
    const ids = new Set(R.current.wallets.map(w => w.id))
    const n = [...R.current.wallets, ...fresh.map(w => (ids.has(w.id) ? { ...w, id: Math.random().toString(36).slice(2, 10) } : w))]
    R.current.wallets = n; setWallets(n)
    if (fresh.length) syncList(sourcesOf(fresh))
    return fresh.length
  }, [syncList])
  // ---------- Valores históricos en otras monedas ----------
  const cur = settings.currency
  const fxOnDay = useCallback((day: string) => (cur === 'USD' ? 1 : cur === 'EUR' ? null : hfx[`${cur}|${day}`] ?? null), [cur, hfx])
  const histIn = useCallback((v: HistValue | undefined, ts: number) => {
    if (!v) return null
    if (cur === 'USD') return v.usd
    if (cur === 'EUR') return v.eur
    const r = hfx[`${cur}|${fxDay(ts)}`]
    return v.usd != null && r != null ? v.usd * r : null
  }, [cur, hfx])
  const fxBusy = useRef(new Set<string>())
  const ensureFx = useCallback((days: string[]) => {
    if (cur === 'USD' || cur === 'EUR' || navigator.onLine === false) return
    const need = [...new Set(days)].filter(d => !(`${cur}|${d}` in R.current.hfx) && !fxBusy.current.has(`${cur}|${d}`))
    if (!need.length) return
    need.forEach(d => fxBusy.current.add(`${cur}|${d}`))
    ratesOnDays(need, cur).then(r => {
      const add: Record<string, number | null> = {}
      for (const d of need) add[`${cur}|${d}`] = r[d] ?? null
      setHfx(h => ({ ...h, ...add }))
    }).finally(() => need.forEach(d => fxBusy.current.delete(`${cur}|${d}`)))
  }, [cur])
  // Al elegir una moneda cuyo cambio aún no tenemos, se descarga (sin esperar a la próxima actualización).
  useEffect(() => { if (cur !== 'USD' && !(cur === 'EUR' ? fx?.rate : fx?.rates?.[cur]) && navigator.onLine !== false) eurPerUsdNow().then(f => { setFx(f); R.current.fx = f }).catch(() => {}) }, [cur]) // eslint-disable-line react-hooks/exhaustive-deps
  // Pide los tipos de cambio de las fechas de los movimientos que tienen valor histórico.
  useEffect(() => { if (cur !== 'USD' && cur !== 'EUR') ensureFx(Object.values(msrc).flatMap(s => s.moves).filter(m => hist[m.id]?.usd != null).map(m => fxDay(m.ts))) }, [cur, hist, msrc, ensureFx])

  const wipe = useCallback(() => { if (readonly) return; wipeAll(); setWallets([]); setSnaps({}); setMsrc({}); setHist({}); setLastRefresh(null) }, [])

  const v = useMemo<Ctx>(() => ({
    ...settings, shared: !!shared, readonly, online, newSince, markSeen, histIn, fxOnDay, ensureFx, setTag, setGroup, setTheme: set('theme'), setCurrency: set('currency'), setLang: set('lang'), setHideSmall: set('hideSmall'), setHideSpam: set('hideSpam'), setNotice: set('notice'),
    t: T[settings.lang], L, route, go, setParam, toasts, toast,
    wallets, snaps, msrc, prices, fx, hist, lastRefresh, busy, refreshing, cooldown, loadingMoves,
    refresh, refreshWallet, addWallet, addAddress, setNote, renameWallet, removeWallet, removeAddress, loadMoreMoves, loadAllMoves, loadMovesUntil, priceOf, exportBackup, importBackup, wipe,
  }), [settings, online, newSince, markSeen, histIn, fxOnDay, ensureFx, setTag, setGroup, L, route, go, setParam, toasts, toast, wallets, snaps, msrc, prices, fx, hist, lastRefresh, busy, refreshing, cooldown, loadingMoves, refresh, refreshWallet, addWallet, addAddress, setNote, renameWallet, removeWallet, removeAddress, loadMoreMoves, loadAllMoves, loadMovesUntil, priceOf, exportBackup, importBackup, wipe]) // eslint-disable-line react-hooks/exhaustive-deps
  return <C.Provider value={v}>{children}</C.Provider>
}
