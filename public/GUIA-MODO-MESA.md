# Sonic Curupira Beer 0.8 — modo mesa

## Usar durante a partida
- Na Taverna, abra Contador de vida (presencial) ou uma sala compartilhada (online). **Modo mesa** amplia a interface e solicita que a tela permaneça ligada. Também há um botão para ativar/desativar a tela ligada sem ampliar a interface.
- A ampliação funciona como uma superfície de tela inteira dentro da página; usa Fullscreen API quando disponível. Se o navegador não aceitar tela cheia nativa, a superfície continua ampliada. Para sair, use o botão Sair do modo mesa.
- Screen Wake Lock funciona em contexto seguro (HTTPS ou localhost) e navegador compatível, enquanto a página está visível. O estado do bloqueio aparece no painel. O sistema pode revogar a solicitação por bateria ou outras políticas. Ao retornar à aba, o site tenta recuperar o bloqueio. Ao sair da ferramenta ou mudar de página, ele é liberado. Se indisponível, ajuste manualmente o repouso do dispositivo. Recomenda-se manter o tablet carregando. Não impede bloqueio manual ou suspensão pelo sistema.
- Modo mesa usa o mesmo contador existente, não reinicia a partida, mantém veneno e dano de comandante. Em telas menores, role quando necessário para acessar todos os jogadores. Não há rotação automática dos assentos.

## Multiplayer
- Anfitrião: botão Desfazer última ação restaura o estado anterior à última alteração aceita pelo servidor, inclusive eliminações, resultado ou usurpação; apenas um nível, sem refazer. Se a mesa mudou desde a última leitura, o servidor recusa o desfazer. Caso papéis já tenham sido revelados, desfazer não apaga o que as pessoas viram. A decisão deve ser consensual.
- Salvar backup privado da sala: exporta as credenciais do anfitrião e os convites para JSON. Use Recuperar sala de backup no mesmo servidor para voltar à sala antes de expirar (7 dias). Não é backup do banco de dados e não recupera uma sala expirada/deletada. O arquivo contém segredos em texto claro, mantenha-o privado e não o envie ao grupo. O servidor guarda hashes dos tokens. A credencial do anfitrião continua na sessão da aba, sem persistência automática em armazenamento permanente.
- A consulta de estado pausa quando a aba não está visível e retoma ao retornar ou recuperar conexão. Não reenvia alterações incertas automaticamente; confira o valor antes de repetir uma ação. Não há fila offline de alterações multiplayer.
- O modo presencial segue independente do servidor; o desfazer implementado nesta versão é somente para salas online.

## Executar e publicar
Python 3.10+: `python backend/server.py` na raiz do pacote completo. Abra http://127.0.0.1:8000/#taverna/kingdoms. O servidor expõe somente `public/`; para acervo local use `python -m http.server 8001 --bind 127.0.0.1 --directory site` e abra http://127.0.0.1:8001/?acervo=local.

Alternativa Docker (configuração fornecida, não executada aqui): copie `.env.example` para `.env`, configure uma chave de criação forte e, se houver GitHub Pages separado, a origem HTTPS do site. Rode `docker compose up -d --build`. O bind do compose é local por segurança, e o volume SQLite persiste entre reinícios. Para acesso externo configure proxy reverso HTTPS, controle de tráfego, backups e disponibilidade do servidor. Não publique `.env`, banco, backup de sala ou a pasta `site/` privada. O ZIP público contém apenas os arquivos estáticos. Ajuste `public/online-config.js` para o endereço HTTPS real do backend ao publicar em outra origem. A API não é hospedada pelo GitHub Pages. O servidor não foi implantado nem auditado para produção.

## Testes realizados
- `cd backend && python -m unittest -v test_server.py`: 4 testes agrupados, incluindo desfazer, restauração de eliminação, versões e permissões.
- `python backend/test_http.py`: concorrência, privacidade, CORS, autorização, desfazer via API e consistência do estado.
- `node backend/test_table_mode.cjs`: simulação do ciclo da API de bloqueio de tela, alternância manual, saída, ocultação e retomada da aba, e contexto inseguro.
- `node --check` nos arquivos JS. O teste Playwright `python backend/test_browser.py` continua disponível; a tentativa real foi bloqueada pelo navegador (ERR_BLOCKED_BY_ADMINISTRATOR no localhost). O teste de tela física, layout e backup via interface ainda depende de navegador/aparelho real. Docker e hospedagem externa ainda não validados.

## Histórico
As fotos e cartas de membros continuam separadas da edição pública; as páginas removidas de memes e Grimório não foram restauradas. O manual 0.7 permanece como histórico, mas este documento prevalece quanto ao modo mesa, desfazer e recuperação.
