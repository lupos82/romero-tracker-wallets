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
time.sleep(60)
head=int(call('eth_blockNumber',[])[0]['result'],16)
for gap in [1.2, 0.6]:
    ok=err=0; t0=time.time()
    for i in range(30):
        to_=head-i*5000; r,dt=call('eth_getLogs',[{'fromBlock':hex(to_-4999),'toBlock':hex(to_),'address':TOK,'topics':[T,None,TO]}])
        if 'result' in r: ok+=1
        else:
            err+=1; print(' gap',gap,'err at',i,str(r.get('error'))[:70])
            if err>2: break
        time.sleep(gap)
    print('gap',gap,'ok',ok,'err',err, round(time.time()-t0,1),'s')
    time.sleep(60)
