# Sonic Curupira Beer — 0.12

## Início de partidas
- Commander presencial: abra **Cronômetro e ordem de turnos** e use **Sortear inicial**. Não é obrigatório usar cronômetro.
- Kingdoms presencial: ao iniciar a rodada com o botão que aplica as vidas, o cronômetro começa posicionado no Rei, mesmo que ele esteja em outro assento. O sorteio fica desabilitado durante a rodada. Zerar os tempos mantém o Rei como inicial. O relógio só passa a contar quando acionado. Depois, os turnos seguem a ordem dos assentos vivos.
- A central de sorteios gerais continua disponível para outros jogos e duplas; não altera o cronômetro nem a regra do Rei.
- O cronômetro sincronizado do modo online ainda não foi implementado. O Rei já é o primeiro pelas regras de Kingdoms online.

## Arena de torneios
Abra `#taverna/torneios`. Escolha nome, formato e participantes. Individual: 2–40 nomes. Duplas: 4–40 nomes em quantidade par; duplas definidas: uma dupla por linha (`Ana & Bia`), sem jogadores repetidos. Para duplas aleatórias, o sorteio usa a mesma função criptográfica da Central de Sorteios.

- Mata-mata: chaves aleatórias, folgas distribuídas na primeira rodada quando necessário. Escolha o vencedor de cada confronto e avance a rodada após preencher todos. O resultado da rodada atual pode ser corrigido antes de avançar; rodadas anteriores ficam bloqueadas para preservar a chave.
- Todos contra todos: cada equipe enfrenta todas as demais uma vez. Vitória = 3 pontos; empate = 1; derrota = 0. Desempate por quantidade de vitórias. Persistindo empate no topo, o título é compartilhado (regra escolhida para esta versão, ajustável em código).
- O campeonato em andamento é salvo no navegador. Exporte o JSON antes de substituir um campeonato ou limpar dados do navegador. O JSON é um backup de dados; não há importação automática nesta versão.
- Ao concluir, arquive: até 30 campeonatos aparecem no Hall da Fama local; os confrontos efetivamente disputados são registrados no histórico local, sem contar folgas como vitórias. O histórico geral mantém seu limite de 100 partidas, inclusive de torneios grandes. Os resultados completos do torneio ficam no arquivo de campeonatos. Não é um ranking sincronizado entre aparelhos.
- O novo módulo também integra o cache offline da PWA.

## Testes
`node backend/test_tournaments.cjs`: mata-mata e todos contra todos para 2 a 40 participantes, folgas, unicidade dos confrontos, empates.
`python backend/test_tournaments_browser.py`: Chromium real com interface isolada, Rei inicia, bloqueio e retorno ao sorteio, torneio de cinco participantes, registro de quatro partidas e Hall da Fama, largura mobile.
`node backend/test_local_counter.cjs` e `python backend/test_tools_browser.py`: regressões no contador, sorteios, mesas e histórico.
O navegador integrado no endereço publicado e aparelhos físicos não foram validados nesta rodada. Hospedagem multiplayer continua pendente. Não há nova dependência no servidor. Consulte os manuais 07–11 para publicação, PWA e configuração multiplayer.

## Atualização
O ZIP patch contém os arquivos alterados nas pastas `site`, `public`, `tools`, `backend` e este manual. Extraia sobre 0.11. A edição pública não contém retratos ou galeria pessoal. Publique somente `public/`. O ZIP completo é para guardar localmente. Não coloque fotos privadas ou credenciais em repositório público.
