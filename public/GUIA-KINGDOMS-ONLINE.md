# Sonic Curupira Beer 0.7 — Kingdoms online

## O que mudou
- O modo presencial 0.6 continua disponível, separado do modo online.
- Sala compartilhada com 4–6 jogadores, sorteio no servidor, convites individuais opacos de 256 bits e papéis secretos. O Rei é público; os demais são revelados ao titular e, ao término, a todos. O anfitrião recebe links, não a distribuição secreta, mas pode abrir qualquer convite que recebeu. Não compartilhe a lista toda.
- Vida, veneno e dano de cada comandante, incluindo segundo comandante, sincronizados por consultas a cada 2 segundos. Cada jogador altera apenas seus marcadores; anfitrião altera todos. Servidor autoritativo, transações SQLite, resultados e histórico.
- Golpe do Usurpador confirmado pelo anfitrião: troca de papéis e vidas 50/5, sem precisar reenviar convites online. Bobo vence primeiro eliminado ou último vivo. Mortes simultâneas dependem da ordem dos registros; decidam esses casos antes de lançar os ajustes. Uma eliminação registrada é definitiva no modo online; não há desfazer. Casos sem regra definida exigem consenso da mesa.
- Convites são credenciais de posse: qualquer pessoa com o link pode agir como aquele jogador. Não são contas pessoais. Expiram após sete dias; o servidor armazena hashes dos tokens, não os tokens brutos. A sessão do anfitrião permanece na aba (sessionStorage); ao fechá-la, pode perder o acesso administrativo. O modo offline continua com links reversíveis, sem autenticação.

## Testar na própria máquina
Instale Python 3.10+ (não exige bibliotecas externas para executar). Na pasta deste arquivo, execute:

```
python backend/server.py
```

Abra http://127.0.0.1:8000/#taverna/kingdoms. Crie uma sala online e abra os convites em outras abas ou navegadores. Por padrão o servidor só escuta a própria máquina. O servidor publica SOMENTE `public/`, nunca `site/` (acervo privado). Para testar o acervo pessoal, use um segundo terminal: `python -m http.server 8001 --bind 127.0.0.1 --directory site` e abra http://127.0.0.1:8001/?acervo=local.

## Publicação com GitHub Pages
GitHub Pages não executa Python nem mantém banco de dados. Hospede `backend/server.py` separadamente, junto à pasta `public/`, ou use um serviço de hospedagem que aceite contêiner. O Dockerfile é uma opção de implantação, ainda não testada neste ambiente. Configure HTTPS no provedor/proxy, volume persistente para o banco e limite de requisições. Nunca coloque a edição privada, banco ou credenciais no repositório público. Configure:
- `SCB_CREATE_KEY`: senha forte para criar salas; compartilhe somente com organizadores. Sem ela, qualquer visitante pode criar salas até o limite global de 1.000.
- `SCB_ORIGINS`: origem exata do site, por exemplo `https://seuusuario.github.io` (sem caminho, sem barra final). Várias origens separadas por vírgula.
- `SCB_DB`: caminho persistente do SQLite fora da pasta pública.
- `SCB_BIND=0.0.0.0` e `PORT` conforme o provedor. Use proxy HTTPS e limite de requisições. O servidor de referência é para grupos pequenos, não um serviço auditado de produção; faça backups e restrinja acesso.

Em `public/online-config.js` (ou no ZIP público extraído), altere `window.SCB_KINGDOMS_API = "";` para a URL HTTPS real do servidor, sem barra final. Publique somente o conteúdo de `public/` no GitHub Pages. A URL da API não é uma senha. A senha de criação NÃO deve ser inserida no JS. Verifique `/api/health`, abra a Taverna e crie uma sala. Se o site for servido pelo próprio backend na mesma origem, mantenha a configuração vazia.

## Validação executada
`cd backend && python -m unittest -v test_server.py`: três testes agrupados, cobrindo distribuição, isolamento, condições de vitória, permissões, veneno/dano e Usurpador. `python backend/test_http.py` a partir da raiz: credenciais independentes, CORS, 12 mudanças concorrentes sem perda, estado consistente em cinco clientes, arquivos privados inacessíveis. JavaScript verificado com `node --check`. `python backend/test_browser.py` é um teste Playwright opcional (precisa Playwright e Chromium); a execução aqui foi bloqueada por política do Chromium ao acessar localhost, portanto interface e responsividade ainda precisam de teste no navegador real. Não foi feita publicação externa nem auditoria de segurança.
