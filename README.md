# Sonic Curupira Beer 1.0

Crônicas de uma guilda de amigos. RPG de mesa, Commander, jogos online e as piadas que ficaram.

[Visitar a taverna](https://gierrejunior.github.io/sonic-curupira-beer/)

## Estrutura
- `public/` — edição pública publicada no GitHub Pages (inclui o PWA).
- `site/` — fontes editáveis; mídias privadas ficam fora do Git.
- `backend/server.py` — salas online, convites do amigo invisível e galeria protegida (Python, sem dependências). `Dockerfile`/`compose.yaml` montam as mídias privadas por volume.
- `tools/` — `render_planeswalkers.py` (cartas no Card Conjurer local), `build_gallery.py`, `add_gallery_photo.py`, `build_pwa.py`.

## Rodar
```sh
python3 backend/server.py
```
Abra http://127.0.0.1:8000/. Detalhes, testes e limites: [LEIA-ME-1.0.md](LEIA-ME-1.0.md).

Projeto de fãs, sem vínculo oficial com Magic: The Gathering ou os demais jogos. As cartas SCB não são oficiais nem válidas em torneios.
