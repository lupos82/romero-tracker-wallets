import json, time, urllib.request
T='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
TO='0x0000000000000000000000007ae6266bf0b671c89c70dca231ce3e60a50b4125'
URL='https://bsc-rpc.publicnode.com'
def call(method, params):
    req=urllib.request.Request(URL, data=json.dumps({'jsonrpc':'2.0','id':1,'method':method,'params':params}).encode(), headers={'content-type':'application/json','origin':'https://romerowallets.web.app','user-agent':'Mozilla/5.0'})
    t=time.time()
    try:
        with urllib.request.urlopen(req, timeout=25) as r: return json.loads(r.read()), round(time.time()-t,2)
    except Exception as e: return {'error':str(e)[:120]}, round(time.time()-t,2)
head=int(call('eth_blockNumber',[])[0]['result'],16)
for span in [8000, 10000, 20000, 30000, 45000, 49999]:
    r,dt=call('eth_getLogs',[{'fromBlock':hex(head-span),'toBlock':hex(head),'topics':[T,None,TO]}])
    print('span',span,'OK '+str(len(r['result'])) if 'result' in r else 'ERR '+str(r.get('error'))[:100], dt)
# rafaga: 60 consultas seguidas de 5000 bloques hacia atras (todos los tokens, recibidos)
ok=err=0; t0=time.time(); found=0
for i in range(60):
    to_=head-i*5000; r,dt=call('eth_getLogs',[{'fromBlock':hex(to_-4999),'toBlock':hex(to_),'topics':[T,None,TO]}])
    if 'result' in r: ok+=1; found+=len(r['result'])
    else: err+=1; print(' err at',i,str(r.get('error'))[:90])
print('burst60', ok, err, 'found', found, round(time.time()-t0,1),'s')
# 4 en paralelo
import concurrent.futures as cf
t0=time.time()
def q(i):
    to_=head-300000-i*5000; return 'result' in call('eth_getLogs',[{'fromBlock':hex(to_-4999),'toBlock':hex(to_),'topics':[T,None,TO]}])[0]
with cf.ThreadPoolExecutor(6) as ex: res=list(ex.map(q, range(120)))
print('parallel6 x120 ok', sum(res), 'of', len(res), round(time.time()-t0,1),'s')
