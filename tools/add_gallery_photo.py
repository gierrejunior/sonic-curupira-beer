"""Add a local photo and regenerate the protected gallery. Python 3.10+; no extra packages."""
import argparse, json, shutil, uuid, subprocess, sys
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('foto',type=Path);p.add_argument('--titulo',required=True);p.add_argument('--categoria',default='Encontros');p.add_argument('--ano',default='');a=p.parse_args()
if not a.foto.is_file() or a.foto.suffix.lower() not in {'.jpg','.jpeg','.png','.webp'}:p.error('Informe uma foto JPG, PNG ou WebP existente.')
if a.ano and (len(a.ano)!=4 or not a.ano.isdigit()):p.error('Ano: quatro dígitos.')
root=Path(__file__).resolve().parents[1];site=root/'site';datafile=site/'data-local.js';data=json.loads(datafile.read_text().split('=',1)[1].strip().rstrip(';'));i=uuid.uuid4().hex[:16];rel='assets/arquivo/foto-'+i+a.foto.suffix.lower();dest=site/rel
shutil.copyfile(a.foto,dest);data['galeria'].append(dict(id='foto-'+i,titulo=a.titulo,cat=a.categoria,ano=a.ano,foto=rel,alt=a.titulo,origem=a.foto.name,contain=False));datafile.write_text('// Conteúdo editorial privado do Sonic Curupira Beer.\nwindow.GUILDA_LOCAL = '+json.dumps(data,ensure_ascii=False,indent=2)+';\n');subprocess.run([sys.executable,str(root/'tools/build_gallery.py')],check=True);print('Foto cadastrada. Atualize o site local. Para o álbum online, publique novamente somente o backend privado.')
