# Sonic Curupira Beer — 0.14

## Objetivo
Melhorar a Taverna para partidas presenciais e preservar o caráter de guilda, sem aumentar a quantidade de ferramentas. A base é a versão 0.13.

- Contador presencial: a arte de um comandante preenche todo o assento; duas artes ocupam metades iguais, com nomes e contadores sobrepostos. Camadas escuras garantem legibilidade; cores de assento, rotação, desfazer e tela ativa continuam disponíveis. Os créditos do artista são exibidos no assento.
- Scryfall: somente URLs HTTPS do campo `image_uris.art_crop` (ou da face da carta). URLs antigas de imagem completa são ignoradas. Sem ilustração isolada ou sem conexão, aparece o fundo colorido; não é usada a imagem integral da carta. As buscas são por nome em inglês, e o usuário confirma a seleção.
- Vida, veneno /10 e dano de cada comandante /21. Dano de combate normal de comandante reduz vida e acumula dano do comandante; Infect dá veneno em vez de reduzir vida e também acumula dano do comandante; Toxic é informado separadamente. Dano comum não conta como dano de comandante.
- Dados: malhas poliédricas, números projetados nas faces, chanfros, iluminação e sombra, rotação com desaceleração e uma face final correspondente ao resultado. D100 mostra dois d10 (00 e 0 representam 100). A animação mostra até quatro sólidos; todos os valores são calculados e exibidos no resultado textual. A aleatoriedade criptográfica continua independente da animação, que não é um simulador de física. A opção de movimento reduzido permanece.
- Taverna: quatro atalhos principais. Torneios e registros continuam disponíveis, mas recolhidos em Arquivo da guilda. Nenhuma nova função de turno/tempo, ranking ou servidor. O cabeçalho permanece compacto. Memes e Grimório não foram reintroduzidos.

## Testes
- `python backend/test_practical_browser.py`: passou (Chromium isolado, busca Scryfall simulada, dano, perfis, dados).
- `CHROMIUM=/usr/bin/chromium python backend/test_local_table_browser.py`: passou (2 a 6 assentos, rotação, desfazer, layout de celular/tablet).
- `python backend/test_art_and_dice14.py`: passou (rejeita imagem completa, duas artes ocupam o quadro, renderiza D20).
- `python tools/build_pwa.py`: cache público reconstruído (5,19 MiB).
- Navegação completa em HTTPS interceptado continua bloqueada pelo ambiente (ERR_BLOCKED_BY_ADMINISTRATOR). Não foi validada a API real do Scryfall ou a tela ativa em aparelhos físicos. O multiplayer mantém o contador anterior; as melhorias de artes/dano combinado são presenciais. As artes remotas não são incluídas no cache offline. A publicação do servidor ainda depende de configuração externa.

## Uso
Pacote completo: extraia, execute `python backend/server.py` e abra `http://127.0.0.1:8000/#taverna/commander`. Para o site público estático, publique apenas o conteúdo da pasta `public/` (ou o ZIP público). Aplique o patch sobre a raiz da versão 0.13. Não publique `site/assets/local`, os retratos ou a galeria pessoal.
