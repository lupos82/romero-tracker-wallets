/** Etiquetas de movimientos. «traspaso» = entre wallets propias (no es una entrada ni salida real). */
export const TAGS = ['pago', 'cobro', 'compra', 'venta', 'traspaso', 'comision', 'otro'] as const
export type TagId = (typeof TAGS)[number]
/** Valor guardado: una etiqueta o «none» (el usuario ha quitado la etiqueta automática). */
export type TagValue = TagId | 'none'

export const TAG_INFO: Record<TagId, { es: string; en: string; color: string }> = {
  pago: { es: 'Pago', en: 'Payment', color: '#E11D48' },
  cobro: { es: 'Cobro', en: 'Income', color: '#059669' },
  compra: { es: 'Compra', en: 'Buy', color: '#2563EB' },
  venta: { es: 'Venta', en: 'Sell', color: '#D97706' },
  traspaso: { es: 'Traspaso entre mis wallets', en: 'Transfer between my wallets', color: '#7C3AED' },
  comision: { es: 'Comisión', en: 'Fee', color: '#64748B' },
  otro: { es: 'Otro', en: 'Other', color: '#0891B2' },
}
export const isTag = (v: unknown): v is TagId => typeof v === 'string' && (TAGS as readonly string[]).includes(v)

export function cleanTags(v: unknown): Record<string, TagValue> | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
  const out: Record<string, TagValue> = {}
  for (const [k, t] of Object.entries(v as Record<string, unknown>).slice(0, 3000)) if (k.length <= 200 && (isTag(t) || t === 'none')) out[k] = t as TagValue
  return Object.keys(out).length ? out : undefined
}
export const cleanGroup = (g: unknown) => (typeof g === 'string' && g.trim() ? g.trim().slice(0, 40) : undefined)
