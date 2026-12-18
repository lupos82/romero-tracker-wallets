import { useEffect, useState } from 'react'
import { ymd } from './format'
import { usePortfolio, useWalletStatus } from './portfolio'
import { loadLocal, saveLocal } from './storage'
import { useApp } from './store'

/** Un punto por día: valor total en USD y en EUR (con el cambio de ese día). */
export interface DayPoint { d: string; u: number; e: number | null }
const KEY = 'history'
const MAX_DAYS = 1100

const listeners = new Set<() => void>()
export function readHistory(): DayPoint[] { return loadLocal<DayPoint[]>(KEY, []) }

/**
 * Guarda el patrimonio del día cada vez que se actualizan los saldos, solo si
 * todas las redes han respondido (un total incompleto falsearía el gráfico).
 */
export function useHistoryRecorder() {
  const { lastRefresh, refreshing, wallets, shared, fx } = useApp()
  const { total } = usePortfolio()
  const status = useWalletStatus()
  useEffect(() => {
    if (shared || refreshing || !lastRefresh || !wallets.length) return
    if (wallets.some(w => { const s = status(w); return s.loading || s.errors.length || s.neverLoaded.length })) return
    const d = ymd(lastRefresh)
    const list = readHistory().filter(p => p.d !== d)
    list.push({ d, u: Math.round(total * 100) / 100, e: fx ? Math.round(total * fx.rate * 100) / 100 : null })
    list.sort((a, b) => (a.d < b.d ? -1 : 1))
    saveLocal(KEY, list.slice(-MAX_DAYS))
    listeners.forEach(f => f())
  }, [lastRefresh, refreshing, total]) // eslint-disable-line react-hooks/exhaustive-deps
}

export function useHistory(): DayPoint[] {
  const [h, setH] = useState(readHistory)
  useEffect(() => { const f = () => setH(readHistory()); listeners.add(f); return () => { listeners.delete(f) } }, [])
  return h
}
