"""Prepare the private album, never copy it into public/. Run after editing data-local.js."""
from pathlib import Path
import json, shutil
root=Path(__file__).resolve().parents[1]; site=root/'site'; out=root/'backend/private-gallery';out.mkdir(exist_ok=True)
data=json.loads((site/'data-local.js').read_text().split('=',1)[1].strip().rstrip(';'))
items=[]
for g in data['galeria']+data.get('retratosGaleria',[]):
    if not (g['foto'].startswith('assets/arquivo/') or g['foto'].startswith('assets/local/retratos/')): continue
    items.append({**g,'album':'memorias'})
for name in ['Bruno','GLink','Gabs','Robin','Leo','Sey','Bombom','Moysés','Renam']:
    key=name.lower().replace('é','e');items.append(dict(id='recorte-'+key,titulo=name,cat='Ilustrações dos membros',foto='assets/local/recortes/'+key+'.webp',contain=True,album='personagens'))
# 1.0: ilustrações completas e cartas Full Art também ficam no acesso protegido
for name in ['Bruno','GLink','Gabs','Robin','Leo','Sey','Bombom','Moysés','Renam']:
    key=name.lower().replace('é','e');items.append(dict(id='ilustracao-'+key,titulo=name+' · ilustração completa',cat='Retratos da guilda',foto='assets/local/guilda/'+key+'.webp',contain=True,album='memorias'))
pw=json.loads((root/'tools/planeswalkers.json').read_text())
for c in pw['cartas']:
    items.append(dict(id='carta-'+c['membro'],titulo=c['nome'],cat='Cartas Planeswalker',ano=pw['ano'],foto=f"assets/local/planeswalkers/SCB-{c['numero']:03d}-hd.webp",contain=True,album='memorias'))
manifest=[];keep=set()
for i,g in enumerate(items):
    entry={k:g[k] for k in ('id','titulo','cat','ano','contain','album') if k in g};entry['id']=f'm{i:03d}'
    for field in ('foto','video'):
        if not g.get(field): continue
        src=(site/g[field]).resolve(); assert src.is_relative_to(site.resolve()) and src.is_file(),src
        assert src.suffix.lower() in ('.webp','.png','.jpg','.jpeg','.mp4','.webm'),src
        dest=entry['id']+('-video' if field=='video' else '')+src.suffix.lower(); shutil.copyfile(src,out/dest);keep.add(dest);entry[field]=dest
    manifest.append(entry)
for p in out.iterdir():
    if p.is_file() and p.name not in keep and p.name!='manifest.json':p.unlink()
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2));print(len(manifest),'itens privados')
