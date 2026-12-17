# Sonic Curupira Beer — 0.13 · Mesa prática

## Mudança de direção
O contador é a ferramenta principal da Taverna, em largura integral. Foram removidos a passagem de turnos e o cronômetro de jogo (interface e lógica de execução). A escolha do jogador inicial continua: em Commander, sorteie; em Kingdoms, o Rei inicia e o sorteio fica indisponível. O sorteio genérico de ordem para outras atividades continua na Central de Sorteios. Torneios e histórico já existentes ficam disponíveis, mas não houve expansão de rankings, cronômetros ou torneios online. Este manual substitui as instruções de cronômetro dos manuais anteriores.

## Personalizar a mesa
- Em cada assento, toque em **Comandantes / cor**. Escolha uma cor da paleta ou personalizada. Cadastre um ou dois comandantes (nome em inglês recomendado).
- **Buscar no Scryfall** consulta `https://api.scryfall.com/cards/named?fuzzy=...`, com Accept JSON, limitação das consultas a uma por vez, intervalo mínimo de 250 ms, cache em memória e timeout. Confira o resultado antes de salvar. A busca carrega a arte original da carta quando disponível, credita o artista e oferece link ao Scryfall. Não há geração artificial da arte. Sem internet, digite o nome e toque em **Usar nome**. O nome e a cor são armazenados localmente; a imagem é remota e pode precisar de conexão. Não é necessário cadastro nem chave Scryfall. Não há verificação de legalidade ou combinação de comandantes.
- A configuração permanece ao reiniciar a partida com os mesmos jogadores; dano, veneno e vida são reiniciados. Trocar um comandante identificado que já causou dano registrado exige reiniciar a partida, evitando atribuição errada.
- Os dois comandantes de um mesmo jogador têm registros de dano separados por assento, mantendo o esquema de dados anterior. Cada fonte tem seu próprio limite de 21 de dano de combate; não some o dano dos dois para verificar a eliminação. Veneno: dez ou mais marcadores; vida: zero ou menos.

## Registrar dano de combate
Toque em **Dano de combate** no assento que recebeu o dano. Escolha a origem (dano comum, primeiro comandante, segundo comandante), o dano efetivamente recebido e a forma de aplicação:
- Normal: subtrai a vida; se selecionou um comandante, acumula o dano dele.
- Toxic: use Normal e informe separadamente os marcadores efetivamente recebidos no campo Veneno adicional. Exemplo: 8 de dano + Toxic 2 => vida -8, veneno +2.
- Infect: dano a jogador gera veneno no lugar da perda de vida; se for dano de combate de um comandante, também acumula o dano dessa carta.
- Só contabilizar: quando vida/veneno já foram ajustados, registre apenas o dano de comandante sem afetar vida ou veneno novamente.
- O ajuste é atômico no histórico local; use Desfazer ajuste para corrigir. Os botões +/- da seção Dano de comandante continuam sendo atalhos que também alteram a vida (dano normal). Não use esses atalhos para corrigir Infect ou um registro sem perda de vida; desfaça o ajuste original.
- O sistema não simula as regras das cartas, prevenção de dano ou efeitos de substituição; informe os valores finais. O maior dano acumulado aparece no resumo.

## Dados 3D
D4, D6, D8, D10, D12, D20 e D100 possuem projeções de malhas poliédricas desenhadas via Canvas, com iluminação e perspectiva. D100 representa dois D10. A animação é decorativa; o número é sorteado antes pela Web Crypto com rejeição de viés. Mostra até cinco dados simultaneamente (no D100, o primeiro par), e a lista informa todos os resultados e o modificador. Respeita a configuração de movimento reduzido. Funciona offline e sem bibliotecas 3D externas. O rolador permanece com quantidade 1–20 e modificadores.

## Escopo e testes
Essas melhorias de personalização e registro de dano combinado foram aplicadas ao contador presencial e ao Kingdoms presencial. A sala online permanece com os controles da versão anterior (vida, veneno e duas fontes de dano por jogador), sem sincronizar as novas imagens/cores ou a ação combinada. O servidor não mudou. A implantação online, convites entre aparelhos e a tela ativa em aparelhos reais ainda dependem da hospedagem e dos testes físicos.

Testes de Chromium isolado: busca simulada do Scryfall + cadastro manual, cores, dois comandantes, dano normal com Toxic, Infect, desfazer, persistência e reset, jogador inicial, sete dados, mobile. Testes de regressão: contador local, rotação/tablet, sorteios, torneios e início pelo Rei, PWA. A consulta real ao Scryfall não foi validada; o navegador bloqueou o endereço HTTPS de teste integrado com ERR_BLOCKED_BY_ADMINISTRATOR. Não há afirmação de publicação ou teste em celulares físicos. O cache da PWA foi reconstruído, sem armazenar respostas da API, fotos privadas nem artes externas do Scryfall.

## Publicação
- Extraia o ZIP patch sobre 0.12 (estrutura `site/`, `public/`, `backend/`, `tools/`). Não precisa reconfigurar o backend.
- ZIP completo: mantenha na máquina. ZIP público: publique no GitHub Pages; não publique `site/` nem fotos privadas. A edição pública já contém o service worker atualizado.
- Ao atualizar a PWA, aceite a atualização entre partidas.
