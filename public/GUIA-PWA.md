# Sonic Curupira Beer 0.9 — Taverna instalável

## Instalação
Abra a edição pública publicada via HTTPS (ou em `http://127.0.0.1:8000/` para teste neste computador), vá para Taverna e aguarde a mensagem **Ferramentas presenciais disponíveis offline**. Use Instalar aplicativo quando o navegador oferecer o comando. Se não aparecer, use Como instalar: Android/Chromium pelo menu do navegador; iPhone/iPad pelo menu Compartilhar do Safari → Adicionar à Tela de Início. O suporte a atalhos, tela cheia e instalação depende do sistema. Não é um APK nem um aplicativo da App Store.

O aplicativo abre na Taverna. Atalhos de manifesto para Commander, Kingdoms e Dados são oferecidos por navegadores que os suportam. O ícone foi produzido a partir do brasão existente. Modo mesa e Screen Wake Lock da 0.8 continuam disponíveis; o aparelho pode revogar o bloqueio por bateria, suspensão ou políticas do sistema. Em uma sessão longa, mantenha o dispositivo carregado.

## Offline e segurança
O primeiro acesso precisa de internet para baixar cerca de 5,12 MiB (64 recursos estáticos). Depois, Commander presencial, dados e sorteio presencial de Kingdoms podem abrir sem rede enquanto o cache estiver disponível. Os marcadores continuam no armazenamento local. No sorteio, use **Ver neste aparelho** para passar o celular entre os participantes, um de cada vez. Para compartilhar convites em outros aparelhos, eles devem ter acesso à página. Convites presenciais continuam codificados, não autenticados; use a sala online se precisar de tokens privados.

As salas online não funcionam offline. O aviso de conexão aparece também dentro do modo mesa; o cliente bloqueia novos ajustes enquanto sabe que está sem sincronização e aguarda nova leitura da API. Não há fila de ações offline, nem reenvio automático. Uma requisição interrompida pode ter sido aceita pelo servidor: confira os marcadores após reconectar.

O service worker só armazena uma lista explícita de arquivos da edição pública: HTML, CSS, JS, manifesto, fontes, ícones, ilustrações e prévias WebP. Não armazena respostas de API, arquivos com autenticação, URLs com parâmetros, fotos pessoais, vídeos ou PNGs pesados de cartas. Não há cache automático de conteúdo acessado. O navegador pode apagar armazenamento offline sob pressão de espaço. As fotos pessoais permanecem no pacote privado; sirva a edição privada em uma origem/porta separada, como antes, e nunca a publique. Os dados da sessão e do jogo continuam no armazenamento já existente, não no cache do service worker.

## Publicar e atualizar
1. Configure o endereço real HTTPS da API em `public/online-config.js` se o GitHub Pages e o backend estiverem em origens diferentes. A configuração do servidor continua em `.env` (veja os guias 0.7/0.8). Não publique chaves.
2. Após qualquer alteração em arquivo da edição pública, rode `python tools/build_pwa.py` na raiz do projeto completo. O script gera a lista e a revisão do cache a partir do conteúdo; não requer dependências extras. Publique o conteúdo de `public/`, incluindo `sw.js`, `manifest.webmanifest`, `pwa.js` e `assets/pwa/`.
3. Ao publicar uma nova versão, o aplicativo informa quando há atualização pronta. Aplique entre partidas; o novo service worker aguarda que as abas antigas fechem ou que o usuário confirme a atualização. O cache anterior é removido na ativação. Não aplique durante uma operação online em envio.
4. Para hospedar o backend, siga a configuração Docker/SQLite e HTTPS da 0.8. A API continua exigindo servidor ativo para multiplayer; GitHub Pages não executa Python. Sirva `sw.js` com revalidação e o manifesto com MIME adequado (já configurado no servidor Python). Se usar proxy reverso, mantenha as respostas `/api/` sem cache.

## Testes
Executados neste ambiente: `python -m unittest discover -s backend -p test_server.py -v`, `python backend/test_http.py`, `node backend/test_table_mode.cjs`, `node backend/test_pwa.cjs`, sintaxe JS e reprodução determinística do build. O teste PWA simula instalação, ativação, navegação sem rede em subpasta e exclusão de API, dados privados, autorização, mídia e downloads do cache. O teste com Chromium foi bloqueado por política do ambiente (`ERR_BLOCKED_BY_ADMINISTRATOR`).

Na sua máquina: `pip install playwright`, `playwright install chromium`, `python backend/test_pwa_browser.py` e, para multiplayer, `python backend/test_browser.py` (ajuste CHROMIUM se necessário). Teste em Android/iOS: instalação real, modo avião e recarga, retorno da tela após alternar apps e jogo multiplayer em dois aparelhos. A execução real do PWA, do wake lock e a implantação externa continuam pendentes de validação física. Nenhuma publicação foi realizada.

## Próximos itens
Desfazer ações também no contador presencial (incluindo estado de Kingdoms), modo mesa com assentos rotacionáveis e revisão de acessibilidade em dispositivos reais. Não foram restauradas páginas de memes, Grimório ou cartas que não pertencem aos integrantes.
