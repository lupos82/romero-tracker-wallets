import type { ChainId } from '../chains'
import { bitcoin } from './btc'
import { EVM_SOURCES } from './evm'
import { solana } from './solana'
import { tron } from './tron'
import { hyperliquid, icp, qubic, stellar, xdc, xprNetwork, xrp } from './more'
import type { ChainSource } from './types'

export const SOURCES: Record<ChainId, ChainSource> = {
  ethereum: EVM_SOURCES.ethereum, polygon: EVM_SOURCES.polygon, bsc: EVM_SOURCES.bsc, arbitrum: EVM_SOURCES.arbitrum,
  optimism: EVM_SOURCES.optimism, base: EVM_SOURCES.base, avalanche: EVM_SOURCES.avalanche, bitcoin, tron, solana,
  hyperliquid, xdc, xrp, stellar, icp, xpr: xprNetwork, qubic,
}

/** Servicios a los que se envían las direcciones públicas (se muestran al usuario en Configuración). */
export const PROVIDERS = [
  { name: 'Blockscout', what: 'Polygon, Arbitrum, Optimism, Base' },
  { name: 'Routescan', what: 'Ethereum, Avalanche' },
  { name: 'PublicNode', what: 'BNB Chain (saldos), Solana (movimientos), Base (solo si Blockscout no responde)' },
  { name: 'NodeReal (MegaNode)', what: 'BNB Chain (movimientos), a través de nuestro intermediario en Cloudflare' },
  { name: 'mempool.space / blockstream.info', what: 'Bitcoin' },
  { name: 'TronGrid', what: 'Tron' },
  { name: 'PublicNode (Tron)', what: 'Tron, solo si TronGrid no responde' },
  { name: 'Jupiter', what: 'Solana (saldos)' },
  { name: 'xrplcluster.com', what: 'XRP Ledger' },
  { name: 'Horizon (Stellar)', what: 'Stellar' },
  { name: 'DFINITY Ledger API', what: 'Internet Computer' },
  { name: 'Hyperliquid', what: 'Hyperliquid (HyperCore e HyperEVM)' },
  { name: 'EOS USA (XPR Network)', what: 'XPR Network' },
  { name: 'XinFin', what: 'XDC Network' },
  { name: 'Qubic RPC', what: 'Qubic' },
  { name: 'DefiLlama', what: 'Precios' },
  { name: 'Frankfurter (BCE)', what: 'EUR/USD' },
]
export type { Holding, Move, MovePage } from './types'
