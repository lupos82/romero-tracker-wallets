export type ChainId = 'ethereum' | 'polygon' | 'bsc' | 'arbitrum' | 'optimism' | 'base' | 'avalanche' | 'bitcoin' | 'tron' | 'solana'
export type Family = 'evm' | 'btc' | 'tron' | 'sol'

export interface Chain {
  id: ChainId; name: string; family: Family; color: string; letter: string
  native: { symbol: string; name: string; decimals: number; llama: string }
  llamaChain: string
  explorer: { name: string; address: (a: string) => string; tx: (h: string) => string }
  /** ¿Hay una fuente gratuita y sin clave para el historial de movimientos? */
  history: boolean
}

const ex = (name: string, base: string, addrPath = 'address', txPath = 'tx') => ({ name, address: (a: string) => `${base}/${addrPath}/${a}`, tx: (h: string) => `${base}/${txPath}/${h}` })

export const CHAINS: Record<ChainId, Chain> = {
  ethereum: { id: 'ethereum', name: 'Ethereum', family: 'evm', color: '#6F7FF5', letter: 'E', native: { symbol: 'ETH', name: 'Ethereum', decimals: 18, llama: 'coingecko:ethereum' }, llamaChain: 'ethereum', explorer: ex('etherscan.io', 'https://etherscan.io'), history: true },
  polygon: { id: 'polygon', name: 'Polygon', family: 'evm', color: '#8B5CF6', letter: 'P', native: { symbol: 'POL', name: 'Polygon', decimals: 18, llama: 'coingecko:polygon-ecosystem-token' }, llamaChain: 'polygon', explorer: ex('polygonscan.com', 'https://polygonscan.com'), history: true },
  bsc: { id: 'bsc', name: 'BNB Chain', family: 'evm', color: '#E5B200', letter: 'B', native: { symbol: 'BNB', name: 'BNB', decimals: 18, llama: 'coingecko:binancecoin' }, llamaChain: 'bsc', explorer: ex('bscscan.com', 'https://bscscan.com'), history: false },
  arbitrum: { id: 'arbitrum', name: 'Arbitrum', family: 'evm', color: '#2D9CDB', letter: 'A', native: { symbol: 'ETH', name: 'Ethereum', decimals: 18, llama: 'coingecko:ethereum' }, llamaChain: 'arbitrum', explorer: ex('arbiscan.io', 'https://arbiscan.io'), history: true },
  optimism: { id: 'optimism', name: 'Optimism', family: 'evm', color: '#EF4444', letter: 'O', native: { symbol: 'ETH', name: 'Ethereum', decimals: 18, llama: 'coingecko:ethereum' }, llamaChain: 'optimism', explorer: ex('optimistic.etherscan.io', 'https://optimistic.etherscan.io'), history: true },
  base: { id: 'base', name: 'Base', family: 'evm', color: '#2F6BFF', letter: 'B', native: { symbol: 'ETH', name: 'Ethereum', decimals: 18, llama: 'coingecko:ethereum' }, llamaChain: 'base', explorer: ex('basescan.org', 'https://basescan.org'), history: false },
  avalanche: { id: 'avalanche', name: 'Avalanche', family: 'evm', color: '#E84142', letter: 'A', native: { symbol: 'AVAX', name: 'Avalanche', decimals: 18, llama: 'coingecko:avalanche-2' }, llamaChain: 'avax', explorer: ex('snowtrace.io', 'https://snowtrace.io'), history: true },
  bitcoin: { id: 'bitcoin', name: 'Bitcoin', family: 'btc', color: '#F7931A', letter: '₿', native: { symbol: 'BTC', name: 'Bitcoin', decimals: 8, llama: 'coingecko:bitcoin' }, llamaChain: 'bitcoin', explorer: ex('mempool.space', 'https://mempool.space'), history: true },
  tron: { id: 'tron', name: 'Tron', family: 'tron', color: '#EB0029', letter: 'T', native: { symbol: 'TRX', name: 'Tron', decimals: 6, llama: 'coingecko:tron' }, llamaChain: 'tron', explorer: { name: 'tronscan.org', address: a => `https://tronscan.org/#/address/${a}`, tx: h => `https://tronscan.org/#/transaction/${h}` }, history: true },
  solana: { id: 'solana', name: 'Solana', family: 'sol', color: '#14B8A6', letter: 'S', native: { symbol: 'SOL', name: 'Solana', decimals: 9, llama: 'coingecko:solana' }, llamaChain: 'solana', explorer: ex('solscan.io', 'https://solscan.io', 'account', 'tx'), history: true },
}
export const EVM_CHAINS: ChainId[] = ['ethereum', 'polygon', 'bsc', 'arbitrum', 'optimism', 'base', 'avalanche']
export const ALL_CHAINS = Object.keys(CHAINS) as ChainId[]

/** Detecta el tipo de dirección pública. Solo formato: la validez real la confirma la consulta. */
export function detectAddress(s: string): Family | null {
  const v = s.trim()
  if (/^0x[a-fA-F0-9]{40}$/.test(v)) return 'evm'
  if (/^(bc1[ac-hj-np-z02-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(v)) return 'btc'
  if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(v)) return 'tron'
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v)) return 'sol'
  return null
}
export const chainsForFamily = (f: Family): ChainId[] => f === 'evm' ? EVM_CHAINS : f === 'btc' ? ['bitcoin'] : f === 'tron' ? ['tron'] : ['solana']
