# Sonic Curupira Beer 1.0 — edição pública

## Executar localmente
Dentro da pasta que contém `site/`, execute `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`.
- Edição pública: http://127.0.0.1:8000/
- Edição local (acervo pessoal e cartas com retratos): http://127.0.0.1:8000/?acervo=local

## Publicação
Use o pacote público separado. Não envie a pasta `assets/local`, `assets/arquivo`, `data-local.js`, `galeria-local.html` ou fotografias de integrantes ao GitHub Pages. As artes de Kingdoms são ficcionais e não usam retratos pessoais. Confirme a autorização para qualquer nova mídia. O pacote local é para uso privado.

## Kingdoms
1. Nomeie os jogadores no contador de Commander. Escolha 4, 5 ou 6 e sorteie os papéis em Kingdoms.
2. Envie um link por pessoa; ao abrir, apenas o papel correspondente é revelado na interface. O anfitrião não vê os papéis secretos na mesa, exceto o Rei.
3. Aplique as vidas iniciais e mantenha o contador atualizado. Rei: 50. Demais: 40.
4. O Bobo vence se for o primeiro eliminado ou o último vivo. Rei/Cavaleiro e Bandidos seguem as condições da rodada. Se o Rei cair e houver um Usurpador vivo, confirme a autoria da queda antes de resolver a vitória dos Bandidos. Se confirmar, os papéis são trocados, com 50 e 5 de vida; envie novos convites aos envolvidos.
5. O resultado fica salvo até reiniciar a rodada. Eliminações são inferidas de vida, veneno ou dano de comandante; o histórico depende da ordem em que o anfitrião registra as mudanças. Resolva mortes simultâneas em comum acordo. O contador não determina o autor de toda eliminação.

**Limites:** hospedagem estática sem servidor compartilhado. Os convites são códigos reversíveis, não criptografados ou autenticados; não oferecem proteção contra alguém que examine/edite o link. O contador e a rodada ficam no navegador do anfitrião, não sincronizam entre celulares. Ao testar via localhost, os convites apontam para a URL canônica publicada, que deve receber esta atualização antes de um teste remoto. Em hospedagem pública, a URL da página atual é usada.

## Manutenção
`data.js` contém o conteúdo público; `data-local.js` contém o acervo privado. As nove cartas dos jogadores (SCB-013 a 021) são Planeswalkers Full Art com a moldura Borderless do Card Conjurer, geradas por `tools/render_planeswalkers.py` a partir de `tools/planeswalkers.json`; os editáveis ficam em `assets/local/planeswalkers/`. Memes, Grimório e cartas não pertencentes aos membros foram retirados. Nomes, regras e imagens de Kingdoms ficam em `kingdoms.js`. Estilos em `style.css`; integração do contador em `commander.js`.

Projeto de fãs, sem vínculo oficial com Magic ou os demais jogos. Capturas/replays são identificados nas fichas dos jogos, com créditos. DM Sans e Fraunces são distribuídas sob SIL OFL (arquivos de licença em assets/fonts).

## Atualização 0.7
A Taverna oferece também salas online. Consulte LEIA-ME-07.md no pacote completo para instalar e configurar a API. Sem servidor configurado, utilize o modo presencial.

## Revisão da sede e da troca de lugar

No Commander em tela cheia, toque no nome, escolha **Trocar de lugar** e toque no destino. **Cancelar** e Esc encerram a seleção. O contador emite `commander-swapped` após permutar as fichas e as fontes de dano, antes da atualização da rodada. A tela cheia move imposto, energia, experiência, Monarca e Iniciativa. O sorteio de quem começa e a rodada presencial de Kingdoms também acompanham a troca. A orientação continua associada à posição física. O histórico de desfazer é limpo na troca, como na versão anterior. A operação não altera mesas online independentes. Valores salvos nos assentos errados em versões anteriores não podem ser reatribuídos retroativamente com segurança.

### Interface

- A identidade visual parte do brasão e da ilustração da taverna na floresta. A capa exibe a turma reunida em `assets/edicao/taverna-oficial.webp` (1536 × 864, idêntica em pixels ao PNG fornecido). A imagem recebe prioridade alta, conserva a proporção inteira e abre em tamanho ampliado. Até 940 px, o texto fica abaixo da arte. A ilustração externa da taverna passou para a seção após os seis acessos. A Galeria abre nos álbuns. As imagens dos integrantes continuam nas cartas e na Galeria, sem recortes sobre os títulos.
- `guild.css` é carregado depois de `style.css`. Define os panoramas, o fundo das laterais, o tema claro e a organização das ferramentas. Os símbolos de linha estão no início de `index.html`. As cenas e o brasão são arquivos locais, com caminhos relativos.
- As flâmulas duplicadas, a tocha e os raios sobre o texto foram retirados. Na capa, o brasão já faz parte da cena e dispensa um estandarte sobreposto. A iluminação e os vaga-lumes ficam atrás do conteúdo. A página não depende de animação de entrada para exibir seus links. O script legado `ux11.js` deixou de ser carregado. `ambient21.js` respeita o controle de ambiente e a preferência de movimento reduzido.
- A Taverna oferece seis acessos diretos. O link Taverna na trilha de navegação retorna ao conjunto de ferramentas. A abertura em tela cheia fica junto do título do contador.
- As mudanças de interface estão em `site/` e no pacote estático `public/`. Mantenha separados os HTMLs, a configuração do PWA e os dados privados. Após editar os arquivos públicos, execute `python3 tools/build_pwa.py` na raiz para atualizar as versões e o cache. Não copie a árvore privada para `public/`.

### Verificação local

Testes com Chromium e Playwright nas duas edições. Foram verificadas as sete páginas e as seis ferramentas da Taverna, larguras de 320 a 2560 px, navegação, temas, movimento reduzido, busca, favoritos, ampliação de cartas e fotos, dados e sorteios. Também foram verificados o modo offline da edição pública e a troca de lugar na rodada presencial de Kingdoms. Nenhuma publicação foi feita. Dispositivos físicos, Safari e uma sessão online com aparelhos distintos não foram verificados.

Para repetir os testes de navegador, defina `CHROMIUM` com o caminho do executável local. Os testes de interface usam Playwright e alguns usam Beautiful Soup. Na raiz, execute

```sh
mkdir -p /tmp/scb-test-out
python3 backend/test_fullscreen_table.py
python3 backend/test_entrance16.py
python3 backend/test_tavern17.py
python3 backend/test_immersion20.py
python3 backend/test_ambient21.py
python3 backend/test_pwa_browser.py
node backend/test_local_counter.cjs
node backend/test_table_mode.cjs
node backend/test_pwa.cjs
```

O teste de tela cheia cobre 2 a 8 lugares, duas trocas consecutivas, marcadores dos dois lados, dano, jogador inicial, persistência e cancelamento. O teste de bloqueio de repouso usa uma simulação. A ferramenta de cartas identificada nos scripts do projeto é o Card Conjurer, cuja instalação local não foi confirmada. Não foi necessário renderizar cartas de novo.

### Artes das salas

Geradas por texto com a ferramenta integrada de geração de imagens, sem fotografias de referência. As cópias WebP de 1080 px estão em `site/assets/edicao/` e `public/assets/edicao/`. Os pedidos usaram o texto comum abaixo seguido do trecho correspondente a cada arquivo.

> Wide 16:9 landscape, full bleed cinematic fantasy environment illustration, hand-painted richly atmospheric premium tabletop RPG book cover, sophisticated painterly realism, deep shadowy rainforest greens, warm amber candlelight, intricate lush brush work. In an ancient adventurers' guild built in an enchanted Amazon rainforest at dusk. Strong, clear focal point near center slightly right, detailed scene extending to all edges, lower fifth of frame in shadow. No text, no letters, no interface, no typography, no watermarks, no borders, no humans.

**`sala-cronicas.webp`**

> Inside the great guild library, close view of a huge antique open illuminated tome on a wooden desk, a single tall white quill in an ink pot, curling vellum scrolls and clusters of glowing wax candles either side. In the background receding carved mahogany bookshelves and arched windows with blue-green moonlit jungle beyond.

**`sala-jogos.webp`**

> A spectacular radiant teal-turquoise magical swirling portal in an intricately carved circular ancient stone gateway overgrown with vines, up mossy stone steps between two flaming orange braziers. Through the luminous opening are mysterious distant mountains. Small gold sparks. Strong sense of depth and wonder.

**`sala-cartas.webp`**

> An elegant fan of three large enchanted dark emerald green and burgundy collectible playing cards levitating above a guildmaster's wooden gaming table. The backs face us, exquisitely ornamented with gold leaf botanical filigree borders and a single gold stylized fire emblem in the middle of the front card. Magical amber sparks swirl around them. Candlelight, antique green velvet banners and a dark tavern in the softly painted background.

## Mural e crônicas ilustradas

A entrada apresenta o grupo de amigos sem restringir os próximos jogos. O brasão e a ilustração da turma reunida foram mantidos. A navegação, as seis salas, a Galeria e o Acervo usam a mesma identidade. O rodapé reúne marca, aviso de fãs, Taverna e controle de movimento em uma faixa.

- Em `#historia/cobra`, `#historia/lobo`, `#historia/festa`, `#historia/ponte`, `#historia/ixalan`, `#historia/natal` e `#historia/cidade`, os relatos da mesa são parte da página e ficam independentes dos textos editáveis da Oficina. A segunda cena do lobo termina na praça, sem presumir se ele foi salvo. O nome Moyses segue a grafia da Galeria. Os títulos e a encenação são escolhas editoriais.
- O botão **Entrar no castelo** revela os sete anos e concede o selo Viajante do tempo. A arte pode ser ampliada e a cena pode voltar à floresta. O Acervo permite filtrar por **Ilustrações da guilda**. As faíscas, a luz e a transição respeitam o controle de ambientação e a preferência de movimento reduzido.
- Em `#taverna/missoes`, seis ações da sede concedem selos. O desafio da noite é uma sugestão para a mesa e pode ser sorteado entre oito opções, sem repetição imediata. Os selos e o último desafio ficam no navegador. A Taverna destaca as quatro crônicas mais recentes com ilustrações e mantém os atalhos das anteriores logo abaixo. O seletor de histórias, os atalhos e o Acervo usam os artigos de História como fonte. No computador, os registros aparecem ao lado das histórias. No celular, ficam logo abaixo. Decks, Hall da fama, Partidas memoráveis e Oficina ficam recolhidos, com as ações de edição e exportação preservadas.
- Em `#jogos/fortnite`, os três vídeos do [GR-Dev](https://www.youtube.com/@GR-Dev/videos) são [Eliminação](https://www.youtube.com/watch?v=ti5s_G6lywg), [Baixa](https://www.youtube.com/watch?v=oQKQj-zBdjI) e [Eliminado](https://www.youtube.com/watch?v=LiBMaLRwTzE). O replay da ficha continua local. O player do YouTube usa o domínio youtube-nocookie.com após o clique e é removido ao fechar. Os vídeos externos precisam de internet e dependem da disponibilidade no canal.
- Para verificar as duas edições, rode `python3 backend/test_guild_chronicles.py` na raiz. O teste intercepta conexões externas, verifica os endereços dos clipes e cobre toque, ampliação, persistência, troca de cena, movimento reduzido e altura do rodapé. Na prévia local, os três players também foram abertos com rede para conferir os títulos e o canal. O teste não avalia o conteúdo audiovisual completo.

### Referências e pedidos de ilustração

As referências foram a ilustração da guilda fornecida e os recortes ilustrados individuais. Os traços e cenários são interpretações de fantasia, sujeitos à revisão do grupo. Os arquivos abaixo ficam em `site/assets/edicao/` e `public/assets/edicao/`. O pacote estático recebe as versões otimizadas. Mantenha os PNGs de referência e as fotos particulares fora dele.

Primeiro conjunto, com o seguinte trecho comum seguido do pedido de cada cena.

> Create ONE new panoramic scene 16:9, richly detailed premium high-fantasy RPG game art, epic hand-painted realism with warm luminous amber rim light in deep emerald shadows and magical jewel tones. The FIRST image is a style and world reference of the Sonic Curupira Beer guild. The NEXT THREE illustrations are the exact three adult subjects of this new scene, in that order left to right. Preserve individual faces, complexion, hair, facial hair, eyewear, markings, clothing, accessories, and respective magic from these illustrated designs. Exactly three distinct adult friends, one instance each, no other people, no spectral humanoids or additional figures. A candid moment of friendship and fun, not posing for a photo. Medium waist-up composition, all three faces close enough to read clearly, centered vertically, keep faces within the middle 60% of the frame height and horizontally within safe edges. Expressive natural gestures. Intricate brushwork with rich atmospheric depth, elegant, not busy. A Brazilian Amazonian forest guild, with a small emerald cloth pennant embroidered in gold with the guild's stylized red flame-haired curupira head seen in the reference. No titles, letters, UI, legible text, border, signature or watermark.

**`guilda-mural.webp`** · referências bruno, glink, renam

> In a cozy carved wooden tavern at night, they are choosing their next quest in front of a large wooden noticeboard hung with cream curled parchment maps, red wax seals, lanterns, vine leaves. The first curly-haired man in the crimson cloak holds up a rolled scroll, the center man with beard and round glasses smiling projects a tiny blue magic compass luminous above his palm, the last laughing friend with red cheek paint points to a treasure map on the wall. Hints of coiling fire magic, a small capybara in front.

**`guilda-rio.webp`** · referências robin, bombom, gabs

> They are exploring from a broad wooden river boat in the Amazon rainforest at blue hour, staring delighted at radiant turquoise magic river dolphins leaping from the water in the foreground, between ancient forest ruins and distant waterfalls. The first with blue scale armor and trident summons a graceful arc of water, the second, curly haired and bearded in glasses, is navigating with his antique parchment map, the third with red cheek paint is leaning forward laughing. A capybara rides in the bow. Hanging lanterns and golden fireflies.

**`guilda-portal.webp`** · referências sey, moyses, leo

> They gather at a round ancient stone portal on a mossy summit high above the Amazon rainforest at sunset, illuminated by floating islands and blue constellations. The first dark bearded man with red face stripe conjures little golden leaves, the central young curly-haired man with the blue and gold cloak holds a brass celestial armillary compass, and the third in sunglasses and backwards cap conjures his tiny turquoise dragon. They laugh and marvel together as the portal opens. Radiant cyan and gold strands of magic converge on a distant fantastic city.

Segundo conjunto, com o trecho comum para o mago e o samurai.

> A single cinematic 16:9 wide fantasy RPG storybook illustration for the Sonic Curupira Beer guild. The first reference is for painting style only, do not recreate its composition. The second reference is the only main hero: adapt that illustrated adult character to this RPG story preserving his face, hair, skin tone and expression. Polished painterly realism, expressive faces, lush atmosphere, jewel tones, warm rim light, highly legible silhouettes, rich detailed brushwork. No typography, no words, no logos, no UI, no signatures, no split panels.

**`guilda-drift.webp`** · referência moyses

> A funny, very clear physical gag in a fantasy campaign. Low camera near a dusty curving forest path outside a guild's timber inn at golden hour. In the foreground a single LONG COMPLETELY RULER-STRAIGHT green and gold patterned living snake familiar is drifting SIDEWAYS around a bend like a sliding car in a cloud of dust and leaves. This is the focus. The snake is magically stiff because an entire wizard's staff is hidden inside its body: the staff is fully concealed, show ONLY a perfectly straight, smooth rigid cylindrical snake, no bends, no coils, no legs, no wheels, no vehicle, no visible stick. Its head on the left with tiny forked tongue out, comically wide determined eyes, and tapered tail at the right. Its entire length visible from head to tail at a slight diagonal across lower half. Sweeping curved skid marks like a racetrack behind it emphasize the impossible turn. In the middle distance, the same curly haired young adult wizard in blue and gold robes running behind it trying to keep up, laughing and gesturing. No staff in the wizard's hands. Humorous but beautifully painted.

**`guilda-floresta.webp`** · referência robin

> A dramatic scene in a dense mossy emerald forest clearing at dusk. A single medium-sized WOLF completely petrified in place, solid pale gray stone with carved fur texture, standing tall on all four legs on a low natural flat rock in the center of the composition, in side profile facing LEFT with head raised howling towards upper left, pointed ears, tail hanging down at right, full silhouette visible. This lone stone wolf is the focal subject. At right the wolf's companion, the illustrated hero as a SAMURAI, wearing traditional navy-blue lamellar armor with gold lacing, a katana, bareheaded with same distinctive short curly hair and blue cheek markings, reaches out towards his stone friend in shock. No trident. High on the left a sinister beholder, a floating round one-eyed monster with small eyes on stalks and a toothed mouth, its last fading pale magic beam pointing at the stone wolf. Only the wolf is stone. A distant small gray medieval castle high in a gap in the dense forest canopy on the far horizon. No other animals. Wide view.

**`guilda-praca.webp`** · referências da cena da floresta e do samurai

> A cinematic 16:9 wide fantasy painted storybook scene. Edit the FIRST illustration, keep the SAME viewpoint, the EXACT same petrified gray stone wolf, pose, markings, orientation, scale and screen position standing on the very same rock howling to the left. He is still completely solid gray cracked stone. Seven years have passed outside the castle: change the entire setting to a thriving sunny golden medieval fantasy central plaza built around this wolf as the revered monument. The forest clearing is now a bustling village almost a city, gorgeous detailed tiled houses, cloth garlands and towers with lush green tropical forest beyond and the same faraway castle. A crowd of villagers in the background and left are kneeling, worshipping the statue as a savior. Votive flowers, ribbons, many candles and offerings around its pedestal. NO monster or ray anymore. On right the same adult young samurai companion in exactly the same costume as the FIRST image returns, now standing upright gazing astonished at the scene, his arm lowered. The second reference is for his face only. No trident. All characters human except the petrified wolf. Rich painterly detail, glorious warm light, vibrant colors, no text or logos.

**`guilda-festa.webp`** · referência da ilustração individual de Bombom e da arte original do grupo. A história vem do relato da mesa. Os confetes aparecem por alguns segundos quando a ilustração entra em cena com as animações ativas.

> A single 16:9 panoramic richly painted high fantasy RPG illustration with joyous comedy for the Sonic Curupira Beer guild. The FIRST reference is for painting style and lighting only. Use only the SECOND reference for the main hero: preserve this adult man's specific face and likeness, fluffy dark curly hair, black rectangular eyeglasses, short full dark beard, skin tone. He is playing a charismatic rogue, standing at left in a dark forest green short hooded cloak (hood down), dark fitted leather armor and a HUGE unmistakable BRIGHT CANARY YELLOW UTILITY BELT with bulky yellow pouches and colorful little glass potion vials in loops around his waist. No logos. Show from mid-thigh up so the full front of the belt is clearly visible. He grins at his host on the right. The tall slender adult male elf apothecary with prominent long pointed ears and long platinum hair thanks the rogue with an overjoyed face and hand on his own heart. He is dancing in a fabulously extravagant Brazilian Carnaval costume with sparkling sequins, turquoise, red and gold feathers, jeweled shoulder pieces, an amazing feather headdress. It is the best party of the elf's life! Inside the elf apothecary's woodland house with arched wood beams, countless bottles, herbs, potion shelves and warm lanterns at night. Everywhere in the middle ground between the protagonists, in the background and on the edges, dozens of stocky, short ADULT FANTASY DWARVES with great thick braided beards, laughing and dancing wildly with mugs in the air, one playing a fiddle, gold confetti. Every single guest except the two protagonists is a fantasy dwarf. Compose a candid hilarious scene with clear visual storytelling and strong distinct silhouettes. Amber light, saturated jewel colors, expressive, cinematic quality. No words, no lettering, no UI, no emblem, no speech bubbles, no split panels.

**`guilda-ponte.webp`** · referência da cena da cobra para manter a aparência do mago. A ilustração representa a tentativa de resgate durante a missão no castelo. O relato termina na queda. A origem do vento e o destino do mago continuam em aberto.

> Paint a new single landscape 16:9 cinematic fantasy tabletop RPG story illustration, matching the sumptuous painterly realism, color and detail of this reference. Preserve only the identity and outfit of the wizard from the reference, NO SNAKE in this new story. Tense suspenseful scene, outside a medieval castle high above a forest in violent crosswinds at twilight. Two high ancient stone castle towers, a precarious swaying suspension footbridge made of individual wooden planks and rope handrails between the towers. A very clear storytelling beat: near the center-right foreground the dark curly haired young adult wizard in the same flowing cream robes and embroidered royal blue cloak with gold trim has just slipped off the SIDE of the rope bridge. He is falling below bridge level, arms desperately outstretched into empty air, looking up in shock, cloak and hair blasted sideways. Near upper left a small group of adventurers safely on the stone tower landing, visibly alarmed, one throwing a spare rescue rope out to try to save him. The rescue rope is very clearly visible against the bright clouds, starting from their hands, arcing AWAY from the wizard, an obviously FREE plain loose end with no weight, swept high and sideways by the powerful gusts, several feet CLEAR of his outstretched hand. He misses. His hands are EMPTY, no contact with any rope. Windswept banners, lateral streaks of mist, leaves blown horizontally, warm lanterns and castle windows against moody blue windswept clouds, rim light at sunset. Enormous sense of height and vertigo. No injury, no blood, no ground impact. No text, no letters, no dice, no UI, no magical effects, no watermark, no snake, no staff. Anatomically correct, legible dynamic poses, visually coherent perspective.

### O porto de Ixalan, o Natal e a cidade

A barra de navegação mede 56 px em telas largas e 50 px até 840 px, mais a borda de 1 px. Os botões mantêm área de toque de pelo menos 44 px. O menu de histórias leva o foco ao título escolhido.

A descrição do porto registra as medidas narradas na mesa. A ilustração é uma interpretação livre da escala. A pergunta sobre rapel é uma brincadeira editorial. Os dois outros relatos foram adaptados das lembranças do grupo. Os figurinos, cenários e títulos são ilustrativos. Os arquivos WebP otimizados ficam em `site/assets/edicao/` e `public/assets/edicao/`.

Os pedidos de ilustração usaram o texto comum a seguir e os trechos individuais.

> One landscape 16:9 cinematic fantasy tabletop roleplaying campaign illustration in the sumptuous, luminous, highly detailed painterly style of the first reference, but an entirely new environment and composition. Clear visual storytelling, jewel tones, warm rim lighting and deep shadows. No captions, no text, no letters, no numbers, no logos, no borders or panels.

**`guilda-ixalan.webp`** · referência da taverna

> An absurdly enormous wooden sailing ship docked at a towering cliff port on the fantasy tropical island of Ixalan. Perfect side-on ocean cross-section from the waterline, a single continuous over-under scene like a split waterline photograph, with a CRISP turquoise sea surface cutting horizontally across the middle. The same colossal wooden sailing ship's upper hull above water occupies the left two thirds, detailed gunports, tiny crew, billowing sails and masts cropped off at the top. Its enormous rounded wooden lower hull descends JUST AS FAR BELOW the waterline into a clear deep blue abyss, all the way to its keel. The ship really is a giant, like a floating skyscraper. On the right side a near vertical towering rocky cliff, dense jungle, stepped stone temples, wooden piers and tiny figures at the cliff top at the same height as the ship's deck. A short plank gangway connects their tops high over the sea. Under the water we see the same sheer cliff face continue straight down, reef fish, sun shafts, coral and a tiny ray for scale. Vivid Caribbean day, emerald and turquoise, gold highlights. Prioritize the scale joke of a port at the very top of a high cliff, no foreground heroes, no labels.

**`guilda-natal.webp`** · referência da taverna e da ilustração individual de Moyses

> Christmas in a medieval fantasy city at twilight. The second reference is the likeness of the young adult playing the new hero, keep his facial features and dark medium length curly hair but give him a brand new character costume. A bittersweet magical moment of succession: the young hero is becoming the new Father Christmas of Arton, taking on the mantle to save Christmas. He is putting on a long flowing rich crimson cloak trimmed with cream white fur and golden embroidery over his medieval traveling clothes, a red fur-trimmed hat held in his hands, a sack of gifts nearby. His thoughtful wry smile gently lit by the first golden Christmas magic drifting from the cloak. Behind him, festive rooftops, copper lanterns, garlands, a huge luminous Christmas tree and a sleigh waiting. No other Father Christmas, no corpse, no violence. A striking intimate three-quarter portrait.

**`guilda-cidade.webp`** · referência da taverna e da ilustração individual de Bruno

> A man reaches to hide inside a little ordinary medieval wooden house at exactly the worst possible moment. Use only the second reference for the adult hero’s features, dark short curls, beard, skin tone and green and red adventurer cloak. Place him clearly at the RIGHT foreground holding the wooden door halfway open and stepping into the house, still blissfully unaware. Through the open street on the LEFT we see the OTHER SIDE of the medieval fantasy city being swallowed by an immense magical crimson storm explosion. A wall of scarlet energy, swirling dark clouds, red lightning tearing through rooftops, golden sparks and shingles blowing along a cobbled street. Smoldering ruby glow against the cool shadows of the doorway, a moment of tragic irony. One coherent city and cinematic perspective, immediate sense of impending doom. No visible wounds or gore, no modern buildings or devices, no other people, no cards or books.

### A Tormenta e a maldição de Nicolau

A revisão do relato da cidade mostra o lich explodindo no céu, os lefeu e o impacto na casa. A versão anterior da arte serviu de referência. A festa natalina tem duas cenas. O botão **Quem assumiu o manto?** alterna a ilustração e o relato entre a libertação de Krampus e a sucessão de Nicolau pelo personagem do Moyses. As correntes douradas são uma interpretação visual da maldição. O visualizador acompanha o capítulo selecionado. As duas cenas estão disponíveis no Acervo e a troca de capítulo funciona com movimento reduzido.

Versões WebP em `site/assets/edicao/` e `public/assets/edicao/`. Pedidos de ilustração usados nesta revisão.

**`guilda-cidade.webp`** · substitui a representação anterior sem mudar o identificador dos favoritos

> Repaint the attached 16:9 wide fantasy RPG illustration as the terrifying instant the apocalyptic blast reaches THIS foreground house. This is a substantial action edit. Preserve precisely the illustrated young adult adventurer's facial identity, short black curls, brown skin, goatee, emerald cloak with golden tree and red lining, cream shirt, wooden doorway on right, medieval stone street perspective and detailed painterly realism of the reference. Show him almost inside, ducking behind the entrance, suddenly alarmed, the cape whipping INTO the house, his face still very clear. No smile. Do not harm his body visibly.
>
> THREE unmistakable, simultaneously readable, very large story elements are crucial. 1) High in the upper left sky, clearly outlined against a brilliant white-hot gold epicenter, show a levitating skeletal LICH in a spiked crown, ornate armor, torn dark wizard robes and purple soul fire, arms outstretched, violently DETONATING FROM WITHIN. His luminous skull and hands remain clearly readable, while his ribcage and robes disintegrate into dazzling exploding fragments, radial beams and concentric shockwaves. He is the source of the explosion, not just casting a spell. Make the lich a very prominent, legible figure across the upper left quadrant against the scarlet sky, not a tiny distant detail. 2) Make this the Tormenta of Arton. Several very visible monstrous lefeu: enormous otherworldly insectoid aberrations with scarlet and obsidian chitin, clusters of glowing eyes, scythe forelimbs, hooked mandibles and asymmetrical limbs. One very clearly silhouetted large creature crawling among the ruins in left FOREGROUND and others on collapsing rooftops. Crimson organic alien carapace growths over buildings and ground, acidic red rain, unnatural swirling scarlet sky. No ordinary dragons, no humans besides the hero. 3) The whole city has been torn apart, towers already collapsing behind them. From the exploding lich an overwhelming radiant red-gold WALL OF DESTRUCTION has swept down the street and is NOW SMASHING THE HERO'S OWN HOUSE AT THE DOOR HE'S HIDING BEHIND. Destroy the intact house wall and window immediately beside and above his head. Show wooden structural beams bursting apart, roof splitting and collapsing, planks snapping, shattered stone and glass, the lantern ripped loose, splinters and burning debris flying across the RIGHT foreground threshold into the room, bright pressure front physically touching the doorframe and outlining his cloak. No safe gap, no intact facades, no peaceful street. The blast must visibly reach all the way to the near right edge. Keep silhouettes clean, face readable, strong contrast between dark chitin and radiant lightning, decisive visual storytelling, dramatic motion, rich coherent cinematic painting. No gore, no text, no letters, no UI, no panels, one full-bleed landscape image.

**`guilda-krampus.webp`** · a cena de sucessão serviu como referência visual para a cidade e o manto

> One cinematic, full bleed 16:9 fantasy tabletop campaign illustration, the events happening BEFORE the reference. Use only the reference's painting style, the setting of the decorated snowy high fantasy city of Arton and the ornate scarlet fur cloak with gold embroidery. Show an entirely different subject. DO NOT include the young human from the reference. A terrible thousand-year Christmas curse is breaking. The ONLY character is Krampus, the original Saint Nicholas, at the precise moment his true demonic form is revealed. He is a huge menacing figure with a pair of magnificent ridged curling ibex horns fully in frame, sharply pointed long ears, dark charcoal fur, angular goat-like features, glowing amber eyes and a long flowing white Father Christmas beard. He still wears the ornate red and white fur-trimmed Father Christmas coat, wide leather belt and gold bells. Krampus throws back his head and roars triumphantly as he rips apart the thick enchanted GOLDEN CHAINS that bound his wrists for a millennium. Several flying shattered links, curling golden sparks, red magic and snowflakes. He is finally free and wants chaos. A single character who is both Krampus and the old Santa, not two people and not a split face. Heroic waist-up view of the monster with both hands visible, readable silhouette against a stormy twilight, richly detailed festive medieval city on snowy terraces below, silhouettes of crooked roofs, a Christmas tree, a sleigh, tumbling gifts. Gorgeous painterly realism, moody sapphire blue shadows, crimson and molten golden light. No blood, no injuries, no titles, no letters, no signature, no UI, no borders, no split panels.

### Commander em mesa única

Em Commander e Kingdoms, escolha a quantidade de jogadores e use **Abrir mesa**. Toque no nome para editar cada jogador, nas espadas para registrar dano e em ⋯ para mudar o número de lugares ou reiniciar. Ações de sorteio e histórico continuam disponíveis antes de abrir a mesa. A interface em lista foi retirada porque repetia os controles durante a partida. A grade interna conecta o estado salvo às ferramentas da Taverna. As salas online continuam com seus próprios controles.

A edição pública foi verificada em Chromium com larguras de 390, 850, 1024 e 1440 px, incluindo a mesa de 2 a 8 lugares e a reabertura offline no celular simulado. O bloqueio de repouso depende de suporte do navegador.

De 10 a 1 ponto de vida, as veias avançam pelos cantos do quadro e o pulso vermelho acelera. O número continua branco. Com movimento reduzido ou ambiente estático, o alerta mantém apenas a intensidade e a extensão das veias. Quando o jogador é eliminado por vida, veneno ou dano de comandante, a área fica em preto e branco e uma caveira com ossos cruzados aparece ao lado da vida. Desfazer a eliminação restaura a cor. As ilustrações em SVG ficam disponíveis offline.

A cada batida, duas ondas vermelhas saem dos cantos e percorrem vasos cada vez mais finos. As veias ficam no mesmo lugar. O veneno dilata cada trecho do vaso ao passar, divide-se em ramos menores e acelera até nove marcadores. O mapa abaixo da vida segue a orientação do jogador. As espadas indicam seu lugar e os quadrados mostram quanto dano cada comandante causou. Parceiros têm dois valores separados. Toque no mapa para registrar dano. Ao confirmar, cada comandante cujo dano aumentou gera um golpe na direção do seu lugar. A rachadura cresce conforme o dano daquela carta. A luz da centelha sai de três pontos da fissura, com feixes mais longos e intensos conforme a rachadura aumenta. Com movimento reduzido ou ambiente estático, os feixes ficam parados e as fagulhas desaparecem. Ao trocar de lugar, os valores e as marcas acompanham o jogador. Com movimento reduzido, as marcas continuam visíveis sem animação. Esses avisos se acumulam até a eliminação. Para cartas que impedem a derrota, toque em **Ainda em jogo** no canto do jogador eliminado. O escudo verde mantém os valores reais, inclusive a vida negativa. Toque de novo para encerrar o efeito. Ele também termina quando nenhum contador indica derrota. A escolha acompanha o jogador ao trocar de lugar e fica salva no histórico local. Em Kingdoms, a correção recalcula o resultado da rodada, mas os papéis já vistos continuam conhecidos.

Em **Personalizar jogador**, toque em **Ver todos** ou digite o nome em português ou inglês. A busca usa o catálogo de comandantes do Scryfall com paginação. O segundo espaço aceita também antecedentes. **Escolher arte** agrupa reimpressões pela ilustração e prioriza as digitalizações de alta resolução. **Ver carta** abre o PNG completo. O fundo usa apenas a ilustração e divide o espaço entre os dois parceiros. A consulta e as imagens novas precisam de internet. Ainda é possível usar apenas o nome sem conexão.


Para reenquadrar a ilustração, toque no nome do jogador, abra a personalização e escolha **Ajustar arte**. Arraste a imagem na prévia com a vida visível. Use dois dedos ou o controle de zoom e, para ajustes precisos, as setas do teclado ou os controles de posição. Toque em **Aplicar** e em **Salvar jogador**. Cada parceiro mantém seu próprio enquadramento neste dispositivo.

O som de impacto toca a partir de 10 pontos de dano ou perda de vida em sequência. Use **⋯ → Sons da mesa** para silenciar no dispositivo. O som original fica disponível offline. Na tela de dano, toque na metade direita ou esquerda de cada comandante para somar ou tirar 1. Segure para ajustar de 10 em 10. A vida acompanha o ajuste e o dano nunca fica abaixo de zero.

### Ações de Commander

Abra **⋯ → Ações da mesa** para aplicar dano, drenar, iniciar turnos ou sortear um oponente. Arraste um nome até o alvo para preparar dano de comandante. O efeito só vale depois de tocar em **Aplicar**. Toque no nome e em **Ações e perfis** para salvar um deck com a arte ajustada ou usar recursos e aventuras. Cada parceiro tem seu próprio imposto.

Em **⋯ → Nova partida**, escolha a vida inicial. Em **Histórico e resultados**, abra o resumo para escolher o vencedor, guardar o resultado e compartilhar a imagem. O diário em andamento e os decks ficam no armazenamento local. Partidas anteriores ficam no IndexedDB deste navegador. Os reconhecimentos são calculados sobre as ações registradas. Danos e veneno sem origem identificada não dão crédito a um atacante.

Planos, esquemas e masmorras usam a internet para consultar o Scryfall. Mova a peça da masmorra tocando na sala. Os efeitos das cartas são resolvidos pelos jogadores. A mesa normal e os marcadores funcionam offline depois da instalação.

Para validar os recursos em 320, 390 e 1440 px, execute `python3 backend/test_table_tools.py` com Playwright e Chromium. Depois de sincronizar os arquivos de `site/` com a versão pública, preserve os dois HTMLs distintos e execute `python3 tools/build_pwa.py`.
