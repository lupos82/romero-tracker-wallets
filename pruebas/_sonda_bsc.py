import json, time, urllib.request
TX='0xc0da88da659384b12c4bff974f0e598c2a719694519388d562eca5d260968a24'
T='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
USDT='0x55d398326f99059ff775485246999027b3197955'
RPCS=['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org','https://bsc.drpc.org','https://1rpc.io/bnb','https://bsc.meowrpc.com','https://binance.llamarpc.com','https://bsc-mainnet.public.blastapi.io','https://rpc.ankr.com/bsc']
def call(url, method, params, timeout=25):
    req=urllib.request.Request(url, data=json.dumps({'jsonrpc':'2.0','id':1,'method':method,'params':params}).encode(), headers={'content-type':'application/json','origin':'https://romerowallets.web.app','user-agent':'Mozilla/5.0'})
    t=time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read()), r.headers.get('access-control-allow-origin'), round(time.time()-t,1)
    except Exception as e:
        return {'error':str(e)[:150]}, None, round(time.time()-t,1)
rc,_,_=call(RPCS[0],'eth_getTransactionReceipt',[TX])
r=rc.get('result') or {}
print('block', r.get('blockNumber'), rc.get('error'))
logs=[l for l in r.get('logs',[]) if l['topics'][0]==T]
for l in logs: print('transfer token', l['address'], 'from', l['topics'][1][-40:], 'to', l['topics'][2][-40:], 'val', int(l['data'],16)/1e18)
to = logs[0]['topics'][2] if logs else None
blk = int(r['blockNumber'],16) if r.get('blockNumber') else None
for url in RPCS:
    bn,cors,dt=call(url,'eth_blockNumber',[])
    head=int(bn['result'],16) if 'result' in bn else None
    print('\n==',url,'cors=',cors,'head=',head, bn.get('error'))
    if not head or not to: continue
    print('  blocks back of tx:', head-blk)
    for span in [5000, 50000, 200000, 1000000, 5000000]:
        res,_,dt=call(url,'eth_getLogs',[{'fromBlock':hex(max(0,head-span)),'toBlock':hex(head),'address':USDT,'topics':[T,None,to]}])
        if 'result' in res: print(f'  span {span}: OK {len(res["result"])} logs {dt}s')
        else: print(f'  span {span}: ERR {str(res.get("error"))[:140]} {dt}s')
