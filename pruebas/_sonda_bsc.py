import json, time, urllib.request
T='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
TO='0x0000000000000000000000007ae6266bf0b671c89c70dca231ce3e60a50b4125'
TOK=['0x55d398326f99059ff775485246999027b3197955','0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d','0xc5f0f7b66764f6ec8c8dff7ba683102295e16409','0xe9e7cea3dedca5984780bafc599bd69add087d56']
URL='https://bsc-rpc.publicnode.com'
def call(method, params):
    req=urllib.request.Request(URL, data=json.dumps({'jsonrpc':'2.0','id':1,'method':method,'params':params}).encode(), headers={'content-type':'application/json','origin':'https://romerowallets.web.app','user-agent':'Mozilla/5.0'})
    t=time.time()
    try:
        with urllib.request.urlopen(req, timeout=25) as r: return json.loads(r.read()), round(time.time()-t,2)
    except Exception as e: return {'error':str(e)[:120]}, round(time.time()-t,2)
head=int(call('eth_blockNumber',[])[0]['result'],16)
r,dt=call('eth_getLogs',[{'fromBlock':hex(head-4999),'toBlock':hex(head),'address':TOK,'topics':[T,None,TO]}]); print('array 4 tokens', 'OK' if 'result' in r else r.get('error'), dt)
ok=err=0; t0=time.time(); found=0
for i in range(100):
    to_=head-i*5000; r,dt=call('eth_getLogs',[{'fromBlock':hex(to_-4999),'toBlock':hex(to_),'address':TOK,'topics':[T,None,TO]}])
    if 'result' in r: ok+=1; found+=len(r['result'])
    else:
        err+=1; print(' err at',i,str(r.get('error'))[:90])
        if err>3: break
print('seq100', ok, err, 'found', found, round(time.time()-t0,1),'s')
import concurrent.futures as cf
t0=time.time()
def q(i):
    to_=head-600000-i*5000; return 'result' in call('eth_getLogs',[{'fromBlock':hex(to_-4999),'toBlock':hex(to_),'address':TOK,'topics':[T,None,TO]}])[0]
with cf.ThreadPoolExecutor(4) as ex: res=list(ex.map(q, range(120)))
print('parallel4 x120 ok', sum(res), 'of', len(res), round(time.time()-t0,1),'s')
# historial: buscar mas atras 1 mes en bloques muestreados
r,dt=call('eth_getLogs',[{'fromBlock':hex(head-6000000),'toBlock':hex(head-5995001),'address':TOK,'topics':[T,None,TO]}]); print('old 1 month', 'OK' if 'result' in r else r.get('error'), dt)
