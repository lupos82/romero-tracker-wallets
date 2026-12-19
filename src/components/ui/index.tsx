/**
 * Componentes básicos de la interfaz (estilo shadcn/ui: cva + tailwind-merge).
 */
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Check, ChevronDown, Copy, X } from 'lucide-react'

export const cn = (...i: ClassValue[]) => twMerge(clsx(i))

// ---------- Button ----------
const button = cva('focus-ring inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background,color,border,box-shadow,transform] active:scale-[.98] disabled:pointer-events-none disabled:opacity-50 select-none', {
  variants: {
    variant: {
      primary: 'bg-primary text-primary-fg shadow-[inset_0_1px_0_rgb(255_255_255/.18)] hover:bg-primary/90',
      secondary: 'bg-raised text-fg border border-line hover:border-line-strong hover:bg-raised/70',
      outline: 'border border-line bg-surface text-fg hover:bg-raised',
      ghost: 'text-muted hover:text-fg hover:bg-raised',
      danger: 'bg-out/10 text-out border border-out/25 hover:bg-out/15',
    },
    size: { xs: 'h-7 px-2 text-xs rounded-md', sm: 'h-8 px-3 text-[13px] rounded-md', md: 'h-9 px-3.5 text-sm rounded-lg', lg: 'h-11 px-5 text-sm rounded-lg', icon: 'h-8 w-8 rounded-md', 'icon-sm': 'h-7 w-7 rounded-md' },
  },
  defaultVariants: { variant: 'secondary', size: 'md' },
})
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...p }, ref) => <button ref={ref} className={cn(button({ variant, size }), className)} {...p} />)

// ---------- Card ----------
export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-xl border border-line bg-surface shadow-card', className)} {...p}>{children}</div>
}
export function CardHeader({ title, subtitle, right, className, icon }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 px-4 pt-4 pb-3', className)}>
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-fg">{icon}{title}</div>
        {subtitle && <div className="mt-0.5 text-xs text-muted">{subtitle}</div>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-1.5">{right}</div>}
    </div>
  )
}

// ---------- Badge ----------
const badge = cva('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap', {
  variants: {
    tone: {
      neutral: 'border-line bg-raised text-muted', primary: 'border-primary/25 bg-primary/10 text-primary', in: 'border-in/25 bg-in/10 text-in', out: 'border-out/25 bg-out/10 text-out',
      internal: 'border-internal/25 bg-internal/10 text-internal', swap: 'border-swap/25 bg-swap/10 text-swap', pending: 'border-pending/30 bg-pending/10 text-pending', teal: 'border-teal/25 bg-teal/10 text-teal',
    },
  },
  defaultVariants: { tone: 'neutral' },
})
export type Tone = NonNullable<VariantProps<typeof badge>['tone']>
export function Badge({ tone, className, children, title }: { tone?: Tone; className?: string; children: ReactNode; title?: string }) {
  return <span title={title} className={cn(badge({ tone }), className)}>{children}</span>
}

// ---------- Inputs ----------
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode }>(({ className, icon, ...p }, ref) => (
  <div className={cn('relative flex items-center', className)}>
    {icon && <span className="pointer-events-none absolute left-2.5 text-faint">{icon}</span>}
    <input ref={ref} className={cn('focus-ring h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-faint hover:border-line-strong', icon && 'pl-8')} {...p} />
  </div>
))
export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn('relative', className)}>
      <select className="focus-ring h-9 w-full appearance-none rounded-lg border border-line bg-surface pl-3 pr-8 text-sm text-fg hover:border-line-strong" {...p}>{children}</select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-faint" />
    </div>
  )
}
export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return <div className="mb-1.5 flex items-baseline justify-between text-xs font-medium text-muted"><span>{children}</span>{hint && <span className="font-normal text-faint">{hint}</span>}</div>
}
export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (b: boolean) => void; label?: ReactNode }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={e => { e.stopPropagation(); onChange(!checked) }} className="focus-ring inline-flex items-center gap-2 rounded text-sm text-fg">
      <span className={cn('grid h-4 w-4 place-items-center rounded-[5px] border transition-colors', checked ? 'border-primary bg-primary text-white' : 'border-line-strong bg-surface')}>{checked && <Check className="h-3 w-3" strokeWidth={3} />}</span>
      {label}
    </button>
  )
}
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (b: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn('focus-ring relative h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-line-strong')}>
      <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
    </button>
  )
}

// ---------- Segmented ----------
export function Segmented<T extends string>({ value, onChange, options, size = 'sm', className }: { value: T; onChange: (v: T) => void; options: { id: T; label: ReactNode; title?: string }[]; size?: 'xs' | 'sm'; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-lg border border-line bg-raised/60 p-0.5', className)} role="tablist">
      {options.map(o => (
        <button key={o.id} role="tab" title={o.title} aria-selected={value === o.id} onClick={() => onChange(o.id)}
          className={cn('focus-ring inline-flex items-center gap-1.5 rounded-md font-medium transition-all', size === 'xs' ? 'h-6 px-2 text-[11px]' : 'h-7 px-2.5 text-xs',
            value === o.id ? 'bg-surface text-fg shadow-card ring-1 ring-line' : 'text-muted hover:text-fg')}>{o.label}</button>
      ))}
    </div>
  )
}
export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: ReactNode; count?: number }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)} className={cn('focus-ring relative -mb-px flex items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-[13px] font-medium transition-colors',
          value === t.id ? 'text-fg after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary' : 'text-muted hover:text-fg')}>
          {t.label}{t.count != null && <span className="rounded bg-raised px-1 text-[10px] text-muted tnum">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

// ---------- Overlays ----------
export function Modal({ open, onClose, title, subtitle, children, footer, width = 'max-w-lg', icon }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: string; icon?: ReactNode }) {
  useEffect(() => { if (!open) return; const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade-in bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal className={cn('relative flex max-h-[92vh] w-full animate-pop-in flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-pop sm:rounded-2xl', width)}>
        <div className="safe-top flex items-start gap-3 border-b border-line px-5 py-4">
          {icon && <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-raised text-primary">{icon}</div>}
          <div className="min-w-0 flex-1"><div className="text-[15px] font-semibold">{title}</div>{subtitle && <div className="mt-0.5 text-xs text-muted">{subtitle}</div>}</div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Cerrar"><X className="h-4 w-4" /></Button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="safe-bottom flex flex-wrap items-center justify-end gap-2 border-t border-line bg-raised/40 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}
export function Sheet({ open, onClose, title, subtitle, children, footer, width = 'sm:max-w-[520px]' }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => { if (!open) return; const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 animate-fade-in bg-black/30" onClick={onClose} />
      <aside role="dialog" aria-modal className={cn('absolute inset-y-0 right-0 flex w-full animate-slide-in-right flex-col border-l border-line bg-surface shadow-pop', width)}>
        <div className="safe-top flex items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1"><div className="text-[15px] font-semibold">{title}</div>{subtitle && <div className="mt-0.5 text-xs text-muted">{subtitle}</div>}</div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Cerrar panel"><X className="h-4 w-4" /></Button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="safe-bottom flex items-center gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </aside>
    </div>
  )
}
export function Popover({ trigger, children, align = 'right', width = 'w-80' }: { trigger: (open: boolean, toggle: () => void) => ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; width?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!open) return; const on = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }; document.addEventListener('mousedown', on); return () => document.removeEventListener('mousedown', on) }, [open])
  return (
    <div ref={ref} className="relative">
      {trigger(open, () => setOpen(o => !o))}
      {open && <div className={cn('absolute top-full z-50 mt-2 animate-pop-in rounded-xl border border-line bg-surface p-1 shadow-pop', width, align === 'right' ? 'right-0' : 'left-0')}>{children(() => setOpen(false))}</div>}
    </div>
  )
}
export function Tip({ text, children, className }: { text: string; children: ReactNode; className?: string }) {
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {children}
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 hidden w-max max-w-[260px] -translate-x-1/2 rounded-md border border-line bg-fg px-2 py-1 text-[11px] font-normal leading-snug text-bg shadow-pop group-hover/tip:block">{text}</span>
    </span>
  )
}

// ---------- Misc ----------
export function CopyButton({ value, className, label = 'Copiar' }: { value: string; className?: string; label?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button aria-label={label} title={label} onClick={e => { e.stopPropagation(); navigator.clipboard?.writeText(value).catch(() => {}); setOk(true); setTimeout(() => setOk(false), 1200) }}
      className={cn('focus-ring inline-grid h-6 w-6 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-fg', className)}>
      {ok ? <Check className="h-3.5 w-3.5 text-in" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}
export function Kbd({ children }: { children: ReactNode }) { return <kbd className="rounded border border-line bg-raised px-1.5 py-0.5 font-mono text-[10px] text-muted">{children}</kbd> }
export function Progress({ value, tone = 'primary', className }: { value: number; tone?: 'primary' | 'in' | 'out' | 'pending'; className?: string }) {
  const c = { primary: 'bg-primary', in: 'bg-in', out: 'bg-out', pending: 'bg-pending' }[tone]
  return <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-raised', className)}><div className={cn('h-full rounded-full transition-[width] duration-500', c)} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('relative overflow-hidden rounded-md bg-raised', className)}><div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/5 to-transparent" /></div>
}
export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-line bg-raised text-muted">{icon}</div>
      <div className="text-sm font-semibold">{title}</div>
      <div className="mt-1 max-w-sm text-xs text-muted">{body}</div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
export function Dot({ className }: { className?: string }) { return <span className={cn('inline-block h-1.5 w-1.5 shrink-0 rounded-full', className)} /> }
