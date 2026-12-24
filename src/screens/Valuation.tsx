import { CalendarCheck, FileSpreadsheet, FileText, Info, Loader2, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { CHAINS } from '../lib/chains'
import { dayLong, fiat, hm, ymd } from '../lib/format'
import { download, toCsv, toXlsx, type Table } from '../lib/exporters'
import { useApp } from '../lib/store'
import { useValuation, type Method, type Valuation } from '../lib/valuation'
import { fmtAmount } from '../components/brand'
import { Button, Card, Input, Segmented, Select } from '../components/ui'

/** Fecha propuesta: el último 31 de diciembre que ya ha pasado (o hoy, si es 31 de diciembre). */
export function defaultValuationDay() {
  const today = ymd(Date.now())
  const y = Number(today.slice(0, 4))
  return today >= `${y}-12-31` ? `${y}-12-31` : `${y - 1}-12-31`
}

const METHOD: Record<Method, { es: string; en: string }> = {
  actual: { es: 'Saldo actual', en: 'Current balance' },
  foto: { es: 'Exacto (foto de ese día)', en: 'Exact (snapshot of that day)' },
  reconstruido: { es: 'Reconstruido con los movimientos', en: 'Rebuilt from activity' },
  aproximado: { es: 'Aproximado (sin comisiones de red)', en: 'Approximate (network fees not included)' },
  'no-disponible': { es: 'No disponible', en: 'Not available' },
}

export default function ValuationPanel() {
  const { wallets, toast, L } = useApp()
  const valuate = useValuation()
  const today = ymd(Date.now())
  const [day, setDay] = useState(defaultValuationDay)
  const [wallet, setWallet] = useState('all')
  const [group, setGroup] = useState('all')
  const [fmt, setFmt] = useState<'xlsx' | 'csv'>('xlsx')
  const [busy, setBusy] = useState<'' | 'moves' | 'prices'>('')
  const [res, setRes] = useState<Valuation | null>(null)
  const groupNames = [...new Set(wallets.map(w => w.group).filter((g): g is string => !!g))].sort()
  const wname = (id: string) => wallets.find(w => w.id === id)?.name ?? ''
  const gname = (id: string) => wallets.find(w => w.id === id)?.group ?? ''
  const year = Number(today.slice(0, 4))
  const upcoming = today < `${year}-12-31` ? `${year}-12-31` : null

  const calc = async () => {
    setRes(null); setBusy('moves')
    try {
      const ids = new Set(wallets.filter(w => (wallet === 'all' || w.id === wallet) && (group === 'all' || (w.group || '-') === group)).map(w => w.id))
      setRes(await valuate(day, { walletIds: ids, onProgress: m => setBusy(m as 'moves' | 'prices') }))
    } catch (e: any) {
      toast({ title: e?.message === 'future' ? L('Esa fecha todavía no ha llegado', 'That date has not arrived yet') : L('No se pudo calcular la valoración', 'Could not compute the valuation'), body: e?.message === 'future' ? undefined : L('Revisa tu conexión e inténtalo de nuevo.', 'Check your connection and try again.'), kind: 'error' })
    } finally { setBusy('') }
  }

  const table = (v: Valuation): Table => ({
    headers: L(`Fecha de valoración|Wallet|Grupo|Red|Dirección|Criptomoneda|Símbolo|Contrato|Cantidad|Precio ese día (USD)|Valor (USD)|Cambio EUR por USD (${v.day === today ? 'mercado, actual' : 'BCE'})|Valor (EUR)|Cómo se ha obtenido`, `Valuation date|Wallet|Group|Network|Address|Asset|Symbol|Contract|Amount|Price that day (USD)|Value (USD)|EUR per USD (${v.day === today ? 'market, current' : 'ECB'})|Value (EUR)|How it was obtained`).split('|'),
    widths: [14, 18, 14, 12, 46, 18, 10, 46, 22, 16, 16, 14, 16, 34],
    rows: [
      ...v.rows.map(r => [v.day, wname(r.walletId), gname(r.walletId), CHAINS[r.chain].name, r.address, r.name, r.symbol, r.contract ?? L('(moneda nativa)', '(native coin)'), r.qty, r.priceUsd, r.usd, v.eurRate, r.eur, L(METHOD[r.method].es, METHOD[r.method].en) + (r.qty != null && r.usd == null && r.method !== 'no-disponible' ? L(' · sin precio ese día', ' · no price that day') : '')]),
      [v.day, L('TOTAL', 'TOTAL'), '', '', '', '', '', '', null, null, Math.round(v.totalUsd * 100) / 100, v.eurRate, Math.round(v.totalEur * 100) / 100, v.missing ? L(`${v.missing} fila(s) sin dato: el total no las incluye`, `${v.missing} row(s) without data: not included in the total`) : ''],
    ],
  })
  const save = async () => {
    if (!res) return
    const name = `romero-tracker-valoracion-${res.day}.${fmt}`
    try { const t = table(res); download(fmt === 'csv' ? toCsv(t) : await toXlsx(t, L('Valoración', 'Valuation')), name); toast({ title: L('Archivo generado en tu navegador', 'File created in your browser'), body: name, kind: 'ok' }) }
    catch { toast({ title: L('No se pudo generar el archivo', 'Could not create the file'), kind: 'error' }) }
  }

  // Resumen por criptomoneda.
  const byAsset = res ? [...res.rows.reduce((m, r) => { const k = r.symbol.toUpperCase(); const x = m.get(k) ?? { qty: 0, eur: 0, unknown: false }; x.qty += r.qty ?? 0; x.eur += r.eur ?? 0; if (r.eur == null) x.unknown = true; m.set(k, x); return m }, new Map<string, { qty: number; eur: number; unknown: boolean }>())].sort((a, b) => b[1].eur - a[1].eur) : []
  const methods = res ? [...new Set(res.rows.map(r => r.method))] : []

  return (
    <Card className="mt-4 rounded-2xl p-5">
      {upcoming && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-primary/[.07] px-4 py-3 text-[13.5px]">
          <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>{L(`Para la valoración exacta a ${dayLong(Date.parse(upcoming + 'T12:00:00Z'))}, abre la app ese día con internet y pulsa «Actualizar»: guardará una foto de tus saldos de ese día. Si no puedes, la app la reconstruirá después con tus movimientos.`, `For the exact valuation on ${dayLong(Date.parse(upcoming + 'T12:00:00Z'))}, open the app that day with internet and press "Refresh": it will save a snapshot of your balances. If you can't, the app will rebuild it later from your activity.`)}</span>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-[14px] font-medium">{L('Fecha de valoración', 'Valuation date')}<Input type="date" className="mt-1.5" max={today} value={day} onChange={e => { setDay(e.target.value); setRes(null) }} /></label>
        <label className="text-[14px] font-medium">Wallet<Select className="mt-1.5" value={wallet} onChange={e => { setWallet(e.target.value); setRes(null) }}><option value="all">{L('Todas mis wallets', 'All my wallets')}</option>{wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></label>
        {groupNames.length > 0 && <label className="text-[14px] font-medium">{L('Grupo', 'Group')}<Select className="mt-1.5" value={group} onChange={e => { setGroup(e.target.value); setRes(null) }}><option value="all">{L('Todos', 'All')}</option>{groupNames.map(g => <option key={g} value={g}>{g}</option>)}<option value="-">{L('Sin grupo', 'No group')}</option></Select></label>}
        <div className="text-[14px] font-medium">{L('Formato', 'Format')}<div className="mt-1.5"><Segmented value={fmt} onChange={setFmt} options={[{ id: 'xlsx', label: <><FileSpreadsheet className="h-3.5 w-3.5" />Excel (.xlsx)</> }, { id: 'csv', label: <><FileText className="h-3.5 w-3.5" />CSV</> }]} /></div></div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <p className="flex-1 text-[13px] text-muted">{L('Cantidades de ese día, precio de mercado al final del día (hora de Madrid) y cambio oficial del Banco Central Europeo de ese día.', 'Amounts on that day, market price at the end of the day (Madrid time) and the official European Central Bank rate of that day.')}</p>
        <Button variant="primary" size="lg" className="min-w-[220px]" disabled={!!busy || !day || !wallets.length} onClick={calc}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" />{busy === 'moves' ? L('Cargando movimientos…', 'Loading activity…') : L('Buscando precios…', 'Getting prices…')}</> : L('Calcular valoración', 'Compute valuation')}</Button>
      </div>

      {res && (
        <div className="mt-5 animate-fade-in rounded-2xl border border-line p-4 md:p-5" aria-live="polite">
          <div className="text-[13px] text-muted">{L(`Valor total a ${dayLong(res.endTs)}`, `Total value on ${dayLong(res.endTs)}`)}</div>
          <div className="mt-1 text-[30px] font-semibold tracking-tight tnum" data-testid="valoracion-total">{fiat(res.totalEur, 'EUR', { dp: 2 })}</div>
          <div className="text-[13.5px] text-muted tnum">{fiat(res.totalUsd, 'USD', { dp: 2 })}{res.eurRate != null && <> · {res.day === today ? L('cambio actual de mercado', 'current market rate') : L('cambio BCE', 'ECB rate')} {res.eurRate.toFixed(4)} €/$</>}</div>
          <p className="mt-2 text-[13px]">{res.fotoAt ? L(`Cantidades exactas: foto guardada ese día a las ${hm(res.fotoAt)}.`, `Exact amounts: snapshot saved that day at ${hm(res.fotoAt)}.`) : methods.includes('actual') ? L('Cantidades: saldo actual.', 'Amounts: current balance.') : L('Cantidades reconstruidas a partir del saldo actual y de los movimientos posteriores a esa fecha.', 'Amounts rebuilt from the current balance and the activity after that date.')}</p>
          {res.missing > 0 && <p className="mt-2 flex items-start gap-1.5 text-[13px] text-pending"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />{L(`${res.missing} fila(s) sin dato (red sin historial completo o sin precio ese día). El total no las incluye; en el archivo aparecen marcadas.`, `${res.missing} row(s) without data (network without full history or no price that day). The total excludes them; they are marked in the file.`)}</p>}
          {methods.includes('aproximado') && <p className="mt-1 flex items-start gap-1.5 text-[12.5px] text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{L('La moneda principal de cada red (ETH, BNB, TRX…) es aproximada: las comisiones pagadas después de esa fecha no aparecen en los movimientos.', 'Each network’s main coin (ETH, BNB, TRX…) is approximate: fees paid after that date are not in the activity.')}</p>}
          <div className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {byAsset.slice(0, 12).map(([sym, x]) => (
              <div key={sym} className="flex items-baseline justify-between gap-3 px-4 py-2.5 text-[14px]"><span className="font-medium">{sym} <span className="font-normal text-muted tnum">· {fmtAmount(x.qty)}</span></span><span className="font-semibold tnum">{x.unknown && x.eur === 0 ? <span className="text-faint">—</span> : fiat(x.eur, 'EUR', { dp: 2 })}</span></div>
            ))}
          </div>
          <div className="mt-4 flex justify-end"><Button variant="primary" size="lg" onClick={save}>{L('Descargar', 'Download')} {fmt === 'xlsx' ? 'Excel' : 'CSV'}</Button></div>
        </div>
      )}

      <div className="mt-4 space-y-2 text-[12.5px] text-muted">
        <div className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" />{L('Informe orientativo para tu patrimonio a una fecha. Revísalo con tu asesor fiscal antes de presentar ninguna declaración.', 'Indicative report of your holdings on a date. Review it with your tax adviser before filing any return.')}</div>
        <div className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" />{L('No incluye tokens falsos ni sin precio fiable. Si falta un dato, se indica: nunca se inventa.', 'Excludes fake tokens and tokens without a reliable price. Missing data is marked: never invented.')}</div>
      </div>
    </Card>
  )
}
