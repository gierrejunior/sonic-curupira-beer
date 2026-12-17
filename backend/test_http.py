"""HTTP integration test, no browser or third-party dependencies."""
import os, sys, tempfile, subprocess, time, urllib.request, urllib.error, json, socket
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as d:
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0)); port=sock.getsockname()[1]
 url=f'http://127.0.0.1:{port}'
 env=dict(os.environ,PORT=str(port),SCB_DB=str(Path(d)/'test.db'),SCB_PUBLIC_DIR=str(root/'public'),SCB_CREATE_KEY='local-test-key',SCB_ORIGINS='https://example.test')
 srv=subprocess.Popen([sys.executable,str(root/'backend/server.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 def call(path,t=None,body=None,origin=None):
  headers={'Accept':'application/json'}
  if t: headers['Authorization']='Bearer '+t
  if origin: headers['Origin']=origin
  data=None
  if body is not None: headers['Content-Type']='application/json';data=json.dumps(body).encode()
  try: response=urllib.request.urlopen(urllib.request.Request(url+'/api/'+path,data=data,headers=headers),timeout=5)
  except urllib.error.HTTPError as e: response=e
  with response as r: return r.status,json.loads(r.read()),dict(r.headers)
 try:
  for _ in range(40):
   try:
    if call('health')[0]==200:break
   except OSError: time.sleep(.1)
  assert call('rooms',body={'names':['A','B','C','D']})[0]==403
  code,room,headers=call('rooms',body={'names':['A','B','C','D'],'key':'local-test-key'},origin='https://example.test');assert code==201; assert headers['Access-Control-Allow-Origin']=='https://example.test'
  host=room['hostToken']; tokens=[p['token'] for p in room['invites']]; assert all(len(t)==43 for t in [host,*tokens]); assert len(set([host,*tokens]))==5
  assert call('state','x'*43)[0]==401
  before=call('state',tokens[0])[1];assert before['seat']==0 and before['myRole']; assert all(p['role'] in (None,'rei') for i,p in enumerate(before['players']) if i!=0)
  assert call('action',tokens[0],{'kind':'adjust','seat':1,'field':'life','delta':-1})[0]==403
  # Simultaneous valid updates from separate clients must not overwrite each other.
  with ThreadPoolExecutor(max_workers=8) as executor:
   outcomes=list(executor.map(lambda i:call('action',tokens[0] if i%2 else host,{'kind':'adjust','seat':0,'field':'life','delta':1})[0],range(12)))
  assert outcomes==[200]*12,outcomes
  for t in [host,*tokens]:
   code,state,headers=call('state',t);assert code==200 and state['players'][0]['life']==before['players'][0]['life']+12 and state['version']==13;assert headers['Cache-Control']=='no-store'
  assert call('action',tokens[0],{'kind':'undo','version':13})[0]==403
  assert call('action',host,{'kind':'undo','version':12})[0]==409
  code,state,_=call('action',host,{'kind':'undo','version':13});assert code==200 and state['version']==14 and state['players'][0]['life']==before['players'][0]['life']+11
  assert call('state',tokens[1])[1]['version']==14
  assert 'Access-Control-Allow-Origin' not in call('state',tokens[0],origin='https://other.test')[2]
  with urllib.request.urlopen(url+'/') as r: assert b'kingdoms-online.js' in r.read()
  for path in ('/data-local.js','/assets/local/','/rooms.sqlite3','/backend/server.py'):
   try: urllib.request.urlopen(url+path);raise AssertionError(path+' accessible')
   except urllib.error.HTTPError as e: assert e.code==404
  print('PASS: HTTP; 5 private credentials, isolation, CORS, 12 simultaneous changes, sync across clients, private files unavailable.')
 finally: srv.terminate();srv.wait(timeout=5)
