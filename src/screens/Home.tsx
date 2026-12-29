import { MessageSquareText, ChevronDown, ChevronRight, Clock, FolderOpen, Loader2, Plus, TriangleAlert, Wallet as WalletIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useHistory } from '../lib/history'
import { CHAINS } from '../lib/chains'
import { ago, altCur, CUR_INFO, dshort, fiat, hm, money } from '../lib/format'
import { useAssetInfo, useMoves, useMoveVisible, usePortfolio, useWalletStatus, useWalletTotals, type WMove } from '../lib/portfolio'
import { useApp } from '../lib/store'
import { ChainDot, CoinLogo, DirBadge, fmtAmount, HistMoney, Money, OtherMoney, TagBadge, WalletAvatar, WatchOnlyNote } from '../components/brand'
import { Button, Card, cn, Segmented, Skeleton } from '../components/ui'

export function CoinList({ walletId }: { walletId?: string }) {
  const { setHideSmall, setHideSpam, hideSpam, wallets, L } = useApp()
  const { rows, hiddenSmall, hiddenSpam } = usePortfolio(walletId)
  const [open, setOpen] = useState<string | null>(null)
  const wname = (id: string) => wallets.find(w => w.id === id)?.name ?? ''
  return (
    <div>
      {rows.length === 0 && <div className="px-5 py-8 text-center text-[14px] text-muted">{L('No hay criptomonedas que mostrar.', 'No crypto to show.')}</div>}
      <div className="divide-y divide-line">
        {rows.map(r => {
          const multi = r.parts.length > 1, isOpen = open === r.family
          return (
            <div key={r.family}>
              <button onClick={() => setOpen(isOpen ? null : r.family)} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-raised/50 md:px-5">
                <CoinLogo asset={r.asset} size={42} showChain={!multi} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 truncate text-[16px] font-semibold">{r.asset.name}{r.asset.spam && <span className="shrink-0 rounded-md bg-out/10 px-1.5 py-0.5 text-[11px] font-medium text-out">{L('No fiable', 'Untrusted')}</span>}</div>
                  <div className="flex flex-wrap items-center gap-x-1.5 text-[13.5px] text-muted tnum"><span className="whitespace-nowrap">{fmtAmount(r.amount)} {r.asset.symbol}</span>{multi ? <span className="inline-flex items-center gap-1 whitespace-nowrap"><span className="text-faint">·</span><span className="hidden items-center gap-0.5 sm:inline-flex">{[...new Set(r.parts.map(p => p.chain))].map(c => <ChainDot key={c} chain={c} size={14} />)}</span>{new Set(r.parts.map(p => p.chain)).size} {L('redes', 'networks')}</span> : <span className="whitespace-nowrap"><span className="text-faint">· </span>{CHAINS[r.asset.chain].name}</span>}</div>
                </div>
                <div className="text-right">
                  <div className="whitespace-nowrap text-[16px] font-semibold"><Money usd={r.usd} /></div>
                  <div className="hidden whitespace-nowrap text-[12.5px] text-muted sm:block">{r.asset.price != null ? <>1 {r.asset.symbol} = <Money usd={r.asset.price} dp={r.asset.price < 2 ? 4 : 2} /></> : L('Sin precio fiable', 'No reliable price')}</div><div className="text-[12px] text-muted sm:hidden"><OtherMoney usd={r.usd} /></div>
                </div>
                {isOpen ? <ChevronDown className="h-4 w-4 text-faint" /> : <ChevronRight className="h-4 w-4 text-faint" />}
              </button>
              {isOpen && (
                <div className="mx-4 mb-3 overflow-hidden rounded-xl bg-raised/60 md:mx-5">
                  {r.parts.map(p => (
                    <div key={p.key} className="flex items-center gap-3 px-4 py-2.5 text-[13.5px]">
                      <ChainDot chain={p.chain} size={20} /><span className="min-w-0 flex-1">{r.asset.symbol} {L('en', 'on')} {CHAINS[p.chain].name}<span className="block truncate text-[11.5px] text-muted">{p.walletIds.map(wname).join(', ')}{p.contract && <span className="font-mono"> · {p.contract.slice(0, 8)}…</span>}</span></span>
                      <span className="text-right tnum"><span className="block font-medium">{fmtAmount(p.amount)}</span><span className="text-[12px] text-muted"><Money usd={p.usd} /></span></span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {(hiddenSmall > 0 || hiddenSpam > 0) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-4 py-3 text-[12.5px] text-muted md:px-5">
          {hiddenSpam > 0 && <span>{hiddenSpam} {L('token(s) falsos o sin precio fiable ocultos (no cuentan en el total)', 'fake or unpriced token(s) hidden (not counted in the total)')} · <button className="font-medium text-primary" onClick={() => setHideSpam(false)}>{L('mostrar', 'show')}</button></span>}
          {hiddenSmall > 0 && <span>{hiddenSmall} {L('saldo(s) de menos de 1 ocultos', 'balance(s) under 1 hidden')} · <button className="font-medium text-primary" onClick={() => setHideSmall(false)}>{L('mostrar', 'show')}</button></span>}
        </div>
      )}
      {!hideSpam && <div className="border-t border-line px-4 py-3 text-[12.5px] text-muted md:px-5"><button className="font-medium text-primary" onClick={() => setHideSpam(true)}>{L('Volver a ocultar tokens no fiables', 'Hide untrusted tokens again')}</button></div>}
    </div>
  )
}

export function MoveRow({ m, onClick, showWallet = true }: { m: WMove; onClick?: () => void; showWallet?: boolean }) {
  const { wallets, hist, histIn, currency, newSince, L } = useApp()
  const info = useAssetInfo()(m)
  const isNew = m.dir === 'in' && newSince != null && m.ts > newSince
  const h = hist[m.id]
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-raised/50 md:px-5">
      <DirBadge dir={m.dir} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium">{m.dir === 'in' ? L('Recibido', 'Received') : L('Enviado', 'Sent')} · {m.symbol}{m.status === 'failed' && <span className="ml-1.5 rounded bg-out/15 px-1.5 text-[11px] font-medium text-out">{L('Fallida', 'Failed')}</span>}{isNew && <span className="ml-1.5 rounded bg-in/15 px-1.5 py-px align-middle text-[11px] font-semibold text-in">{L('Nuevo', 'New')}</span>}{m.poison ? <span className="ml-1.5 rounded bg-out/15 px-1.5 py-px align-middle text-[11px] font-semibold text-out" title={L('La otra dirección imita a una tuya: es una estafa para que copies la dirección equivocada.', 'The other address imitates one of yours: a scam to make you copy the wrong address.')}>{L('Dirección imitada', 'Lookalike address')}</span> : info.spam && <span className="ml-1.5 rounded bg-out/15 px-1.5 py-px align-middle text-[11px] font-semibold text-out" title={L('Token falso o sin precio fiable: no cuenta en tus totales.', 'Fake token or no reliable price: not counted in your totals.')}>{L('Falso', 'Fake')}</span>}</div>
        <div className="flex items-center gap-1.5 truncate text-[12.5px] text-muted">{showWallet && <>{wallets.find(w => w.id === m.walletId)?.name}<span className="text-faint">·</span></>}<ChainDot chain={m.chain} size={13} />{CHAINS[m.chain].name}<span className="text-faint">·</span>{ago(m.ts)}{m.status === 'pending' && <span className="rounded bg-pending/15 px-1.5 text-[11px] font-medium text-pending">{L('Pendiente', 'Pending')}</span>}</div>
        {m.tag && <div className="mt-1 flex"><TagBadge tag={m.tag} auto={m.tagAuto} /></div>}
        {m.note && <div className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-fg/80"><MessageSquareText className="h-3.5 w-3.5 shrink-0 text-primary" /><span className="truncate">{m.note}</span></div>}
      </div>
      <div className="text-right">
        <div className={cn('whitespace-nowrap text-[15px] font-semibold tnum', m.dir === 'in' ? 'text-in' : 'text-out')}>{m.dir === 'in' ? '+' : '−'}{fmtAmount(Number(m.amount))} {m.symbol}</div>
        <div className="text-[12px] text-muted">{histIn(h, m.ts) != null ? <HistMoney v={h} ts={m.ts} /> : h?.usd != null && currency !== 'EUR' && currency !== 'USD' ? L('Calculando valor…', 'Getting value…') : info.spam ? L('Sin valor conocido', 'No known value') : h ? L('Valor histórico no disponible', 'Historical value unavailable') : L('Calculando valor…', 'Getting value…')}</div>
      </div>
    </button>
  )
}

export function FirstRun() {
  const { go, L } = useApp()
  return (
    <div className="animate-fade-in space-y-5">
      <WatchOnlyNote />
      <Card className="rounded-[28px] px-6 py-12 text-center md:py-16">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary"><WalletIcon className="h-8 w-8" /></div>
        <h1 className="mt-5 text-[26px] font-semibold tracking-tight">{L('Consulta tus criptomonedas en un solo lugar', 'See all your crypto in one place')}</h1>
        <p className="mx-auto mt-2 max-w-[520px] text-[15px] text-muted">{L('Añade una wallet con su nombre y su dirección pública. Sin registro, sin contraseñas y sin claves privadas. Todo se guarda solo en este navegador.', 'Add a wallet with a name and its public address. No sign-up, no passwords and no private keys. Everything stays in this browser.')}</p>
        <Button variant="primary" size="lg" className="mt-6 h-12 px-6 text-[15px]" onClick={() => go('/wallets?modal=add')}><Plus className="h-5 w-5" />{L('Añadir mi primera wallet', 'Add my first wallet')}</Button>
        <p className="mt-3 text-[14px]"><button className="font-medium text-primary" onClick={() => go('/tutorial')}>{L('¿Es tu primera vez? Mira el tutorial paso a paso', 'First time? See the step-by-step tutorial')}</button></p>
        <p className="mt-4 text-[12.5px] text-faint">Ethereum · Polygon · BNB Chain · Arbitrum · Optimism · Base · Avalanche · Hyperliquid · XDC · Bitcoin · Tron · Solana · XRP · Stellar · ICP · XPR · Qubic</p>
      </Card>
    </div>
  )
}


/** Cobros recibidos desde la visita anterior en este dispositivo. */
function NewIncomeCard() {
  const { newSince, markSeen, go, hist, histIn, currency, L } = useApp()
  const all = useMoves()
  const visible = useMoveVisible()
  if (newSince == null) return null
  const list = all.filter(m => m.dir === 'in' && m.ts > newSince && m.status !== 'failed' && visible(m)).sort((a, b) => b.ts - a.ts)
  if (!list.length) return null
  const vals = list.map(m => histIn(hist[m.id], m.ts))
  const total = vals.every(v => v != null) ? vals.reduce((a, v) => a + (v as number), 0) : null
  return (
    <Card className="rounded-2xl border-in/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold">{list.length === 1 ? L('Has recibido 1 movimiento nuevo', 'You received 1 new transfer') : L(`Has recibido ${list.length} movimientos nuevos`, `You received ${list.length} new transfers`)}</h2>
          <p className="mt-0.5 text-[13px] text-muted">{L(`Desde tu última visita (${dshort(newSince)} a las ${hm(newSince)})`, `Since your last visit (${dshort(newSince)} at ${hm(newSince)})`)}{total != null && <> · <span className="font-semibold text-in">+{fiat(total, currency, { dp: 2 })}</span></>}</p>
        </div>
        <Button variant="outline" size="sm" onClick={markSeen}>{L('Marcar como visto', 'Mark as seen')}</Button>
      </div>
      <Card className="mt-3 divide-y divide-line overflow-hidden rounded-xl">{list.slice(0, 5).map(m => <MoveRow key={m.walletId + m.id} m={m} onClick={() => go('/movimientos?m=' + encodeURIComponent(m.walletId + '~' + m.id))} />)}</Card>
      {list.length > 5 && <button onClick={() => go('/movimientos')} className="mt-2 text-[13.5px] font-medium text-primary">{L(`Ver los ${list.length}`, `See all ${list.length}`)} →</button>}
    </Card>
  )
}

/** Total de cada grupo de wallets (solo aparece si has creado algún grupo). */
function GroupsCard() {
  const { wallets, go, L } = useApp()
  const { byGroup } = useWalletTotals()
  if (!wallets.some(w => w.group)) return null
  const list = [...byGroup.entries()].sort((a, b) => (a[0] === '' ? 1 : b[0] === '' ? -1 : (b[1].total ?? 0) - (a[1].total ?? 0)))
  const sum = list.reduce((s, [, x]) => s + (x.total ?? 0), 0) || 1
  return (
    <Card className="rounded-2xl p-5">
      <h2 className="flex items-center gap-2 text-[18px] font-semibold"><FolderOpen className="h-5 w-5 text-primary" />{L('Por grupo', 'By group')}</h2>
      <div className="mt-3 space-y-3">
        {list.map(([g, x]) => (
          <button key={g || '-'} onClick={() => go('/wallets?g=' + encodeURIComponent(g || '-'))} className="block w-full rounded-xl text-left hover:bg-raised/50">
            <div className="flex items-baseline justify-between gap-3 text-[14.5px]"><span className="font-medium">{g || L('Sin grupo', 'No group')} <span className="text-[12.5px] font-normal text-muted">· {x.count} {x.count === 1 ? 'wallet' : 'wallets'}</span></span><span className="font-semibold">{x.total == null ? <span className="text-faint">—</span> : <Money usd={x.total} />}</span></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(1, ((x.total ?? 0) / sum) * 100)}%`, opacity: g ? 1 : 0.45 }} /></div>
          </button>
        ))}
      </div>
    </Card>
  )
}

const RANGES = { '7d': 7, '30d': 30, '90d': 90, '1y': 365, all: 100000 } as const
/** Evolución del patrimonio: un punto por día en que se ha abierto la app. */
function HistoryCard() {
  const { currency, L, shared, fxOnDay, ensureFx } = useApp()
  const all = useHistory()
  const [r, setR] = useState<keyof typeof RANGES>('30d')
  useEffect(() => { ensureFx(all.map(p => p.d)) }, [all, ensureFx])
  if (shared) return null
  const from = new Date(Date.now() - RANGES[r] * 864e5).toISOString().slice(0, 10)
  const val = (p: { d: string; u: number; e: number | null }) => { if (currency === 'EUR') return p.e; if (currency === 'USD') return p.u; const k = fxOnDay(p.d); return k != null ? p.u * k : null }
  const pts = all.filter(p => p.d >= from).map(p => ({ d: p.d, v: val(p) })).filter(p => p.v != null) as { d: string; v: number }[]
  const first = pts[0]?.v, last = pts[pts.length - 1]?.v
  const diff = first != null && last != null ? last - first : null
  const pctv = diff != null && first ? (diff / first) * 100 : null
  const label = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString(L('es-ES', 'en-US'), { day: 'numeric', month: 'short' })
  return (
    <Card className="rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold">{L('Evolución de tu patrimonio', 'Your portfolio over time')}</h2>
          {pts.length >= 2 && diff != null && <div className={cn('text-[13.5px] font-medium tnum', diff >= 0 ? 'text-in' : 'text-out')}>{fiat(diff, currency, { dp: 2, sign: true })}{pctv != null && ` (${pctv >= 0 ? '+' : '−'}${Math.abs(pctv).toFixed(2).replace('.', L(',', '.'))} %)`} <span className="font-normal text-muted">{L('en el periodo', 'in this period')}</span></div>}
        </div>
        <Segmented value={r} onChange={setR} options={[{ id: '7d', label: '7D' }, { id: '30d', label: '1M' }, { id: '90d', label: '3M' }, { id: '1y', label: '1A' }, { id: 'all', label: L('Todo', 'All') }]} />
      </div>
      {pts.length >= 2 ? (
        <div className="mt-4 h-[200px]">
          <ResponsiveContainer>
            <AreaChart data={pts} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
              <defs><linearGradient id="hist-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgb(var(--primary))" stopOpacity={0.35} /><stop offset="1" stopColor="rgb(var(--primary))" stopOpacity={0} /></linearGradient></defs>
              <XAxis dataKey="d" tickFormatter={label} tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} minTickGap={24} />
              <YAxis hide domain={['auto', 'auto']} />
              <Tooltip labelFormatter={v => label(String(v))} formatter={v => [fiat(Number(v), currency, { dp: 2 }), L('Total', 'Total')]} />
              <Area type="monotone" dataKey="v" stroke="rgb(var(--primary))" strokeWidth={2} fill="url(#hist-fill)" isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-raised/60 p-4 text-[13.5px] text-muted">{all.length ? L('Ya tenemos el primer día guardado. El gráfico aparecerá a partir del segundo día en que abras la app.', 'The first day is saved. The chart will appear from the second day you open the app.') : L('El gráfico se irá llenando con un punto por cada día que abras la app (empieza hoy). Solo se guarda en este dispositivo.', 'The chart fills with one point for each day you open the app (starting today). It is only stored on this device.')}</p>
      )}
      <p className="mt-2 text-[11.5px] text-faint">{L('Se guarda un valor por día en este dispositivo, solo cuando todas las redes han respondido.', 'One value per day is stored on this device, only when every network has responded.')}</p>
    </Card>
  )
}

const FAM_COLOR: Record<string, string> = { BTC: '#F7931A', ETH: '#6F7FF5', USDT: '#26A17B', USDC: '#2775CA', SOL: '#14B8A6', EURC: '#1E5BD8', TRX: '#EB0029', BNB: '#E5B200', POL: '#8247E5', AVAX: '#E84142' }
const PIE = ['rgb(var(--primary))', '#0EA5E9', '#8B5CF6', '#F59E0B', '#10B981', '#EC4899']

export default function Home() {
  const { go, currency, notice, setNotice, wallets, lastRefresh, refreshing, snaps, L, readonly, fx } = useApp()
  const { rows, total } = usePortfolio()
  const status = useWalletStatus()
  const moves = useMoves()
  const visible = useMoveVisible()
  if (!wallets.length) return <FirstRun />
  const st = wallets.map(w => ({ w, s: status(w) }))
  const problems = st.filter(x => x.s.errors.length)
  const never = st.filter(x => x.s.neverLoaded.length && !x.s.loading)
  const loadingFirst = !Object.keys(snaps).length && refreshing
  const noneLoaded = st.every(x => x.s.neverLoaded.length === x.w.addresses.reduce((n, a) => n + a.chains.length, 0))
  const pie = rows.filter(r => r.usd && r.usd > 0).map((r, i) => ({ name: r.asset.symbol, value: r.usd!, color: FAM_COLOR[r.family] ?? PIE[i % PIE.length] }))
  const top = pie.slice(0, 5); const rest = pie.slice(5).reduce((s, x) => s + x.value, 0)
  const pieData = rest > 0 ? [...top, { name: L('Otras', 'Others'), value: rest, color: '#94A3B8' }] : top
  const pieTotal = pieData.reduce((s, x) => s + x.value, 0)
  const isToday = lastRefresh && new Date(lastRefresh).toDateString() === new Date().toDateString()

  return (
    <div className="animate-fade-in space-y-5">
      {notice && <WatchOnlyNote onClose={() => setNotice(false)} />}

      <div className="hero-card relative overflow-hidden rounded-[28px] p-6 text-white shadow-pop md:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="relative">
          <div className="text-[14px] font-medium text-white/75">{L('Valor total de tus criptomonedas', 'Total value of your crypto')}</div>
          {loadingFirst ? <div className="mt-3 flex items-center gap-3 text-[22px] font-medium"><Loader2 className="h-6 w-6 animate-spin" />{L('Consultando la blockchain…', 'Reading the blockchain…')}</div> : <>
            <div className="mt-2 text-[44px] font-semibold leading-none tracking-tight tnum md:text-[56px]">{noneLoaded ? '—' : money(total, currency, { dp: 2 })}</div>
            <div className="mt-2 text-[16px] text-white/75 tnum">{noneLoaded ? L('Todavía no hemos podido consultar tus wallets', 'We could not read your wallets yet') : money(total, altCur(currency), { dp: 2 })}</div>
          </>}
          <div className="mt-6 flex flex-wrap items-center gap-2 text-[12.5px] md:text-[13px]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">{refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock className="h-3.5 w-3.5" />}{refreshing ? L('Actualizando…', 'Refreshing…') : lastRefresh ? (isToday ? L(`Actualizado hoy a las ${hm(lastRefresh)}`, `Updated today at ${hm(lastRefresh)}`) : L(`Actualizado el ${dshort(lastRefresh)} a las ${hm(lastRefresh)}`, `Updated ${dshort(lastRefresh)} at ${hm(lastRefresh)}`)) : L('Sin actualizar', 'Not updated yet')}</span>
            <span className="rounded-full bg-white/15 px-3 py-1.5">{wallets.length} wallets</span>
            <span className="rounded-full bg-white/15 px-3 py-1.5">{rows.length} {L('criptomonedas', 'assets')}</span>
            {problems.length > 0 && <button onClick={() => go('/wallets/' + problems[0].w.id)} className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1.5 text-amber-100"><TriangleAlert className="h-3.5 w-3.5" />{problems[0].w.name}: {problems[0].s.updatedAt ? L(`datos de ${ago(problems[0].s.updatedAt)}`, `data from ${ago(problems[0].s.updatedAt)}`) : L('no se pudo consultar', 'could not be read')}</button>}
          </div>
          {never.length > 0 && !refreshing && <div className="mt-3 text-[12.5px] text-amber-100">{L('Total incompleto: no se han podido consultar algunas redes. No las contamos como saldo cero.', 'Incomplete total: some networks could not be read. They are not counted as zero.')}</div>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between px-4 pb-1 pt-4 md:px-5"><h2 className="text-[18px] font-semibold">{L('Tus criptomonedas', 'Your crypto')}</h2><span className="text-[12.5px] text-muted">{L('Toca para ver por red', 'Tap to see by network')}</span></div>
          {loadingFirst ? <div className="space-y-3 p-5">{[0, 1, 2].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div> : <CoinList />}
        </Card>
        <Card className="rounded-2xl p-5">
          <h2 className="text-[18px] font-semibold">{L('Distribución', 'Breakdown')}</h2>
          {pieData.length ? <>
            <div className="relative mx-auto mt-2 h-[210px] w-[210px]">
              <ResponsiveContainer><PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius={68} outerRadius={100} paddingAngle={2} stroke="none" isAnimationActive={false}>{pieData.map(d => <Cell key={d.name} fill={d.color} />)}</Pie><Tooltip formatter={(v) => money(Number(v), currency, { dp: 0 })} /></PieChart></ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><div className="text-[12px] text-muted">Total</div><div className="text-[18px] font-semibold tnum">{money(total, currency, { compact: true, dp: 1 })}</div></div></div>
            </div>
            <div className="mt-4 space-y-2.5">
              {pieData.map(d => <div key={d.name} className="flex items-center gap-2.5 text-[14px]"><span className="h-3 w-3 rounded-full" style={{ background: d.color }} /><span className="flex-1 font-medium">{d.name}</span><span className="text-muted tnum">{((d.value / pieTotal) * 100).toFixed(1).replace('.', L(',', '.'))} %</span></div>)}
            </div>
          </> : <p className="mt-6 text-center text-[13.5px] text-muted">{L('Aún no hay saldos con precio.', 'No priced balances yet.')}</p>}
        </Card>
      </div>

      <NewIncomeCard />

      <GroupsCard />

      <HistoryCard />

      <div>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-[18px] font-semibold">{L('Mis wallets', 'My wallets')}</h2><Button variant="ghost" size="sm" onClick={() => go('/wallets')}>{L('Ver todas', 'See all')}<ChevronRight className="h-4 w-4" /></Button></div>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:px-0 xl:grid-cols-4">
          {st.map(({ w, s }) => <WalletCard key={w.id} id={w.id} s={s} />)}
          {!readonly && <button onClick={() => go('/wallets?modal=add')} className="grid w-[230px] shrink-0 snap-start place-items-center rounded-2xl border-2 border-dashed border-line p-4 text-muted hover:border-primary/40 hover:text-primary md:hidden"><span className="flex flex-col items-center gap-2 text-[14px] font-medium"><Plus className="h-6 w-6" />{L('Añadir wallet', 'Add wallet')}</span></button>}
        </div>
      </div>

      <Card className="overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between px-4 pb-1 pt-4 md:px-5"><h2 className="text-[18px] font-semibold">{L('Últimos movimientos', 'Latest activity')}</h2><Button variant="ghost" size="sm" onClick={() => go('/movimientos')}>{L('Ver todos', 'See all')}<ChevronRight className="h-4 w-4" /></Button></div>
        <div className="divide-y divide-line">
          {moves.filter(m => visible(m)).slice(0, 5).map(m => <MoveRow key={m.walletId + m.id} m={m} onClick={() => go('/movimientos?m=' + encodeURIComponent(m.walletId + '~' + m.id))} />)}
          {!moves.length && <div className="px-5 py-6 text-center text-[13.5px] text-muted">{refreshing ? L('Cargando movimientos…', 'Loading activity…') : L('No hay movimientos cargados.', 'No activity loaded.')}</div>}
        </div>
      </Card>
      <p className="text-center text-[11.5px] text-faint">{(fx?.source === 'live' ? L('Precios: DefiLlama · Tipo de cambio actual: mercado en vivo (Coinbase) · Valores en la fecha de cada movimiento: Banco Central Europeo.', 'Prices: DefiLlama · Current exchange rate: live market (Coinbase) · Values at each movement’s date: European Central Bank.') : L(`Precios: DefiLlama · Tipo de cambio: Banco Central Europeo (${fx?.date ?? '—'}), vía Frankfurter.`, `Prices: DefiLlama · Exchange rate: European Central Bank (${fx?.date ?? '—'}), via Frankfurter.`))}</p>
    </div>
  )
}

function WalletCard({ id, s }: { id: string; s: ReturnType<ReturnType<typeof useWalletStatus>> }) {
  const { go, wallets, L } = useApp()
  const w = wallets.find(x => x.id === id)!
  const { total } = usePortfolio(id)
  const chains = s.chainsWithBalance.length ? s.chainsWithBalance : [...new Set(w.addresses.flatMap(a => a.chains))]
  return (
    <button onClick={() => go('/wallets/' + w.id)} className="w-[230px] shrink-0 snap-start rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop md:w-auto">
      <div className="flex items-start justify-between"><WalletAvatar kind={w.kind} name={w.name} size={40} /><span className="flex -space-x-1">{chains.slice(0, 6).map(c => <ChainDot key={c} chain={c} size={18} />)}</span></div>
      <div className="mt-3 truncate text-[15px] font-semibold">{w.name}</div>
      <div className="mt-0.5 text-[20px] font-semibold tracking-tight">{s.neverLoaded.length === w.addresses.reduce((n, a) => n + a.chains.length, 0) ? <span className="text-[15px] text-faint">{s.loading ? L('Consultando…', 'Loading…') : '—'}</span> : <Money usd={total} />}</div>
      <div className={cn('mt-1 text-[12px]', s.errors.length ? 'text-pending' : 'text-muted')}>{s.loading ? L('Actualizando…', 'Refreshing…') : s.errors.length ? (s.updatedAt ? L(`No se pudo actualizar · datos de ${ago(s.updatedAt)}`, `Could not refresh · data from ${ago(s.updatedAt)}`) : L('No se pudo consultar', 'Could not be read')) : s.updatedAt ? L(`Actualizada ${ago(s.updatedAt)}`, `Updated ${ago(s.updatedAt)}`) : ''}</div>
    </button>
  )
}
