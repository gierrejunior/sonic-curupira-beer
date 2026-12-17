import unittest, tempfile, os, json
import server
class Rooms(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory(); server.DB=os.path.join(self.temp.name,'test.sqlite3'); server.init()
 def tearDown(self): self.temp.cleanup()
 def state(self,token):
  with server.db() as c:
   row,seat=server.auth(c,token); return json.loads(row['state']),seat
 def test_tokens_and_privacy(self):
  for n in (4,5,6):
   room=server.create([str(i) for i in range(n)]); s,host=self.state(room['hostToken']); self.assertIsNone(host)
   self.assertEqual(sorted(p['role'] for p in s['players']),sorted(server.POOLS[n])); self.assertEqual(sum(p['role'] is not None for p in room['state']['players']),1)
   for i,p in enumerate(room['invites']):
    state,seat=self.state(p['token']); view=server.project(state,seat); self.assertEqual(seat,i); self.assertEqual(view['myRole'],state['players'][i]['role']); self.assertFalse(any(x['role'] and x['role']!='rei' and j!=i for j,x in enumerate(view['players'])))
   with self.assertRaises(server.APIError): self.state('x'*43)
 def test_victories_and_permissions(self):
  def new(roles): return {'players':[dict(name=str(i),role=r,life=1,poison=0,damage={},dead=False) for i,r in enumerate(roles)],'deadOrder':[],'pending':False,'victory':None,'history':[],'version':1}
  def kill(s,i): server.action(s,None,{'kind':'adjust','seat':i,'field':'life','delta':-1})
  s=new(server.POOLS[4]); kill(s,3); self.assertEqual(s['victory']['key'],'bobo-primeiro')
  s=new(server.POOLS[4]); kill(s,2); kill(s,3); self.assertEqual(s['victory']['key'],'rei')
  s=new(server.POOLS[4]); kill(s,0); self.assertEqual(s['victory']['key'],'bandido')
  s=new(server.POOLS[4]); kill(s,2); kill(s,0); kill(s,1); self.assertEqual(s['victory']['key'],'bobo-ultimo')
  s=new(server.POOLS[6]); kill(s,0); self.assertTrue(s['pending']); self.assertIsNone(s['victory']);
  with self.assertRaises(server.APIError): server.action(s,5,{'kind':'resolve','usurp':True})
  server.action(s,None,{'kind':'resolve','usurp':True}); self.assertEqual(s['players'][5]['role'],'rei');self.assertEqual(s['players'][0]['life'],5);self.assertEqual(s['players'][5]['life'],50)
  s=new(server.POOLS[6]);kill(s,0);server.action(s,None,{'kind':'resolve','usurp':False});self.assertEqual(s['victory']['key'],'bandido')
  s=new(server.POOLS[4]);
  with self.assertRaises(server.APIError): server.action(s,1,{'kind':'adjust','seat':2,'field':'life','delta':1})
 def test_damage_and_poison(self):
  r=server.create(['A','B','C','D']);s,_=self.state(r['hostToken']); i=next(i for i,p in enumerate(s['players']) if p['role']=='bobo');
  for _ in range(10): server.action(s,i,{'kind':'adjust','seat':i,'field':'poison','delta':1})
  self.assertEqual(s['victory']['key'],'bobo-primeiro')
  r=server.create(['A','B','C','D']);s,_=self.state(r['hostToken']); i=next(i for i,p in enumerate(s['players']) if p['role']=='bobo');
  for _ in range(21): server.action(s,i,{'kind':'adjust','seat':i,'field':'damage','source':(i+1)%4,'delta':1})
  self.assertEqual(s['players'][i]['life'],19); self.assertEqual(s['victory']['key'],'bobo-primeiro')
 def test_host_undo_and_version(self):
  s={'id':'TEST','players':[dict(name=str(i),role=r,life=1,poison=0,damage={},dead=False) for i,r in enumerate(server.POOLS[4])],'deadOrder':[],'pending':False,'victory':None,'history':[],'version':1}
  server.action(s,3,{'kind':'adjust','seat':3,'field':'life','delta':-1})
  self.assertEqual(s['victory']['key'],'bobo-primeiro');self.assertTrue(server.project(s,None)['canUndo']);self.assertFalse(server.project(s,3)['canUndo']);self.assertNotIn('undo',server.project(s,None))
  for seat,version in [(3,2),(None,1)]:
   with self.assertRaises(server.APIError): server.action(s,seat,{'kind':'undo','version':version})
  server.action(s,None,{'kind':'undo','version':2});self.assertEqual(s['version'],3);self.assertFalse(s['players'][3]['dead']);self.assertEqual(s['players'][3]['life'],1);self.assertIsNone(s['victory']);self.assertEqual(s['deadOrder'],[])
  self.assertFalse(server.project(s,None)['canUndo']);self.assertFalse(any(p['role'] and p['role']!='rei' for p in server.project(s,None)['players']))
  with self.assertRaises(server.APIError): server.action(s,None,{'kind':'undo','version':3})
if __name__=='__main__':unittest.main()
