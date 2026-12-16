# Sonic Curupira Beer 0.5

## Rodar

Na raiz do projeto, execute `python3 -m http.server 8000 --bind 127.0.0.1 --directory site` e abra [a prévia pública](http://127.0.0.1:8000/). A hospedagem da edição pública é feita no [GitHub Pages](https://gierrejunior.github.io/sonic-curupira-beer/).

## Editar conteúdo

- `data.js` concentra os dados da edição pública. Use IDs estáveis e únicos para cada carta e item do acervo. Grupos de jogos são definidos no campo `grupo` de cada jogo, e o campo opcional `cat` aponta para a categoria do acervo correspondente.
- Guarde mídias revisadas para publicação em `assets/edicao/`. Em `galeria`, cada entrada pode ter `id`, `titulo`, `cat`, `foto`, `alt`, `ano` e `contain`. Para vídeo, use `video` para o MP4 e `foto` para a capa. Use caminhos relativos.
- Em Jogos, `capa` e `alt` definem a imagem do jogo. `credito` identifica a origem e `fonte` aponta para a publicação original, quando disponível. Para um trecho do próprio acervo, `replay` aponta para um MP4 curto sem áudio. O link `#jogos/<id>` destaca um jogo do catálogo.
- Em Lendários, filtre por texto ou identidade de cor, inspecione uma carta, edite os seis lendários e exporte PNG. Ao abrir um booster, você recebe três cartas e acompanha o progresso no álbum.
- Os Planeswalkers usam `tipo`, `lealdade` inicial e três linhas de `habilidade` no formato `+1 — Texto da habilidade`. O campo `arteOriginal` exibe uma versão alternativa da ilustração na ficha da carta.
- Na Oficina, registre histórias, personagens, campeões, decks e frases. **Backup JSON** guarda o conteúdo editável e **Importar JSON** o restaura. **Exportar data.js para publicar** gera um arquivo para revisão antes do próximo commit. Favoritos, tema, álbum, mesa de Commander e conteúdo editável pertencem ao navegador em que foram criados.

## Publicar

O workflow de Pages replica os arquivos de execução e as pastas `assets/edicao/` e `assets/fonts/` a cada push na branch `main`. Revise qualquer nova mídia e obtenha a autorização dos integrantes antes de acrescentar retratos ou outros registros pessoais à edição pública. O endereço do Pages é público.

## Edição local do pacote completo

Quem tem o pacote original pode acessar a versão de acervo pessoal em [acervo local](http://127.0.0.1:8000/?acervo=local), usando os arquivos locais e o servidor acima. A base pública segue em `data.js` e o acervo local em `data-local.js`. Os dados editáveis e os favoritos dessas duas edições usam chaves separadas. Fotos, gravações e arquivos do Card Conjurer fazem parte da edição local.

## Créditos

Brasão e arte-base de GLink fornecidos pela guilda. O avatar de GLink e o tritão de Robin foram ilustrados para a coleção. As telas de jogo trazem créditos em cada ficha. Os replays de Fight of Characters e Fortnite são recortes do acervo da guilda, sem áudio. [Política de vídeo da Blizzard](https://www.blizzard.com/en-gb/legal/2068564f-f427-4c1c-8664-c107c90b34d5/blizzard-video-policy) · [Política de conteúdo de fãs da Epic](https://legal.epicgames.com/epicgames/fan-art-policy). DM Sans e Fraunces são distribuídas sob a SIL Open Font License, incluída em `assets/fonts/`. SCB é uma coleção de fãs com regras em fase de protótipo.
