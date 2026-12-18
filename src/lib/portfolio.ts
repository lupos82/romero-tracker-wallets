import { useMemo } from 'react'
import { CHAINS, type ChainId } from './chains'
import { conv } from './format'
import { trustOf } from './trusted'
import type { Holding, Move } from './providers'
import { assetKey, sourcesOf, srcKey, useApp, type Wallet } from './store'

export interface AssetInfo { key: string; chain: ChainId; contract: string | null; symbol: string; name: string; logo?: string; price: number | null; spam: boolean }
export interface Part { key: string; chain: ChainId; contract: string | null; amount: number; usd: number | null; walletIds: string[]; holdings: (Holding & { walletId: string; address: string })[] }
export interface Row { family: string; asset: AssetInfo; amount: number; usd: number | null; parts: Part[] }
/** Movimiento con su wallet y, si lo tiene, el comentario que le ha puesto el usuario. */
export type WMove = Move & { walletId: string; note?: string }

/** Activo sin precio fiable en DefiLlama = posible spam (solo tokens; la moneda nativa nunca). */
export function useAssetInfo() {
  const { priceOf } = useApp()
  return (h: { chain: ChainId; contract: string | null; symbol: string; name: string; logo?: string }): AssetInfo => {
    const trust = trustOf(h.chain, h.contract, h.symbol)
    // Una imitación nunca tiene valor, aunque algún servicio le asigne precio.
    const price = trust === 'impostor' ? null : priceOf(h.chain, h.contract)
    return { key: assetKey(h.chain, h.contract), chain: h.chain, contract: h.contract, symbol: h.symbol, name: h.contract ? h.name : CHAINS[h.chain].native.name, logo: h.logo, price, spam: !!h.contract && (trust === 'impostor' || price == null) }
  }
}

export function useWalletStatus() {
  const { snaps, busy } = useApp()
  return (w: Wallet) => {
    const keys = w.addresses.flatMap(a => a.chains.map(c => srcKey(c, a.address)))
    const ss = keys.map(k => snaps[k])
    const okTimes = ss.map(s => s?.updatedAt).filter((x): x is number => !!x)
    return {
      loading: keys.some(k => busy.has(k)),
      updatedAt: okTimes.length ? Math.min(...okTimes) : null,
      errors: keys.filter(k => snaps[k]?.error),
      neverLoaded: keys.filter(k => !snaps[k]?.holdings),
      chainsWithBalance: [...new Set(w.addresses.flatMap(a => a.chains.filter(c => (snaps[srcKey(c, a.address)]?.holdings?.length ?? 0) > 0)))] as ChainId[],
    }
  }
}

export function usePortfolio(walletId?: string) {
  const { wallets, snaps, hideSmall, hideSpam, currency, prices } = useApp()
  const info = useAssetInfo()
  return useMemo(() => {
    const ws = wallets.filter(w => !walletId || w.id === walletId)
    const parts = new Map<string, Part>()
    const infos = new Map<string, AssetInfo>()
    for (const s of sourcesOf(ws)) {
      for (const h of snaps[s.key]?.holdings ?? []) {
        const a = info(h); infos.set(a.key, a)
        const p = parts.get(a.key) ?? { key: a.key, chain: h.chain, contract: h.contract, amount: 0, usd: null, walletIds: [], holdings: [] }
        p.amount += Number(h.amount)
        p.usd = a.price != null ? p.amount * a.price : null
        if (!p.walletIds.includes(s.walletId)) p.walletIds.push(s.walletId)
        p.holdings.push({ ...h, walletId: s.walletId, address: s.address })
        parts.set(a.key, p)
      }
    }
    const fam = new Map<string, Row>()
    for (const p of parts.values()) {
      const a = infos.get(p.key)!
      const f = a.price != null ? a.symbol.toUpperCase() : a.key
      const r = fam.get(f) ?? { family: f, asset: a, amount: 0, usd: null, parts: [] }
      r.parts.push(p); r.amount += p.amount
      if (p.usd != null) r.usd = (r.usd ?? 0) + p.usd
      if (!a.contract) r.asset = a // la moneda nativa representa a la familia
      fam.set(f, r)
    }
    const all = [...fam.values()].map(r => ({ ...r, parts: r.parts.sort((x, y) => (y.usd ?? 0) - (x.usd ?? 0)) })).sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1) || b.amount - a.amount)
    const isSpam = (r: Row) => r.parts.every(p => infos.get(p.key)!.spam)
    const isSmall = (r: Row) => !isSpam(r) && (r.usd == null ? false : Math.abs(conv(r.usd, currency) || r.usd) < 1)
    const rows = all.filter(r => !(hideSpam && isSpam(r)) && !(hideSmall && isSmall(r)))
    const total = all.reduce((s, r) => s + (r.usd ?? 0), 0)
    return { rows, all, total, hiddenSpam: hideSpam ? all.filter(isSpam).length : 0, hiddenSmall: hideSmall ? all.filter(isSmall).length : 0, spamCount: all.filter(isSpam).length, infos }
  }, [wallets, snaps, hideSmall, hideSpam, currency, prices, walletId]) // eslint-disable-line react-hooks/exhaustive-deps
}

export function useMoves(walletId?: string) {
  const { wallets, msrc } = useApp()
  return useMemo(() => {
    const out: WMove[] = []
    const seen = new Set<string>()
    const notes = new Map(wallets.map(w => [w.id, w.notes ?? {}]))
    for (const s of sourcesOf(wallets.filter(w => !walletId || w.id === walletId))) {
      for (const m of msrc[s.key]?.moves ?? []) { const id = s.walletId + m.id; if (seen.has(id)) continue; seen.add(id); out.push({ ...m, walletId: s.walletId, note: notes.get(s.walletId)?.[m.id] }) }
    }
    return out.sort((a, b) => b.ts - a.ts)
  }, [wallets, msrc, walletId])
}

export function useMoveSourcesInfo(walletId?: string) {
  const { wallets, msrc } = useApp()
  const list = sourcesOf(wallets.filter(w => !walletId || w.id === walletId))
  const hist = list.filter(s => CHAINS[s.chain].history)
  return {
    canLoadMore: hist.some(s => !msrc[s.key]?.loadedAt || (!msrc[s.key]?.done && msrc[s.key]?.cursor != null)),
    noHistory: [...new Set(list.filter(s => !CHAINS[s.chain].history).map(s => s.chain))],
    errors: hist.filter(s => msrc[s.key]?.error).map(s => s.chain),
    /** Redes cuya fuente gratuita solo conserva datos recientes. */
    limited: [...new Map(hist.filter(s => msrc[s.key]?.historyFrom).map(s => [s.chain, msrc[s.key].historyFrom!])).entries()],
    /** Movimientos más antiguos cargados por fuente (para avisar de hasta dónde llega lo cargado). */
    oldest: Math.max(0, ...hist.filter(s => !msrc[s.key]?.done && msrc[s.key]?.moves.length).map(s => msrc[s.key].moves[msrc[s.key].moves.length - 1].ts)),
  }
}

/**
 * ¿Se muestra este movimiento? Oculta (si así está configurado):
 *  - tokens falsos o sin precio fiable (posible spam),
 *  - movimientos de importe 0 o de menos de 1 € / 1 $ (envenenamiento de direcciones y polvo).
 */
export function useMoveVisible() {
  const { hideSpam, hideSmall, hist, currency } = useApp()
  const info = useAssetInfo()
  return (m: Move, opts?: { spam?: boolean; small?: boolean }) => {
    const hs = opts?.spam ?? hideSpam, hsm = opts?.small ?? hideSmall
    if (hs && info(m).spam) return false
    if (hsm) {
      if (!/[1-9]/.test(m.amount)) return false
      const h = hist[m.id]; const v = currency === 'EUR' ? h?.eur : h?.usd
      if (v != null && Math.abs(v) < 1) return false
    }
    return true
  }
}
