import { ArrowLeft, Download, FolderOpen, Share2, ExternalLink, Info, Loader2, Pencil, Plus, RefreshCw, Trash2, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { CHAINS } from '../lib/chains'
import { ago, dayLong, money } from '../lib/format'
import { useAssetInfo, useMoves, useMoveSourcesInfo, useMoveVisible, usePortfolio, useWalletStatus } from '../lib/portfolio'
import { srcKey, useApp } from '../lib/store'
import { Addr, ChainDot, CoinLogo, ExplorerLink, fmtAmount, Money, OtherMoney, WalletAvatar } from '../components/brand'
import { Button, Card, Checkbox, cn, Modal, Segmented } from '../components/ui'
import { MoveRow } from './Home'
import { DeleteModal, GroupModal, RenameModal, ShareModal } from './Wallets'

export default function WalletDetail({ id }: { id: string }) {
  const { go, currency, hideSpam, setHideSpam, hideSmall, setHideSmall, wallets, snaps, refreshWallet, loadMoreMoves, loadingMoves, removeAddress, L, readonly: shared } = useApp()
  const [grp, setGrp] = useState(false)
  const w = wallets.find(x => x.id === id)
  const [tab, setTab] = useState<'coins' | 'moves'>('coins')
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState<string | null>(null)
  const [ren, setRen] = useState<string | null>(null)
  const [rmAddr, setRmAddr] = useState<string | null>(null)
  const [share, setShare] = useState<string[] | null>(null)
  const status = useWalletStatus()
  const info = useAssetInfo()
  const { all, total } = usePortfolio(id)
  const visible = useMoveVisible()
  const moves = useMoves(id).filter(m => visible(m))
  const msi = useMoveSourcesInfo(id)
  if (!w) return <Card className="rounded-2xl p-10 text-center text-muted">{L('Esta wallet ya no existe en este dispositivo.', 'This wallet no longer exists on this device.')}<div className="mt-4"><Button variant="outline" onClick={() => go('/wallets')}>{L('Volver', 'Back')}</Button></div></Card>
  const s = status(w)

  // Lista por activo y red (sin agrupar), para ver el contrato de cada token.
  const list = all.flatMap(r => r.parts.map(p => ({ p, a: info({ ...p.holdings[0] }) })))
    .filter(({ a, p }) => (!hideSpam || !a.spam) && (!hideSmall || a.spam || p.usd == null || p.usd >= 1))
    .sort((x, y) => (y.p.usd ?? -1) - (x.p.usd ?? -1))
  const totalN = all.reduce((n, r) => n + r.parts.length, 0)
  const nothing = s.neverLoaded.length === w.addresses.reduce((n, a) => n + a.chains.length, 0)

  return (
    <div className="animate-fade-in space-y-5">
      <button onClick={() => go('/wallets')} className="inline-flex items-center gap-1.5 text-[14px] font-medium text-muted hover:text-fg"><ArrowLeft className="h-4 w-4" />{L('Mis wallets', 'My wallets')}</button>
      <Card className="rounded-[24px] p-5 md:p-7">
        <div className="flex flex-wrap items-start gap-4">
          <WalletAvatar kind={w.kind} name={w.name} size={56} />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-[24px] font-semibold tracking-tight md:text-[28px]">{w.name}{!shared && <button onClick={() => setRen(w.id)} className="text-faint hover:text-fg" aria-label={L('Cambiar nombre', 'Rename')}><Pencil className="h-4 w-4" /></button>}</h1>
            {(w.group || !shared) && <button disabled={shared} onClick={() => setGrp(true)} className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-0.5 text-[12.5px] text-muted hover:text-fg disabled:hover:text-muted"><FolderOpen className="h-3.5 w-3.5" />{w.group ?? L('Sin grupo · añadir a un grupo', 'No group · add to a group')}</button>}
            <div className="mt-3 text-[36px] font-semibold leading-none tracking-tight tnum md:text-[44px]">{nothing ? (s.loading ? <Loader2 className="h-9 w-9 animate-spin text-muted" /> : '—') : money(total, currency, { dp: 2 })}</div>
            <div className="mt-1.5 text-[15px] text-muted">{!nothing && <OtherMoney usd={total} />}{s.updatedAt && <span className="ml-2 text-[13px] text-faint">· {L(`actualizada ${ago(s.updatedAt)}`, `updated ${ago(s.updatedAt)}`)}</span>}</div>
          </div>
          <div className="flex w-full gap-1.5 sm:w-auto sm:gap-2">
            <Button variant="outline" size="lg" className="min-w-0 flex-1 px-3 sm:flex-none sm:px-5 [&_svg]:shrink-0" disabled={busy || s.loading} onClick={async () => { setBusy(true); await refreshWallet(w.id); setBusy(false) }}><RefreshCw className={cn('h-4 w-4', (busy || s.loading) && 'animate-spin')} />{L('Actualizar', 'Refresh')}</Button>
            <Button variant="outline" size="lg" className="min-w-0 flex-1 px-3 sm:flex-none sm:px-5 [&_svg]:shrink-0" onClick={() => go('/exportar?wallet=' + w.id)}><Download className="h-4 w-4" />{L('Exportar', 'Export')}</Button>
            {!shared && <Button variant="outline" size="lg" className="shrink-0 px-3" onClick={() => setShare([w.id])} aria-label={L('Compartir', 'Share')} title={L('Compartir (solo lectura)', 'Share (read-only)')}><Share2 className="h-4 w-4" /></Button>}
            {!shared && <Button variant="ghost" size="lg" className="shrink-0 px-2.5 text-out" onClick={() => setDel(w.id)} aria-label={L('Eliminar', 'Delete')}><Trash2 className="h-4 w-4" /></Button>}
          </div>
        </div>
        {s.errors.length > 0 && !s.loading && <div className="mt-5 flex gap-2.5 rounded-xl bg-pending/10 p-3.5 text-[13.5px]"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-pending" /><span>{L('No hemos podido actualizar ahora mismo', 'We could not refresh right now')}: {[...new Set(s.errors.map(k => CHAINS[k.split('|')[0] as keyof typeof CHAINS].name))].join(', ')}. {s.errors.some(k => snaps[k]?.holdings) ? L('Te mostramos los últimos datos guardados de esas redes.', 'We show the last saved data for those networks.') : L('Esas redes no se cuentan en el total (no las mostramos como cero).', 'Those networks are not counted in the total (we do not show them as zero).')} {L('El servicio gratuito puede estar saturado: prueba de nuevo en unos minutos.', 'The free service may be busy: try again in a few minutes.')}</span></div>}
        <div className="mt-6 space-y-2.5">
          <div className="text-[13px] font-medium text-muted">{w.addresses.length > 1 ? L('Direcciones de esta wallet', 'Addresses in this wallet') : L('Dirección pública', 'Public address')}</div>
          {w.addresses.map(a => {
            const withBal = a.chains.filter(c => snaps[srcKey(c, a.address)]?.holdings?.length)
            const shown = withBal.length ? withBal : a.chains.slice(0, 1)
            return (
              <div key={a.address} className="flex flex-wrap items-center gap-2 rounded-xl bg-raised/60 px-3.5 py-2.5">
                <Addr value={a.address} n={[10, 8]} />
                <span className="ml-auto flex flex-wrap gap-1.5">{shown.map(c => <ExplorerLink key={c} chain={c} address={a.address} className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[12px] font-medium text-primary"><ChainDot chain={c} size={14} />{CHAINS[c].explorer.name}<ExternalLink className="h-3 w-3" /></ExplorerLink>)}</span>
                {w.addresses.length > 1 && !shared && <button onClick={() => setRmAddr(a.address)} className="text-faint hover:text-out" aria-label={L('Quitar dirección', 'Remove address')}><X className="h-4 w-4" /></button>}
              </div>
            )
          })}
          <div className="flex flex-wrap items-center gap-3">
            {!shared && <button onClick={() => go(`/wallets?modal=add&to=${w.id}`)} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary"><Plus className="h-4 w-4" />{L('Añadir otra dirección', 'Add another address')}</button>}
            {w.addresses.some(a => a.family === 'btc') && <p className="text-[12.5px] text-muted">{L('Bitcoin: si tu wallet usa varias direcciones, añádelas aquí para ver el saldo completo.', 'Bitcoin: if your wallet uses several addresses, add them here to see the full balance.')}</p>}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center gap-3 px-4 pt-4 md:px-5">
          <Segmented value={tab} onChange={setTab} options={[{ id: 'coins', label: `${L('Criptomonedas', 'Assets')} (${list.length})` }, { id: 'moves', label: `${L('Movimientos', 'Activity')} (${moves.length})` }]} />
          <div className="ml-auto flex flex-wrap gap-4"><Checkbox checked={hideSpam} onChange={setHideSpam} label={<span className="text-[13px] text-muted">{L('Ocultar tokens no fiables', 'Hide untrusted tokens')}</span>} />{<Checkbox checked={hideSmall} onChange={setHideSmall} label={<span className="text-[13px] text-muted">{L('Ocultar importes < 1', 'Hide amounts < 1')}</span>} />}</div>
        </div>
        {tab === 'coins' ? (
          <div className="mt-2 divide-y divide-line">
            {list.map(({ p, a }) => (
              <div key={p.key} className="flex items-center gap-3.5 px-4 py-3.5 md:px-5">
                <CoinLogo asset={a} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 truncate text-[16px] font-semibold">{a.name}{a.spam && <span className="shrink-0 rounded-md bg-out/10 px-1.5 py-0.5 text-[11px] font-medium text-out">{L('No fiable', 'Untrusted')}</span>}</div>
                  <div className="text-[13px] text-muted">{a.symbol} {L('en', 'on')} {CHAINS[a.chain].name}</div>
                  {a.contract && <div className="mt-0.5 hidden sm:block"><Addr value={a.contract} chain={a.chain} /></div>}
                </div>
                <div className="hidden text-right md:block"><div className="text-[14px] font-medium tnum">{fmtAmount(p.amount)} {a.symbol}</div><div className="text-[12.5px] text-muted">{a.price != null ? <>{L('Precio', 'Price')} <Money usd={a.price} dp={a.price < 2 ? 4 : 2} /></> : L('Sin precio fiable', 'No reliable price')}</div></div>
                <div className="w-[120px] text-right">
                  <div className="text-[16px] font-semibold"><Money usd={p.usd} /></div>
                  <div className="text-[12.5px] text-muted md:hidden tnum">{fmtAmount(p.amount)} {a.symbol}</div>
                  <div className="hidden text-[12.5px] text-muted md:block"><OtherMoney usd={p.usd} /></div>
                </div>
              </div>
            ))}
            {!list.length && <div className="px-5 py-8 text-center text-[14px] text-muted">{s.loading ? L('Consultando…', 'Loading…') : L('No hay criptomonedas que mostrar.', 'No assets to show.')}</div>}
            {totalN > list.length && <div className="px-4 py-3 text-[12.5px] text-muted md:px-5">{totalN - list.length} {L('activo(s) ocultos', 'hidden asset(s)')} · <button className="font-medium text-primary" onClick={() => { setHideSpam(false); setHideSmall(false) }}>{L('mostrar todo', 'show all')}</button></div>}
          </div>
        ) : (
          <div className="mt-2 divide-y divide-line">
            {msi.noHistory.length > 0 && <div className="flex gap-2 bg-raised/50 px-4 py-2.5 text-[12.5px] text-muted md:px-5"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{L(`Sin historial de movimientos en ${msi.noHistory.map(c => CHAINS[c].name).join(' y ')}: no existe una fuente gratuita y sin registro. Puedes verlos en`, `No activity history on ${msi.noHistory.map(c => CHAINS[c].name).join(' and ')}: there is no free source without sign-up. You can see them on`)} {msi.noHistory.map(c => CHAINS[c].explorer.name).join(' / ')}.</div>}
            {msi.limited.map(([c, t]) => <div key={c} className="flex gap-2 bg-raised/50 px-4 py-2.5 text-[12.5px] text-muted md:px-5"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{L(`${CHAINS[c].name}: el servicio gratuito solo conserva los movimientos desde el ${dayLong(t)}. Los anteriores puedes verlos en ${CHAINS[c].explorer.name}.`, `${CHAINS[c].name}: the free service only keeps activity since ${dayLong(t)}. Older ones are on ${CHAINS[c].explorer.name}.`)}</div>)}
            {moves.map(m => <MoveRow key={m.id} m={m} showWallet={false} onClick={() => go('/movimientos?m=' + encodeURIComponent(m.walletId + '~' + m.id))} />)}
            {!moves.length && <div className="px-5 py-8 text-center text-[14px] text-muted">{loadingMoves ? L('Cargando…', 'Loading…') : L('No hay movimientos cargados.', 'No activity loaded.')}</div>}
            {msi.canLoadMore && <div className="p-4 text-center"><Button variant="outline" size="md" disabled={loadingMoves} onClick={() => loadMoreMoves(w.id)}>{loadingMoves ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{L('Cargar movimientos anteriores', 'Load older activity')}</Button></div>}
          </div>
        )}
      </Card>
      <DeleteModal id={del} onClose={() => setDel(null)} />
      <GroupModal id={grp ? w.id : null} onClose={() => setGrp(false)} />
      <RenameModal id={ren} onClose={() => setRen(null)} />
      <ShareModal walletIds={share} onClose={() => setShare(null)} />
      <Modal open={!!rmAddr} onClose={() => setRmAddr(null)} title={L('¿Quitar esta dirección?', 'Remove this address?')} footer={<><Button variant="ghost" size="lg" onClick={() => setRmAddr(null)}>{L('Cancelar', 'Cancel')}</Button><Button variant="danger" size="lg" onClick={() => { removeAddress(w.id, rmAddr!); setRmAddr(null) }}>{L('Quitar', 'Remove')}</Button></>}>
        <p className="break-all font-mono text-[13px]">{rmAddr}</p>
      </Modal>
    </div>
  )
}
