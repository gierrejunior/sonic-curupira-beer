"""Build a versioned, explicit public-only service worker. Run after changing public files."""
from pathlib import Path
import hashlib, json
root=Path(__file__).resolve().parents[1]; public=root/'public'
files=['index.html','style.css','data.js','commander.js','kingdoms.js','online-config.js','kingdoms-online.js','table-mode.js','draws.js','session-tools.js','tournaments.js','dice-3d.js','gallery19.js','app.js','ambient21.js','fullscreen-table.js','pwa.js','manifest.webmanifest']
files+=sorted(str(p.relative_to(public).as_posix()) for folder,ext in [('assets/edicao','.webp'),('assets/fonts','.woff2'),('assets/pwa','.png')] for p in (public/folder).rglob('*') if p.is_file() and p.suffix==ext)
assert all((public/p).is_file() and 'local' not in p.split('/') for p in files)
template=(root/'tools/sw-template.js').read_text(); h=hashlib.sha256(template.encode())
for p in files: h.update(p.encode()+b'\0'+(public/p).read_bytes())
(public/'sw.js').write_text(template.replace('__REVISION__',h.hexdigest()[:16]).replace('__FILES__',json.dumps(files,ensure_ascii=False,indent=2)),encoding='utf-8')
print(f'{len(files)} assets • {sum((public/p).stat().st_size for p in files)/1024/1024:.2f} MiB • {h.hexdigest()[:16]}')
