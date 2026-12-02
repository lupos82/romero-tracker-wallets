import writeExcelFile from 'write-excel-file/browser'

export type Cell = string | number | null
export interface Table { headers: string[]; rows: Cell[][]; widths?: number[] }

/** CSV con separador «;» (Excel en español), BOM UTF-8 y protección frente a fórmulas. */
export function toCsv(t: Table): Blob {
  const esc = (v: Cell) => {
    if (v == null) return ''
    let s = typeof v === 'number' ? String(v) : v
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = "'" + s
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const text = [t.headers, ...t.rows].map(r => r.map(esc).join(';')).join('\r\n')
  return new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })
}

/** Excel (.xlsx) generado en el propio navegador. Direcciones, hashes y cantidades exactas van como texto. */
export async function toXlsx(t: Table, sheet: string): Promise<Blob> {
  const data = [
    t.headers.map(h => ({ value: h, fontWeight: 'bold' as const })),
    ...t.rows.map(r => r.map(v => (v == null ? null : typeof v === 'number' ? { value: v, type: Number, format: '#,##0.00' } : { value: v, type: String }))),
  ]
  return writeExcelFile(data as any, { sheet, columns: (t.widths ?? t.headers.map(() => 16)).map(width => ({ width })), stickyRowsCount: 1 } as any).toBlob()
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
