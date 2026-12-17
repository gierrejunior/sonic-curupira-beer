# Sonic Curupira Beer 1.0

## O que mudou
- **Nove Planeswalkers Full Art (SCB-013 a SCB-021).** Moldura real *Planeswalker Borderless* do Card Conjurer (pacote local `cardconjurer-master.zip`; dourada nas cartas de duas cores, azul em Robin), com as ilustrações dos integrantes geradas por IA cobrindo a carta inteira, sem esticar. Fontes, símbolos de mana e ícones de lealdade são os do próprio template. 2010 × 2814 px em PNG, WebP de prévia (560 px) e ampliada (1005 px), JSON editável. Créditos: “Arte gerada por IA · Acervo SCB”; rodapé “FAN CARD · NÃO OFICIAL”, “Carta de fã, sem vínculo oficial”, “Não válida em torneios”. Publicação das ilustrações autorizada pelos integrantes (dez/2026).
- **Fonte única das cartas:** `tools/planeswalkers.json`. `tools/render_planeswalkers.py` gera PNG/WebP/JSON e atualiza `site/data.js` e `public/data.js`, então custo, nome, habilidades e lealdade são iguais em todos os formatos. As versões 0.21 (moldura Regular, fotos) ficam guardadas em `site/assets/local/planeswalkers-0.21/` (não publicadas).
- **Habilidades revisadas** (templating PT-BR das cartas oficiais: “Devolva aquele card…”, “Vidência 2”, “resistência a magia”, fichas nomeadas como “Crie Link Dev, uma ficha…”). Mudanças em relação às sugestões: o −7 de Bruno virou taxa permanente para todas as mágicas dos oponentes; o emblema de GLink copia só mágicas instantâneas e feitiços (evita a cópia de mágica de artefato virar ficha, uma regra pouco intuitiva); o emblema de Gabs dá sempre +2/+0 e acrescenta atropelar com 10 ou mais; o −2 de Gabs exila dois cards e escolhe um. Equilíbrio pensado para partidas casuais, **sem playtest**.
- **Salão dos Planeswalkers:** moldura discreta e brilho arcano leve ao passar o ponteiro ou focar, visualizador ampliado (até 520 px), anterior/próxima com setas do teclado, botões e gesto de deslizar no celular, contador “n / 9”, filtro e busca existentes, download do PNG. Sem rotação de cartas.
- **Mesa em tela cheia (contador de vida):** botão grande “Jogar em tela cheia” no topo do contador. Ocupa a tela toda, mantém a tela ligada (Wake Lock, em HTTPS) e gira os lugares para quem está em volta da mesa (2 a 6 jogadores), com opção “Todos de frente”. Toque no lado − ou + muda 1 ponto; segurar repete (depois de um tempo, de 5 em 5); aparece o total recente (+3, −7). O brasão no meio abre o menu: desfazer, girar lugares, veneno e dano de comandante, sair. Usa o mesmo estado do contador (histórico, desfazer, eliminação, salvamento). Arquivo `fullscreen-table.js`; teste `backend/test_fullscreen_table.py`.
- **Salão de Memórias (galeria aberta):** por decisão da guilda (dez/2026), o acervo é público e abre sem chave: 49 fotos e vídeos (encontros, RPG, Magic, jogos online, retratos), 9 recortes, 9 ilustrações completas e 9 cartas Full Art (76 registros), com filtros por categoria, ano e busca e navegação anterior/próxima no visualizador. As mídias ficam em `public/assets/galeria/` (espelho gerado por `tools/build_gallery.py`) e não entram no cache offline do PWA. O link “Galeria” está no menu.
- **Hospedagem:** o GitHub Pages passa a publicar a pasta `public/` (edição pública com PWA), com verificação no workflow que bloqueia mídia privada. O backend lê fotos e retratos de `SCB_GALLERY_DIR`/`SCB_PORTRAITS_DIR` (volume privado); o Dockerfile não copia mais essas pastas para a imagem.
- Testes: caminhos de captura fora de `/mnt/data`, mock da mesa atualizado (`insertBefore`), espera pela animação do amigo invisível, e contagens novas da galeria. O teste PWA em navegador usa uma nova navegação offline (o `page.reload()` do Playwright ignora o service worker).

## Executar
```
python backend/server.py                     # edição pública em http://127.0.0.1:8000/
python -m http.server 8081 --bind 127.0.0.1 --directory site   # edição local privada; não exponha na rede
```
Renderizar as cartas de novo: `python tools/render_planeswalkers.py --cardconjurer /caminho/cardconjurer-master` e depois `python tools/build_gallery.py` e `python tools/build_pwa.py`. Nova foto na galeria: `python tools/add_gallery_photo.py foto.jpg --titulo "…" --categoria Encontros --ano 2026` (upload pelo navegador não foi adicionado).

## Backend (salas online e convites do amigo invisível)
O código está pronto (`backend/server.py`, `Dockerfile`, `compose.yaml`); o que falta é **um lugar para rodá-lo**. O GitHub Pages só serve arquivos estáticos e não executa Python nem guarda o banco SQLite. Para ativar: (1) hospedar o backend num serviço com disco persistente (VPS, Fly.io com volume, Railway, Render com disco pago ou um PC/Raspberry com túnel HTTPS); (2) definir `SCB_CREATE_KEY` e `SCB_ORIGINS=https://gierrejunior.github.io`; (3) colocar a URL HTTPS em `public/online-config.js` (`window.SCB_KINGDOMS_API`) e publicar. Os retratos do amigo invisível vão em `SCB_PORTRAITS_DIR` no servidor.
A galeria não depende mais do servidor nem de `SCB_GALLERY_KEY` (opcional, só se quiserem um acervo extra protegido). Ainda **sem servidor hospedado** para salas online e convites: `public/online-config.js` está vazio, então no GitHub Pages essas funções mostram que o servidor não está configurado. Para ativar, num servidor HTTPS com volume persistente:
```
SCB_CREATE_KEY=… SCB_ORIGINS=https://gierrejunior.github.io docker compose up -d --build
```
Depois coloque a URL HTTPS do servidor em `public/online-config.js` (`window.SCB_KINGDOMS_API = "https://…"`), rode `python tools/build_pwa.py` e publique. As mídias privadas vêm de `backend/private-gallery` e `backend/gift-portraits` da cópia local, montadas somente leitura; não estão no Git.

## Validação (16/12/2026, nesta máquina)
Passaram: `test_server.py`, `test_http.py`, `test_draws.py`, `test_gallery19.py` (76 registros, autenticação, CORS, no-store, isolamento), `test_gift_members18.py`, `test_pwa.cjs`, `test_local_counter.cjs`, `test_table_mode.cjs`, `test_tournaments.cjs` e, em Chromium real com `CHROMIUM=…/ms-playwright/chromium-1234/chrome-linux64/chrome`: `test_ambient21.py` (13 rotas em 390×844, 850×768, 1440×900), `test_immersion20.py` (1024×768 e 1440×900), `test_entrance16.py` (mesa de 4 e 6 sem rolagem em 1024×768), `test_gallery_ui19.py`, `test_gift_ui18.py`, `test_guild15.py`, `test_practical_browser.py`, `test_art_and_dice14.py`, `test_tavern17.py`, `test_tools_browser.py`, `test_tournaments_browser.py`, `test_local_table_browser.py`, `test_browser.py`, `test_integrated_fixture.py`, `test_pwa_browser.py`.
Manualmente: Salão dos Planeswalkers em 390×844 e desktop (sem rolagem horizontal, navegação 1–9), galeria aberta sem chave (67 registros + 9 personagens, fotos, 4 vídeos, filtros e anterior/próxima), consulta real ao Scryfall (art_crop de cards.scryfall.io), cache offline do service worker (80 arquivos, navegação offline servida pelo cache). Hash da imagem oficial da Taverna igual antes e depois: `9f803712…afc6f`.
Os testes de Scryfall, convites e salas online usam mocks ou servidor local; nada disso foi testado numa hospedagem real. Desempenho e bateria em aparelhos físicos continuam pendentes.

## 1.1 — Pente fino de UX (17/12/2026)

- **Tela cheia da mesa (v2).** Barra central com desfazer, d20 para decidir quem começa, relógio da partida, girar, menu e sair. Toque no ± muda 1; segurar muda 10 e repete. Tocar no nome ou no ⋯ abre a ficha do jogador: dano de comandante por oponente (com parceiro), veneno, imposto, energia, experiência, monarca e iniciativa, nome, arte do Scryfall ou retrato da guilda. O mini-mapa de dano aparece em lugares grandes; em lugares pequenos vira um selo "⚔ maior dano" para não cobrir a vida.
- **Até 8 jogadores** no contador. Dados salvos antes da 1.1 (6 lugares) são convertidos, inclusive o histórico.
- **Busca de comandante** com sugestões do Scryfall enquanto digita. Escolher uma sugestão já busca a arte.
- **Dados.** Vários dados de uma vez (1–20), valores em plaquinhas sob cada dado, 6 e 9 sublinhados, chips com maior e menor resultado, crítico e falha no d20. Quantidade e bônus usam − e + sem abrir o teclado (segurar acelera). A rolagem tem uma trava de segurança: se a animação falhar, o resultado aparece mesmo assim.
- **Amigo invisível sem servidor.** Sem `/api` disponível, os convites são cifrados no próprio link (AES-GCM, chave dentro do link, válido por 60 dias). Com servidor, o fluxo antigo continua.
- **Kingdoms.**
  - Nova opção "Revelar passando o celular": cada jogador segura o botão para ver o próprio papel e solta para esconder.
  - Pelos links, cada aparelho fica com um único papel por rodada: depois de revelar, abrir outro convite da mesma rodada mostra o mesmo papel. Uma janela anônima contorna essa trava, porque só um servidor garantiria isso.
  - A sala online só aparece quando há servidor.
  - O modo da casa (com Bobo) continua para 4–6 jogadores. As regras oficiais (mtgkingdoms.com) são para 5–7: o 7º jogador recebe um segundo Assassino. Ainda falta decidir a composição para 7 na variante da casa.
- **Ambiente.** "Ambiente vivo" ligado por padrão (quem tinha desligado volta ligado uma vez), com vaga-lumes, raios de luz, flâmulas ao vento e tochas também no celular. Respeita a preferência de movimento reduzido do aparelho.
- **Interface.** Selects curtos viraram botões segmentados, os campos têm largura máxima, há estado vazio no oráculo de sorteios, revelação ao rolar a página e rodapé enxuto.
- **Visualizador do acervo** agora ocupa a tela toda, com setas grandes, contador e deslizar para trocar. O ícone dos cards virou "ampliar" (⤢) em vez de seta de link externo. No celular, o botão de ambiente saiu do menu e fica só no rodapé.
- Validação: 25 testes automatizados passando (Chromium isolado + Node), além de verificação visual em 390 px e 1280 px.

## 1.1 — Mesa online de Kingdoms (Cloudflare Worker)

- **Como funciona.** Em Taverna → Kingdoms → "Criar mesa", você escolhe 4 a 7 jogadores e manda **um link** no grupo. Cada aparelho que entra recebe o próximo papel do sorteio. O sorteio e a entrega acontecem no servidor de mesas, então nem quem cria vê os papéis dos outros. O mesmo aparelho sempre recebe o mesmo papel (por um identificador salvo no aparelho, não pelo IP, porque na mesma rede Wi-Fi todos têm o mesmo IP). Com todos os papéis entregues, o link para de distribuir. O Rei aparece para todos. O nome é opcional. A mesa expira em 2 dias. Uma janela anônima conta como outro aparelho.
- **Papéis.** É a regra oficial com o Bobo da Corte no lugar do Assassino. 5 = Rei, Cavaleiro, 2 Bandidos, Bobo. 6 = + Usurpador. 7 = Rei, Cavaleiro, 2 Bandidos, 2 Bobos, Usurpador. Com 4 jogadores vale a variante da casa (Rei, Cavaleiro, Bandido, Bobo). Kingdoms não é recomendado com mais de 7 pessoas.
- **Servidor.** O código fica em `worker/kingdoms/`: um Durable Object por mesa, que atende um pedido por vez (sem papel repetido mesmo com todos entrando ao mesmo tempo). Roda no plano gratuito da Cloudflare, sem máquina para manter. Publicação:
  - `cd worker/kingdoms && npx wrangler login` (uma vez, abre o navegador);
  - `npm run deploy`;
  - copiar a URL `https://scb-kingdoms.<conta>.workers.dev` para `SCB_ROOMS_API` em `public/online-config.js`.
- **Sem o servidor** (`SCB_ROOMS_API` vazio), a mesa online fica escondida e continua valendo "Sortear neste aparelho": passar o celular ou links individuais. Esse modo também prepara o contador e detecta a vitória.
- O link único com escolha de nome, testado durante o desenvolvimento, foi descartado antes de publicar, porque qualquer um podia tocar no nome de outro jogador.

## 1.1 — Escolha de comandante

- A busca de comandante mostra os resultados com arte e tipo enquanto você digita (Scryfall, só cartas que podem ser comandante, ordenadas por popularidade no EDHREC). Tocar escolhe na hora. Se o Scryfall estiver fora do ar, aparece "Usar 'nome' sem imagem". Nome digitado e não escolhido é salvo sem imagem, em vez de bloquear.
- O segundo comandante fica atrás de uma chave ("parceiro, background…"). No painel de dano, as linhas de segundo comandante só aparecem para quem tem um (ou já causou dano com ele).
- Os comandantes recentes viram atalhos com miniatura. No diálogo, o comandante vem primeiro, depois membro e cor.
- Os membros da guilda usam o retrato público da galeria quando não há retrato local. O retrato aparece no seletor e no assento sem comandante.
- Corrigido: a checagem de troca de comandante com dano registrado ainda usava 6 lugares para o segundo comandante.

## 1.1 — Dano de comandante na tela cheia (estilo Lifetap)

- Tocar no mini-mapa de um jogador (ou no ⚔ em lugares pequenos) abre o painel de dano de comandante na tela toda, virado para esse jogador. A mesa aparece em miniatura: cada oponente na posição em que está sentado, com cor, arte e nome. Tocar no oponente soma 1 de dano de comandante, o que também tira 1 de vida. O "−" de cada bloco corrige. Ao chegar em 15 o bloco fica em alerta; em 21, letal.
- **Dois comandantes sem cadastro.** O botão ⇆ no bloco de um oponente divide esse bloco em "1º" e "2º" comandante, para parceiros decididos na hora. Com as cartas cadastradas, a divisão já vem pronta e mostra o nome de cada uma. Depois que o 2º comandante causou dano, o bloco não pode mais ser juntado, para não perder o total.
- No painel do jogador, a lista de dano virou um atalho para esse mesmo painel.
- **Sorteios.** "Se o número for ímpar" agora é uma gaveta fechada; o padrão é "deixar um sem dupla".
- Os retratos dos membros agora são as ilustrações "Os aventureiros" da galeria pública.

## 1.1 — Mesa online no ar

- O Worker está publicado em `https://scb-kingdoms.scb-kingdoms-worker.workers.dev` (conta Cloudflare do projeto) e ligado em `public/online-config.js`. Teste real em 17/12/2026: 7 aparelhos receberam 7 papéis diferentes, o mesmo aparelho manteve o papel ao reabrir e o 8º recebeu "mesa completa".
- O compartilhamento virou um ícone único: no celular abre o menu do sistema com mensagem e link. A prévia do link usa `assets/edicao/compartilhar.jpg` (1200×630, `og:image`).
- "Sortear neste aparelho" (sem internet) fica numa gaveta, que abre sozinha quando há rodada em andamento. Os botões de criar e sortear estão alinhados com o seletor de jogadores.
- Compartilhar abre uma janela própria (`share-sheet.js`, reutilizável por `window.SCB_SHARE({title,text,url})`): prévia da mensagem, ícones de WhatsApp, Telegram, Facebook, X, e-mail e copiar, e o campo do link com "Copiar link". No celular aparece também "Mais", que abre o menu do sistema.
- "Sortear neste aparelho" usa o mesmo estilo de gaveta de "Conheça os cinco papéis" e fica sempre fechada por padrão.

## 1.1 — Convites sempre na versão nova e controle da mesa

- **Causa do "Convite inválido" no link da mesa:** o modo offline servia primeiro a cópia salva do site. Quem já tinha aberto o site antes recebia a versão sem mesa online, e o código da mesa parecia um convite quebrado.
- **Agora:** com internet, página e código (HTML/JS/CSS) vêm sempre da rede, com limite de 4 s; sem rede, usa a cópia salva. As imagens continuam vindo do cache. O worker novo ativa na hora: isso não recarrega a página nem interrompe partidas, e o estado salvo no aparelho é mantido. Isso substitui a regra antiga de esperar o toque em "Atualizar", que deixava links novos abrirem versões antigas.
- **Controle da mesa:** a mesa criada fica salva no aparelho de quem criou (por 2 dias) e reaparece com "n de m entraram". Para criar outra é preciso tocar em "Criar outra mesa…" e confirmar; o aviso diz quantos já entraram e que todos terão de entrar de novo pelo link novo.

## 1.1 — Mesa com nome, amigo invisível e tela cheia

- **Mesa online de Kingdoms:**
  - quem cria dá um nome à mesa (opcional) e escolhe quantos jogam;
  - cada pessoa abre o link, coloca o próprio nome e vê o papel;
  - a mesa mostra quem já entrou (só nomes, nunca papéis);
  - o Worker guarda `name` e devolve `names`.
- **Sala compartilhada antiga** (servidor local, nomes digitados pelo organizador): fica escondida quando `SCB_ROOMS_API` está configurada. Motivo: a mesa online a substitui, e duas opções parecidas confundiam. O código continua lá, e o teste dela desliga a mesa nova para cobri-la.
- **Amigo invisível:**
  - cada convite usa a mesma janela "Compartilhar" do Kingdoms;
  - a revelação mostra a ilustração inteira de "Os aventureiros";
  - nos círculos aparece a própria ilustração ampliada sobre o rosto (`.member-face`, posição do rosto em `FACES` no `commander.js`), sem cópias recortadas.
- **Tela cheia:**
  - a arte gira junto com os números;
  - a vida em 10 ou menos pisca em vermelho;
  - o mini-mapa ilegível virou um botão quadrado com espadas em SVG centralizadas;
  - com 3, 5 ou 7 jogadores a cabeceira (lugar largo) fica em cima ou embaixo, pelo botão da barra ou pelo menu ⋯;
  - "Trocar de lugar" (no painel do jogador) move o card inteiro para outro lugar e traz o outro para cá, inclusive o dano causado.
- **Listas:** os botões numerados ao lado das listas (2 3 4 5…) foram retirados a pedido; ficou só a lista.
- **Rodapé:** uma linha só, sem o brasão repetido.
- **Jogadores na tela cheia:** o menu ⋯ tem "Jogadores − N +" (2 a 8). Ele usa o mesmo seletor do contador, então quem já estava mantém vida e dano, e o menu continua aberto para ajustar de novo.
