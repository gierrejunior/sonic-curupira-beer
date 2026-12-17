"""HTTP tests for private gift draws, including isolation, expiration and no self-draw."""
import os,sys,tempfile,subprocess,time,urllib.request,urllib.error,json,socket,sqlite3
from pathlib import Path
root=Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as d:
 with socket.socket() as s: s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
 db=str(Path(d)/'test.db'); url=f'http://127.0.0.1:{port}/api/'
 srv=subprocess.Popen([sys.executable,str(root/'backend/server.py')],env=dict(os.environ,PORT=str(port),SCB_DB=db,SCB_CREATE_KEY='test',SCB_PUBLIC_DIR=str(root/'public')),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 def call(path,body=None,t=None):
  h={'Accept':'application/json'}; data=None
  if body is not None:h['Content-Type']='application/json';data=json.dumps(body).encode()
  if t:h['Authorization']='Bearer '+t
  try:r=urllib.request.urlopen(urllib.request.Request(url+path,data=data,headers=h),timeout=5)
  except urllib.error.HTTPError as e:r=e
  with r:return r.status,json.loads(r.read()),dict(r.headers)
 try:
  for _ in range(40):
   try:
    if call('health')[0]==200:break
   except OSError:time.sleep(.1)
  assert call('gifts',{'names':['A','B']})[0]==403
  for bad in [['A','a'],['A'],['A',' '],['A']*41]:assert call('gifts',{'names':bad,'key':'test'})[0]==400
  for n in (2,3,9,40):
   names=['Pessoa '+str(i) for i in range(n)];code,obj,h=call('gifts',{'names':names,'key':'test'});assert code==201 and h['Cache-Control']=='no-store'
   assert set(obj)=={'invites','expires'};assert all(set(x)=={'name','token'} for x in obj['invites']);assert len(set(x['token'] for x in obj['invites']))==n
   received=[]
   for item in obj['invites']:
    code,r,h=call('gift',t=item['token']);assert code==200 and h['Cache-Control']=='no-store';assert set(r)=={'giver','recipient','expires'};assert r['giver']==item['name'] and r['recipient']!=r['giver'];received.append(r['recipient'])
    assert call('state',t=item['token'])[0]==401
   assert sorted(received)==sorted(names)
  assert call('gift',t='x'*43)[0]==401
  with sqlite3.connect(db) as c:c.execute('UPDATE gift_tickets SET expires=0')
  assert call('gift',t=obj['invites'][0]['token'])[0]==401
  print('PASS: secret gift draws 2/3/9/40; no self, one recipient each, private tokens, expiry, separate credentials, no cache.')
 finally:srv.terminate();srv.wait(timeout=5)
