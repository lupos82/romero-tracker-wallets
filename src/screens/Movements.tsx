import { Search, Download, ExternalLink, Info, Loader2, RotateCcw, SlidersHorizontal, Tag } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ALL_CHAINS, CHAINS, type ChainId } from '../lib/chains'
import { dayLong, dt, fiat, money, ymd } from '../lib/format'
import { TAG_INFO, TAGS } from '../lib/tags'
import { useAssetInfo, useMoves, useMoveSourcesInfo, useMoveVisible, type WMove } from '../lib/portfolio'
import { useApp } from '../lib/store'
import { Addr, ChainPill, CoinLogo, DirBadge, ExplorerLink, fmtAmount, PageTitle, TagBadge } from '../components/brand'
import { Button, Card, cn, Input, Segmented, Select, Sheet } from '../components/ui'
import { MoveRow } from './Home'

/** group: «all», nombre del grupo o «-» (sin grupo). tag: «all», «none» (sin etiqueta), «noself» (todo menos traspasos propios) o una etiqueta. */
export interface MoveFilter { wallet: string; group: string; chain: 'all' | ChainId; coin: string; dir: 'all' | 'in' | 'out'; tag: string; from: string; to: string; q?: string }
export const EMPTY_FILTER: MoveFilter = { wallet: 'all', group: 'all', chain: 'all', coin: 'all', dir: 'all', tag: 'all', from: '', to: '', q: '' }
const tagOk = (m: WMove, t: string) => t === 'all' || (t === 'none' ? !m.tag : t === 'noself' ? m.tag !== 'traspaso' : m.tag === t)
export function applyFilter(list: WMove[], f: MoveFilter, visible: (m: WMove) => boolean, groupOf: (walletId: string) => string = () => '') {
  return list.filter(m => visible(m) && (f.wallet === 'all' || m.walletId === f.wallet) && (f.group === 'all' || (groupOf(m.walletId) || '-') === f.group) && tagOk(m, f.tag) && (f.chain === 'all' || m.chain === f.chain) && (f.coin === 'all' || m.symbol.toUpperCase() === f.coin) && (f.dir === 'all' || m.dir === f.dir) && (!f.from || ymd(m.ts) >= f.from) && (!f.to || ymd(m.ts) <= f.to) && matchesText(m, f.q))
}
/** Búsqueda libre: comentario, hash o direcciones. */
function matchesText(m: WMove, q?: string) {
  const t = (q ?? '').trim().toLowerCase()
  if (!t) return true
  return [m.note, m.hash, m.from, m.to, m.symbol, m.tag ? TAG_INFO[m.tag].es + ' ' + TAG_INFO[m.tag].en : ''].some(x => (x ?? '').toLowerCase().includes(t))
}

export function TagSelect({ value, onChange, className = 'mt-1' }: { value: string; onChange: (v: string) => void; className?: string }) {
  const { L } = useApp()
  return <Select className={className} value={value} onChange={e => onChange(e.target.value)}><option value="all">{L('Todas', 'All')}</option><option value="noself">{L('Todas menos traspasos entre mis wallets', 'All except transfers between my wallets')}</option>{TAGS.map(t => <option key={t} value={t}>{L(TAG_INFO[t].es, TAG_INFO[t].en)}</option>)}<option value="none">{L('Sin etiqueta', 'Untagged')}</option></Select>
}

function dayLabel(ts: number, L: (a: string, b: string) => string) {
  const d = ymd(ts), today = ymd(Date.now()), yest = ymd(Date.now() - 864e5)
  if (d === today) return L('Hoy', 'Today')
  if (d === yest) return L('Ayer', 'Yesterday')
  return dayLong(ts)
}

/** Selector de etiqueta del movimiento. */
function TagPicker({ m }: { m: WMove }) {
  const { setTag, readonly, L } = useApp()
  if (readonly) return m.tag ? <div className="mt-4"><TagBadge tag={m.tag} auto={m.tagAuto} /></div> : null
  return (
    <div className="mt-4">
      <div className="flex items-center gap-1.5 text-[13px] font-medium"><Tag className="h-3.5 w-3.5" />{L('Etiqueta', 'Tag')}</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {TAGS.map(t => {
          const on = m.tag === t
          return <button key={t} aria-pressed={on} onClick={() => setTag(m.walletId, m.id, on ? (m.tagAuto ? 'none' : null) : t)} className={cn('rounded-full border px-3 py-1 text-[12.5px]', on ? 'font-medium' : 'border-line text-muted hover:text-fg')} style={on ? { borderColor: TAG_INFO[t].color, background: TAG_INFO[t].color + '1f', color: TAG_INFO[t].color } : undefined}>{L(TAG_INFO[t].es, TAG_INFO[t].en)}</button>
        })}
      </div>
      {m.tagAuto && <p className="mt-1.5 text-[12px] text-muted">{L('La hemos puesto automáticamente porque la otra dirección también es tuya. Púlsala para quitarla.', 'Set automatically because the other address is also yours. Tap it to remove it.')}</p>}
    </div>
  )
}

function NoteEditor({ m }: { m: WMove }) {
  const { setNote, readonly: shared, toast, L } = useApp()
  const [v, setV] = useState(m.note ?? '')
  useEffect(() => setV(m.note ?? ''), [m.walletId, m.id, m.note])
  if (shared) return m.note ? <div className="mt-4 rounded-xl bg-raised/60 p-3 text-[14px]">{m.note}</div> : null
  const dirty = v.trim() !== (m.note ?? '')
  return (
    <div className="mt-4">
      <label className="text-[13px] font-medium" htmlFor="move-note">{L('Comentario', 'Comment')}</label>
      <textarea id="move-note" value={v} maxLength={200} rows={2} onChange={e => setV(e.target.value)} placeholder={L('Por ejemplo: Pago de factura 2026-118', 'For example: Invoice 2026-118 payment')} className="focus-ring mt-1.5 w-full resize-none rounded-lg border border-line bg-surface p-3 text-[14px] placeholder:text-faint" />
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-muted">
        <span>{L('Solo lo ves tú. Se guarda con tus wallets (y en tu cuenta, si has iniciado sesión).', 'Only you see it. Saved with your wallets (and in your account, if signed in).')}</span>
        <span className="flex shrink-0 gap-1.5">
          {m.note && <Button size="sm" variant="ghost" onClick={() => { setNote(m.walletId, m.id, ''); setV(''); toast({ title: L('Comentario borrado', 'Comment deleted'), kind: 'info' }) }}>{L('Borrar', 'Delete')}</Button>}
          <Button size="sm" variant="primary" disabled={!dirty} onClick={() => { setNote(m.walletId, m.id, v); toast({ title: L('Comentario guardado', 'Comment saved'), kind: 'ok' }) }}>{L('Guardar', 'Save')}</Button>
        </span>
      </div>
    </div>
  )
}

export function MoveDetail({ m, onClose }: { m: WMove | null; onClose: () => void }) {
  const { currency, wallets, hist, histIn, L } = useApp()
  const info = useAssetInfo()
  if (!m) return null
  const a = info(m)
  const h = hist[m.id]
  const cur = histIn(h, m.ts)
  const R = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex items-start justify-between gap-4 border-b border-line py-3 text-[14px] last:border-0"><span className="text-muted">{k}</span><span className="text-right">{v}</span></div>
  return (
    <Sheet open onClose={onClose} title={m.dir === 'in' ? L('Has recibido', 'You received') : L('Has enviado', 'You sent')} subtitle={dt(m.ts) + L(' (hora de Madrid)', ' (Madrid time)')}
      footer={<ExplorerLink chain={m.chain} hash={m.hash} className="focus-ring inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-primary-fg"><ExternalLink className="h-4 w-4" />{L('Ver en', 'View on')} {CHAINS[m.chain].explorer.name}</ExplorerLink>}>
      <div className="p-5">
        <div className="flex flex-col items-center rounded-2xl bg-raised/60 py-6 text-center">
          <div className="relative"><CoinLogo asset={a} size={56} /><span className="absolute -left-3 -top-2"><DirBadge dir={m.dir} /></span></div>
          <div className={cn('mt-3 break-all px-4 text-[30px] font-semibold tracking-tight tnum', m.dir === 'in' ? 'text-in' : 'text-out')}>{m.dir === 'in' ? '+' : '−'}{fmtAmount(Number(m.amount))} {m.symbol}</div>
          <div className="mt-1 text-[14px] text-muted">{cur != null ? <>{fiat(cur, currency, { dp: 2 })} {L('en el momento del movimiento', 'at the time of the transaction')}</> : a.spam ? L('Token sin valor conocido', 'Token with no known value') : L('Valor histórico no disponible', 'Historical value unavailable')}</div>
          {cur == null && a.price != null && <div className="mt-1 rounded-full bg-pending/15 px-3 py-1 text-[12px] text-pending">{L('Con el precio de hoy serían', 'At today’s price it would be')} {money(Number(m.amount) * a.price, currency, { dp: 2 })} {L('(no es el valor histórico)', '(not the historical value)')}</div>}
        </div>
        {(m.poison || a.spam) && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-out/10 px-3.5 py-3 text-[13px] text-out">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{m.poison ? L('Posible estafa: la otra dirección imita a una de las tuyas (mismo principio y mismo final). Nunca copies direcciones desde tu historial; usa siempre las de tus wallets.', 'Possible scam: the other address imitates one of yours (same start and end). Never copy addresses from your history; always use your wallets’ own.') : L('Token falso o sin precio fiable: alguien lo ha creado imitando a uno conocido. No tiene valor y no cuenta en tus totales.', 'Fake token or no reliable price: someone created it imitating a known one. It has no value and is not counted in your totals.')}</span>
          </div>
        )}
        <TagPicker m={m} />
        <NoteEditor m={m} />
        <div className="mt-4">
          <R k={L('Estado', 'Status')} v={m.status === 'pending' ? <span className="font-medium text-pending">{L('Pendiente de confirmar', 'Pending confirmation')}</span> : m.status === 'failed' ? <span className="font-medium text-out">{L('Fallida', 'Failed')}</span> : <span className="font-medium text-in">{L('Completado', 'Completed')}</span>} />
          <R k="Wallet" v={wallets.find(w => w.id === m.walletId)?.name} />
          <R k={L('Red', 'Network')} v={<ChainPill chain={m.chain} />} />
          <R k={L('Cantidad exacta', 'Exact amount')} v={<span className="break-all font-mono text-[13px]">{m.amount} {m.symbol}</span>} />
          <R k={L('Valor', 'Value')} v={h?.usd != null ? <span className="tnum">{currency !== 'EUR' && currency !== 'USD' && cur != null && <>{fiat(cur, currency, { dp: 2 })} · </>}{fiat(h.eur, 'EUR', { dp: 2 })} · {fiat(h.usd, 'USD', { dp: 2 })}</span> : '—'} />
          <R k={L('Desde', 'From')} v={<Addr value={m.from} n={[8, 6]} />} />
          <R k={L('Hacia', 'To')} v={<Addr value={m.to} n={[8, 6]} />} />
          <R k={L('Identificador (hash)', 'Transaction ID (hash)')} v={<Addr value={m.hash} chain={m.chain} tx n={[8, 6]} />} />
          {m.contract && <R k={L('Contrato del token', 'Token contract')} v={<Addr value={m.contract} n={[8, 6]} />} />}
        </div>
        {m.chain === 'bitcoin' && <p className="mt-3 text-[12px] text-muted">{L('Bitcoin: la cantidad es el cambio neto de esta dirección (en los envíos incluye la comisión).', 'Bitcoin: the amount is the net change of this address (for sends it includes the fee).')}</p>}
      </div>
    </Sheet>
  )
}

export default function Movements() {
  const { route, setParam, go, wallets, hideSpam, setHideSpam, hideSmall, setHideSmall, hist, loadMoreMoves, loadingMoves, refreshing, L } = useApp()
  const info = useAssetInfo()
  const all = useMoves()
  const msi = useMoveSourcesInfo()
  const [f, setF] = useState<MoveFilter>(EMPTY_FILTER)
  const [showF, setShowF] = useState(false)
  const up = (p: Partial<MoveFilter>) => setF(x => ({ ...x, ...p }))
  const visible = useMoveVisible()
  const isSpam = (m: WMove) => info(m).spam
  const groupOf = (id: string) => wallets.find(w => w.id === id)?.group ?? ''
  const groupNames = [...new Set(wallets.map(w => w.group).filter((g): g is string => !!g))].sort()
  const list = useMemo(() => applyFilter(all, f, m => visible(m), groupOf), [all, f, hideSpam, hideSmall, hist, wallets]) // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => { const g: [string, WMove[]][] = []; list.forEach(m => { const l = dayLabel(m.ts, L); const last = g[g.length - 1]; if (last && last[0] === l) last[1].push(m); else g.push([l, [m]]) }); return g }, [list, L])
  const active = (Object.keys(f) as (keyof MoveFilter)[]).filter(k => f[k] !== EMPTY_FILTER[k]).length
  const coins = [...new Set(all.filter(m => visible(m)).map(m => m.symbol.toUpperCase()))].sort()
  const sel = route.params.get('m')
  const selMove = sel ? all.find(x => x.walletId + '~' + x.id === sel) ?? null : null
  const spamN = all.filter(m => !visible(m)).length
  const exportQs = new URLSearchParams({ from: 'moves', ...Object.fromEntries(Object.entries({ wallet: f.wallet, group: f.group, chain: f.chain, coin: f.coin, dir: f.dir, tag: f.tag, d1: f.from, d2: f.to }).filter(([, v]) => v && v !== 'all')) }).toString()

  return (
    <div className="animate-fade-in">
      <PageTitle title={L('Movimientos', 'Activity')} subtitle={L('Lo que has recibido y enviado en todas tus wallets.', 'What you received and sent across all your wallets.')} right={<Button variant="outline" size="lg" onClick={() => go('/exportar?' + exportQs)}><Download className="h-4 w-4" />{active ? L('Exportar filtrados', 'Export filtered') : L('Exportar', 'Export')}</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented value={f.dir} onChange={v => up({ dir: v })} options={[{ id: 'all', label: L('Todos', 'All') }, { id: 'in', label: L('↓ Entradas', '↓ In') }, { id: 'out', label: L('↑ Salidas', '↑ Out') }]} />
        <Button variant={showF || active ? 'primary' : 'outline'} size="md" onClick={() => setShowF(!showF)}><SlidersHorizontal className="h-4 w-4" />{L('Filtros', 'Filters')}{active > 0 && ` (${active})`}</Button>
        <div className="relative min-w-[200px] flex-1 sm:max-w-[320px]"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" /><input value={f.q ?? ''} onChange={e => up({ q: e.target.value })} placeholder={L('Buscar comentario, hash o dirección', 'Search comment, hash or address')} className="focus-ring h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-[14px] placeholder:text-faint" /></div>
        {active > 0 && <Button variant="ghost" size="md" onClick={() => setF(EMPTY_FILTER)}><RotateCcw className="h-4 w-4" />{L('Quitar filtros', 'Clear filters')}</Button>}
      </div>
      {showF && (
        <Card className="mb-4 grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-[13px] text-muted">Wallet<Select className="mt-1" value={f.wallet} onChange={e => up({ wallet: e.target.value })}><option value="all">{L('Todas', 'All')}</option>{wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></label>
          {groupNames.length > 0 && <label className="text-[13px] text-muted">{L('Grupo', 'Group')}<Select className="mt-1" value={f.group} onChange={e => up({ group: e.target.value })}><option value="all">{L('Todos', 'All')}</option>{groupNames.map(g => <option key={g} value={g}>{g}</option>)}<option value="-">{L('Sin grupo', 'No group')}</option></Select></label>}
          <label className="text-[13px] text-muted">{L('Red', 'Network')}<Select className="mt-1" value={f.chain} onChange={e => up({ chain: e.target.value as ChainId })}><option value="all">{L('Todas', 'All')}</option>{ALL_CHAINS.map(c => <option key={c} value={c}>{CHAINS[c].name}</option>)}</Select></label>
          <label className="text-[13px] text-muted">{L('Criptomoneda', 'Asset')}<Select className="mt-1" value={f.coin} onChange={e => up({ coin: e.target.value })}><option value="all">{L('Todas', 'All')}</option>{coins.map(c => <option key={c} value={c}>{c}</option>)}</Select></label>
          <label className="text-[13px] text-muted">{L('Etiqueta', 'Tag')}<TagSelect value={f.tag} onChange={v => up({ tag: v })} /></label>
          <label className="text-[13px] text-muted">{L('Desde', 'From')}<Input type="date" className="mt-1" value={f.from} onChange={e => up({ from: e.target.value })} /></label>
          <label className="text-[13px] text-muted">{L('Hasta', 'To')}<Input type="date" className="mt-1" value={f.to} onChange={e => up({ to: e.target.value })} /></label>
        </Card>
      )}
      <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-raised/70 px-4 py-3 text-[13px] text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{L('Cargamos los movimientos poco a poco para no saturar los servicios gratuitos. Si filtras por fechas antiguas, pulsa «Cargar movimientos anteriores». Cuando no hay precio histórico lo indicamos y no usamos el precio de hoy.', 'Activity is loaded gradually so as not to overload the free services. If you filter by older dates, press "Load older activity". When there is no historical price we say so and never use today’s price.')}{msi.noHistory.length > 0 && ' ' + L(`Sin historial disponible en ${msi.noHistory.map(c => CHAINS[c].name).join(' y ')}.`, `No history available on ${msi.noHistory.map(c => CHAINS[c].name).join(' and ')}.`)}{msi.limited.map(([c, t]) => ' ' + L(`${CHAINS[c].name}: el servicio gratuito solo conserva los movimientos desde el ${dayLong(t)}.`, `${CHAINS[c].name}: the free service only keeps activity since ${dayLong(t)}.`)).join('')}{msi.errors.length > 0 && ' ' + L(`Sin respuesta ahora mismo: ${[...new Set(msi.errors)].map(c => CHAINS[c].name).join(', ')}.`, `No response right now: ${[...new Set(msi.errors)].map(c => CHAINS[c].name).join(', ')}.`)}{spamN > 0 && <> {L(`${spamN} movimiento(s) ocultos por seguridad (tokens falsos o sin precio fiable, envíos a direcciones que imitan a las tuyas, envíos de 0 o de menos de 1).`, `${spamN} movement(s) hidden for safety (fake or unpriced tokens, transfers to lookalike addresses, zero or under-1 transfers).`)} <button className="font-medium text-primary" onClick={() => { setHideSpam(false); setHideSmall(false) }}>{L('mostrar', 'show')}</button></>}{(!hideSpam || !hideSmall) && <> <button className="font-medium text-primary" onClick={() => { setHideSpam(true); setHideSmall(true) }}>{L('Volver a ocultarlos', 'Hide them again')}</button></>}</span></div>
      {groups.length === 0 ? (
        <Card className="rounded-2xl py-14 text-center text-[15px] text-muted">{loadingMoves || refreshing ? <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />{L('Cargando movimientos…', 'Loading activity…')}</span> : !wallets.length ? L('Añade una wallet para ver sus movimientos.', 'Add a wallet to see its activity.') : active ? L('No hay movimientos con estos filtros.', 'No activity matches these filters.') : L('No hay movimientos cargados.', 'No activity loaded.')}{active > 0 && <div className="mt-3"><Button variant="outline" onClick={() => setF(EMPTY_FILTER)}>{L('Quitar filtros', 'Clear filters')}</Button></div>}</Card>
      ) : (
        <div className="space-y-4">
          {groups.map(([label, ms]) => (
            <div key={label}>
              <div className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{label}</div>
              <Card className="divide-y divide-line overflow-hidden rounded-2xl">{ms.map(m => <MoveRow key={m.walletId + m.id} m={m} onClick={() => setParam('m', m.walletId + '~' + m.id)} />)}</Card>
            </div>
          ))}
        </div>
      )}
      {msi.canLoadMore && wallets.length > 0 && <div className="mt-4 text-center"><Button variant="outline" size="lg" disabled={loadingMoves} onClick={() => loadMoreMoves(f.wallet === 'all' ? undefined : f.wallet)}>{loadingMoves && <Loader2 className="h-4 w-4 animate-spin" />}{L('Cargar movimientos anteriores', 'Load older activity')}</Button></div>}
      {!msi.canLoadMore && all.length > 0 && <p className="mt-4 text-center text-[12.5px] text-faint">{L('Se ha cargado todo el historial disponible.', 'All available history has been loaded.')}</p>}
      <MoveDetail m={selMove} onClose={() => setParam('m', null)} />
    </div>
  )
}
