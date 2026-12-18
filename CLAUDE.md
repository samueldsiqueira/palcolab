# PalcoLab

Editor de plano de palco para luz e som. Visão geral, uso, stack e estrutura de pastas estão no `README.md`; leia antes de mexer. Este arquivo guarda só o que não é óbvio pelo código.

## Antes de editar

- Pode haver outra sessão trabalhando neste repositório. Rode `git fetch` e `git status` antes de começar e de novo antes de commitar.
- A branch é `master` (não existe `main`).
- **Push em `master` publica em produção** (https://palcolab.vercel.app). Só faça push quando o usuário pedir.

## Verificação

```sh
npm test        # Vitest, só src/domain
npm run lint    # tsc --noEmit
npm run build   # tipos + build; gera o service worker
```

Mudança visível na tela se confere no navegador, não só nos testes. `npm run dev` sobe em http://localhost:5183. Em desenvolvimento o estado fica em `window.__editor` (store do Zustand); use-o em vez de importar o módulo pelo console, que cria outra instância. Depois de edições com HMR o app carrega `src/store/editor.ts?t=…`; se precisar de uma função exportada do store, importe pela URL exata que `performance.getEntriesByType('resource')` mostra.

O service worker só existe no build. Para testar PWA e offline: `npm run build` e `npm run preview`.

## Convenções que quebram fácil

- Tudo em metros. Nada de pixel no modelo nem no arquivo de projeto.
- Y cresce em direção à plateia; fundo do palco é Y negativo. A interface mostra "Fundo" como −Y.
- `commit(fn)` grava histórico; durante arraste use `checkpoint()` uma vez e depois `apply(fn)`, senão cada movimento vira um passo de desfazer.
- Tamanho de objeto na planta vem de `sizeOf(o)`; potência e peso de `powerOf(o)` e `weightOf(o)`. Não leia `item.w`, `item.powerW` direto: há itens de tamanho variável e carga por área.
- Símbolos são desenhados por `drawSymbol`, usado na planta, na biblioteca, na legenda e no PDF. Mudou símbolo, confira os quatro.
- Campo novo no objeto: acrescente no schema Zod, em `cloneObject` (`src/store/editor.ts`, usado por colar e repetir) e, se afetar o arquivo salvo, pense em `SCHEMA_VERSION`.
- Ordem de desenho: só por `drawOrder` (`src/domain/order.ts`). Vara e pendurados ficam sempre acima do chão; não reordene `project.objects` para mudar o empilhamento, mude `z`.
- Composição é `groupId`; clique pega o grupo inteiro (`withGroups`). Operações em lote partem da seleção já expandida.
- Toque e mouse têm caminhos separados em `Canvas.tsx`. Navegadores disparam eventos de mouse simulados depois de um toque; `afterTouch()` existe para ignorá-los.
- Menu de contexto (`ContextMenu.tsx`): abre no `mouseup` do botão direito sem arrasto (arrastado move a planta) e no toque longo. No Windows o `contextmenu` chega depois do `mouseup`; o menu ignora esse primeiro evento. No toque, o clique gerado ao soltar o dedo não aciona opção.
- Ícone novo do `stagekit-icons` só entra depois de publicado no npm (o usuário faz `npm login` e confirma o publish); antes disso o build da Vercel quebra.
- Layout: três colunas a partir de 1024 px; abaixo disso, gavetas. Mudança de interface se confere nos dois.

## Limites assumidos

Valores de potência e peso do catálogo são típicos, não de fabricante. Não apresente o cálculo de cargas como dimensionamento elétrico ou estrutural.
