import { ArrowDownLeft, ArrowUpRight, ExternalLink, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CHAINS, type ChainId } from '../lib/chains'
import { altCur, fiat, money, short } from '../lib/format'
import { TAG_INFO, type TagId } from '../lib/tags'
import type { AssetInfo } from '../lib/portfolio'
import { KIND_LABEL, useApp, type WalletKind } from '../lib/store'
import { cn, CopyButton } from './ui'
import logoUrl from '../assets/logo.svg'

/** Logotipo de Romero’s Tracker Wallets. */
export function LogoMark({ size = 52 }: { size?: number }) {
  return <img src={logoUrl} width={size} height={size} className="shrink-0" style={{ objectFit: 'contain' }} alt="" aria-hidden />
}
export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5" aria-label="Romero’s Tracker Wallets" title="Romero’s Tracker Wallets">
      <LogoMark size={compact ? 36 : 52} />
      {!compact && <div className="leading-tight"><div className="text-[15px] font-semibold tracking-tight">Romero’s</div><div className="text-[11.5px] text-muted">Tracker Wallets</div></div>}
    </div>
  )
}

export function ChainDot({ chain, size = 18 }: { chain: ChainId; size?: number }) {
  const c = CHAINS[chain]
  return <span title={c.name} className="inline-grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-surface" style={{ width: size, height: size, background: c.color, fontSize: size * 0.5 }}>{c.letter}</span>
}
export function ChainPill({ chain }: { chain: ChainId }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1 text-[12.5px] font-medium"><ChainDot chain={chain} size={16} />{CHAINS[chain].name}</span>
}

const COLORS: Record<string, string> = { BTC: '#F7931A', ETH: '#627EEA', WETH: '#627EEA', USDT: '#26A17B', USDC: '#2775CA', 'USDC.E': '#2775CA', SOL: '#14B8A6', TRX: '#EB0029', BNB: '#E5B200', WBNB: '#E5B200', POL: '#8247E5', MATIC: '#8247E5', AVAX: '#E84142', EURC: '#1E5BD8', DAI: '#F5AC37', LINK: '#2A5ADA', ARB: '#2D9CDB', OP: '#EF4444' }
const hashColor = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 45% 45%)` }

/** Logo de la cripto: imagen del proveedor si existe; si no, monograma con su color. */
export function CoinLogo({ asset, size = 40, showChain = true }: { asset: Pick<AssetInfo, 'symbol' | 'chain' | 'contract' | 'spam' | 'logo'>; size?: number; showChain?: boolean }) {
  const [broken, setBroken] = useState(false)
  const sym = (asset.symbol || '?').slice(0, 4)
  const isBtc = asset.chain === 'bitcoin' && !asset.contract
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {asset.logo && !broken && !asset.spam
        ? <img src={asset.logo} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken(true)} className="h-full w-full rounded-full bg-raised object-cover" />
        : <span className="grid h-full w-full place-items-center rounded-full font-bold text-white" style={{ background: asset.spam ? '#6B7280' : COLORS[sym.toUpperCase()] ?? (asset.contract ? hashColor(sym) : CHAINS[asset.chain].color), fontSize: size * (sym.length >= 4 ? 0.24 : sym.length === 3 ? 0.29 : 0.36) }}>{isBtc ? '₿' : sym}</span>}
      {showChain && asset.contract && <span className="absolute -bottom-0.5 -right-0.5"><ChainDot chain={asset.chain} size={Math.round(size * 0.44)} /></span>}
    </span>
  )
}
const KIND_COLOR: Record<WalletKind, string> = { ledger: '#111827', trezor: '#0F7B5F', metamask: '#E8831D', trust: '#3375BB', phantom: '#7C5CE0', exchange: '#475569', other: '#64748B' }
export function WalletAvatar({ kind, size = 44, name }: { kind: WalletKind; size?: number; name?: string }) {
  const letter = (kind === 'other' && name ? name.replace(/^(mi|my)\s+/i, '') : KIND_LABEL[kind]).slice(0, 1).toUpperCase()
  return <span className="grid shrink-0 place-items-center rounded-2xl font-semibold text-white" style={{ width: size, height: size, background: KIND_COLOR[kind] ?? KIND_COLOR.other, fontSize: size * 0.36 }} title={KIND_LABEL[kind]}>{letter}</span>
}

export function Money({ usd, className, compact, dp }: { usd: number | null; className?: string; compact?: boolean; dp?: number }) {
  const { currency, L } = useApp()
  if (usd == null) return <span className={cn('text-faint', className)}>{L('Sin precio', 'No price')}</span>
  return <span className={cn('tnum', className)}>{money(usd, currency, { compact, dp: dp ?? 2 })}</span>
}
export function OtherMoney({ usd, className }: { usd: number | null; className?: string }) {
  const { currency } = useApp()
  if (usd == null) return null
  return <span className={cn('tnum', className)}>{money(usd, altCur(currency), { dp: 2 })}</span>
}
/** Valor histórico de un movimiento en la moneda principal (precio y tipo de cambio de su fecha). */
export function HistMoney({ v, ts, className }: { v: { usd: number | null; eur: number | null } | undefined; ts: number; className?: string }) {
  const { currency, histIn } = useApp()
  return <span className={cn('tnum', className)}>{fiat(histIn(v, ts), currency, { dp: 2 })}</span>
}
/** Etiqueta de un movimiento (Pago, Cobro, Traspaso…). */
export function TagBadge({ tag, auto, className }: { tag: TagId; auto?: boolean; className?: string }) {
  const { L } = useApp()
  const t = TAG_INFO[tag]
  const label = tag === 'traspaso' ? L('Traspaso', 'Transfer') : L(t.es, t.en)
  return <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-px text-[11px] font-medium', className)} style={{ background: t.color + '1f', color: t.color }} title={auto ? L('Etiqueta automática: la otra dirección también es tuya', 'Automatic tag: the other address is also yours') : L(t.es, t.en)}><span className="h-1.5 w-1.5 rounded-full" style={{ background: t.color }} />{label}{auto && ' ·A'}</span>
}
export const fmtAmount = (n: number) => new Intl.NumberFormat(document.documentElement.lang === 'en' ? 'en-US' : 'es-ES', { maximumFractionDigits: n === 0 ? 0 : Math.abs(n) < 0.0001 ? 10 : Math.abs(n) < 1 ? 6 : Math.abs(n) < 100 ? 4 : 2, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions).format(n)

export function ExplorerLink({ chain, address, hash, className, children }: { chain: ChainId; address?: string; hash?: string; className?: string; children?: ReactNode }) {
  const { L } = useApp()
  const c = CHAINS[chain]
  const href = hash ? c.explorer.tx(hash) : c.explorer.address(address!)
  return <a href={href} target="_blank" rel="noopener noreferrer" title={L(`Ver en ${c.explorer.name}`, `View on ${c.explorer.name}`)} className={className ?? 'inline-grid h-6 w-6 place-items-center rounded-md text-faint hover:bg-raised hover:text-fg'}>{children ?? <ExternalLink className="h-3.5 w-3.5" />}</a>
}
export function Addr({ value, chain, tx, n = [6, 4], className }: { value: string; chain?: ChainId; tx?: boolean; n?: [number, number]; className?: string }) {
  const { L } = useApp()
  if (!value) return <span className="text-faint">—</span>
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)}>
      <span className="font-mono text-[12.5px] text-muted" title={value}>{short(value, n[0], n[1])}</span>
      <CopyButton value={value} label={L('Copiar', 'Copy')} />
      {chain && <ExplorerLink chain={chain} {...(tx ? { hash: value } : { address: value })} />}
    </span>
  )
}
export function DirBadge({ dir, big }: { dir: 'in' | 'out'; big?: boolean }) {
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-full', big ? 'h-11 w-11' : 'h-9 w-9', dir === 'in' ? 'bg-in/15 text-in' : 'bg-out/15 text-out')}>
      {dir === 'in' ? <ArrowDownLeft className={big ? 'h-5 w-5' : 'h-4 w-4'} /> : <ArrowUpRight className={big ? 'h-5 w-5' : 'h-4 w-4'} />}
    </span>
  )
}
export function WatchOnlyNote({ onClose }: { onClose?: () => void }) {
  const { L } = useApp()
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/[.06] px-4 py-3 text-[13.5px]">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <p className="flex-1 text-fg/90">{L('Esta aplicación únicamente consulta información pública de blockchain. Nunca tiene acceso a tus criptomonedas ni puede mover tus fondos.', 'This app only reads public blockchain information. It never has access to your crypto and cannot move your funds.')}</p>
      {onClose && <button onClick={onClose} className="text-[12.5px] font-medium text-primary">{L('Entendido', 'Got it')}</button>}
    </div>
  )
}
export function PageTitle({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-[26px] font-semibold tracking-tight md:text-[30px]">{title}</h1>{subtitle && <p className="mt-1 text-[14px] text-muted">{subtitle}</p>}</div>
      {right && <div className="flex flex-wrap gap-2">{right}</div>}
    </div>
  )
}
