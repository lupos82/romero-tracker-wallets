export type ChainId = 'ethereum' | 'polygon' | 'bsc' | 'arbitrum' | 'optimism' | 'base' | 'avalanche' | 'hyperliquid' | 'xdc' | 'bitcoin' | 'tron' | 'solana' | 'xrp' | 'stellar' | 'icp' | 'xpr' | 'qubic'
export type Family = 'evm' | 'btc' | 'tron' | 'sol' | 'xrp' | 'xlm' | 'icp' | 'xpr' | 'qubic'

export interface Chain {
  id: ChainId; name: string; family: Family; color: string; letter: string
  native: { symbol: string; name: string; decimals: number; llama: string }
  llamaChain: string
  explorer: { name: string; address: (a: string) => string; tx: (h: string) => string }
  /** ¿Hay una fuente gratuita y sin clave para el historial de movimientos? */
  history: boolean
  /** Identificadores de precio (DefiLlama) para activos que no son contratos EVM normales. */
  priceIds?: Record<string, string>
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
  hyperliquid: { id: 'hyperliquid', name: 'Hyperliquid', family: 'evm', color: '#50D2C1', letter: 'H', native: { symbol: 'HYPE', name: 'Hyperliquid', decimals: 18, llama: 'coingecko:hyperliquid' }, llamaChain: 'hyperliquid', explorer: ex('app.hyperliquid.xyz', 'https://app.hyperliquid.xyz/explorer', 'address', 'tx'), history: true,
    priceIds: { 'core:HYPE': 'coingecko:hyperliquid', 'staked:HYPE': 'coingecko:hyperliquid', 'core:USDC': 'coingecko:usd-coin', 'perp:USDC': 'coingecko:usd-coin' } },
  xdc: { id: 'xdc', name: 'XDC Network', family: 'evm', color: '#1F3B8F', letter: 'X', native: { symbol: 'XDC', name: 'XDC Network', decimals: 18, llama: 'coingecko:xdce-crowd-sale' }, llamaChain: 'xdc', explorer: ex('xdcscan.com', 'https://xdcscan.com'), history: false },
  solana: { id: 'solana', name: 'Solana', family: 'sol', color: '#14B8A6', letter: 'S', native: { symbol: 'SOL', name: 'Solana', decimals: 9, llama: 'coingecko:solana' }, llamaChain: 'solana', explorer: ex('solscan.io', 'https://solscan.io', 'account', 'tx'), history: true },
  xrp: { id: 'xrp', name: 'XRP Ledger', family: 'xrp', color: '#23292F', letter: 'X', native: { symbol: 'XRP', name: 'XRP', decimals: 6, llama: 'coingecko:ripple' }, llamaChain: 'xrp', explorer: ex('livenet.xrpl.org', 'https://livenet.xrpl.org', 'accounts', 'transactions'), history: true,
    priceIds: { 'RLUSD.rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De': 'coingecko:ripple-usd' } },
  stellar: { id: 'stellar', name: 'Stellar', family: 'xlm', color: '#3E1BDB', letter: 'S', native: { symbol: 'XLM', name: 'Stellar', decimals: 7, llama: 'coingecko:stellar' }, llamaChain: 'stellar', explorer: ex('stellar.expert', 'https://stellar.expert/explorer/public', 'account', 'tx'), history: true,
    priceIds: { 'USDC-GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN': 'coingecko:usd-coin', 'EURC-GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2': 'coingecko:euro-coin', 'SHX-GDSTRSHXHGJ7ZIVRBXEYE5Q74XUVCUSEKEBR7UCHEUUEK72N7I7KJ6JH': 'coingecko:stronghold-token' } },
  icp: { id: 'icp', name: 'Internet Computer', family: 'icp', color: '#29ABE2', letter: 'I', native: { symbol: 'ICP', name: 'Internet Computer', decimals: 8, llama: 'coingecko:internet-computer' }, llamaChain: 'icp', explorer: ex('dashboard.internetcomputer.org', 'https://dashboard.internetcomputer.org', 'account', 'transaction'), history: true },
  xpr: { id: 'xpr', name: 'XPR Network', family: 'xpr', color: '#7543E3', letter: 'X', native: { symbol: 'XPR', name: 'XPR Network', decimals: 4, llama: 'coingecko:proton' }, llamaChain: 'xpr', explorer: ex('explorer.xprnetwork.org', 'https://explorer.xprnetwork.org', 'account', 'transaction'), history: true,
    priceIds: { 'xtokens:XUSDC': 'coingecko:usd-coin', 'xtokens:XUSDT': 'coingecko:tether', 'xtokens:XBTC': 'coingecko:bitcoin', 'xtokens:XETH': 'coingecko:ethereum', 'xtokens:XXRP': 'coingecko:ripple' } },
  qubic: { id: 'qubic', name: 'Qubic', family: 'qubic', color: '#1A1A1A', letter: 'Q', native: { symbol: 'QUBIC', name: 'Qubic', decimals: 0, llama: 'coingecko:qubic-network' }, llamaChain: 'qubic', explorer: ex('explorer.qubic.org', 'https://explorer.qubic.org/network', 'address', 'tx'), history: true },
}
export const EVM_CHAINS: ChainId[] = ['ethereum', 'polygon', 'bsc', 'arbitrum', 'optimism', 'base', 'avalanche', 'hyperliquid', 'xdc']
export const ALL_CHAINS = Object.keys(CHAINS) as ChainId[]

/** Detecta el tipo de dirección pública. Solo formato: la validez real la confirma la consulta. */
export function detectAddress(s: string): Family | null {
  const v = s.trim()
  if (/^(0x|xdc)[a-fA-F0-9]{40}$/.test(v)) return 'evm'
  if (/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(v)) return 'xrp'
  if (/^G[A-Z2-7]{55}$/.test(v)) return 'xlm'
  if (/^[A-Z]{60}$/.test(v)) return 'qubic'
  if (/^[0-9a-f]{64}$/.test(v) || /^[a-z2-7]{5}(-[a-z2-7]{5}){9}-[a-z2-7]{3}$/.test(v)) return 'icp'
  if (/^[a-z1-5.]{1,12}$/.test(v) && !/\.$/.test(v)) return 'xpr'
  if (/^(bc1[ac-hj-np-z02-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(v)) return 'btc'
  if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(v)) return 'tron'
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v)) return 'sol'
  return null
}
const SINGLE: Record<Exclude<Family, 'evm'>, ChainId> = { btc: 'bitcoin', tron: 'tron', sol: 'solana', xrp: 'xrp', xlm: 'stellar', icp: 'icp', xpr: 'xpr', qubic: 'qubic' }
export const chainsForFamily = (f: Family): ChainId[] => (f === 'evm' ? EVM_CHAINS : [SINGLE[f]])
/** Dirección tal como la usan los servicios: las de XDC con prefijo «xdc» se pasan a «0x». */
export const normalizeAddress = (a: string) => { const v = a.trim(); return /^xdc[a-fA-F0-9]{40}$/.test(v) ? '0x' + v.slice(3) : v }
