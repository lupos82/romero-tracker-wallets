import json, re, time
from urllib.parse import urlparse, parse_qs, unquote

EVM = '0x1111111111111111111111111111111111111111'
BTC = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
TRX = 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8'
SOL = '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV'
NOW = int(time.time())
USDC_ETH = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
SPAM = '0x9999999999999999999999999999999999999999'
USDT_TRON = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
BSC_ADDR = '0x5555555555555555555555555555555555555555'
USDT_BSC = '0x55d398326f99059ff775485246999027b3197955'
iso = lambda t: time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime(t))
FAIL = {'arbitrum': False}

def prices(ids):
    table = {'coingecko:ethereum': (3000, 'ETH', 18), 'coingecko:bitcoin': (60000, 'BTC', 8), 'coingecko:tron': (0.25, 'TRX', 6), 'coingecko:solana': (150, 'SOL', 9),
             f'ethereum:{USDC_ETH}': (1, 'USDC', 6), f'tron:{USDT_TRON}': (1, 'USDT', 6), 'ethereum:0x7777777777777777777777777777777777777777': (1, 'USDT', 6), 'coingecko:polygon-ecosystem-token': (0.5, 'POL', 18), 'coingecko:binancecoin': (600, 'BNB', 18), 'coingecko:avalanche-2': (30, 'AVAX', 18), f'bsc:{USDT_BSC}': (1, 'USDT', 18)}
    return {'coins': {i: {'price': table[i][0], 'symbol': table[i][1], 'decimals': table[i][2], 'timestamp': NOW, 'confidence': 0.99} for i in ids if i in table}}

def handle(url, method, body):
    u = urlparse(url); h = u.netloc; p = u.path; q = parse_qs(u.query)
    if h == 'rtw-bsc.vrarp82.workers.dev':
        r = json.loads(body); prm = (r.get('params') or [{}])[0] if r.get('params') else {}
        if r.get('method') == 'eth_blockNumber': return {'jsonrpc': '2.0', 'id': 1, 'result': '0x8691a00'}
        tr = []
        if (prm.get('toAddress') or '').lower() == BSC_ADDR and not prm.get('pageKey'):
            tr = [{'category': '20', 'asset': 'USDT', 'name': 'Tether USD', 'decimal': '18', 'contractAddress': USDT_BSC, 'from': '0x9c620bd9d3808b0ab410d854aa488d6e3e048ff5', 'to': BSC_ADDR,
                   'hash': '0xc0da88da659384b12c4bff974f0e598c2a719694519388d562eca5d260968a24', 'logIndex': 182, 'blockTimeStamp': NOW - 7200, 'receiptsStatus': 1, 'value': hex(1000 * 10**18)}]
        if (prm.get('fromAddress') or '').lower() == BSC_ADDR and not prm.get('pageKey'):
            tr = [{'category': '20', 'asset': 'US\u216eT', 'name': 'US\u216eT', 'decimal': '18', 'contractAddress': '0xe516428bf2635052a434ef94b07dca25e2131f4c', 'from': BSC_ADDR, 'to': '0x555aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa5555',
                   'hash': '0x' + 'ab' * 32, 'logIndex': 3, 'blockTimeStamp': NOW - 3600, 'receiptsStatus': 1, 'value': hex(480 * 10**18)}]
        return {'jsonrpc': '2.0', 'id': 1, 'result': {'transfers': tr, 'pageKey': ''}}
    if h == 'api.coinbase.com' and p == '/v2/exchange-rates':
        return {'data': {'currency': 'USD', 'rates': {'EUR': '0.9', 'GBP': '0.8', 'JPY': '150.0', 'USD': '1.0'}}}
    if h == 'api.frankfurter.dev':
        if p.endswith('latest'): return {'amount': 1, 'base': 'USD', 'date': '2026-12-02', 'rates': {'EUR': 0.9, 'GBP': 0.8, 'JPY': 150.0}}
        a, b = p.split('/')[-1].split('..')
        to = (q.get('to') or ['EUR'])[0]; v = {'EUR': (0.92, 0.91, 0.915), 'GBP': (0.8, 0.8, 0.8)}.get(to, (1, 1, 1))
        return {'rates': {a: {to: v[0]}, b: {to: v[1]}, '2026-11-20': {to: v[2]}}}
    if h == 'coins.llama.fi':
        if p.startswith('/prices/current/'): return prices(unquote(p.split('/prices/current/')[1]).split(','))
        if p == '/batchHistorical':
            coins = json.loads(q['coins'][0]); out = {}
            for cid, tss in coins.items():
                pr = prices([cid])['coins'].get(cid)
                if pr: out[cid] = {'symbol': pr['symbol'], 'prices': [{'timestamp': t, 'price': pr['price'] * 0.9, 'confidence': 0.99} for t in tss]}
            return {'coins': out}
    if h == 'api.routescan.io':
        if '/evm/1/' in p:
            if 'etherscan/api' in p: return {'status': '1', 'message': 'OK', 'result': '1500000000000000000'}
            if 'erc20-holdings' in p: return {'items': [{'tokenAddress': USDC_ETH, 'tokenQuantity': '250000000', 'tokenDecimals': 6, 'tokenSymbol': 'USDC', 'tokenName': 'USD Coin'}, {'tokenAddress': '0x7777777777777777777777777777777777777777', 'tokenQuantity': '5000000000', 'tokenDecimals': 6, 'tokenSymbol': 'USDT', 'tokenName': 'Tether USD'}, {'tokenAddress': SPAM, 'tokenQuantity': '1000000000000000000000', 'tokenDecimals': 18, 'tokenSymbol': 'VISIT-SCAM.COM', 'tokenName': 'Claim reward'}], 'link': {}}
            if 'erc20-transfers' in p: return {'items': [
                {'txHash': '0xaaa1', 'logIndex': 1, 'timestamp': iso(NOW - 86400 * 3), 'from': '0x2222222222222222222222222222222222222222', 'to': EVM, 'tokenAddress': USDC_ETH, 'tokenDecimals': 6, 'tokenSymbol': 'USDC', 'tokenName': 'USD Coin', 'amount': '300000000'},
                {'txHash': '0xaaa2', 'logIndex': 4, 'timestamp': iso(NOW - 86400 * 1), 'from': EVM, 'to': '0x3333333333333333333333333333333333333333', 'tokenAddress': USDC_ETH, 'tokenDecimals': 6, 'tokenSymbol': 'USDC', 'tokenName': 'USD Coin', 'amount': '50000000'},
                {'txHash': '0xpz1', 'logIndex': 7, 'timestamp': iso(NOW - 86400 * 2), 'from': EVM, 'to': '0x3333333333333333333333333333333333339999', 'tokenAddress': USDC_ETH, 'tokenDecimals': 6, 'tokenSymbol': 'USDC', 'tokenName': 'USD Coin', 'amount': '0'},
                {'txHash': '0xpz2', 'logIndex': 8, 'timestamp': iso(NOW - 86400 * 2), 'from': '0x3333333333333333333333333333333333339999', 'to': EVM, 'tokenAddress': USDC_ETH, 'tokenDecimals': 6, 'tokenSymbol': 'USDC', 'tokenName': 'USD Coin', 'amount': '100'},
                {'txHash': '0xpz3', 'logIndex': 9, 'timestamp': iso(NOW - 86400 * 2), 'from': EVM, 'to': '0x3333333333333333333333333333333333339999', 'tokenAddress': '0x7777777777777777777777777777777777777777', 'tokenDecimals': 6, 'tokenSymbol': 'USDT', 'tokenName': 'Tether USD', 'amount': '70344800'},
                {'txHash': '0xaaa3', 'logIndex': 2, 'timestamp': iso(NOW - 86400 * 2), 'from': '0x4444444444444444444444444444444444444444', 'to': EVM, 'tokenAddress': SPAM, 'tokenDecimals': 18, 'tokenSymbol': 'VISIT-SCAM.COM', 'tokenName': 'Claim reward', 'amount': '1000000000000000000000'}], 'link': {}}
            if '/transactions' in p: return {'items': [{'id': '0xbbb1', 'timestamp': iso(NOW - 86400 * 40), 'from': '0x2222222222222222222222222222222222222222', 'to': EVM, 'value': '2000000000000000000', 'status': True},
                                                         {'id': '0xbbb2', 'timestamp': iso(NOW - 86400 * 10), 'from': EVM, 'to': '0x5555555555555555555555555555555555555555', 'value': '500000000000000000', 'status': True}], 'link': {}}
        if 'etherscan/api' in p: return {'status': '1', 'message': 'OK', 'result': '0'}
        return {'items': [], 'link': {}}
    if h.endswith('blockscout.com') or h == 'explorer.optimism.io':
        if h.startswith('arbitrum') and FAIL['arbitrum']: return 503
        if re.search(r'/addresses/[^/]+$', p): return {'coin_balance': '0' if not h.startswith('polygon') else '20000000000000000000'}
        if p.endswith('token-balances'): return []
        return {'items': [], 'next_page_params': None}
    if h.endswith('publicnode.com') and 'solana' not in h:
        reqs = json.loads(body)
        return [{'jsonrpc': '2.0', 'id': r['id'], 'result': '0x0' if r['method'] == 'eth_getBalance' else '0x' + '0' * 64} for r in reqs]
    if h == 'mempool.space':
        if p.endswith('/txs'): return [{'txid': 'cc' * 32, 'status': {'confirmed': True, 'block_time': NOW - 86400 * 5}, 'vin': [{'prevout': {'scriptpubkey_address': 'bc1qother', 'value': 20000000}}], 'vout': [{'scriptpubkey_address': BTC, 'value': 10000000}, {'scriptpubkey_address': 'bc1qother', 'value': 9990000}]}]
        return {'chain_stats': {'funded_txo_sum': 10000000, 'spent_txo_sum': 0}, 'mempool_stats': {'funded_txo_sum': 0, 'spent_txo_sum': 0}}
    if h == 'api.trongrid.io':
        if p.endswith('/transactions/trc20'): return {'data': [{'transaction_id': 'dd' * 32, 'block_timestamp': (NOW - 86400 * 20) * 1000, 'from': 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf', 'to': TRX, 'value': '1000000000', 'token_info': {'symbol': 'USDT', 'address': USDT_TRON, 'decimals': 6, 'name': 'Tether USD'}}], 'meta': {}}
        if p.endswith('/transactions'): return {'data': [], 'meta': {}}
        return {'data': [{'balance': 40000000, 'trc20': [{USDT_TRON: '1000000000'}]}]}
    if h == 'api.hyperliquid.xyz':
        t = json.loads(body).get('type')
        return {'balances': []} if t == 'spotClearinghouseState' else [] if t == 'userNonFundingLedgerUpdates' else {}
    if h in ('rpc.hyperliquid.xyz', 'rpc.xinfin.network'):
        r = json.loads(body); return {'jsonrpc': '2.0', 'id': r.get('id', 1), 'result': '0x0'}
    if h == 'lite-api.jup.ag': return {}
    if h == 'solana-rpc.publicnode.com':
        r = json.loads(body); return {'jsonrpc': '2.0', 'id': 1, 'result': [] if r['method'] == 'getSignaturesForAddress' else 1}
    return None
