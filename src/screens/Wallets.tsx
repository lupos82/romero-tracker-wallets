import { CheckCircle2, ChevronDown, ClipboardPaste, FolderOpen, HelpCircle, Loader2, MoreHorizontal, Pencil, Plus, RefreshCw, Trash2, TriangleAlert, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CHAINS, chainsForFamily, detectAddress, EVM_CHAINS, normalizeAddress, type ChainId, type Family } from '../lib/chains'
import { ago, short } from '../lib/format'
import { useAssetInfo, usePortfolio, useWalletStatus, useWalletTotals } from '../lib/portfolio'
import { KIND_LABEL, srcKey, useApp, type WalletKind } from '../lib/store'
import { ChainDot, CoinLogo, Money, OtherMoney, PageTitle, WalletAvatar } from '../components/brand'
import { Button, Card, Checkbox, cn, CopyButton, Input, Modal, Popover } from '../components/ui'
import { shareLink } from '../lib/share'
import { Share2 } from 'lucide-react'

const FAM_LABEL: Record<Family, [string, string]> = { evm: ['Ethereum y redes compatibles', 'Ethereum and compatible networks'], btc: ['Bitcoin', 'Bitcoin'], tron: ['Tron', 'Tron'], sol: ['Solana', 'Solana'], xrp: ['XRP Ledger', 'XRP Ledger'], xlm: ['Stellar', 'Stellar'], icp: ['Internet Computer', 'Internet Computer'], xpr: ['XPR Network (nombre de cuenta)', 'XPR Network (account name)'], qubic: ['Qubic', 'Qubic'] }

const HELP: Record<string, [string[], string[]]> = {
  Ledger: [['Abre Ledger Live y entra en «Cuentas».', 'Elige la cuenta (por ejemplo, Bitcoin) y pulsa «Recibir».', 'Copia la dirección que aparece. Es pública: puedes compartirla sin riesgo.'], ['Open Ledger Live and go to "Accounts".', 'Choose the account (e.g. Bitcoin) and tap "Receive".', 'Copy the address shown. It is public: sharing it is safe.']],
  MetaMask: [['Abre MetaMask.', 'Pulsa el nombre de tu cuenta en la parte superior: se copia la dirección (empieza por 0x).', 'La misma dirección sirve para Ethereum, Polygon, Base, BNB Chain y el resto de redes compatibles.'], ['Open MetaMask.', 'Tap your account name at the top: the address (starting with 0x) is copied.', 'The same address works for Ethereum, Polygon, Base, BNB Chain and other compatible networks.']],
  'Trust Wallet': [['Abre Trust Wallet y pulsa «Recibir».', 'Elige la criptomoneda (por ejemplo, USDT en Tron).', 'Pulsa «Copiar».'], ['Open Trust Wallet and tap "Receive".', 'Choose the coin (e.g. USDT on Tron).', 'Tap "Copy".']],
  Phantom: [['Abre Phantom.', 'Pulsa el nombre de la cuenta o «Recibir».', 'Copia la dirección de Solana.'], ['Open Phantom.', 'Tap the account name or "Receive".', 'Copy the Solana address.']],
  'Xaman (XRP)': [['Abre Xaman.', 'Pulsa tu cuenta en la parte superior.', 'Copia la dirección (empieza por «r»).'], ['Open Xaman.', 'Tap your account at the top.', 'Copy the address (starts with "r").']],
  'LOBSTR (Stellar)': [['Abre LOBSTR y pulsa «Recibir».', 'Copia la dirección (empieza por «G»).', 'Sirve también para ver USDC, EURC o SHX de Stellar.'], ['Open LOBSTR and tap "Receive".', 'Copy the address (starts with "G").', 'It also shows Stellar USDC, EURC or SHX.']],
  'NNS / Plug (ICP)': [['En el NNS: «Tokens» → «Internet Computer» → «Recibir».', 'Copia el «ID de cuenta» (64 letras y números) o tu «principal» (grupos de 5 letras con guiones).', 'Los dos sirven.'], ['In the NNS: "Tokens" → "Internet Computer" → "Receive".', 'Copy the "Account ID" (64 letters and numbers) or your "principal" (groups of 5 letters with dashes).', 'Either works.']],
  'WebAuth (XPR)': [['En XPR Network la dirección es tu nombre de cuenta.', 'Ábrelo en WebAuth: aparece arriba, por ejemplo «vicente» (sin la @).', 'Escríbelo tal cual, en minúsculas.'], ['On XPR Network the address is your account name.', 'Open WebAuth: it appears at the top, e.g. "vicente" (without the @).', 'Type it as is, in lowercase.']],
  'Qubic Wallet': [['Abre tu Qubic Wallet.', 'Copia tu «ID» o dirección pública: son 60 letras mayúsculas.', 'Nunca copies el «seed».'], ['Open your Qubic Wallet.', 'Copy your public "ID" or address: 60 uppercase letters.', 'Never copy the "seed".']],
  Trezor: [['Abre Trezor Suite y elige la cuenta.', 'Pulsa «Recibir» y confirma en el dispositivo.', 'Copia la dirección mostrada.'], ['Open Trezor Suite and choose the account.', 'Tap "Receive" and confirm on the device.', 'Copy the address shown.']],
}

export function AddWalletModal({ open, onClose, toWallet }: { open: boolean; onClose: () => void; toWallet?: string | null }) {
  const { toast, go, wallets, addWallet, addAddress, snaps, busy, L, lang } = useApp()
  const info = useAssetInfo()
  const target = toWallet ? wallets.find(w => w.id === toWallet) : undefined
  const [name, setName] = useState('')
  const [group, setGroupV] = useState('')
  const [kind, setKind] = useState<WalletKind>('other')
  const [addr, setAddr] = useState('')
  const [mode, setMode] = useState<'auto' | 'pick'>('auto')
  const [picked, setPicked] = useState<Set<ChainId>>(new Set(['ethereum']))
  const [help, setHelp] = useState<string | null>(null)
  const [step, setStep] = useState<'form' | 'sync' | 'done'>('form')
  const [savedId, setSavedId] = useState<string | null>(null)
  const a = normalizeAddress(addr)
  const fam = detectAddress(a)
  const dup = wallets.some(w => w.addresses.some(x => x.address.toLowerCase() === a.toLowerCase()))
  const nets: ChainId[] = fam === 'evm' ? (mode === 'auto' ? EVM_CHAINS : EVM_CHAINS.filter(c => picked.has(c))) : fam ? chainsForFamily(fam) : []
  useEffect(() => { if (!open) return; setStep('form'); setHelp(null); setAddr(''); setSavedId(null); setMode('auto'); if (!toWallet) { setName(''); setKind('other'); setGroupV('') } }, [open, toWallet])

  const save = async () => {
    if (!fam) return
    setStep('sync')
    const wa = { address: fam === 'evm' ? a : a, family: fam, chains: nets }
    if (target) { await addAddress(target.id, wa); setSavedId(target.id) } else setSavedId(await addWallet(name || KIND_LABEL[kind], kind, wa, group))
    setStep('done')
  }
  const found = nets.map(c => ({ c, s: snaps[srcKey(c, a)] }))
  const withBal = found.filter(x => x.s?.holdings?.length)
  const nAssets = withBal.reduce((n, x) => n + (x.s!.holdings!.filter(h => !info(h).spam).length), 0)
  const failed = found.filter(x => x.s?.error && !x.s.holdings)
  const shownName = target?.name ?? name

  return (
    <Modal open={open} onClose={onClose} width="max-w-[560px]" title={step === 'form' ? (target ? L(`Añadir dirección a ${target.name}`, `Add address to ${target.name}`) : L('Añadir wallet', 'Add wallet')) : step === 'sync' ? L('Buscando tus criptomonedas…', 'Looking for your crypto…') : L('¡Wallet guardada!', 'Wallet saved!')}
      subtitle={step === 'form' ? L('Solo necesitamos un nombre y la dirección pública. Nunca te pediremos claves ni frases secretas.', 'We only need a name and the public address. We will never ask for keys or secret phrases.') : shownName}
      footer={step === 'form' ? <><Button variant="ghost" size="lg" onClick={onClose}>{L('Cancelar', 'Cancel')}</Button><Button variant="primary" size="lg" className="min-w-[140px]" disabled={!fam || dup || (!target && !name.trim()) || nets.length === 0} onClick={save}>{L('Guardar', 'Save')}</Button></>
        : step === 'done' ? <><Button variant="outline" size="lg" onClick={() => { onClose(); setTimeout(() => go(`/wallets?modal=add&to=${savedId}`), 50) }}><Plus className="h-4 w-4" />{L('Añadir otra dirección a esta wallet', 'Add another address to this wallet')}</Button><Button variant="primary" size="lg" onClick={() => { onClose(); toast({ title: L('Wallet guardada en este dispositivo', 'Wallet saved on this device'), kind: 'ok' }); setTimeout(() => go('/wallets/' + savedId), 50) }}>{L('Ver mi wallet', 'View my wallet')}</Button></> : undefined}>
      {step === 'form' && (
        <div className="space-y-5">
          {!target && <div>
            <div className="mb-2 text-[14px] font-medium">{L('1. Ponle un nombre', '1. Give it a name')}</div>
            <Input value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder={L('Por ejemplo: Mi Ledger', 'For example: My Ledger')} className="[&_input]:h-12 [&_input]:text-[15px]" />
            <div className="mt-2 flex flex-wrap gap-2">{(['ledger', 'trezor', 'metamask', 'trust', 'phantom', 'other'] as WalletKind[]).map(k => (
              <button key={k} onClick={() => { setKind(k); if (!name || Object.values(KIND_LABEL).some(l => name === `Mi ${l}` || name === `My ${l}`)) setName(k === 'other' ? '' : `${lang === 'es' ? 'Mi' : 'My'} ${KIND_LABEL[k]}`) }} className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px]', kind === k ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-line text-muted hover:text-fg')}><WalletAvatar kind={k} size={18} />{k === 'other' ? L('Otra', 'Other') : KIND_LABEL[k]}</button>
            ))}</div>
            <div className="mt-3"><GroupField value={group} onChange={setGroupV} /></div>
          </div>}
          <div>
            <div className="mb-2 text-[14px] font-medium">{target ? L('Pega la dirección pública', 'Paste the public address') : L('2. Pega la dirección pública', '2. Paste the public address')}</div>
            <div className="relative">
              <input value={addr} onChange={e => setAddr(e.target.value)} spellCheck={false} autoComplete="off" placeholder={L('0x…, bc1…, T…, r…, G…, xdc… o similar', '0x…, bc1…, T…, r…, G…, xdc… or similar')} className="focus-ring h-12 w-full rounded-lg border border-line bg-surface pl-3 pr-28 font-mono text-[14px] placeholder:font-sans placeholder:text-faint" />
              {navigator.clipboard?.readText && <Button size="sm" variant="secondary" className="absolute right-2 top-2" onClick={() => navigator.clipboard.readText().then(t => setAddr(t.trim())).catch(() => {})}><ClipboardPaste className="h-4 w-4" />{L('Pegar', 'Paste')}</Button>}
            </div>
            <div className="mt-2 min-h-[22px] text-[13px]">
              {a && (fam ? <span className="inline-flex items-center gap-1.5 text-in"><CheckCircle2 className="h-4 w-4" />{L('Dirección válida de', 'Valid address for')} {FAM_LABEL[fam][lang === 'es' ? 0 : 1]}</span> : <span className="inline-flex items-center gap-1.5 text-out"><TriangleAlert className="h-4 w-4" />{L('No reconocemos esta dirección. Revisa que esté completa.', 'We don’t recognise this address. Check it is complete.')}</span>)}
              {dup && <span className="ml-2 text-pending">{L('Ya tienes esta dirección guardada.', 'You already saved this address.')}</span>}
            </div>
            <button onClick={() => setHelp(help ? null : 'Ledger')} className="mt-1 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-primary"><HelpCircle className="h-4 w-4" />{L('¿Dónde encuentro mi dirección?', 'Where do I find my address?')}<ChevronDown className={cn('h-4 w-4 transition-transform', help && 'rotate-180')} /></button>
            {help && (
              <div className="mt-3 rounded-xl bg-raised/70 p-4">
                <div className="mb-3 flex flex-wrap gap-1.5">{Object.keys(HELP).map(k => <button key={k} onClick={() => setHelp(k)} className={cn('rounded-full px-3 py-1 text-[12.5px]', help === k ? 'bg-surface font-medium shadow-card' : 'text-muted')}>{k}</button>)}</div>
                <ol className="space-y-1.5 text-[13.5px]">{HELP[help][lang === 'es' ? 0 : 1].map((s, i) => <li key={i} className="flex gap-2"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">{i + 1}</span>{s}</li>)}</ol>
                <p className="mt-3 text-[12px] text-muted">{L('La dirección pública solo sirve para ver saldos y recibir fondos. Tus 12 o 24 palabras secretas no se escriben nunca aquí ni en ningún sitio web.', 'A public address only lets you view balances and receive funds. Never type your 12 or 24 secret words here or on any website.')}</p>
              </div>
            )}
          </div>
          {fam === 'evm' && (
            <div>
              <div className="mb-2 text-[14px] font-medium">{target ? '' : '3. '}{L('¿En qué redes la buscamos?', 'Which networks should we check?')}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <button onClick={() => setMode('auto')} className={cn('rounded-xl border p-3 text-left', mode === 'auto' ? 'border-primary bg-primary/[.06]' : 'border-line')}><div className="text-[14px] font-medium">{L('En todas (recomendado)', 'All of them (recommended)')}</div><div className="text-[12.5px] text-muted">{L(`Buscamos en las ${EVM_CHAINS.length} redes compatibles y mostramos las que tengan saldo.`, `We check the ${EVM_CHAINS.length} compatible networks and show those with a balance.`)}</div></button>
                <button onClick={() => setMode('pick')} className={cn('rounded-xl border p-3 text-left', mode === 'pick' ? 'border-primary bg-primary/[.06]' : 'border-line')}><div className="text-[14px] font-medium">{L('Elegir yo', 'Let me choose')}</div><div className="text-[12.5px] text-muted">{L('Si sabes exactamente dónde tienes tus fondos.', 'If you know exactly where your funds are.')}</div></button>
              </div>
              {mode === 'pick' && <div className="mt-3 flex flex-wrap gap-2">{EVM_CHAINS.map(c => <button key={c} onClick={() => setPicked(s => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n })} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px]', picked.has(c) ? 'border-primary bg-primary/10 font-medium' : 'border-line text-muted')}><ChainDot chain={c} size={16} />{CHAINS[c].name}</button>)}</div>}
              <p className="mt-2 text-[12px] text-muted">{L('En BNB Chain y Base solo podemos ver la moneda principal y los tokens más habituales, y en XDC solo la moneda principal. En esas tres redes no hay historial de movimientos (no existe una fuente gratuita para ello). En Hyperliquid vemos el saldo de contado, el staking de HYPE y la cuenta de futuros.', 'On BNB Chain and Base we can only see the main coin and the most common tokens, and on XDC only the main coin. Those three networks have no activity history (there is no free source for it). On Hyperliquid we see spot balances, HYPE staking and the perps account.')}</p>
            </div>
          )}
          {fam === 'sol' && <p className="text-[12px] text-muted">{L('En Solana el servicio gratuito solo conserva los movimientos de los últimos días. Los saldos sí son completos.', 'On Solana the free service only keeps the last few days of activity. Balances are complete.')}</p>}
          {fam === 'btc' && <div className="flex gap-2.5 rounded-xl border border-pending/30 bg-pending/10 p-3.5 text-[13px]"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-pending" /><span>{L('En Bitcoin, una sola dirección puede no mostrar todo lo que tienes: tu wallet usa varias direcciones. Puedes añadir más direcciones a esta misma wallet después de guardarla.', 'On Bitcoin, a single address may not show everything you own: your wallet uses several addresses. You can add more addresses to this wallet after saving it.')}</span></div>}
        </div>
      )}
      {step !== 'form' && (
        <div className="space-y-4">
          <div className="font-mono text-[12.5px] text-muted">{short(a, 10, 8)}</div>
          <div className="overflow-hidden rounded-xl border border-line">
            {found.map(({ c, s }) => {
              const loading = busy.has(srcKey(c, a)) || (step === 'sync' && !s)
              const hs = (s?.holdings ?? []).map(info).filter(x => !x.spam)
              return (
                <div key={c} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                  <ChainDot chain={c} size={22} /><span className="w-28 text-[14px] font-medium">{CHAINS[c].name}</span>
                  <span className="flex flex-1 items-center gap-1 overflow-hidden">{loading ? <span className="inline-flex items-center gap-1.5 text-[13px] text-muted"><Loader2 className="h-4 w-4 animate-spin" />{L('Consultando…', 'Checking…')}</span> : s?.error && !s.holdings ? <span className="text-[13px] text-out">{L('Sin respuesta del servicio gratuito', 'No response from the free service')}</span> : hs.length ? hs.slice(0, 7).map(h => <CoinLogo key={h.key} asset={h} size={24} showChain={false} />) : <span className="text-[13px] text-faint">{s?.holdings?.length ? L('Solo tokens sin precio', 'Only unpriced tokens') : L('Sin saldo', 'No balance')}</span>}</span>
                  {!loading && (s?.error && !s.holdings ? <XCircle className="h-5 w-5 text-out" /> : hs.length ? <CheckCircle2 className="h-5 w-5 text-in" /> : null)}
                </div>
              )
            })}
          </div>
          {step === 'done' && <div className="rounded-xl bg-in/10 p-4 text-[14px]"><b>{withBal.length ? L(`Hemos encontrado ${nAssets} criptomoneda(s) en ${withBal.length} red(es).`, `We found ${nAssets} asset(s) on ${withBal.length} network(s).`) : L('No hemos encontrado saldo en esta dirección.', 'We found no balance at this address.')}</b><div className="text-[13px] text-muted">{failed.length ? L('Algunas redes no han respondido: pulsa «Actualizar» dentro de un rato. ', 'Some networks did not respond: press "Refresh" in a while. ') : ''}{L('La wallet queda guardada solo en este dispositivo.', 'The wallet is saved only on this device.')}</div></div>}
        </div>
      )}
    </Modal>
  )
}

function WalletRow({ id, onDelete, onRename, onShare }: { id: string; onDelete: () => void; onRename: () => void; onShare: () => void }) {
  const { go, wallets, refreshWallet, setParam, toast, L, readonly: shared } = useApp()
  const [grp, setGrp] = useState(false)
  const w = wallets.find(x => x.id === id)!
  const s = useWalletStatus()(w)
  const { total } = usePortfolio(id)
  const chains = s.chainsWithBalance.length ? s.chainsWithBalance : [...new Set(w.addresses.flatMap(a => a.chains))]
  const value = s.neverLoaded.length === w.addresses.reduce((n, a) => n + a.chains.length, 0) ? null : total
  return (
    <Card className="rounded-2xl transition-shadow hover:shadow-pop">
      <div className="flex items-center gap-4 p-4 md:p-5">
        <button onClick={() => go('/wallets/' + w.id)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
          <WalletAvatar kind={w.kind} name={w.name} size={52} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[17px] font-semibold">{w.name}</div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">{chains.map(c => <span key={c} className="inline-flex items-center gap-1"><ChainDot chain={c} size={14} />{CHAINS[c].name}</span>)}<span className="text-faint">·</span>{w.addresses.length} {w.addresses.length === 1 ? L('dirección', 'address') : L('direcciones', 'addresses')}</div>
            <div className={cn('mt-1 text-[12.5px]', s.errors.length ? 'text-pending' : 'text-faint')}>{s.loading ? L('Actualizando…', 'Refreshing…') : s.errors.length ? (s.updatedAt ? L(`⚠ No se pudo actualizar. Mostramos los datos de ${ago(s.updatedAt)}.`, `⚠ Could not refresh. Showing data from ${ago(s.updatedAt)}.`) : L('⚠ No se pudo consultar. Prueba a actualizar en unos minutos.', '⚠ Could not be read. Try refreshing in a few minutes.')) : s.updatedAt ? L(`Actualizada ${ago(s.updatedAt)}`, `Updated ${ago(s.updatedAt)}`) : ''}</div>
          </div>
          <div className="hidden text-right sm:block"><div className="text-[20px] font-semibold tracking-tight">{value == null ? <span className="text-faint">—</span> : <Money usd={value} />}</div><div className="text-[12.5px] text-muted"><OtherMoney usd={value} /></div></div>
        </button>
        <Popover width="w-56" trigger={(_o, t) => <Button variant="ghost" size="icon" onClick={t} aria-label={L('Opciones', 'Options')}><MoreHorizontal className="h-5 w-5" /></Button>}>
          {close => <div className="p-1 text-[14px]">
            <button onClick={() => { close(); refreshWallet(w.id).then(() => toast({ title: L(`${w.name} actualizada`, `${w.name} refreshed`), kind: 'ok' })) }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 hover:bg-raised"><RefreshCw className="h-4 w-4" />{L('Actualizar', 'Refresh')}</button>
            {!shared && <button onClick={() => { close(); onShare() }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 hover:bg-raised"><Share2 className="h-4 w-4" />{L('Compartir (solo lectura)', 'Share (read-only)')}</button>}
            {!shared && <><button onClick={() => { close(); onRename() }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 hover:bg-raised"><Pencil className="h-4 w-4" />{L('Cambiar nombre', 'Rename')}</button>
            <button onClick={() => { close(); setGrp(true) }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 hover:bg-raised"><FolderOpen className="h-4 w-4" />{w.group ? L('Cambiar de grupo', 'Change group') : L('Poner en un grupo', 'Add to a group')}</button>
            <button onClick={() => { close(); setParam('to', w.id); setParam('modal', 'add') }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 hover:bg-raised"><Plus className="h-4 w-4" />{L('Añadir dirección', 'Add address')}</button>
            <button onClick={() => { close(); onDelete() }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-out hover:bg-out/10"><Trash2 className="h-4 w-4" />{L('Eliminar', 'Delete')}</button></>}
          </div>}
        </Popover>
      </div>
      <div className="flex items-center justify-between border-t border-line px-4 py-2.5 sm:hidden"><span className="text-[13px] text-muted">{L('Valor', 'Value')}</span><span className="text-[17px] font-semibold">{value == null ? '—' : <Money usd={value} />}</span></div>
      <GroupModal id={grp ? w.id : null} onClose={() => setGrp(false)} />
    </Card>
  )
}

export function RenameModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { wallets, renameWallet, L } = useApp()
  const w = wallets.find(x => x.id === id)
  const [v, setV] = useState('')
  useEffect(() => setV(w?.name ?? ''), [id]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal open={!!w} onClose={onClose} title={L('Cambiar nombre', 'Rename')} footer={<><Button variant="ghost" size="lg" onClick={onClose}>{L('Cancelar', 'Cancel')}</Button><Button variant="primary" size="lg" disabled={!v.trim()} onClick={() => { renameWallet(id!, v); onClose() }}>{L('Guardar', 'Save')}</Button></>}>
      <Input value={v} maxLength={60} onChange={e => setV(e.target.value)} className="[&_input]:h-12 [&_input]:text-[15px]" />
    </Modal>
  )
}
export function DeleteModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { wallets, removeWallet, toast, go, L } = useApp()
  const w = wallets.find(x => x.id === id)
  return (
    <Modal open={!!w} onClose={onClose} title={L('¿Eliminar esta wallet?', 'Delete this wallet?')} subtitle={L('Solo se borra de esta aplicación. Tus criptomonedas no se ven afectadas.', 'It is only removed from this app. Your crypto is not affected.')} footer={<><Button variant="ghost" size="lg" onClick={onClose}>{L('Cancelar', 'Cancel')}</Button><Button variant="danger" size="lg" onClick={() => { removeWallet(id!); onClose(); go('/wallets'); toast({ title: L('Wallet eliminada de este dispositivo', 'Wallet removed from this device'), kind: 'info' }) }}><Trash2 className="h-4 w-4" />{L('Eliminar', 'Delete')}</Button></>}>
      <p className="text-[14px]"><b>{w?.name}</b>. {L('Puedes volver a añadirla cuando quieras pegando su dirección pública.', 'You can add it again any time by pasting its public address.')}</p>
    </Modal>
  )
}

/** Campo de grupo: texto libre con los grupos que ya existen como atajos. */
export function GroupField({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const { wallets, L } = useApp()
  const names = [...new Set(wallets.map(w => w.group).filter((g): g is string => !!g))].sort()
  const sugg = [...new Set([...names, L('Personal', 'Personal'), L('Empresa', 'Business'), L('Ahorro', 'Savings')])].slice(0, 8)
  return (
    <div>
      <div className="mb-1.5 text-[13px] font-medium">{L('Grupo (opcional)', 'Group (optional)')}</div>
      <Input value={value} maxLength={40} autoFocus={autoFocus} onChange={e => onChange(e.target.value)} placeholder={L('Por ejemplo: Personal, Empresa, Ahorro', 'For example: Personal, Business, Savings')} />
      <div className="mt-2 flex flex-wrap gap-1.5">{sugg.map(g => <button key={g} type="button" onClick={() => onChange(value === g ? '' : g)} className={cn('rounded-full border px-3 py-1 text-[12.5px]', value === g ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-line text-muted hover:text-fg')}>{g}</button>)}</div>
    </div>
  )
}

export function GroupModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { wallets, setGroup, toast, L } = useApp()
  const w = wallets.find(x => x.id === id)
  const [v, setV] = useState('')
  useEffect(() => setV(w?.group ?? ''), [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (g: string) => { setGroup(id!, g); onClose(); toast({ title: g.trim() ? L(`${w!.name} está ahora en «${g.trim()}»`, `${w!.name} is now in "${g.trim()}"`) : L(`${w!.name} ya no está en ningún grupo`, `${w!.name} is no longer in a group`), kind: 'ok' }) }
  return (
    <Modal open={!!w} onClose={onClose} title={L('Grupo de la wallet', 'Wallet group')} subtitle={w?.name}
      footer={<>{w?.group && <Button variant="ghost" size="lg" className="mr-auto text-out" onClick={() => save('')}>{L('Quitar del grupo', 'Remove from group')}</Button>}<Button variant="ghost" size="lg" onClick={onClose}>{L('Cancelar', 'Cancel')}</Button><Button variant="primary" size="lg" onClick={() => save(v)}>{L('Guardar', 'Save')}</Button></>}>
      <GroupField value={v} onChange={setV} autoFocus />
      <p className="mt-3 text-[12.5px] text-muted">{L('Los grupos sirven para ver el total por separado (por ejemplo, lo personal y lo de la empresa) y para filtrar movimientos y exportaciones.', 'Groups let you see separate totals (e.g. personal and business) and filter activity and exports.')}</p>
    </Modal>
  )
}

export default function Wallets() {
  const { route, setParam, wallets, L, readonly: shared } = useApp()
  const [share, setShare] = useState<string[] | null>(null)
  const [del, setDel] = useState<string | null>(null)
  const [ren, setRen] = useState<string | null>(null)
  const { byGroup } = useWalletTotals()
  const groupNames = [...new Set(wallets.map(w => w.group).filter((g): g is string => !!g))].sort()
  const g = route.params.get('g') ?? 'all'
  const sections: [string, typeof wallets][] = !groupNames.length ? [['', wallets]]
    : g !== 'all' ? [[g, wallets.filter(w => (w.group || '-') === g)]]
    : [...groupNames.map(n => [n, wallets.filter(w => w.group === n)] as [string, typeof wallets]), ['-', wallets.filter(w => !w.group)] as [string, typeof wallets]].filter(([, l]) => l.length)
  const row = (w: (typeof wallets)[number]) => <WalletRow key={w.id} id={w.id} onDelete={() => setDel(w.id)} onRename={() => setRen(w.id)} onShare={() => setShare([w.id])} />
  return (
    <div className="animate-fade-in">
      <PageTitle title={L('Mis wallets', 'My wallets')} subtitle={window.RTWAccount?.uid ? L('Sincronizadas con tu cuenta: las verás en todos tus dispositivos.', 'Synced with your account: you will see them on all your devices.') : L('Guardadas solo en este dispositivo. Puedes llevarlas a otro con una copia de seguridad (Configuración).', 'Saved only on this device. Move them to another one with a backup (Settings).')} right={shared ? undefined : <><Button variant="outline" size="lg" disabled={!wallets.length} onClick={() => setShare(wallets.map(w => w.id))}><Share2 className="h-4 w-4" />{L('Compartir', 'Share')}</Button><Button variant="primary" size="lg" onClick={() => setParam('modal', 'add')}><Plus className="h-5 w-5" />{L('Añadir wallet', 'Add wallet')}</Button></>} />
      {groupNames.length > 0 && (
        <div className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="tablist" aria-label={L('Grupos', 'Groups')}>
          {[['all', L('Todas', 'All')], ...groupNames.map(n => [n, n]), ['-', L('Sin grupo', 'No group')]].map(([id, label]) => <button key={id} role="tab" aria-selected={g === id} onClick={() => setParam('g', id === 'all' ? null : id)} className={cn('shrink-0 rounded-full border px-3.5 py-1.5 text-[13.5px]', g === id ? 'border-primary bg-primary text-primary-fg font-medium' : 'border-line bg-surface text-muted hover:text-fg')}>{label}</button>)}
        </div>
      )}
      <div className="space-y-3">
        {sections.map(([name, list]) => groupNames.length ? (
          <section key={name || 'x'} className="space-y-3">
            <div className="flex items-baseline justify-between gap-3 px-1 pt-1"><h2 className="flex items-center gap-2 text-[15px] font-semibold"><FolderOpen className="h-4 w-4 text-primary" />{name === '-' ? L('Sin grupo', 'No group') : name}<span className="text-[12.5px] font-normal text-muted">· {list.length}</span></h2><span className="text-[15px] font-semibold">{list.length ? (byGroup.get(name === '-' ? '' : name)?.total == null ? <span className="text-faint">—</span> : <Money usd={byGroup.get(name === '-' ? '' : name)!.total} />) : null}</span></div>
            {list.map(row)}
            {!list.length && <Card className="rounded-2xl py-8 text-center text-[14px] text-muted">{L('No hay wallets en este grupo.', 'No wallets in this group.')}</Card>}
          </section>
        ) : <div key="all" className="space-y-3">{list.map(row)}</div>)}
        {!shared && <button onClick={() => setParam('modal', 'add')} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-6 text-[15px] font-medium text-muted hover:border-primary/40 hover:text-primary"><Plus className="h-5 w-5" />{wallets.length ? L('Añadir otra wallet', 'Add another wallet') : L('Añadir mi primera wallet', 'Add my first wallet')}</button>}
      </div>
      <AddWalletModal open={!shared && route.params.get('modal') === 'add'} toWallet={route.params.get('to')} onClose={() => { setParam('modal', null); setParam('to', null) }} />
      <DeleteModal id={del} onClose={() => setDel(null)} />
      <RenameModal id={ren} onClose={() => setRen(null)} />
      <ShareModal walletIds={share} onClose={() => setShare(null)} />
    </div>
  )
}

/** Enlace de solo lectura para enseñar saldos a otra persona sin darle acceso a tu cuenta. */
export function ShareModal({ walletIds, onClose }: { walletIds: string[] | null; onClose: () => void }) {
  const { wallets, L } = useApp()
  const [names, setNames] = useState(false)
  const list = wallets.filter(w => walletIds?.includes(w.id))
  const link = walletIds ? shareLink(list, names) : ''
  return (
    <Modal open={!!walletIds} onClose={onClose} width="max-w-[560px]" title={L('Compartir en solo lectura', 'Share read-only')} subtitle={list.length === 1 ? list[0].name : L(`${list.length} wallets`, `${list.length} wallets`)}
      footer={<Button variant="primary" size="lg" onClick={onClose}>{L('Hecho', 'Done')}</Button>}>
      <div className="space-y-4 text-[14px]">
        <p>{L('Quien abra este enlace verá los saldos y movimientos de estas direcciones, sin poder modificar nada y sin acceder a tu cuenta. En su dispositivo no se guarda nada.', 'Whoever opens this link will see the balances and activity of these addresses, without being able to change anything or access your account. Nothing is saved on their device.')}</p>
        <Checkbox checked={names} onChange={setNames} label={<span>{L('Incluir los nombres de las wallets', 'Include wallet names')}</span>} />
        <div className="flex items-center gap-2 rounded-xl border border-line bg-raised/60 p-2.5"><input readOnly value={link} onFocus={e => e.currentTarget.select()} className="min-w-0 flex-1 bg-transparent font-mono text-[12px] outline-none" /><CopyButton value={link} label={L('Copiar enlace', 'Copy link')} /></div>
        <p className="rounded-xl bg-pending/10 p-3 text-[12.5px]">{L('Importante: el enlace contiene las direcciones públicas. Cualquiera que lo tenga podrá ver estos saldos, así que compártelo solo con quien quieras. Los comentarios de tus movimientos no se incluyen.', 'Important: the link contains the public addresses. Anyone who has it can see these balances, so only share it with people you trust. Your movement comments are not included.')}</p>
      </div>
    </Modal>
  )
}
