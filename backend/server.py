"""Kingdoms SCB: authoritative room server, Python 3.10+, no dependencies."""
import os, json, time, secrets, hashlib, sqlite3, re, threading, copy
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlsplit
from functools import partial

DB=os.environ.get('SCB_DB', str(Path(__file__).with_name('rooms.sqlite3')))
TTL=7*86400
POOLS={4:['rei','cavaleiro','bandido','bobo'],5:['rei','cavaleiro','bandido','bandido','bobo'],6:['rei','cavaleiro','bandido','bandido','bobo','usurpador']}
ORIGINS=set(filter(None,os.environ.get('SCB_ORIGINS','').split(',')))
CREATE_KEY=os.environ.get('SCB_CREATE_KEY','')
GUILD={'bruno':'Bruno','glink':'GLink','gabs':'Gabs','robin':'Robin','leo':'Leo','sey':'Sey','bombom':'Bombom','moyses':'Moysés','renam':'Renam'}
PORTRAITS=Path(os.environ.get('SCB_PORTRAITS_DIR') or Path(__file__).with_name('gift-portraits'))
GALLERY=Path(os.environ.get('SCB_GALLERY_DIR') or Path(__file__).with_name('private-gallery'))
GALLERY_KEY=os.environ.get('SCB_GALLERY_KEY','')
TOKEN=re.compile(r'^[A-Za-z0-9_-]{43}$')
class APIError(Exception):
    def __init__(self,status,msg): self.status=status; self.msg=msg

def digest(s): return hashlib.sha256(s.encode()).hexdigest()
def token(): return secrets.token_urlsafe(32)
def db():
    c=sqlite3.connect(DB,timeout=10); c.row_factory=sqlite3.Row; return c

def init():
    with db() as c:
        c.execute('PRAGMA journal_mode=WAL')
        c.execute('CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, host TEXT UNIQUE, state TEXT NOT NULL, expires INTEGER NOT NULL)')
        c.execute('CREATE TABLE IF NOT EXISTS tickets (hash TEXT PRIMARY KEY, room TEXT NOT NULL, seat INTEGER NOT NULL)')
        c.execute('CREATE INDEX IF NOT EXISTS ticket_room ON tickets(room)')
        c.execute('CREATE TABLE IF NOT EXISTS gift_tickets (hash TEXT PRIMARY KEY, giver TEXT NOT NULL, recipient TEXT NOT NULL, expires INTEGER NOT NULL)')

        if 'recipient_member' not in {row[1] for row in c.execute('PRAGMA table_info(gift_tickets)')}:
            c.execute('ALTER TABLE gift_tickets ADD COLUMN recipient_member TEXT')

def clean(c):
    c.execute('DELETE FROM tickets WHERE room IN (SELECT id FROM rooms WHERE expires<?)',(int(time.time()),))
    c.execute('DELETE FROM rooms WHERE expires<?',(int(time.time()),))

def create(names):
    if not isinstance(names,list) or len(names) not in POOLS or any(not isinstance(n,str) or not n.strip() or len(n)>30 for n in names): raise APIError(400,'Informe 4 a 6 nomes, com até 30 caracteres.')
    names=[n.strip() for n in names]
    if len(set(n.casefold() for n in names))!=len(names): raise APIError(400,'Os nomes devem ser diferentes.')
    roles=POOLS[len(names)][:]; secrets.SystemRandom().shuffle(roles)
    rid=secrets.token_hex(6).upper(); host=token(); invites=[token() for _ in names]
    state={'id':rid,'version':1,'players':[{'name':n,'role':r,'life':50 if r=='rei' else 40,'poison':0,'damage':{},'dead':False} for n,r in zip(names,roles)],'deadOrder':[],'pending':False,'victory':None,'history':[]}
    with db() as c:
        c.execute('BEGIN IMMEDIATE'); clean(c)
        if c.execute('SELECT count(*) FROM rooms').fetchone()[0]>=1000: raise APIError(503,'Limite de salas atingido.')
        c.execute('INSERT INTO rooms VALUES (?,?,?,?)',(rid,digest(host),json.dumps(state),int(time.time())+TTL))
        c.executemany('INSERT INTO tickets VALUES (?,?,?)',[(digest(t),rid,i) for i,t in enumerate(invites)])
    return {'hostToken':host,'invites':[{'name':n,'token':t} for n,t in zip(names,invites)],'state':project(state,None)}

def auth(c,t):
    if not TOKEN.fullmatch(t): raise APIError(401,'Convite inválido.')
    h=digest(t); now=int(time.time())
    row=c.execute('SELECT * FROM rooms WHERE host=? AND expires>?',(h,now)).fetchone()
    if row: return row,None
    row=c.execute('SELECT r.*, t.seat FROM tickets t JOIN rooms r ON r.id=t.room WHERE t.hash=? AND r.expires>?',(h,now)).fetchone()
    if row: return row,row['seat']
    raise APIError(401,'Convite inválido ou sala expirada.')

def project(s,seat):
    final=s['victory'] is not None
    return {**{k:s[k] for k in ('id','version','deadOrder','pending','victory','history')},'canUndo':seat is None and bool(s.get('undo')),'host':seat is None,'seat':seat,'myRole':s['players'][seat]['role'] if seat is not None else None,'players':[{**{k:p[k] for k in ('name','life','poison','damage','dead')},'role':p['role'] if final or p['role']=='rei' or i==seat else None} for i,p in enumerate(s['players'])]}

def role_seat(s,r): return next((i for i,p in enumerate(s['players']) if p['role']==r),-1)
def win(s,key,seats): s['victory']={'key':key,'winners':seats}; s['pending']=False

def evaluate(s,skip_usurp=False):
    if s['victory']: return
    p=s['players']; alive=[i for i,x in enumerate(p) if not x['dead']]; k=role_seat(s,'rei'); b=role_seat(s,'bobo'); c=role_seat(s,'cavaleiro'); u=role_seat(s,'usurpador')
    if s['deadOrder'] and s['deadOrder'][0]==b: win(s,'bobo-primeiro',[b]); return
    if alive==[b]: win(s,'bobo-ultimo',[b]); return
    if not alive: win(s,'empate',[]); return
    if k in alive and all(i in (k,c) for i in alive): win(s,'rei',alive); return
    if k not in alive:
        if u in alive and not skip_usurp: s['pending']=True; return
        bandits=[i for i in alive if p[i]['role']=='bandido']
        if bandits: win(s,'bandido',bandits); return
        if len(alive)==1: win(s,'revisao',[])

def action(s,seat,a):
    if not isinstance(a,dict): raise APIError(400,'Ação inválida.')
    kind=a.get('kind'); p=s['players']; n=len(p)
    if kind=='undo':
        if seat is not None: raise APIError(403,'Somente o anfitrião pode desfazer.')
        if type(a.get('version')) is not int or a['version']!=s['version']: raise APIError(409,'A mesa mudou. Confira a última ação antes de desfazer.')
        previous=s.get('undo')
        if not previous: raise APIError(409,'Não há ação para desfazer.')
        version=s['version']+1
        s.clear(); s.update(previous); s['version']=version
        s['history'].append('O anfitrião desfez a última ação registrada.'); s['history']=s['history'][-30:]
        return
    if s['victory']: raise APIError(409,'A rodada terminou.')
    previous=copy.deepcopy({k:v for k,v in s.items() if k!='undo'})
    if kind=='resolve':
        if seat is not None: raise APIError(403,'Somente o anfitrião confirma a queda do Rei.')
        if not s['pending'] or not isinstance(a.get('usurp'),bool): raise APIError(409,'Nenhum golpe pendente.')
        s['pending']=False
        if a['usurp']:
            k=role_seat(s,'rei'); u=role_seat(s,'usurpador')
            if k<0 or u<0 or not p[k]['dead'] or p[u]['dead']: raise APIError(409,'Golpe inválido.')
            p[k].update(role='usurpador',life=5,poison=0,damage={},dead=False); p[u].update(role='rei',life=50,poison=0,damage={},dead=False)
            s['history'].append('O trono mudou: '+p[u]['name']+' é o novo Rei.')
            evaluate(s)
        else:
            s['history'].append('A queda do Rei não foi um golpe do Usurpador.'); evaluate(s,True)
    elif kind=='adjust':
        if s['pending']: raise APIError(409,'Aguarde a confirmação do anfitrião.')
        i=a.get('seat'); d=a.get('delta'); field=a.get('field')
        if type(i) is not int or not 0<=i<n or type(d) is not int or d not in (-5,-1,1,5): raise APIError(400,'Ajuste inválido.')
        if seat is not None and i!=seat: raise APIError(403,'Você só pode ajustar seus próprios marcadores.')
        x=p[i]
        if x['dead']: raise APIError(409,'Jogador eliminado.')
        if field=='life': x['life']=max(-9999,min(9999,x['life']+d))
        elif field=='poison': x['poison']=max(0,min(999,x['poison']+d))
        elif field=='damage':
            source=a.get('source')
            if type(source) is not int or not 0<=source<2*n: raise APIError(400,'Comandante inválido.')
            key=str(source); old=x['damage'].get(key,0); new=max(0,min(999,old+d)); x['damage'][key]=new; x['life']-=new-old
        else: raise APIError(400,'Marcador inválido.')
        if x['life']<=0 or x['poison']>=10 or any(v>=21 for v in x['damage'].values()):
            x['dead']=True; s['deadOrder'].append(i); s['history'].append(x['name']+' foi eliminado.'); evaluate(s)
    else: raise APIError(400,'Ação desconhecida.')
    s['undo']=previous; s['version']+=1; s['history']=s['history'][-30:]


def create_gifts(names, members=None):
    if not isinstance(names,list) or not 2<=len(names)<=40 or any(not isinstance(n,str) or not n.strip() or len(n)>30 for n in names): raise APIError(400,'Informe de 2 a 40 nomes, com até 30 caracteres.')
    names=[n.strip() for n in names]
    if len({n.casefold() for n in names})!=len(names): raise APIError(400,'Os nomes devem ser diferentes.')
    if members is None: members={}
    if not isinstance(members,dict) or any(n not in names or not isinstance(m,str) or GUILD.get(m)!=n for n,m in members.items()): raise APIError(400,'Seleção de membros inválida.')
    recipients=names[:]
    while True:
        secrets.SystemRandom().shuffle(recipients)
        if all(a!=b for a,b in zip(names,recipients)): break
    invites=[token() for _ in names]; expires=int(time.time())+30*86400
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        c.execute('DELETE FROM gift_tickets WHERE expires<=?',(int(time.time()),))
        if c.execute('SELECT count(*) FROM gift_tickets').fetchone()[0]+len(names)>20000: raise APIError(503,'Limite de convites atingido.')
        c.executemany('INSERT INTO gift_tickets (hash,giver,recipient,expires,recipient_member) VALUES (?,?,?,?,?)',[(digest(t),a,b,expires,members.get(b)) for t,a,b in zip(invites,names,recipients)])
    return {'invites':[{'name':n,'token':t} for n,t in zip(names,invites)],'expires':expires}

def read_gift(t):
    if not TOKEN.fullmatch(t): raise APIError(401,'Convite inválido.')
    with db() as c:
        row=c.execute('SELECT giver,recipient,expires,recipient_member FROM gift_tickets WHERE hash=? AND expires>?',(digest(t),int(time.time()))).fetchone()
    if not row: raise APIError(401,'Convite inválido ou expirado.')
    result=dict(row)
    if not result['recipient_member']: result.pop('recipient_member')
    return result

class Handler(SimpleHTTPRequestHandler):
    server_version='SCB/1.0'
    extensions_map={**SimpleHTTPRequestHandler.extensions_map, '.webmanifest':'application/manifest+json', '.js':'text/javascript'}
    def end_headers(self):
        self.send_header('Referrer-Policy','no-referrer'); self.send_header('X-Content-Type-Options','nosniff')
        if self.path.startswith('/api/'): self.send_header('Cache-Control','no-store')
        elif urlsplit(self.path).path.endswith('/sw.js'): self.send_header('Cache-Control','no-cache')
        origin=self.headers.get('Origin')
        if origin in ORIGINS: self.send_header('Access-Control-Allow-Origin',origin); self.send_header('Vary','Origin')
        super().end_headers()
    def log_message(self,fmt,*args):
        # Avoid logging invite credentials; they are sent in Authorization, not URL.
        super().log_message(fmt,*args)
    def reply(self,status,value):
        raw=json.dumps(value,ensure_ascii=False).encode(); self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Content-Length',str(len(raw))); self.end_headers(); self.wfile.write(raw)
    def do_OPTIONS(self):
        if self.headers.get('Origin') not in ORIGINS: self.send_error(403); return
        self.send_response(204); self.send_header('Access-Control-Allow-Methods','GET, POST, OPTIONS'); self.send_header('Access-Control-Allow-Headers','Authorization, Content-Type'); self.end_headers()
    def do_GET(self):
        if self.path.startswith('/api/'): self.api(False)
        else: super().do_GET()
    def do_POST(self): self.api(True)
    def api(self,post):
        try:
            path=urlsplit(self.path).path
            if path=='/api/health' and not post: self.reply(200,{'ok':True,'version':2}); return
            if not post and (path=='/api/gallery' or path.startswith('/api/gallery/media/')):
                if len(GALLERY_KEY)<24: raise APIError(503,'Galeria não configurada.')
                supplied=self.headers.get('Authorization','').removeprefix('Bearer ')
                if not secrets.compare_digest(supplied.encode(),GALLERY_KEY.encode()): raise APIError(401,'Chave inválida.')
                if not (GALLERY/'manifest.json').is_file(): raise APIError(503,'Acervo indisponível.')
                items=json.loads((GALLERY/'manifest.json').read_text())
                if path=='/api/gallery': self.reply(200,{'items':items}); return
                name=path.rsplit('/',1)[-1]
                if not re.fullmatch(r'm[0-9]{3,6}(?:-video)?\.(?:webp|png|jpe?g|mp4|webm)',name) or not any(name in (i.get('foto'),i.get('video')) for i in items): raise APIError(404,'Mídia indisponível.')
                f=GALLERY/name
                if not f.is_file(): raise APIError(404,'Mídia indisponível.')
                self.send_response(200); self.send_header('Content-Type',self.guess_type(str(f))); self.send_header('Content-Length',str(f.stat().st_size)); self.end_headers()
                with f.open('rb') as stream:
                    import shutil
                    shutil.copyfileobj(stream,self.wfile)
                return
            a={}
            if post:
                if self.headers.get('Content-Type','').split(';')[0]!='application/json': raise APIError(415,'Use JSON.')
                length=int(self.headers.get('Content-Length','0'))
                if not 0<length<=8192: raise APIError(400,'Requisição inválida.')
                a=json.loads(self.rfile.read(length));
                if not isinstance(a,dict): raise APIError(400,'Requisição inválida.')
            if path=='/api/gifts' and post:
                if CREATE_KEY and not secrets.compare_digest(str(a.get('key','')),CREATE_KEY): raise APIError(403,'Chave de criação incorreta.')
                self.reply(201,create_gifts(a.get('names'),a.get('members'))); return
            if path=='/api/gift/portrait' and not post:
                gift=read_gift(self.headers.get('Authorization','').removeprefix('Bearer '))
                member=gift.get('recipient_member')
                if member not in GUILD: raise APIError(404,'Retrato indisponível.')
                portrait=PORTRAITS/(member+'.webp')
                if not portrait.is_file(): raise APIError(404,'Retrato indisponível.')
                raw=portrait.read_bytes(); self.send_response(200); self.send_header('Content-Type','image/webp'); self.send_header('Content-Length',str(len(raw))); self.end_headers(); self.wfile.write(raw); return
            if path=='/api/gift' and not post:
                self.reply(200,read_gift(self.headers.get('Authorization','').removeprefix('Bearer '))); return
            if path=='/api/rooms' and post:
                if CREATE_KEY and not secrets.compare_digest(str(a.get('key','')),CREATE_KEY): raise APIError(403,'Chave de criação incorreta.')
                self.reply(201,create(a.get('names'))); return
            if path not in ('/api/state','/api/action') or post!=(path=='/api/action'): raise APIError(404,'Rota não encontrada.')
            t=self.headers.get('Authorization','').removeprefix('Bearer ')
            with db() as c:
                if post: c.execute('BEGIN IMMEDIATE')
                row,seat=auth(c,t); s=json.loads(row['state'])
                if post:
                    action(s,seat,a); c.execute('UPDATE rooms SET state=? WHERE id=?',(json.dumps(s),row['id']))
                value=project(s,seat)
            self.reply(200,value)
        except APIError as e: self.reply(e.status,{'error':e.msg})
        except (ValueError,TypeError,json.JSONDecodeError): self.reply(400,{'error':'Requisição inválida.'})
        except sqlite3.Error: self.reply(503,{'error':'Sala temporariamente indisponível.'})

def main():
    init(); folder=Path(os.environ.get('SCB_PUBLIC_DIR',str(Path(__file__).parent.parent/'public'))).resolve()
    if not (folder/'index.html').exists(): raise SystemExit('SCB_PUBLIC_DIR deve apontar para a edição pública do site.')
    if (folder/'assets/local').exists() or (folder/'data-local.js').exists() or (folder/'assets/arquivo').exists() or (folder/'private-gallery').exists(): raise SystemExit('Não sirva a edição privada: extraia o ZIP público separado.')
    host=os.environ.get('SCB_BIND','127.0.0.1'); port=int(os.environ.get('PORT','8000'))
    print(f'SCB em http://{host}:{port} — {folder}',flush=True)
    ThreadingHTTPServer((host,port),partial(Handler,directory=str(folder))).serve_forever()
if __name__=='__main__': main()
