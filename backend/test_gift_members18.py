"""Real HTTP test of roster draws, old-schema migration and protected portraits."""
import os, sys, tempfile, subprocess, time, urllib.request, urllib.error, json, socket, sqlite3
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d:
 db=str(Path(d)/'old.db')
 with sqlite3.connect(db) as c:c.execute('CREATE TABLE gift_tickets (hash TEXT PRIMARY KEY, giver TEXT NOT NULL, recipient TEXT NOT NULL, expires INTEGER NOT NULL)')
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 url=f'http://127.0.0.1:{port}/';srv=subprocess.Popen([sys.executable,str(root/'backend/server.py')],env=dict(os.environ,PORT=str(port),SCB_DB=db,SCB_CREATE_KEY='test',SCB_PUBLIC_DIR=str(root/'public')),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 def call(path,body=None,t=None):
  h={};data=None
  if body is not None:h['Content-Type']='application/json';data=json.dumps(body).encode()
  if t:h['Authorization']='Bearer '+t
  try:r=urllib.request.urlopen(urllib.request.Request(url+path,data=data,headers=h),timeout=4)
  except urllib.error.HTTPError as e:r=e
  with r:
   raw=r.read();return r.status,(json.loads(raw) if 'json' in r.headers.get('Content-Type','') else raw),r.headers
 try:
  for _ in range(40):
   try:
    if call('api/health')[0]==200:break
   except OSError:time.sleep(.1)
  assert call('api/gifts',{'names':['Bruno','Ana'],'members':{'Ana':'bruno'},'key':'test'})[0]==400
  roster={'Bruno':'bruno','Moysés':'moyses','Renam':'renam'};names=list(roster)+['Convidado'];status,res,_=call('api/gifts',{'names':names,'members':roster,'key':'test'});assert status==201
  seen=[]
  for invite in res['invites']:
   assert set(invite)=={'name','token'}
   t=invite['token'];status,g,h=call('api/gift',t=t);assert status==200 and g['recipient']!=g['giver'];seen.append(g['recipient']);assert h['Cache-Control']=='no-store'
   status,raw,h=call('api/gift/portrait',t=t)
   if g['recipient'] in roster:
    assert g['recipient_member']==roster[g['recipient']];assert status==200 and h['Content-Type']=='image/webp' and h['Cache-Control']=='no-store';assert raw==(root/'backend/gift-portraits'/f"{roster[g['recipient']]}.webp").read_bytes()
   else:assert status==404 and 'recipient_member' not in g
  assert sorted(seen)==sorted(names)
  assert call('api/gift/portrait')[0]==401 and call('api/gift/portrait',t='x'*43)[0]==401
  assert call('backend/gift-portraits/bruno.webp')[0]==404
  with sqlite3.connect(db) as c:c.execute('UPDATE gift_tickets SET expires=0')
  assert call('api/gift/portrait',t=t)[0]==401
  print('PASS: migration, roster + guest, recipient-only portrait, no cache, invalid/expired tokens, no public asset access')
 finally:srv.terminate();srv.wait(timeout=5)
