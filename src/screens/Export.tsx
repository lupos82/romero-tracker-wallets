import { ArrowLeftRight, CalendarCheck, CheckCircle2, FileSpreadsheet, FileText, Loader2, ShieldCheck, Wallet as WalletIcon } from 'lucide-react'
import ValuationPanel from './Valuation'
import { useMemo, useState } from 'react'
import { ALL_CHAINS, CHAINS, type ChainId } from '../lib/chains'
import { dayLong, dt, ymd } from '../lib/format'
import { download, toCsv, toXlsx, type Table } from '../lib/exporters'
import { useAssetInfo, useMoves, useMoveSourcesInfo, useMoveVisible } from '../lib/portfolio'
import { sourcesOf, useApp } from '../lib/store'
import { PageTitle } from '../components/brand'
import { Button, Card, Checkbox, cn, Input, Segmented, Select } from '../components/ui'
import { applyFilter, EMPTY_FILTER, TagSelect, type MoveFilter } from './Movements'
import { TAG_INFO } from '../lib/tags'
import { CUR_INFO } from '../lib/format'

export default function Export() {
  const { route, toast, wallets, snaps, hist, fx, loadAllMoves, loadingMoves, L, currency, histIn } = useApp()
  const info = useAssetInfo()
  const moves = useMoves()
  const p = route.params
  const [what, setWhat] = useState<'balances' | 'moves' | 'valuation'>(p.get('from') === 'moves' ? 'moves' : p.get('from') === 'valuation' ? 'valuation' : 'balances')
  const [f, setF] = useState<MoveFilter>({ ...EMPTY_FILTER, wallet: p.get('wallet') ?? 'all', group: p.get('group') ?? 'all', tag: p.get('tag') ?? 'all', chain: (p.get('chain') as ChainId) ?? 'all', coin: p.get('coin') ?? 'all', dir: (p.get('dir') as 'in') ?? 'all', from: p.get('d1') ?? '', to: p.get('d2') ?? '' })
  const up = (x: Partial<MoveFilter>) => { setF(o => ({ ...o, ...x })); setState('idle') }
  const [fmt, setFmt] = useState<'xlsx' | 'csv'>('xlsx')
  const [withSpam, setWithSpam] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [page, setPage] = useState(0)
  const msi = useMoveSourcesInfo(f.wallet === 'all' ? undefined : f.wallet)
  const wname = (id: string) => wallets.find(w => w.id === id)?.name ?? ''
  const groupOf = (id: string) => wallets.find(w => w.id === id)?.group ?? ''
  const groupNames = [...new Set(wallets.map(w => w.group).filter((g): g is string => !!g))].sort()
  // Columna extra cuando la moneda principal no es ni el euro ni el dólar.
  const extra = currency !== 'EUR' && currency !== 'USD' ? currency : null

  const balanceRows = useMemo(() => {
    const out: { walletId: string; address: string; chain: ChainId; h: NonNullable<(typeof snaps)[string]['holdings']>[number]; updatedAt: number | null }[] = []
    for (const s of sourcesOf(wallets.filter(w => (f.wallet === 'all' || w.id === f.wallet) && (f.group === 'all' || (w.group || '-') === f.group)))) for (const h of snaps[s.key]?.holdings ?? []) if (withSpam || (!info(h).spam && !(info(h).price != null && Number(h.amount) * info(h).price! < 1))) out.push({ walletId: s.walletId, address: s.address, chain: s.chain, h, updatedAt: snaps[s.key].updatedAt })
    return out
  }, [wallets, snaps, f.wallet, f.group, withSpam]) // eslint-disable-line react-hooks/exhaustive-deps
  const visible = useMoveVisible()
  const moveRows = useMemo(() => applyFilter(moves, f, m => visible(m, { spam: !withSpam, small: !withSpam }), groupOf), [moves, f, withSpam, hist, wallets]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = what === 'balances' ? balanceRows.length : moveRows.length
  const coins = [...new Set(moves.map(m => m.symbol.toUpperCase()))].sort()
  const failed = sourcesOf(wallets).filter(s => snaps[s.key]?.error).length

  const build = (): Table => {
    if (what === 'balances') {
      return {
        headers: [...L('Wallet|Dirección|Red|Criptomoneda|Símbolo|Contrato|Cantidad|Precio (USD)|Valor (USD)|Valor (EUR)|Datos de (hora de Madrid)', 'Wallet|Address|Network|Asset|Symbol|Contract|Amount|Price (USD)|Value (USD)|Value (EUR)|Data as of (Madrid time)').split('|'), L('Grupo', 'Group'), ...(extra ? [L(`Valor (${extra})`, `Value (${extra})`)] : [])],
        widths: [18, 46, 12, 18, 10, 46, 22, 14, 14, 14, 20, 16, ...(extra ? [14] : [])],
        rows: balanceRows.map(({ walletId, address, chain, h, updatedAt }) => {
          const a = info(h); const usd = a.price != null ? Number(h.amount) * a.price : null
          const k = extra ? fx?.rates?.[extra] : null
          return [wname(walletId), address, CHAINS[chain].name, a.name, h.symbol, h.contract ?? L('(moneda nativa)', '(native coin)'), h.amount, a.price, usd, usd != null && fx ? usd * fx.rate : null, updatedAt ? dt(updatedAt) : '', groupOf(walletId), ...(extra ? [usd != null && k != null ? usd * k : null] : [])]
        }),
      }
    }
    return {
      headers: [...L('Fecha (hora de Madrid)|Wallet|Red|Tipo|Criptomoneda|Símbolo|Cantidad|Valor en su fecha (USD)|Valor en su fecha (EUR)|Comentario|Desde|Hacia|Hash|Contrato|Estado|Enlace', 'Date (Madrid time)|Wallet|Network|Type|Asset|Symbol|Amount|Value at the time (USD)|Value at the time (EUR)|Comment|From|To|Hash|Contract|Status|Link').split('|'), L('Etiqueta', 'Tag'), L('Grupo', 'Group'), ...(extra ? [L(`Valor en su fecha (${extra})`, `Value at the time (${extra})`)] : [])],
      widths: [18, 18, 12, 10, 18, 10, 22, 16, 16, 30, 46, 46, 66, 46, 12, 50, 22, 16, ...(extra ? [16] : [])],
      rows: moveRows.map(m => {
        const h = hist[m.id]
        return [dt(m.ts), wname(m.walletId), CHAINS[m.chain].name, m.dir === 'in' ? L('Entrada', 'In') : L('Salida', 'Out'), m.name, m.symbol, m.amount, h?.usd ?? null, h?.eur ?? null, m.note ?? '', m.from, m.to, m.hash, m.contract ?? '', m.status === 'ok' ? L('Completado', 'Completed') : m.status === 'failed' ? L('Fallida', 'Failed') : L('Pendiente', 'Pending'), CHAINS[m.chain].explorer.tx(m.hash), m.tag ? L(TAG_INFO[m.tag].es, TAG_INFO[m.tag].en) : '', groupOf(m.walletId), ...(extra ? [histIn(h, m.ts)] : [])]
      }),
    }
  }
  const run = async () => {
    setState('busy')
    try {
      const t = build()
      const name = `romero-tracker-${what === 'balances' ? L('saldos', 'balances') : L('movimientos', 'activity')}-${ymd(Date.now())}.${fmt}`
      download(fmt === 'csv' ? toCsv(t) : await toXlsx(t, what === 'balances' ? L('Saldos', 'Balances') : L('Movimientos', 'Activity')), name)
      setState('done')
      toast({ title: L('Archivo generado en tu navegador', 'File created in your browser'), body: `${name} · ${t.rows.length} ${L('filas', 'rows')}`, kind: 'ok' })
    } catch { setState('idle'); toast({ title: L('No se pudo generar el archivo', 'Could not create the file'), kind: 'error' }) }
  }
  const Opt = ({ id, icon, t, d }: { id: 'balances' | 'moves' | 'valuation'; icon: React.ReactNode; t: string; d: string }) => (
    <button onClick={() => { setWhat(id); setState('idle') }} className={cn('flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors', what === id ? 'border-primary bg-primary/[.06]' : 'border-line bg-surface hover:border-line-strong')}>
      <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl', what === id ? 'bg-primary text-white' : 'bg-raised text-muted')}>{icon}</span>
      <span><span className="block text-[16px] font-semibold">{t}</span><span className="text-[13px] text-muted">{d}</span></span>
    </button>
  )
  return (
    <div className="animate-fade-in">
      <PageTitle title={L('Exportar', 'Export')} subtitle={L('Descarga tus datos en Excel o CSV. El archivo se crea en tu propio navegador.', 'Download your data as Excel or CSV. The file is created in your own browser.')} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Opt id="balances" icon={<WalletIcon className="h-5 w-5" />} t={L('Saldos actuales', 'Current balances')} d={L('Qué tienes ahora en cada wallet, con su valor en euros y dólares.', 'What you hold now in each wallet, valued in euros and dollars.')} />
        <Opt id="moves" icon={<ArrowLeftRight className="h-5 w-5" />} t={L('Movimientos', 'Activity')} d={L('Entradas y salidas, con fechas, cantidades y valoración cuando esté disponible.', 'Incoming and outgoing transfers with dates, amounts and value when available.')} />
        <Opt id="valuation" icon={<CalendarCheck className="h-5 w-5" />} t={L('Valoración a fecha', 'Valuation on a date')} d={L('Lo que tenías un día concreto (por ejemplo, a 31 de diciembre) y cuánto valía.', 'What you held on a given day (e.g. 31 December) and what it was worth.')} />
      </div>
      {what === 'valuation' ? <ValuationPanel /> : <>
      <Card className="mt-4 rounded-2xl p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-[14px] font-medium">Wallet<Select className="mt-1.5" value={f.wallet} onChange={e => up({ wallet: e.target.value })}><option value="all">{L('Todas mis wallets', 'All my wallets')}</option>{wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></label>
          {groupNames.length > 0 && <label className="text-[14px] font-medium">{L('Grupo', 'Group')}<Select className="mt-1.5" value={f.group} onChange={e => up({ group: e.target.value })}><option value="all">{L('Todos', 'All')}</option>{groupNames.map(g => <option key={g} value={g}>{g}</option>)}<option value="-">{L('Sin grupo', 'No group')}</option></Select></label>}
          {what === 'moves' && <label className="text-[14px] font-medium">{L('Etiqueta', 'Tag')}<TagSelect className="mt-1.5" value={f.tag} onChange={v => up({ tag: v })} /></label>}
          {what === 'moves' && <label className="text-[14px] font-medium">{L('Red', 'Network')}<Select className="mt-1.5" value={f.chain} onChange={e => up({ chain: e.target.value as ChainId })}><option value="all">{L('Todas', 'All')}</option>{ALL_CHAINS.map(c => <option key={c} value={c}>{CHAINS[c].name}</option>)}</Select></label>}
          {what === 'moves' && <label className="text-[14px] font-medium">{L('Criptomoneda', 'Asset')}<Select className="mt-1.5" value={f.coin} onChange={e => up({ coin: e.target.value })}><option value="all">{L('Todas', 'All')}</option>{coins.map(c => <option key={c}>{c}</option>)}</Select></label>}
          {what === 'moves' && <div className="text-[14px] font-medium">{L('Tipo', 'Type')}<div className="mt-1.5"><Segmented value={f.dir} onChange={v => up({ dir: v })} options={[{ id: 'all', label: L('Entradas y salidas', 'In and out') }, { id: 'in', label: L('Solo entradas', 'Only in') }, { id: 'out', label: L('Solo salidas', 'Only out') }]} /></div></div>}
          {what === 'moves' && <label className="text-[14px] font-medium">{L('Desde', 'From')}<Input type="date" className="mt-1.5" value={f.from} onChange={e => up({ from: e.target.value })} /></label>}
          {what === 'moves' && <label className="text-[14px] font-medium">{L('Hasta', 'To')}<Input type="date" className="mt-1.5" value={f.to} onChange={e => up({ to: e.target.value })} /></label>}
          <div className="text-[14px] font-medium">{L('Formato', 'Format')}<div className="mt-1.5"><Segmented value={fmt} onChange={v => { setFmt(v); setState('idle') }} options={[{ id: 'xlsx', label: <><FileSpreadsheet className="h-3.5 w-3.5" />Excel (.xlsx)</> }, { id: 'csv', label: <><FileText className="h-3.5 w-3.5" />CSV</> }]} /></div></div>
          <div className="flex items-end"><Checkbox checked={withSpam} onChange={v => { setWithSpam(v); setState('idle') }} label={<span className="text-[13.5px]">{L('Incluir tokens no fiables y movimientos de menos de 1 (no recomendado)', 'Include untrusted tokens and under-1 movements (not recommended)')}</span>} /></div>
        </div>
        {what === 'moves' && msi.canLoadMore && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-pending/10 px-4 py-3 text-[13px]">
            <span className="flex-1">{L('Todavía no está cargado todo el historial disponible. Para exportarlo completo, cárgalo antes (puede tardar unos minutos con muchas operaciones).', 'Not all available history is loaded yet. To export it in full, load it first (it may take a few minutes with many transactions).')}</span>
            <Button variant="outline" size="md" disabled={loadingMoves} onClick={() => loadAllMoves(f.wallet === 'all' ? undefined : f.wallet, setPage).then(() => setState('idle'))}>{loadingMoves ? <><Loader2 className="h-4 w-4 animate-spin" />{L(`Cargando… (página ${page})`, `Loading… (page ${page})`)}</> : L('Cargar todo el histórico disponible', 'Load all available history')}</Button>
          </div>
        )}
        {what === 'moves' && msi.noHistory.length > 0 && <p className="mt-3 text-[12.5px] text-muted">{L(`No incluye movimientos de ${msi.noHistory.map(c => CHAINS[c].name).join(' ni de ')}: no hay fuente gratuita para su historial.`, `Does not include activity on ${msi.noHistory.map(c => CHAINS[c].name).join(' or ')}: there is no free source for their history.`)}</p>}
        {what === 'moves' && msi.limited.length > 0 && <p className="mt-2 text-[12.5px] text-muted">{msi.limited.map(([c, t]) => L(`${CHAINS[c].name}: solo movimientos desde el ${dayLong(t)} (límite del servicio gratuito).`, `${CHAINS[c].name}: only activity since ${dayLong(t)} (free service limit).`)).join(' ')}</p>}
        {what === 'balances' && failed > 0 && <p className="mt-3 text-[12.5px] text-pending">{L('Algunas redes no respondieron en la última actualización: se exportan sus últimos datos guardados (columna «Datos de»).', 'Some networks did not respond in the last refresh: their last saved data is exported (see "Data as of").')}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
          <div className="flex-1 text-[14px]"><b className="tnum">{rows}</b> {L('filas · se exportan todas las que cumplen los filtros, no solo las que ves en pantalla.', 'rows · all rows matching the filters are exported, not only those on screen.')}</div>
          <Button variant="primary" size="lg" className="min-w-[200px]" onClick={run} disabled={state === 'busy' || rows === 0 || loadingMoves}>{state === 'busy' ? <><Loader2 className="h-4 w-4 animate-spin" />{L('Generando…', 'Creating…')}</> : state === 'done' ? <><CheckCircle2 className="h-4 w-4" />{L('Descargar de nuevo', 'Download again')}</> : <>{L('Descargar', 'Download')} {fmt === 'xlsx' ? 'Excel' : 'CSV'}</>}</Button>
        </div>
      </Card>
      <div className="mt-4 space-y-2 text-[13px] text-muted">
        <div className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" />{L('Direcciones, hashes y cantidades se guardan como texto exacto: Excel no los redondea ni los convierte.', 'Addresses, hashes and amounts are saved as exact text: Excel does not round or convert them.')}</div>
        <div className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" />{L('El valor de cada movimiento usa el precio y el tipo de cambio de su fecha. Si no existe, la celda queda vacía (nunca usamos el precio de hoy).', 'Each movement is valued with the price and exchange rate of its date. If unavailable, the cell is left empty (we never use today’s price).')}</div>
        {extra && <div className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" />{L(`Como tu moneda principal es ${CUR_INFO[extra].es.toLowerCase()}, añadimos una columna con el valor en ${extra} (tipo del BCE de cada fecha).`, `Since your main currency is ${CUR_INFO[extra].en}, we add a column with the value in ${extra} (ECB rate of each date).`)}</div>}
        <div className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" />{L('Nada sale de tu dispositivo: el archivo se genera en tu navegador.', 'Nothing leaves your device: the file is created in your browser.')}</div>
      </div>
      </>}
    </div>
  )
}
