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

## Versão 0.9
Consulte GUIA-PWA.md para instalação, modo offline e atualização do aplicativo.
