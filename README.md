# PalcoLab

Editor de plano de palco para luz e som. Você escolhe o formato do palco, posiciona varas, refletores, caixas, microfones e backline em uma planta em escala, e o PalcoLab gera os documentos que quem monta precisa: mapa de luz, mapa de palco, patch DMX, input list, mixes de monitor e cálculo de cargas.

No ar em **https://palcolab.vercel.app**. Roda inteiro no navegador, funciona sem internet depois da primeira abertura e pode ser instalado como app no computador, tablet ou celular.

## O que faz

- **15 formatos de palco** paramétricos: italiano, semi-arena, arena, passarela, end stage, caixa preta, anfiteatro, ground support, cobertura, palco com passarela e B-stage, 360°, festival, corporativo, palco móvel e polígono livre. Cada um pode nascer com as varas e treliças padrão do formato.
- **Planta em metros**, com grade, encaixe, régua e zoom. Nada é guardado em pixels.
- **Biblioteca de equipamentos**: estrutura (varas, treliças, torres, praticáveis, painel de LED), iluminação convencional, LED, móveis, efeitos e controle, P.A., monitoração, captação, instrumentos e mesas.
- **Varas e treliças** com comprimento ajustável e carga máxima. Refletores e line arrays pendurados encaixam no eixo da vara e acompanham quando ela se move ou gira; o peso deles entra na carga da vara.
- **Ordem na planta**: varas e treliças ficam sempre acima do que está no chão, cada uma seguida do que está pendurado nela. Dentro de cada altura, cada item tem um nível (Frente, Subir, Descer, Trás) para decidir o que fica por cima.
- **Composições**: vários itens agrupados se selecionam, movem e giram juntos (um clique pega todos; `Alt` + clique pega só a peça).
- **Repetir em fileira ou arco**: repete um item ou um conjunto (músico, cadeira, estante) em fileiras retas ou em arcos em volta do regente, numerando os rótulos e agrupando o resultado.
- **Girar e alinhar**: alça de giro para um item ou para a seleção inteira, giro por botão ou `R`, alinhar e distribuir.
- **Orquestra**: instrumentos de orquestra (cordas, madeiras, metais, percussão sinfônica), cadeira de músico e pódio do regente.
- **Tamanho variável** para painel de LED, tela de projeção e praticáveis. O painel de LED calcula potência e peso pela área da face.
- **Luz**: canal, propósito, cor, gobo, modo, universo e endereço DMX por aparelho; auto-patch com virada de universo em 512 e detecção de sobreposição.
- **Som**: colocar um microfone ou DI na planta cria a linha na input list; monitores criam mixes. Planta e tabelas saem do mesmo dado.
- **Cargas**: potência total e corrente estimada, peso por vara com alerta ao passar do limite.
- **Planta de fundo**: importa imagem, SVG ou PDF e calibra a escala marcando dois pontos de distância conhecida.
- **Saídas**: rider em PDF (capa, mapa de luz, mapa de som, legenda, patch, input list, cargas), PNG, CSV do patch e da input list, e o projeto em JSON.
- **Modelos prontos**: teatro, banda de 4 peças, festival, corporativo e orquestra sinfônica (cerca de 70 músicos em arcos, naipes como composições, praticáveis, solista, P.A. e captação com Decca tree).

## Como usar

| Ação | Mouse e teclado | Toque |
|---|---|---|
| Mover a planta | Scroll, `Espaço` + arrastar, botão do meio ou direito arrastado, ou ferramenta Mão (`H`) | Um dedo no vazio |
| Zoom | `Ctrl` + scroll, `+` e `-` | Pinça |
| Enquadrar tudo | `F` ou `Ctrl+0` | Botão Enquadrar |
| Inserir item | Arrastar da biblioteca ou clicar | Tocar no item da biblioteca |
| Menu de opções | Botão direito no item ou no vazio | Segurar o dedo no item |
| Selecionar vários | `Shift` + clique, ou arrastar no vazio | Botão Vários |
| Pegar uma peça da composição | `Alt` + clique | Menu ou painel do item |
| Copiar / colar / duplicar / remover | `Ctrl+C` / `Ctrl+V` / `Ctrl+D` / `Delete` | Botões na barra de ferramentas ou menu |
| Girar | `R` (15° horário), `Shift+R` (anti-horário), alça de giro | Alça de giro ou menu |
| Frente / trás | `Ctrl+]` sobe, `Ctrl+[` desce; com `Shift`, frente ou trás de tudo | Menu ou painel do item |
| Desfazer / refazer | `Ctrl+Z` / `Ctrl+Shift+Z` | Botões no topo |
| Mover fino | Setas (`Shift` = 1 m) | — |
| Ferramentas | `V` selecionar, `H` mão, `E` borracha, `T` texto, `M` régua, `K` calibrar, `P` polígono | Barra de ferramentas |

Em telas com menos de 1024 px de largura, a biblioteca, as propriedades e as tabelas viram gavetas abertas pela barra inferior, e as ações de arquivo ficam em **Menu**.

### Instalar como app

Use **Instalar app** (na barra superior ou dentro de Menu). Quando o navegador não oferece a instalação direta, o botão mostra o passo a passo do aparelho. No iPhone e no iPad só o Safari instala; links abertos dentro de WhatsApp, Instagram e similares precisam ser abertos no navegador antes.

Depois de publicar uma versão nova, o app instalado baixa a atualização em segundo plano e passa a usá-la na abertura seguinte.

### Onde ficam os projetos

Os projetos são salvos automaticamente no próprio navegador (IndexedDB). Não há conta nem servidor, então **não existe sincronização entre aparelhos**: para levar um projeto de um aparelho a outro, use **Salvar JSON** e **Importar JSON**. Limpar os dados do navegador apaga os projetos; guarde o JSON do que for importante.

## Desenvolvimento

Requer Node.js 22 ou mais novo.

```sh
npm install
npm run dev       # servidor de desenvolvimento em http://localhost:5183
npm test          # testes do domínio (Vitest)
npm run lint      # checagem de tipos
npm run build     # checagem de tipos + build de produção em dist/
npm run preview   # serve o build, com o service worker ativo
```

O service worker só existe no build. Para testar instalação e uso offline, use `npm run build` seguido de `npm run preview`.

Em desenvolvimento, o estado do editor fica exposto em `window.__editor` para inspeção no console.

### Stack

Vite, React 19 e TypeScript; `react-konva` para a planta; Zustand com immer para estado e histórico; Zod para o schema do arquivo; Dexie para o IndexedDB; `pdf-lib` para gerar o rider e `pdfjs-dist` para importar plantas em PDF; `stagekit-icons` para os desenhos dos equipamentos; Tailwind 4; `vite-plugin-pwa`; Vitest.

### Estrutura

```
src/domain/     regras puras e testadas: schema, geometria, encaixe em vara, patch DMX, cargas, varas padrão,
                ordem de desenho, repetir em arco, alinhar
src/catalog/    equipamentos (items.ts) e formatos de palco (stages.ts)
src/templates/  projetos modelo
src/store/      estado do editor, histórico e gravação no IndexedDB
src/editor/     interface: planta, biblioteca, propriedades, tabelas, símbolos
src/export/     rider PDF, PNG, CSV, JSON e importação de planta de fundo
scripts/        geração dos ícones do PWA
public/         ícones
```

### Convenções do modelo

- Todas as medidas ficam em **metros**. A câmera converte para pixels só na hora de desenhar.
- A origem é o cruzamento da linha de centro com a boca de cena. X cresce para a direita da planta; **Y cresce em direção à plateia**, então o fundo do palco tem Y negativo. A interface mostra "Fundo" como −Y.
- Cada símbolo é desenhado por uma única função (`drawSymbol`), usada tanto na planta quanto nas miniaturas da biblioteca, na legenda e no PDF.
- O arquivo de projeto é versionado (`SCHEMA_VERSION` em `src/domain/schema.ts`) e validado na leitura.
- A ordem de desenho sai de `drawOrder` (`src/domain/order.ts`): chão primeiro, depois cada vara com seus pendurados; dentro de cada altura vale o nível `z`, depois a camada.

### Acrescentar equipamento ou palco

- **Equipamento**: nova entrada em `src/catalog/items.ts`. Medidas em metros; `icon` para usar um desenho do `stagekit-icons` (ícone novo exige publicar o pacote antes, senão o build da Vercel quebra); `hang: true` para o que pendura em vara; `audio: 'input'` ou `'mix'` para o que cria linha na input list ou mix de monitor; `resize` para tamanho variável.
- **Formato de palco**: novo template em `src/catalog/stages.ts`, com parâmetros e a função `build`. Se o formato tiver varas padrão, acrescente o caso em `src/domain/rig.ts`.

Os testes conferem que os ids do catálogo são únicos, que todo formato de palco gera varas padrão válidas e que os modelos prontos abrem sem avisos.

### Ícones do PWA

Os PNGs em `public/` são gerados a partir do mesmo desenho de `public/icon.svg`:

```sh
node scripts/make-icons.mjs
```

O script repete o desenho em código; ao mudar o SVG, mude o script junto.

## Publicação

O projeto na Vercel está ligado a este repositório: cada push em `master` publica em produção. Não há variáveis de ambiente nem backend.

## Limites conhecidos

- Sem sincronização entre aparelhos nem colaboração; a troca é por arquivo JSON.
- Potência e peso do catálogo são valores típicos, não de fabricante. Os 300 W/m² e 30 kg/m² do painel de LED são estimativa. Confira com o fornecedor antes de dimensionar elétrica e estrutura.
- O cálculo de cargas é apoio ao planejamento e não substitui projeto elétrico nem laudo estrutural.
- Só planta baixa: não há vista em corte nem 3D, e não há importação ou exportação de GDTF/MVR.
- Em toque, arrastar um item da biblioteca até a planta não funciona; tocar no item o insere no centro.
- O pacote principal passa de 1 MB; ainda não há divisão de código.
