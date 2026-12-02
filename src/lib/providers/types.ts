import type { ChainId } from '../chains'

export interface Holding {
  chain: ChainId
  /** null = moneda nativa de la red */
  contract: string | null
  symbol: string
  name: string
  decimals: number
  /** Cantidad exacta en texto decimal (p. ej. "1234.56789") */
  amount: string
  logo?: string
}

export interface Move {
  id: string
  chain: ChainId
  address: string
  hash: string
  ts: number
  dir: 'in' | 'out'
  contract: string | null
  symbol: string
  name: string
  decimals: number
  amount: string
  from: string
  to: string
  status: 'ok' | 'failed' | 'pending'
}

/** historyFrom: fecha más antigua que la fuente gratuita conserva (si es limitada). */
export interface MovePage { moves: Move[]; cursor: unknown | null; historyFrom?: number }

export interface ChainSource {
  balances(address: string): Promise<Holding[]>
  moves?(address: string, cursor: unknown | null): Promise<MovePage>
}
