# Sonic Curupira Beer 0.10 — Mesa presencial

## Assentos frente a frente
Abra Taverna → Commander → Modo mesa. De preferência, coloque o tablet na horizontal. A opção **Assentos frente a frente** vira os jogadores do lado superior em 180°; a orientação acompanha a quantidade de assentos e a largura. Cada assento tem **Girar**, que alterna 0° e 180° sem mexer nos marcadores. Desmarque a opção para ver todos em pé; **Restaurar orientação** apaga as rotações individuais. A preferência é salva no aparelho. Em telas pequenas ou com o painel de dano aberto, a mesa pode precisar de rolagem vertical. Não há rotação em 90° nesta versão. A rotação é do contador presencial, não dos clientes online. Wake Lock e modo tela cheia da 0.8 continuam disponíveis, sujeitos à compatibilidade do sistema.

## Desfazer no contador presencial
O contador guarda até 30 ajustes recentes de vida, veneno ou dano de comandante; mostra os dez mais recentes no histórico. Use **Desfazer ajuste** repetidamente. Um ajuste de dano de comandante restaura tanto o dano quanto a vida. Durante Kingdoms presencial, o histórico também guarda o estado anterior da ordem de eliminação, vitória e decisão pendente. A tela de vitória oferece um atalho de desfazer. Papéis já vistos não podem voltar a ser segredo. Desfazer não modifica convites nem o resultado de uma troca de Rei já confirmada.

Para evitar misturar partidas, reiniciar o contador, alterar nomes ou número de jogadores, sortear/iniciar uma nova rodada e confirmar ou rejeitar uma usurpação limpam o histórico. O histórico de contadores é persistido no armazenamento local enquanto houver espaço. Não é um registro auditável; não há redo. O modo online mantém o desfazer administrativo da 0.8, com regras próprias.

## Publicar
A atualização é cumulativa. Use `public/` (ou extraia o ZIP público), nunca `site/`, na hospedagem. Preserve sua URL real de API em `public/online-config.js` e refaça `python tools/build_pwa.py` depois de configurar. A revisão de cache mudou automaticamente. Instale a atualização entre partidas. Consulte os manuais 0.7–0.9 para API, HTTPS, Docker, backup, PWA e publicação. A edição privada não deve ser enviada a um repositório público. Nenhum servidor foi publicado a partir deste ambiente.

## Validação
- `node backend/test_local_counter.cjs`: simula o DOM com os módulos reais de Commander e Kingdoms; verifica ajustes de dano/vida, veneno, persistência do histórico, limite de 30, desfazer da vitória por primeira morte do Bobo e reinício.
- `CHROMIUM=/usr/bin/chromium python backend/test_local_table_browser.py`: Chromium real com HTML/CSS e scripts locais carregados como fixture isolada; passa em rotação individual, modo frente a frente, desfazer e larguras de celular/tablet, com 2–6 assentos. Requer `pip install playwright beautifulsoup4` e um Chromium local (ou `playwright install chromium` e omita CHROMIUM).
- Testes de API/HTTP, permissões, concorrência, wake lock simulado, cache offline simulado e sintaxe JavaScript aprovados.
- `backend/test_pwa_browser.py` não conseguiu navegar para localhost por `ERR_BLOCKED_BY_ADMINISTRATOR`. O teste integrado da PWA/API, instalação, manutenção da tela ligada em hardware real, e publicação HTTPS continuam pendentes.

Sem restauração de memes, Grimório ou cartas extras. As imagens e galeria privada existentes foram preservadas.
