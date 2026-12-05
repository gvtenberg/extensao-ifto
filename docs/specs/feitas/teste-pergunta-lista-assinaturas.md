# Browser test: "Assinar mesmo assim?" in the signature list

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** complete. T40 and both T139 cases passed three consecutive focused Chromium runs. All 14 cases in the file passed after fixing the full-page reload wait in T39/T41.
- **Requested on:** 05/12/2026 · **Deadline or priority:** low
- **Planned version:** none (tests only: `testes/` gets no version)

## 1. Goal (what for)

The "Assinar mesmo assim?" question appears in four places; the tree, the signature block and the editor already have browser tests, the signature list does not. A browser test (named T139) covers it, so a change that breaks the question in the list is caught by `npm run testar-navegador`.

## 2. Out of scope

- "Assinar e próximo" signing the accepted document without asking again (the manual T139 covers it).
- Any change to the extension code.

## 3. Decisions to confirm

None open.

## 4. Decided rules

- D1 (user, 05/12/2026): the test checks: the question appears listing only the divergent document; Esc, × and "Não, corrigir antes" only close, nothing accepted; "Assinar mesmo assim" saves the document as accepted today (`assinarAceitos`).
- D2 (user, 05/12/2026): the manual T139 (Crítico) stays in `TESTES-PENDENTES.md`; the browser test does not replace it.
- D3 (user, 05/12/2026): the test goes in `testes/navegador/sei-listas-1.navegador.js`, next to T39/T40 (reuses `colar`, `abrirComLista`, `pegarPesquisa`, `listaGuardada`/`guardarLista`).

## 5. What changes

- Code under test: `conferirProcessosDoIntervalo` in `sites/sei/lista-assinaturas.js` (runs when an interval item becomes one item per document; reads each document with `seiPedidos.pedir(doc.link)` and asks through `janelaAssinar.perguntar`).
- Test file only: `testes/navegador/sei-listas-1.navegador.js` (+ `lerSalvo`, `respostaHtml` from `ajudantes.js`).
- Facts found while planning (05/12/2026):
  - Saved tree `paginas-sei/Despacho-3392797-arvore.html`, process 23236.023277/2026-90; interval `23236.023277/2026-90 - 3391581-3392797` (as in T39) gives documents 3391581 (`id_documento=3669883`) and 3392797 (`id_documento=3671153`).
  - `doc.link` = `controlador.php?acao=documento_visualizar&...&id_documento=<id>` (from `Nos[n].src` in the tree). Answer the 3671153 request with `paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm` (wrong process in the text: always divergent, independent of today's date, like T136).
  - Question text for one document: "Este documento da lista tem possíveis divergências. Assinar mesmo assim?"; shadow root `[data-extensao-ifto="janela-assinar"]`; helpers `pergunta`/`clicarNaPergunta` exist in `sei-listas-2` (copy the small helper).
  - The interval is expanded only once; to ask again, clear the list (`guardarLista(r, null)`), reload, paste again, reload (the SEI "opens" the process).
  - A first draft (scratchpad, not kept) hit a Playwright `TimeoutError` after ~35 s: find which step waits (probably `colar` waiting for the "Lista de assinaturas" button after clearing the list, or the question never showing because the route did not match). Look at `comConsola` lines first.

## 6. Stages

- [x] Stage 1 – Write the T139 browser test in `sei-listas-1` (Esc, ×, "Não, corrigir antes", "Assinar mesmo assim"), run it alone 3 times and with its file, then `npm test`; add it to `mapa-testes.json` only if the map needs a change (T139 is already stage 5). Commit "test: teste no navegador do T139 (pergunta da lista de assinaturas)".

## 7. Manual tests

No new manual test (T139 stays as it is).
