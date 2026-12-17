"""Renderiza as nove cartas Planeswalker SCB (013–021) no Card Conjurer local.

Fonte única: tools/planeswalkers.json. Arte: site/assets/local/guilda/hd/<membro>.png.
Moldura: Planeswalker Borderless do próprio Card Conjurer (img/frames/planeswalker/borderless).

Uso:
  python tools/render_planeswalkers.py --cardconjurer /caminho/cardconjurer-master [--only 13,16] [--skip-data]

Gera, para cada carta:
  site/assets/local/planeswalkers/SCB-0NN.{json,png,webp}   (editável + exportação integral)
  site/assets/edicao/cartas/SCB-0NN.{png,webp} e public/assets/edicao/cartas/SCB-0NN.{png,webp}
e atualiza a seção "planeswalkers" de site/data.js e public/data.js.
Requer Playwright (Chromium) e Pillow. Nada é enviado para fora do computador.
"""
import argparse, base64, io, json, re, shutil, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SRC = json.loads((ROOT / 'tools/planeswalkers.json').read_text(encoding='utf-8'))
W, H = 2010, 2814
COLORS = {'W': 'w', 'U': 'u', 'B': 'b', 'R': 'r', 'G': 'g'}
FRAME_NAMES = {'w': 'White Frame', 'u': 'Blue Frame', 'b': 'Black Frame', 'r': 'Red Frame', 'g': 'Green Frame', 'm': 'Multicolored Frame'}


def frame_letter(cost):
    cols = {c for c in re.findall(r'\{([WUBRG])\}', cost)}
    return COLORS[cols.pop()] if len(cols) == 1 else 'm'


def data_url(path, fmt='JPEG'):
    im = Image.open(path).convert('RGB')
    buf = io.BytesIO(); im.save(buf, fmt, quality=94, subsampling=0)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()


def ability_heights(card):
    """Distribui a altura útil (0.6239 → 0.9185) entre as habilidades conforme o tamanho do texto."""
    total = 0.9185 - 0.6239
    weights = [max(len(t), 70) + 40 * t.count('\n') for _, t in card['habilidades']]
    s = sum(weights)
    return [round(total * w / s, 4) for w in weights]


def build_json(card, base):
    d = json.loads(json.dumps(base))  # cópia profunda do JSON anterior (símbolo da coleção, rodapé)
    letter = frame_letter(card['custo'])
    art = ROOT / 'site/assets/local/guilda/hd' / f"{card['membro']}.png"
    aw, ah = Image.open(art).size
    zoom = max(W / aw, H / ah)            # cobre a carta inteira, sem esticar
    num = f"{card['numero']:03d}"
    d.update({
        'width': W, 'height': H, 'marginX': 0, 'marginY': 0,
        'frames': [{'name': FRAME_NAMES[letter], 'src': f'/img/frames/planeswalker/borderless/{letter}.png', 'masks': []}],
        'artSource': data_url(art), 'artZoom': zoom, 'artRotate': '0',
        'artX': -((aw * zoom - W) / 2) / W, 'artY': 0,
        'artBounds': {'x': 0, 'y': 0, 'width': 1, 'height': 1},
        'version': 'planeswalkerBorderless', 'onload': '/js/frames/versionPlaneswalker.js',
        'infoNumber': num, 'infoRarity': 'M', 'infoSet': 'SCB', 'infoLanguage': 'PT',
        'infoArtist': SRC['artista'], 'infoNote': SRC['nota'], 'infoYear': SRC['ano'],
        'watermarkSource': '/img/blank.png',
    })
    bi = d['bottomInfo']
    bi['bottomLeft']['text'] = ''
    bi['wizards']['text'] = '{ptshift0,0.0172}Carta de fã, sem vínculo oficial'
    bi['bottomRight']['text'] = '{ptshift0,0.0172}Não válida em torneios'
    t = d['text']
    t['mana'].update({'text': card['custo']})
    t['title'].update({'text': card['nome'], 'width': 0.655})
    t['type'].update({'text': f"Planeswalker Lendário — {card['subtipo']}", 'width': 0.745})
    heights = ability_heights(card)
    y = 0.6239
    for i in range(4):
        a = t[f'ability{i}']
        if i < len(card['habilidades']):
            a.update({'text': card['habilidades'][i][1].replace('\n', '{lns}'), 'x': 0.18, 'y': y, 'width': 0.7367 - (0.105 if i == len(card['habilidades']) - 1 else 0),
                      'height': heights[i], 'size': 0.0262, 'color': 'white', 'fontSize': 0})
            y += heights[i]
        else:
            a.update({'text': '', 'y': y, 'height': 0})
    t['loyalty'].update({'text': str(card['lealdade'])})
    costs = [c.replace('-', '−') for c, _ in card['habilidades']] + ['']
    d['planeswalker'] = {'abilities': (costs + ['', '', ''])[:4], 'abilityAdjust': [0, 0, 0, 0], 'count': len(card['habilidades']),
                         'x': 0.1167, 'width': 0.8094, 'orig_ability_textbox_x': 0.18, 'orig_ability_textbox_width': 0.7467, 'invert': True}
    return d


def serve(directory):
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *a): pass

        def do_GET(self):
            # O Card Conjurer monta /creator/ com globalHTML/header.html (CSS e @font-face) e footer.html.
            if self.path.split('?')[0] in ('/creator', '/creator/'):
                root = Path(directory)
                html = ''.join((root / p).read_text(encoding='utf-8') for p in ('globalHTML/header.html', 'creator/index.html', 'globalHTML/footer.html'))
                body = html.encode('utf-8')
                self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
                return
            super().do_GET()
    srv = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(directory)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def render(cc, cards):
    srv = serve(cc)
    out = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            page = b.new_page(viewport={'width': 1400, 'height': 1000})
            page.route(re.compile(r'^https?://(?!127\.0\.0\.1)'), lambda r: r.abort())  # nada sai da máquina
            page.goto(f'http://127.0.0.1:{srv.server_port}/creator/', wait_until='load')
            page.wait_for_function('typeof loadCard === "function" && typeof cardCanvas !== "undefined"')
            page.wait_for_timeout(2500)
            # carrega o pacote oficial Planeswalker Borderless (define availableFrames) e as fontes do template
            page.evaluate('() => loadScript("/js/frames/packPlaneswalkerBorderless.js")')
            page.wait_for_function('Array.isArray(availableFrames) && availableFrames.some(f => f.src.includes("planeswalker/borderless"))')
            page.evaluate('''async () => { selectedFrameIndex = 0;
                for (const f of ['belerenb', 'belerenbsc', 'mplantin', 'mplantini', 'gothammedium'])
                    await document.fonts.load('48px ' + f); }''')
            for key, data in cards:
                page.evaluate('([k, d]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(d)); }', [key, data])
                page.evaluate('k => loadCard(k)', key)
                page.wait_for_timeout(2500)
                ok = page.evaluate('() => card.frames.every(f => f.image && f.image.complete && f.image.naturalWidth > 0)')
                assert ok, 'moldura não carregou'
                page.evaluate('() => { invertPlaneswalkerColors(true); }')
                page.wait_for_timeout(1500)
                page.evaluate('''() => { planeswalkerEdited();
                    // o template devolve a largura padrão a cada habilidade; a última é estreitada para não cobrir o escudo de lealdade
                    const last = card.text['ability' + (card.planeswalker.count - 1)];
                    last.width = card.planeswalker.orig_ability_textbox_width - 0.1;
                    document.querySelector("#enableCollectorInfo").checked = true; bottomInfoEdited(); drawTextBuffer(); drawCard(); }''')
                page.wait_for_timeout(3000)
                url = page.evaluate('() => cardCanvas.toDataURL("image/png")')
                out[key] = base64.b64decode(url.split(',', 1)[1])
                print('renderizada', key, flush=True)
            b.close()
    finally:
        srv.shutdown()
    return out


def habilidade_texto(card):
    return '\n'.join(f"{c.replace('-', '−')} — {t.replace(chr(10), ' ')}" for c, t in card['habilidades'])


def update_data(cards):
    for f in [ROOT / 'site/data.js', ROOT / 'public/data.js']:
        src = f.read_text(encoding='utf-8')
        head, body = src.split('=', 1)
        data = json.loads(body.strip().rstrip(';'))
        by_id = {c['id']: c for c in data['planeswalkers']}
        for card in cards:
            e = by_id[card['id']]
            num = f"{card['numero']:03d}"
            e.update({'nome': card['nome'], 'tipo': f"Planeswalker Lendário — {card['subtipo']}",
                      'mana': re.findall(r'\{([^}]+)\}', card['custo']), 'habilidade': habilidade_texto(card),
                      'lealdade': card['lealdade'], 'numero': card['numero'], 'raridade': 'Mítica',
                      'png': f'assets/edicao/cartas/SCB-{num}.png', 'previa': f'assets/edicao/cartas/SCB-{num}.webp', 'ampliada': f'assets/edicao/cartas/SCB-{num}-hd.webp',
                      'moldura': 'Planeswalker Borderless (Card Conjurer)', 'credito': SRC['artista']})
        f.write_text(head + '= ' + json.dumps(data, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
        print('atualizado', f.relative_to(ROOT))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--cardconjurer', type=Path, required=True)
    ap.add_argument('--only', default='')
    ap.add_argument('--skip-data', action='store_true')
    a = ap.parse_args()
    if not (a.cardconjurer / 'creator/index.html').is_file() or not (a.cardconjurer / 'img/frames/planeswalker/borderless/m.png').is_file():
        ap.error('Card Conjurer não encontrado (creator/index.html e moldura borderless).')
    only = {int(x) for x in a.only.split(',') if x}
    cards = [c for c in SRC['cartas'] if not only or c['numero'] in only]
    pw = ROOT / 'site/assets/local/planeswalkers'
    jobs = []
    for c in cards:
        num = f"{c['numero']:03d}"
        base = json.loads((pw / f'SCB-{num}.json').read_text(encoding='utf-8'))[0]['data']
        jobs.append((f"SCB {num} - {c['nome']}", build_json(c, base)))
    pngs = render(a.cardconjurer, jobs)
    for c, (key, data) in zip(cards, jobs):
        num = f"SCB-{c['numero']:03d}"
        (pw / f'{num}.json').write_text(json.dumps([{'key': key, 'data': data}], ensure_ascii=False), encoding='utf-8')
        im = Image.open(io.BytesIO(pngs[key])).convert('RGBA')
        assert im.size == (W, H), im.size
        im.save(pw / f'{num}.png', optimize=True)
        im.resize((560, 784), Image.LANCZOS).save(pw / f'{num}.webp', quality=88, method=6)
        im.resize((1005, 1407), Image.LANCZOS).save(pw / f'{num}-hd.webp', quality=86, method=6)
        for dest in [ROOT / 'site/assets/edicao/cartas', ROOT / 'public/assets/edicao/cartas']:
            dest.mkdir(parents=True, exist_ok=True)
            for ext in ('.png', '.webp', '-hd.webp'):
                shutil.copyfile(pw / f'{num}{ext}', dest / f'{num}{ext}')
    if not a.skip_data:
        update_data(cards)


if __name__ == '__main__':
    main()
