import { CHAINS, type ChainId, type Family } from './chains'
import type { Wallet, WalletKind } from './store'

/**
 * Enlace de solo lectura: las direcciones viajan en la parte del enlace tras «#»,
 * que el navegador nunca envía a ningún servidor. Abrirlo no guarda nada.
 */
type Packed = { n?: string; k: WalletKind; a: [string, Family, ChainId[]][] }

const toB64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))

export function shareLink(wallets: Wallet[], withNames: boolean): string {
  const data: Packed[] = wallets.map(w => ({ ...(withNames ? { n: w.name } : {}), k: w.kind, a: w.addresses.map(a => [a.address, a.family, a.chains]) }))
  const base = location.href.split('#')[0]
  return `${base}#/ver?w=${toB64(JSON.stringify(data))}`
}

const KINDS: WalletKind[] = ['ledger', 'trezor', 'metamask', 'trust', 'phantom', 'exchange', 'other']
/** Lee un enlace compartido. Devuelve null si no lo es o si los datos no son válidos. */
export function readShared(hash: string): Wallet[] | null {
  const m = hash.match(/^#\/ver\?w=([A-Za-z0-9_-]+)/)
  if (!m) return null
  try {
    const data = JSON.parse(fromB64(m[1])) as Packed[]
    if (!Array.isArray(data) || data.length > 50) return null
    return data.map((w, i) => ({
      id: `s${i}`, name: typeof w.n === 'string' ? w.n.slice(0, 60) : `Wallet ${i + 1}`, kind: KINDS.includes(w.k) ? w.k : 'other', createdAt: 0,
      addresses: (w.a ?? []).slice(0, 20).filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0].length <= 100).map(([address, family, chains]) => ({ address, family, chains: (chains ?? []).filter(c => c in CHAINS) })),
    })).filter(w => w.addresses.length)
  } catch { return null }
}
