import type { ChainId } from './chains'

/**
 * Contratos oficiales de los activos más suplantados. Un token que use uno de estos nombres
 * (USDT, USDC…) desde otro contrato se considera una imitación y se excluye siempre.
 */
const OFFICIAL: Partial<Record<ChainId, Record<string, string[]>>> = {
  ethereum: {
    USDT: ['0xdac17f958d2ee523a2206206994597c13d831ec7'], USDC: ['0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'], DAI: ['0x6b175474e89094c44da98b954eedeac495271d0f'],
    WETH: ['0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'], WBTC: ['0x2260fac5e5542a773aa44fbcfedf7c193bc2c599'], EURC: ['0x1abaea1f7c830bd89acc67ec4af516284b1bc33c'],
    PYUSD: ['0x6c3ea9036406852006290770bedfcaba0e23a0e8'], USDE: ['0x4c9edd5852cd905f086c759e8383e09bff1e68b3'], LINK: ['0x514910771af9ca656af840dff83e8264ecf986ca'],
    UNI: ['0x1f9840a85d5af5bf1d1762f925bdaddc4201f984'], STETH: ['0xae7ab96520de3a18e5e111b5eaab095312d7fe84'], ETH: [],
    QNT: ['0x4a220e6096b25eadb88358cb44068a3248254675'], SHX: ['0x516d31321928700c6b4fb0db0c8c6bc5d6799787'],
  },
  polygon: {
    USDT: ['0xc2132d05d31c914a87c6611c10748aeb04b58e8f'], USDT0: ['0xc2132d05d31c914a87c6611c10748aeb04b58e8f'], USDC: ['0x3c499c542cef5e3811e1192ce70d8cc03d5c3359', '0x2791bca1f2de4661ed88a30c99a7a9449aa84174'], USDCE: ['0x2791bca1f2de4661ed88a30c99a7a9449aa84174'],
    DAI: ['0x8f3cf7ad23cd3cadbd9735aff958023239c6a063'], WETH: ['0x7ceb23fd6bc0add59e62ac25578270cff1b9f619'], WBTC: ['0x1bfd67037b42cf73acf2047067bd4f2c47d9bfd6'], WPOL: ['0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270'], ETH: [], POL: [],
  },
  arbitrum: {
    USDT: ['0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9'], USDT0: ['0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9'], USDC: ['0xaf88d065e77c8cc2239327c5edb3a432268e5831', '0xff970a61a04b1ca14834a43f5de4533ebddb5cc8'], USDCE: ['0xff970a61a04b1ca14834a43f5de4533ebddb5cc8'],
    DAI: ['0xda10009cbd5d07dd0cecc66161fc93d7c9000da1'], WETH: ['0x82af49447d8a07e3bd95bd0d56f35241523fbab1'], WBTC: ['0x2f2a2543b76a4166549f7aab2e75bef0aefc5b0f'], ARB: ['0x912ce59144191c1204e64559fe8253a0e49e6548'], ETH: [],
  },
  optimism: {
    USDT: ['0x94b008aa00579c1307b0ef2c499ad98a8ce58e58'], USDC: ['0x0b2c639c533813f4aa9d7837caf62653d097ff85', '0x7f5c764cbc14f9669b88837ca1490cca17c31607'], USDCE: ['0x7f5c764cbc14f9669b88837ca1490cca17c31607'],
    DAI: ['0xda10009cbd5d07dd0cecc66161fc93d7c9000da1'], WETH: ['0x4200000000000000000000000000000000000006'], OP: ['0x4200000000000000000000000000000000000042'], ETH: [],
  },
  base: {
    USDC: ['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'], USDBC: ['0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca'], WETH: ['0x4200000000000000000000000000000000000006'], CBBTC: ['0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf'],
    EURC: ['0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42'], DAI: ['0x50c5725949a6f0c72e6c4a641f24049a917db0cb'], USDT: ['0xfde4c96c8593536e31f229ea8f37b2ada2699bb2'], ETH: [],
  },
  bsc: {
    USDT: ['0x55d398326f99059ff775485246999027b3197955'], USDC: ['0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d'], BUSD: ['0xe9e7cea3dedca5984780bafc599bd69add087d56'], FDUSD: ['0xc5f0f7b66764f6ec8c8dff7ba683102295e16409'],
    ETH: ['0x2170ed0880ac9a755fd29b2688956bd959f933f8'], BTCB: ['0x7130d2a12b9bcbfae4f2634d864a1ee1ce3ead9c'], DAI: ['0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3'], WBNB: ['0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c'], BNB: [],
  },
  avalanche: {
    USDT: ['0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7'], USDC: ['0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e'], USDTE: ['0xc7198437980c041c805a1edcba50c1ce5db95118'], USDCE: ['0xa7d7079b0fead91f3e65f86e8915cb59c1a4c664'],
    WAVAX: ['0xb31f66aa3c1e785363f0875a1b74e27b85fd66c7'], EURC: ['0xc891eb4cbdeff6e073e859e987815ed1505c2acd'], WETHE: ['0x49d5c2bdffac6ce2bfdb6640f4f80f226bc10bab'], BTCB: ['0x152b9d0fdc40c096757f570a51e494bd4b943e50'], AVAX: [], ETH: [],
  },
  tron: {
    USDT: ['TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'], USDC: ['TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8'], USDD: ['TPYmHEhy5n8TCEfYGqW2rPxsghSfzghPDn', 'TXDk8mbtRbXeYuMNS83CfKPaYYT8XWv9Hz'],
    WTRX: ['TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR'], BTT: ['TAFjULxiVgT4qWk6UZwjqwZXTSaGaqnVp4'], TRX: [],
  },
  hyperliquid: { HYPE: ['core:HYPE', 'staked:HYPE'], USDC: ['core:USDC', 'perp:USDC'] },
  xrp: { RLUSD: ['RLUSD.rMxCKbEDwqr76QuheSUMdEGf4B9xJ8m5De'] },
  stellar: { USDC: ['USDC-GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN'], EURC: ['EURC-GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2'], SHX: ['SHX-GDSTRSHXHGJ7ZIVRBXEYE5Q74XUVCUSEKEBR7UCHEUUEK72N7I7KJ6JH'] },
  xpr: { XUSDC: ['xtokens:XUSDC'], XUSDT: ['xtokens:XUSDT'], XBTC: ['xtokens:XBTC'], XETH: ['xtokens:XETH'], XXRP: ['xtokens:XXRP'] },
  solana: {
    USDC: ['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'], USDT: ['Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'], SOL: ['So11111111111111111111111111111111111111112'], WSOL: ['So11111111111111111111111111111111111111112'],
    PYUSD: ['2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo'], EURC: ['HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr'],
  },
}
/** Nombres que se suplantan en cualquier red (si el contrato no es oficial, es falso). */
const PROTECTED = new Set(['QNT', 'SHX', 'HYPE', 'XRP', 'XLM', 'ICP', 'XPR', 'XDC', 'QUBIC', 'RLUSD', 'USDT', 'USDT0', 'USDC', 'USDCE', 'USDBC', 'DAI', 'EURC', 'PYUSD', 'USDE', 'USDD', 'BUSD', 'FDUSD', 'TUSD', 'WETH', 'WETHE', 'ETH', 'WBTC', 'BTC', 'BTCB', 'CBBTC', 'BNB', 'WBNB', 'SOL', 'WSOL', 'TRX', 'WTRX', 'POL', 'MATIC', 'WPOL', 'AVAX', 'WAVAX', 'ARB', 'OP', 'LINK', 'UNI', 'STETH', 'USDTE', 'USDCE'])

// Letras que imitan a otras (cirílico, griego, ₮…). NFKC ya convierte números romanos (Ⅾ→D) y letras de ancho completo.
const LOOKALIKE: Record<string, string> = {
  А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', І: 'I', Ј: 'J', К: 'K', М: 'M', О: 'O', Р: 'P', Ѕ: 'S', Т: 'T', Х: 'X', У: 'Y', Ү: 'Y',
  а: 'A', в: 'B', с: 'C', е: 'E', і: 'I', ј: 'J', к: 'K', м: 'M', о: 'O', р: 'P', ѕ: 'S', т: 'T', х: 'X', у: 'Y',
  Α: 'A', Β: 'B', Ε: 'E', Ζ: 'Z', Η: 'H', Ι: 'I', Κ: 'K', Μ: 'M', Ν: 'N', Ο: 'O', Ρ: 'P', Τ: 'T', Υ: 'Y', Χ: 'X',
  ο: 'O', ν: 'V', τ: 'T', υ: 'U', ι: 'I', κ: 'K', '₮': 'T', '＄': 'S', '$': 'S', Ꭰ: 'D', Ꮯ: 'C', Ꭲ: 'T', ᑌ: 'U', ᗪ: 'D', Ｕ: 'U',
}
/** Símbolo «limpio»: sin espacios invisibles y con las letras imitadas convertidas a su letra normal. */
export const deconfuse = (s: string) => [...(s || '').normalize('NFKC').replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')].map(ch => LOOKALIKE[ch] ?? ch).join('')
const norm = (s: string) => deconfuse(s).toUpperCase().replace(/[^A-Z0-9]/g, '')
/** Mezcla letras normales con letras de otros alfabetos (truco típico de los tokens falsos). */
const mixedScript = (s: string) => /[A-Za-z]/.test(s) && /[^\x00-\x7F]/.test([...(s || '')].filter(ch => /\p{L}/u.test(ch)).join(''))

export type Trust = 'official' | 'impostor' | 'unknown'
export function trustOf(chain: ChainId, contract: string | null, symbol: string): Trust {
  if (!contract) return 'official'
  const sym = norm(symbol)
  const list = OFFICIAL[chain] ?? {}
  const evm = ['ethereum', 'polygon', 'bsc', 'arbitrum', 'optimism', 'base', 'avalanche', 'xdc'].includes(chain)
  const c = evm ? contract.toLowerCase() : contract
  if (Object.values(list).some(arr => arr.includes(c))) return 'official'
  // Nombre de un activo conocido desde un contrato que no es el oficial: imitación.
  if (PROTECTED.has(sym) || /(USDT|USDC|TETHER|CIRCLE)/.test(sym) || /https?|WWW|\.COM|\.IO|CLAIM|REWARD|VISIT|AIRDROP/i.test(symbol) || mixedScript(symbol)) return 'impostor'
  return 'unknown'
}
