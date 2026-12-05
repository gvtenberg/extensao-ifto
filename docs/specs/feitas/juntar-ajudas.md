# Join the small helpers left from v0.43.2 (esperar, acharEditor, semAcento…)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.43.3, 05/12/2026)
- **Requested on:** 05/12/2026 · **Deadline or priority:** code cleanup (item 4 of the duplication review in `docs/melhorias-futuras.md`)
- **Planned version:** 0.43.3 (`rodada/v0.43.3`); if that round was already merged, last +1

## 1. Goal (what for)

The small helpers copied in files that run where `comum/sei.js` is not loaded (SEI editor page in world MAIN, Contratos.gov.br, Compras IFTO site) live once, in `comum/ajudas.js`. Nothing changes for the people who use the extension.

## 2. Out of scope

- `esperar` versions that stop when the person closes the window (`sites/compras/aviso.js`, `sites/contratos/ic-pagina.js`) and `soDigitos` of `sites/contratos/busca-ic.js` (also drops leading zeros): different jobs, they stay.
- `escapar` of `comum/espacamento-documento.js` (escapes a CSS name, another job).

- `sites/sei/editor-minuta.js` and `editor-preencher.js`: sent by the background as `func:` and must be whole, using nothing from outside (`editor-minuta.js:3-5`); their `esperar` copies stay (review 05/12/2026).

## 3. Decisions to confirm

None open.

- [x] D1 – Shape. Answer (05/12/2026): small file `comum/ajudas.js`, no dependencies, loaded before its users everywhere; `comum/sei.js` passes them on (`sei.esperar`, `sei.escapar`, `sei.doisDigitos` keep working).
- [x] D2 – One file. Answer: the HTML-to-text functions of `specs/feitas/juntar-texto-do-html.md` go into the same `comum/ajudas.js` (that spec was updated).
- [x] D3 – `semAcento`. Answer: only removes accents; each place keeps the rest (upper/lower case, spaces) on the same line; no result changes.
- [x] D4 – When. Answer: v0.43.3, after the HTML-to-text stages.
- [x] D5 – Manual test. Answer: none; automated only (`npm test`, `npm run conferir`, `npm run testar-navegador`).

## 4. Decided rules

- `comum/ajudas.js` (`ExtensaoIFTO.ajudas` / `module.exports`): `esperar(ms)`, `escapar(texto)` (empty for `null`/`undefined`), `soDigitos(texto)`, `doisDigitos(n)`, `semAcento(texto)` (NFD, drops marks U+0300–U+036F; nothing else), `acharEditor(pronto, limite = 30000)` (waits every 300 ms for `infraEditor.editor` with `model`, then `pronto(editor)`; `null` after the limit; browser only).
- `acharEditor` callers pass their own check: `editor-numeracao` (`editing`), `editor-salvamento` (`getFullData`), `editor-tabelas` (`editing` + `plugins`).
- Copies replaced: `esperar` in `sites/sei/editor-{salvamento,espacamento,preencher,minuta,numeracao,tabelas}.js`, `sites/contratos/quadro-contratos.js`, `sites/contratos/instrumento-cobranca-preencher.js` and `comum/sei.js`; `escapar` in `comum/compras-ifto.js`, `comum/folha-encaminhamento.js`, `comum/sei.js`; `soDigitos` in `comum/conferir-documento.js`, `comum/sicaf.js`; `dois`/`doisDigitos` in `comum/configuracoes.js`, `comum/instrumento-cobranca.js` (2), `comum/sei.js`; the accent removal in `comum/folha-encaminhamento.js`, `documento-externo.js`, `compras-ifto.js`, `lista-direcao.js`, `instrumento-cobranca.js`, `formatacao-agu.js`, `ordem-bancaria.js`, `lista-assinaturas.js`, `sicaf.js`.
- Load lists: every `world: 'MAIN'` list in `fundo/editor.js` (and the scripts that load `editor-preencher`/`editor-minuta`), the Contratos.gov.br groups of `manifest.json`, `fundo/fundo.js` (`importScripts`), and those already added by the HTML-to-text spec. Check each with `grep`; a missing one = a broken page.

- Review 05/12/2026 (Opus): remove `editor-preencher` and `editor-minuta` from the `esperar` list in the rules above (they stay, see Out of scope).
- Review 05/12/2026 (Opus): `soDigitos` users to switch too: `comum/instrumento-cobranca.js:4` (from conferir-documento) and `comum/simples-nacional.js:6` (from sicaf).
- Review 05/12/2026 (Opus): `escapar(null)` gives '' (today `sei.escapar` gives 'null'): one test documents it.
- Review 05/12/2026 (Opus): load lists also: the `manifest.json` groups that load `comum/sei.js` without other `comum/` files, `fundo/impressao.js` (configuracoes.js), and the extension pages `configuracoes/index.html` and `janela/index.html` (they load `comum/` files with `<script src>`).
- Review 05/12/2026 (Opus): `sei.esperar`, `sei.escapar`, `sei.doisDigitos` stay as pass-through (D1); `limpar-api-comum` must not remove them while any file uses them (e.g. `sites/sicaf/consulta.js`).

## 5. What changes

- Sites and pages: none for the user (SEI, editor, Contratos.gov.br, Compras IFTO: same behaviour).
- Data read or written: none.
- Extension screens: none.
- Likely code files: `comum/ajudas.js`, `testes/ajudas.test.js`, `comum/sei.js`, the files in section 4, `manifest.json`, `fundo/editor.js`, `fundo/fundo.js`.

## 6. Stages

- [x] Stage 1 – Add the helpers to `comum/ajudas.js` with tests (one per helper; `semAcento` with the inputs of today's tests of each caller); `comum/sei.js` passes them on; switch the `comum/` copies. Test: `npm test`, `npm run conferir`, `npm run testar-navegador`.
- [x] Stage 2 – Switch the editor (world MAIN) and Contratos.gov.br copies, including `acharEditor`, and their load lists. Test: `npm test`, `npm run conferir`, `npm run testar-navegador` (editor and IC tests); `grep -rn "const esperar =" sites comum` finds only `ajudas.js`, `editor-minuta.js`, `editor-preencher.js` and the stop-aware copies of Out of scope.

- Done 05/12/2026: `comum/ajudas.js` is loaded first in every list that needs it; in `fundo/editor.js` it is also unshifted together with `editor-numeracao.js`. `semAcento` uses `String(texto || '')` like every old copy. `documento-externo.semAcento` (lower case, "_", spaces) stays as its own wrapper.

## 7. Manual tests

None (D5).
