# Join the small helpers left from v0.43.2 (esperar, acharEditor, semAcento…)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code, after `specs/juntar-texto-do-html.md` (which creates `comum/ajudas.js`) and before `specs/limpar-api-comum.md`
- **Requested on:** 05/12/2026 · **Deadline or priority:** code cleanup (item 4 of the duplication review in `docs/melhorias-futuras.md`)
- **Planned version:** 0.43.3 (`rodada/v0.43.3`); if that round was already merged, last +1

## 1. Goal (what for)

The small helpers copied in files that run where `comum/sei.js` is not loaded (SEI editor page in world MAIN, Contratos.gov.br, Compras IFTO site) live once, in `comum/ajudas.js`. Nothing changes for the people who use the extension.

## 2. Out of scope

- `esperar` versions that stop when the person closes the window (`sites/compras/aviso.js`, `sites/contratos/ic-pagina.js`) and `soDigitos` of `sites/contratos/busca-ic.js` (also drops leading zeros): different jobs, they stay.
- `escapar` of `comum/espacamento-documento.js` (escapes a CSS name, another job).

## 3. Decisions to confirm

None open.

- [x] D1 – Shape. Answer (05/12/2026): small file `comum/ajudas.js`, no dependencies, loaded before its users everywhere; `comum/sei.js` passes them on (`sei.esperar`, `sei.escapar`, `sei.doisDigitos` keep working).
- [x] D2 – One file. Answer: the HTML-to-text functions of `specs/juntar-texto-do-html.md` go into the same `comum/ajudas.js` (that spec was updated).
- [x] D3 – `semAcento`. Answer: only removes accents; each place keeps the rest (upper/lower case, spaces) on the same line; no result changes.
- [x] D4 – When. Answer: v0.43.3, after the HTML-to-text stages.
- [x] D5 – Manual test. Answer: none; automated only (`npm test`, `npm run conferir`, `npm run testar-navegador`).

## 4. Decided rules

- `comum/ajudas.js` (`ExtensaoIFTO.ajudas` / `module.exports`): `esperar(ms)`, `escapar(texto)` (empty for `null`/`undefined`), `soDigitos(texto)`, `doisDigitos(n)`, `semAcento(texto)` (NFD, drops marks U+0300–U+036F; nothing else), `acharEditor(pronto, limite = 30000)` (waits every 300 ms for `infraEditor.editor` with `model`, then `pronto(editor)`; `null` after the limit; browser only).
- `acharEditor` callers pass their own check: `editor-numeracao` (`editing`), `editor-salvamento` (`getFullData`), `editor-tabelas` (`editing` + `plugins`).
- Copies replaced: `esperar` in `sites/sei/editor-{salvamento,espacamento,preencher,minuta,numeracao,tabelas}.js`, `sites/contratos/quadro-contratos.js`, `sites/contratos/instrumento-cobranca-preencher.js` and `comum/sei.js`; `escapar` in `comum/compras-ifto.js`, `comum/folha-encaminhamento.js`, `comum/sei.js`; `soDigitos` in `comum/conferir-documento.js`, `comum/sicaf.js`; `dois`/`doisDigitos` in `comum/configuracoes.js`, `comum/instrumento-cobranca.js` (2), `comum/sei.js`; the accent removal in `comum/folha-encaminhamento.js`, `documento-externo.js`, `compras-ifto.js`, `lista-direcao.js`, `instrumento-cobranca.js`, `formatacao-agu.js`, `ordem-bancaria.js`, `lista-assinaturas.js`, `sicaf.js`.
- Load lists: every `world: 'MAIN'` list in `fundo/editor.js` (and the scripts that load `editor-preencher`/`editor-minuta`), the Contratos.gov.br groups of `manifest.json`, `fundo/fundo.js` (`importScripts`), and those already added by the HTML-to-text spec. Check each with `grep`; a missing one = a broken page.

## 5. What changes

- Sites and pages: none for the user (SEI, editor, Contratos.gov.br, Compras IFTO: same behaviour).
- Data read or written: none.
- Extension screens: none.
- Likely code files: `comum/ajudas.js`, `testes/ajudas.test.js`, `comum/sei.js`, the files in section 4, `manifest.json`, `fundo/editor.js`, `fundo/fundo.js`.

## 6. Stages

- [ ] Stage 1 – Add the helpers to `comum/ajudas.js` with tests (one per helper; `semAcento` with the inputs of today's tests of each caller); `comum/sei.js` passes them on; switch the `comum/` copies. Test: `npm test`, `npm run conferir`.
- [ ] Stage 2 – Switch the editor (world MAIN) and Contratos.gov.br copies, including `acharEditor`, and their load lists. Test: `npm test`, `npm run conferir`, `npm run testar-navegador` (editor and IC tests); `grep -rn "new Promise(resolve => setTimeout" sites comum` finds only `ajudas.js`.

## 7. Manual tests

None (D5).
