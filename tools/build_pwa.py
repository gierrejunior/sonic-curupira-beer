"""Build a versioned, explicit public-only service worker. Run after changing public files."""
from pathlib import Path
import hashlib, json
root=Path(__file__).resolve().parents[1]; public=root/'public'
files=['table-tools.js','table-tools.css','assets/mesa/impacto.mp3','index.html','style.css','guild.css','data.js','commander.js','kingdoms.js','online-config.js','kingdoms-online.js','table-mode.js','draws.js','session-tools.js','tournaments.js','dice-3d.js','gallery19.js','app.js','ambient21.js','fullscreen-table.js','vivo.js','kingdoms-room.js','share-sheet.js','pwa.js','manifest.webmanifest']
files+=sorted(str(p.relative_to(public).as_posix()) for folder,ext in [('assets/edicao','.webp'),('assets/fonts','.woff2'),('assets/pwa','.png'),('assets/mesa','.svg')] for p in (public/folder).rglob('*') if p.is_file() and p.suffix==ext)
assert all((public/p).is_file() and 'local' not in p.split('/') for p in files)
# Version local CSS/JS links so browsers never mix a cached old file with new ones after a deploy.
import re
html=(public/'index.html').read_text(encoding='utf-8')
def stamp(m):
    name=m.group(2)
    return f'{m.group(1)}="{name}?v={hashlib.sha256((public/name).read_bytes()).hexdigest()[:10]}"'
html2=re.sub(r'(src|href)="([a-z0-9-]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"',lambda m:stamp(m) if (public/m.group(2)).is_file() else m.group(0),html)
if html2!=html:(public/'index.html').write_text(html2,encoding='utf-8')
template=(root/'tools/sw-template.js').read_text(); h=hashlib.sha256(template.encode())
for p in files: h.update(p.encode()+b'\0'+(public/p).read_bytes())
(public/'sw.js').write_text(template.replace('__REVISION__',h.hexdigest()[:16]).replace('__FILES__',json.dumps(files,ensure_ascii=False,indent=2)),encoding='utf-8')
print(f'{len(files)} assets • {sum((public/p).stat().st_size for p in files)/1024/1024:.2f} MiB • {h.hexdigest()[:16]}')
