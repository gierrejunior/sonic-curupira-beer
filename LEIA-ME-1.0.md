# Sonic Curupira Beer 1.0

## O que mudou
- **Nove Planeswalkers Full Art (SCB-013 a SCB-021).** Moldura real *Planeswalker Borderless* do Card Conjurer (pacote local `cardconjurer-master.zip`; dourada nas cartas de duas cores, azul em Robin), com as ilustrações dos integrantes geradas por IA cobrindo a carta inteira, sem esticar. Fontes, símbolos de mana e ícones de lealdade são os do próprio template. 2010 × 2814 px em PNG, WebP de prévia (560 px) e ampliada (1005 px), JSON editável. Créditos: “Arte gerada por IA · Acervo SCB”; rodapé “FAN CARD · NÃO OFICIAL”, “Carta de fã, sem vínculo oficial”, “Não válida em torneios”. Publicação das ilustrações autorizada pelos integrantes (dez/2026).
- **Fonte única das cartas:** `tools/planeswalkers.json`. `tools/render_planeswalkers.py` gera PNG/WebP/JSON e atualiza `site/data.js` e `public/data.js`, então custo, nome, habilidades e lealdade são iguais em todos os formatos. As versões 0.21 (moldura Regular, fotos) ficam guardadas em `site/assets/local/planeswalkers-0.21/` (não publicadas).
- **Habilidades revisadas** (templating PT-BR das cartas oficiais: “Devolva aquele card…”, “Vidência 2”, “resistência a magia”, fichas nomeadas como “Crie Link Dev, uma ficha…”). Mudanças em relação às sugestões: o −7 de Bruno virou taxa permanente para todas as mágicas dos oponentes; o emblema de GLink copia só mágicas instantâneas e feitiços (evita a cópia de mágica de artefato virar ficha, uma regra pouco intuitiva); o emblema de Gabs dá sempre +2/+0 e acrescenta atropelar com 10 ou mais; o −2 de Gabs exila dois cards e escolhe um. Equilíbrio pensado para partidas casuais, **sem playtest**.
- **Salão dos Planeswalkers:** moldura discreta e brilho arcano leve ao passar o ponteiro ou focar, visualizador ampliado (até 520 px), anterior/próxima com setas do teclado, botões e gesto de deslizar no celular, contador “n / 9”, filtro e busca existentes, download do PNG. Sem rotação de cartas.
- **Salão de Memórias (galeria protegida):** além das 49 mídias e 9 recortes, agora traz as 9 ilustrações completas e as 9 cartas Full Art (76 registros), com filtros por categoria, ano e busca. O link “Galeria” está no menu publicado.
- **Hospedagem:** o GitHub Pages passa a publicar a pasta `public/` (edição pública com PWA), com verificação no workflow que bloqueia mídia privada. O backend lê fotos e retratos de `SCB_GALLERY_DIR`/`SCB_PORTRAITS_DIR` (volume privado); o Dockerfile não copia mais essas pastas para a imagem.
- Testes: caminhos de captura fora de `/mnt/data`, mock da mesa atualizado (`insertBefore`), espera pela animação do amigo invisível, e contagens novas da galeria. O teste PWA em navegador usa uma nova navegação offline (o `page.reload()` do Playwright ignora o service worker).

## Executar
```
python backend/server.py                     # edição pública em http://127.0.0.1:8000/
python -m http.server 8081 --bind 127.0.0.1 --directory site   # edição local privada; não exponha na rede
```
Renderizar as cartas de novo: `python tools/render_planeswalkers.py --cardconjurer /caminho/cardconjurer-master` e depois `python tools/build_gallery.py` e `python tools/build_pwa.py`. Nova foto na galeria: `python tools/add_gallery_photo.py foto.jpg --titulo "…" --categoria Encontros --ano 2026` (upload pelo navegador não foi adicionado).

## Backend (salas online, convites do amigo invisível, galeria protegida)
Ainda **sem servidor hospedado**: `public/online-config.js` está vazio, então no GitHub Pages essas funções mostram que o servidor não está configurado. Para ativar, num servidor HTTPS com volume persistente:
```
SCB_CREATE_KEY=… SCB_GALLERY_KEY=<24+ caracteres> SCB_ORIGINS=https://gierrejunior.github.io docker compose up -d --build
```
Depois coloque a URL HTTPS do servidor em `public/online-config.js` (`window.SCB_KINGDOMS_API = "https://…"`), rode `python tools/build_pwa.py` e publique. As mídias privadas vêm de `backend/private-gallery` e `backend/gift-portraits` da cópia local, montadas somente leitura; não estão no Git.

## Validação (16/12/2026, nesta máquina)
Passaram: `test_server.py`, `test_http.py`, `test_draws.py`, `test_gallery19.py` (76 registros, autenticação, CORS, no-store, isolamento), `test_gift_members18.py`, `test_pwa.cjs`, `test_local_counter.cjs`, `test_table_mode.cjs`, `test_tournaments.cjs` e, em Chromium real com `CHROMIUM=…/ms-playwright/chromium-1234/chrome-linux64/chrome`: `test_ambient21.py` (13 rotas em 390×844, 850×768, 1440×900), `test_immersion20.py` (1024×768 e 1440×900), `test_entrance16.py` (mesa de 4 e 6 sem rolagem em 1024×768), `test_gallery_ui19.py`, `test_gift_ui18.py`, `test_guild15.py`, `test_practical_browser.py`, `test_art_and_dice14.py`, `test_tavern17.py`, `test_tools_browser.py`, `test_tournaments_browser.py`, `test_local_table_browser.py`, `test_browser.py`, `test_integrated_fixture.py`, `test_pwa_browser.py`.
Manualmente: Salão dos Planeswalkers em 390×844 e desktop (sem rolagem horizontal, navegação 1–9), galeria protegida com chave de teste local (filtro “Cartas Planeswalker” = 9), consulta real ao Scryfall (art_crop de cards.scryfall.io), cache offline do service worker (80 arquivos, navegação offline servida pelo cache). Hash da imagem oficial da Taverna igual antes e depois: `9f803712…afc6f`.
Os testes de Scryfall, convites e salas online usam mocks ou servidor local; nada disso foi testado numa hospedagem real. Desempenho e bateria em aparelhos físicos continuam pendentes.
