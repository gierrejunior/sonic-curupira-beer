# Teste da API com o Worker rodando localmente: npm run dev (porta 8787), depois python3 test_local.py
import json,urllib.request,secrets,concurrent.futures as cf
B='http://127.0.0.1:8787'
def req(m,p,b=None):
    r=urllib.request.Request(B+p,method=m,data=json.dumps(b).encode() if b is not None else None,headers={'Content-Type':'application/json','Origin':'http://localhost:8768'})
    try:
        with urllib.request.urlopen(r) as x: return x.status,json.load(x),x.headers.get('Access-Control-Allow-Origin')
    except urllib.error.HTTPError as e: return e.code,json.load(e),None
s,t,o=req('POST','/tables',{'players':7});print(s,t,o);code=t['code']
devs=[secrets.token_hex(16) for _ in range(8)]
with cf.ThreadPoolExecutor(8) as ex: res=list(ex.map(lambda d:req('POST',f'/tables/{code}/join',{'device':d,'name':'P'+d[:3]}),devs))
roles=[r[1].get('you',{}) and r[1]['you']['role'] for r in res if r[0]==200]
print('codes',sorted(r[0] for r in res),'roles',sorted(roles))
again=req('POST',f'/tables/{code}/join',{'device':devs[0]})[1]['you'];print('same device same role',again==res[0][1]['you'])
print('status',req('GET',f'/tables/{code}?device={devs[1]}')[1])
print('bad',req('POST','/tables',{'players':9})[0],req('GET','/tables/ZZZZZZ')[0],req('POST',f'/tables/{code}/join',{'device':'x'})[0])
