import { ArrowLeftRight, CircleCheck, Download, Home, Info, Moon, Plus, RefreshCw, Settings, Sun, Wallet, WifiOff, XCircle, GraduationCap, HelpCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { useApp } from '../lib/store'
import { Logo } from './brand'
import { Button, cn, Select } from './ui'
import { ago, CURRENCIES, CUR_INFO, type Currency } from '../lib/format'

export const NAV = [
  { to: '/inicio', key: 'home' as const, icon: Home },
  { to: '/wallets', key: 'wallets' as const, icon: Wallet },
  { to: '/movimientos', key: 'moves' as const, icon: ArrowLeftRight },
  { to: '/exportar', key: 'export' as const, icon: Download },
  { to: '/tutorial', key: 'tutorial' as const, icon: GraduationCap },
  { to: '/configuracion', key: 'settings' as const, icon: Settings },
]

const navFor = (shared: boolean) => (shared ? NAV.filter(n => n.key !== 'settings') : NAV)
/** En el móvil la barra inferior no lleva el tutorial (se abre con el botón «?» de arriba). */
const bottomFor = (shared: boolean) => navFor(shared).filter(n => n.key !== 'tutorial')

function Sidebar() {
  const { route, go, t, L, shared, readonly } = useApp()
  return (
    <aside className="hidden w-[248px] shrink-0 flex-col border-r border-line bg-sidebar lg:flex">
      <div className="px-5 pb-4 pt-5"><Logo /></div>
      {!readonly && <div className="px-4"><Button variant="primary" size="lg" className="h-12 w-full rounded-xl text-[15px]" onClick={() => go('/wallets?modal=add')}><Plus className="h-5 w-5" />{t.add}</Button></div>}
      <nav className="mt-5 flex-1 space-y-1 px-3">
        {navFor(shared).map(n => {
          const active = route.path.startsWith(n.to)
          const Icon = n.icon
          return (
            <button key={n.to} onClick={() => go(n.to)} className={cn('focus-ring flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] font-medium transition-colors', active ? 'bg-primary/10 text-primary' : 'text-muted hover:bg-raised hover:text-fg')}>
              <Icon className="h-5 w-5" />{t[n.key]}
            </button>
          )
        })}
      </nav>
      <div className="m-4 rounded-xl bg-raised/70 p-3.5 text-[12px] leading-snug text-muted">{L('Solo consulta. Nunca pedimos claves, frases semilla ni firmas.', 'Read-only. We never ask for keys, seed phrases or signatures.')}</div>
    </aside>
  )
}

/** Selector de moneda principal (todas las del BCE). */
export function CurrencySelect({ value, onChange, compact }: { value: Currency; onChange: (c: Currency) => void; compact?: boolean }) {
  const { L } = useApp()
  return (
    <Select aria-label={L('Moneda principal', 'Main currency')} title={L('Moneda principal', 'Main currency')} className={compact ? 'w-[96px]' : 'w-full sm:w-[260px]'} value={value} onChange={e => onChange(e.target.value as Currency)}>
      {CURRENCIES.map(c => <option key={c} value={c}>{compact ? `${CUR_INFO[c].sym.trim()} ${c}`.replace(/^(\w+) \1$/, '$1') : `${c} · ${L(CUR_INFO[c].es, CUR_INFO[c].en)}`}</option>)}
    </Select>
  )
}

function Topbar() {
  const { theme, setTheme, currency, setCurrency, lang, setLang, refresh, refreshing, cooldown, t, L, wallets, go } = useApp()
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-bg/85 px-4 backdrop-blur-md md:px-8">
      <div className="lg:hidden"><Logo compact /></div>
      <div className="ml-auto flex items-center gap-2">
        <CurrencySelect value={currency} onChange={setCurrency} compact />
        <Button variant="outline" size="md" className="h-9 rounded-lg" onClick={refresh} disabled={refreshing || cooldown > 0 || !wallets.length} title={cooldown > 0 ? L(`Podrás actualizar de nuevo en ${cooldown} s`, `You can refresh again in ${cooldown} s`) : L('Actualizar saldos', 'Refresh balances')}>
          <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} /><span className="hidden sm:inline">{refreshing ? L('Actualizando…', 'Refreshing…') : cooldown > 0 ? `${t.refresh} (${cooldown} s)` : t.refresh}</span>
        </Button>
        <Button variant="ghost" size="icon" className="hidden h-9 w-9 sm:inline-flex" onClick={() => setLang(lang === 'es' ? 'en' : 'es')} title={L('Idioma', 'Language')}><span className="text-[12px] font-semibold">{lang.toUpperCase()}</span></Button>
        <Button variant="ghost" size="icon" className="h-9 w-9 lg:hidden" onClick={() => go('/tutorial')} aria-label={t.tutorial} title={t.tutorial}><HelpCircle className="h-[18px] w-[18px]" /></Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={L('Cambiar tema', 'Toggle theme')}>{theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}</Button>
      </div>
    </header>
  )
}

function BottomNav() {
  const { route, go, t, shared } = useApp()
  return (
    <nav className={cn('fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden', shared ? 'grid-cols-4' : 'grid-cols-5')}>
      {bottomFor(shared).map(n => {
        const active = route.path.startsWith(n.to); const Icon = n.icon
        return <button key={n.to} onClick={() => go(n.to)} className={cn('flex min-w-0 flex-col items-center gap-1 px-0.5 pb-2 pt-2.5 text-[10.5px] font-medium', active ? 'text-primary' : 'text-muted')}><Icon className="h-[22px] w-[22px]" /><span className="w-full truncate text-center">{n.key === 'settings' ? t.settingsShort : t[n.key]}</span></button>
      })}
    </nav>
  )
}

function Toasts() {
  const { toasts } = useApp()
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[70] flex w-[360px] max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-2 lg:bottom-6 lg:left-auto lg:right-6 lg:translate-x-0">
      {toasts.map(t => (
        <div key={t.id} className="pointer-events-auto flex animate-pop-in gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-pop">
          <span className={cn('mt-0.5', t.kind === 'error' ? 'text-out' : t.kind === 'info' ? 'text-primary' : 'text-in')}>{t.kind === 'error' ? <XCircle className="h-5 w-5" /> : t.kind === 'info' ? <Info className="h-5 w-5" /> : <CircleCheck className="h-5 w-5" />}</span>
          <div className="min-w-0 flex-1"><div className="text-[14px] font-medium">{t.title}</div>{t.body && <div className="text-[12.5px] text-muted">{t.body}</div>}</div>
        </div>
      ))}
    </div>
  )
}

/** Aviso cuando no hay internet: se ven los últimos datos guardados. */
function OfflineBanner() {
  const { online, readonly, shared, lastRefresh, L } = useApp()
  const cloudOffline = readonly && !shared
  if (online && !cloudOffline) return null
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-raised px-4 py-2 text-center text-[13px]">
      <WifiOff className="h-4 w-4 shrink-0 text-pending" />
      <span><b>{L('Sin conexión.', 'Offline.')}</b> {lastRefresh ? L(`Ves los últimos datos guardados (${ago(lastRefresh)}).`, `You are seeing the last saved data (${ago(lastRefresh)}).`) : L('Ves los últimos datos guardados.', 'You are seeing the last saved data.')} {cloudOffline ? L('Tu cuenta está en modo lectura hasta que vuelvas a tener internet.', 'Your account is read-only until you are back online.') : L('Se actualizarán solos al volver internet.', 'They will update when you are back online.')}</span>
    </div>
  )
}

function SharedBanner() {
  const { shared, L } = useApp()
  if (!shared) return null
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-pending/15 px-4 py-2 text-center text-[13px]">
      <span><b>{L('Vista compartida de solo lectura.', 'Shared read-only view.')}</b> {L('No se guarda nada en este dispositivo ni en tu cuenta.', 'Nothing is saved on this device or in your account.')}</span>
      <button className="font-semibold text-primary" onClick={() => { window.location.hash = '#/inicio'; window.location.reload() }}>{L('Salir y ver mis wallets', 'Exit and see my wallets')}</button>
    </div>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <SharedBanner />
      <OfflineBanner />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <main id="main" className="min-w-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 md:px-8 lg:pb-12">{children}</div>
          </main>
        </div>
      </div>
      <BottomNav />
      <Toasts />
    </div>
  )
}
