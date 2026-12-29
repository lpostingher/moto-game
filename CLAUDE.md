# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Jogo de moto em Three.js, no navegador, ambientado em Garibaldi/RS. JavaScript puro com módulos ES: sem `package.json`, sem dependências a instalar e sem etapa de build no desenvolvimento. Código, comentários, README e textos na tela são em português; siga assim.

O [README.md](README.md) é o índice por assunto: para cada sistema, o arquivo, a constante que o regula, o teste e o que é dado real ou dedução. Leia a parte do assunto antes de mexer e atualize-a junto com o código.

## Comandos

```sh
python3 tools/serve.py              # jogo em http://localhost:8123
node --test tests/*.test.mjs        # todos os testes, em paralelo
node tests/lots.test.mjs            # um teste só (cada arquivo é um script com node:assert)
sh tools/build.sh                   # gera dist/ (apaga o anterior; baixa o esbuild via npx)
python3 tools/serve.py dist         # dist/ em http://localhost:8124
python3 tools/build_map.py          # regenera data/map.json (--refresh baixa tudo de novo)
```

Não há linter. Use `tools/serve.py`, não `python3 -m http.server`, que derruba conexões simultâneas.

## Arquitetura

- **`src/main.js`** é a entrada: carrega tudo, guarda o estado da moto em `s`, e cuida de pilotagem (`step`), câmera (`follow`), HUD e laço (`frame`). `frame` divide o quadro em vários `step` conforme a velocidade, para a moto não atravessar paredes.
- **`src/world.js`** (`buildWorld`) monta a cidade a partir de `data/map.json` e devolve a interface que o resto usa: `H(x,z)` altura do relevo, `floor` altura extra da calçada, `nearRoad`, `solid` colisão, `paved`, `wet`, `landmarks`, `lod`…
- **Módulos de regra e de desenho são separados.** `geo`, `grade`, `patio`, `lots`, `centro`, `sidewalk`, `avenue`, `traffic`, `air`, `slide`, `sun` e `weather` não importam Three.js e são testados direto no Node. Mantenha assim: regra nova vai neles, malha vai no módulo de desenho (ex.: `centro.js` tem o plano, `casario.js` desenha).

Coordenadas em metros: x = leste, z = sul, y = altura.

### Ordem de montagem do mundo

`buildWorld` altera `map` no próprio lugar, e cada passo depende do anterior: `gradeYard` → `clearMill`, `clearPosto`, `widenAvenue` → `gradeRoads` → `gradePraca` → `planCentro` → `alignLots` → `splitVinicola`. Só depois vêm relevo, ruas, prédios, calçadas e vegetação. Correções de relevo e de ruas entram aqui, não em `data/map.json`, que é gerado. Os testes de mapa repetem parte dessa sequência: se ela mudar, confira-os.

### Geometria

- Quase tudo é acumulado em `Batch` e unido em poucas malhas: `B` é a estrutura, `D` são os detalhes que somem de longe (`DETAIL`).
- A cor do vértice escolhe o material: a tabela em `world.js` liga cada cor a uma superfície de `surfaces.js`. As 16 superfícies possíveis já estão ocupadas.
- O piso é feito de camadas (`layers`, `OFF`) com `polygonOffset`. Faixas muito largas de `ribbon` abrem frestas onde o relevo dobra; use faixas estreitas sobrepostas.
- A aparência sorteada de cada prédio vem do campo `i`, gravado por `planCentro`. Mexer em `map.buildings` antes disso muda as cores da cidade inteira.

### Pontos da cidade

Cada lugar especial tem seu módulo (`cairu`, `posto`, `luna`, `vinicola`, `ortafrutti`, `templo`, `enoturismo`, `cantina`, `praca`, `estacao`, `rodoviaria`), com ferramentas comuns em `parts.js`. O nome vindo do mapa é reconhecido em `PLACES`, em `world.js`, e `building()` chama o construtor (estação e praça são chamadas direto em `buildWorld`). O construtor recebe `B`, `D`, `H` e as listas que precisa preencher:

- `solids`: contornos com colisão
- `roofs`: coberturas abertas `{ p, y }`; sem isso, chove embaixo
- `covers`: coberturas que escurecem o chão; não usar em cobertura alta e larga
- `heads`: lâmpadas, para a luz no chão à noite

### Luz e clima

`live.js` junta hora, sol (`sun.js`), clima (`weather.js`, Open-Meteo) e céu, e ajusta os outros sistemas em `apply()`. O quadro final passa por `volumetric.js` (MSAA, névoa, desfoque, foco, cor). A resolução cai sozinha quando o jogo fica lento e não volta a subir.

## Conferir no navegador

- Endereço: `?hora=18.5`, `?clima=chuva`, `?seco`, `?leve` (moto simplificada). Com a hora e o clima no endereço não é preciso esperar a transição.
- No console, `game` expõe o estado. Para capturas: `game.renderer.setAnimationLoop(null)`, depois `game.frame(dt)` e `game.shot([x,y,z], [x,y,z])` (posição e alvo da câmera).
- Ao medir desempenho, recarregue entre comparações e confira `game.renderer.getPixelRatio()`. O pior caso é noite com chuva.
- Ao mexer em relevo, velocidade ou `air.js`, rode `node tests/air.test.mjs`, que lista os maiores saltos.

## Cuidados

- As linhas são longas e densas: um `//` inserido no meio desliga o resto da linha, às vezes sem erro de sintaxe. Use `/* */`.
- `avenida-independencia-garibaldi/` tem capturas do Google Street View: não modelar a partir delas nem distribuí-las. Fotos públicas servem só de referência visual; nenhuma entra no jogo.
- Diferencie fato de dedução no arquivo e no README. Relato de quem mora na cidade vale mais que o OpenStreetMap e o SRTM (30 m), que erram em desníveis pequenos.
- Mantenha os créditos na tela (`index.html`) e as licenças em `assets/` e `vendor/`.
