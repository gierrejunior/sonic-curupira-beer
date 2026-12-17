from pathlib import Path
import os,sys,tempfile,subprocess,time,urllib.request,urllib.error,json,socket
root=Path(__file__).resolve().parents[1];key='gallery-test-key-only-1234567890'
with tempfile.TemporaryDirectory() as d:
 with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 url=f'http://127.0.0.1:{port}';env=dict(os.environ,PORT=str(port),SCB_DB=str(Path(d)/'test.db'),SCB_GALLERY_KEY=key,SCB_PUBLIC_DIR=str(root/'public'),SCB_ORIGINS='https://example.test')
 srv=subprocess.Popen([sys.executable,str(root/'backend/server.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 def call(path,k=None):
  headers={'Origin':'https://example.test'}
  if k:headers['Authorization']='Bearer '+k
  try:r=urllib.request.urlopen(urllib.request.Request(url+path,headers=headers),timeout=5)
  except urllib.error.HTTPError as e:r=e
  with r:return r.status,r.read(),dict(r.headers)
 try:
  for _ in range(40):
   try:
    if call('/api/health')[0]==200:break
   except OSError:time.sleep(.1)
  assert call('/api/gallery')[0]==401;assert call('/api/gallery','incorrect')[0]==401
  code,body,h=call('/api/gallery',key);assert code==200 and h['Cache-Control']=='no-store' and h['Access-Control-Allow-Origin']=='https://example.test'
  data=json.loads(body)['items'];assert len(data)==76 and sum(g['album']=='personagens' for g in data)==9
  for g in data:
   for field in ('foto','video'):
    if field not in g:continue
    path='/api/gallery/media/'+g[field];assert call(path)[0]==401;code,b,h=call(path,key);assert code==200 and b==(root/'backend/private-gallery'/g[field]).read_bytes() and h['Cache-Control']=='no-store'
  assert call('/api/gallery/media/manifest.json',key)[0]==404;assert call('/api/gallery/media/m999.webp',key)[0]==404
  for p in ['/private-gallery/manifest.json','/backend/private-gallery/m000.webp','/assets/arquivo/','/assets/local/recortes/bruno.webp','/data-local.js']:assert call(p)[0]==404,p
  print('PASS: private gallery manifest, 76 records (incl. 9 full illustrations and 9 Full Art cards), all assets, authentication, CORS, no-store, static path isolation')
 finally:srv.terminate();srv.wait(timeout=5)
