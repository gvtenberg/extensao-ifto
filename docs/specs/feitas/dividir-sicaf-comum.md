# Split comum/sicaf.js

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.50.1 / v0.51.0)
- **Requested on:** 05/12/2026 (idea of 04/12/2026 in `docs/ideias.md`) · **Deadline or priority:** code cleanup
- **Planned version:** own round, next free middle number at stage 1 (`git fetch origin` + master's `manifest.json`, and the versions other specs reserve); then last +1 per stage

## 1. Goal (what for)

`comum/sicaf.js` (1,138 lines, 05/12/2026) becomes 4 smaller files, **only moving code** (same behaviour), so each part of the SICAF/payment rules is easy to find and change. Nothing changes for the people who use the extension.

## 2. Out of scope

- Changing any rule or text; renaming functions.
- `sites/sei/sicaf.js` (`specs/feitas/dividir-sicaf-sei.md`) and other `sites/`/`fundo/` code (only load lists change).

## 3. Decisions to confirm

None open.

- [x] D1 – Pieces. Answer (05/12/2026): 4 files: `comum/sicaf-cnpj.js` (start, CNPJ, documents of the selected CNPJ; ~285 lines), `comum/sicaf-arvore.js` (process tree and process situation; ~130), `comum/sicaf-ateste.js` (ateste and invoice × ateste; ~295), `comum/sicaf-inclusao.js` (SICAF on Compras.gov.br and inclusion in the SEI; ~365). Sizes before the earlier cleanups; re-measure at stage 1.
- [x] D2 – Facade. Answer: `comum/sicaf.js` stays small and joins the 4 into the same `ExtensaoIFTO.sicaf`; no page, background or test call changes.
- [x] D3 – When. Answer: after every other spec that changes this file (status line above).
- [x] D4 – Manual test. Answer: none; automated only (`npm test`, `npm run conferir`, `npm run testar-navegador`).

## 4. Decided rules

- Same pattern as `specs/dividir-instrumento-cobranca.md`: each piece has the usual `comum/` wrapper (`ExtensaoIFTO.regrasSicafCnpj` / `regrasSicafArvore` / `regrasSicafAteste` / `regrasSicafInclusao` in the browser; `sicafCnpj`/`sicafInclusao` are taken by `specs/feitas/dividir-sicaf-sei.md` on the same page, `module.exports` in Node).
- Load order: `sicaf-cnpj` → `sicaf-arvore` → `sicaf-ateste` → `sicaf-inclusao` → `sicaf`. Shared basics (`normalizar`, `mesmoNumero`, constants) go in `sicaf-cnpj.js`. A piece uses only pieces before it, read at call time; a function needed earlier moves to the earlier piece (list it in the chat).
- Facade: `Object.assign({}, …the 4…)` exported as today; a name in two pieces = test failure.
- The 4 new files go before the facade in every list that loads `comum/sicaf.js` (`manifest.json` groups, `fundo/fundo.js`, `fundo/busca-sicaf.js`, `fundo/busca-ic.js`, browser tests); `testes/listas-carregamento.test.js` confirms it.
- Comments and `// vX.Y.Z` notes move with their code; the top comment of each file says what it holds.

- Review 05/12/2026 (Opus): load lists also: the extension pages `configuracoes/index.html` and `janela/index.html` (they load `comum/` files with `<script src>`) (they load this file today).

## 5. What changes

- Sites and pages: none for the user (SEI, SICAF, Simples Nacional, Contratos.gov.br, background: same behaviour).
- Data read or written: none.
- Extension screens: none.
- Likely code files: new `comum/sicaf-cnpj.js`, `comum/sicaf-arvore.js`, `comum/sicaf-ateste.js`, `comum/sicaf-inclusao.js`; `comum/sicaf.js`; `manifest.json`; `fundo/fundo.js`, `fundo/busca-sicaf.js`, `fundo/busca-ic.js`; `docs/arquitetura/` (file map).

## 6. Stages

- [x] Stage 1 (v0.51.0, stages 1–3 done together) – Facade + `comum/sicaf-cnpj.js`; load lists. Test: `npm test` (all `sicaf`, `simples-nacional`, `instrumento-cobranca` tests pass unchanged), `npm run conferir`, `npm run testar-navegador`.
- [x] Stage 2 (v0.51.0) – `comum/sicaf-arvore.js` and `comum/sicaf-ateste.js`. Test: same commands.
- [x] Stage 3 (v0.51.0) – `comum/sicaf-inclusao.js`; `sicaf.js` keeps only the facade (~20 lines); file map in `docs/arquitetura/`. Test: same commands; `wc -l comum/sicaf-*.js` all under ~400.

## 7. Manual tests

None (D4).

## 8. Done (v0.51.0, 06/12/2026, decided alone while the user was away)

5 files, not 4, and a different order: `sicaf-cnpj` → `sicaf-ateste` → `sicaf-arvore` → `sicaf-inclusao` → `sicaf-selecao`. Why: the tree and the situation use the ateste reading (not the other way round), and the "documents of the selected CNPJ" block (~175 lines) uses the inclusion rules, so it became its own last file. Moved to earlier pieces: `semZerosIc` (cnpj); `SEM_NOME`, `numeroDoAnexo`, `vazioComNome`, `anexoSemNumero` and helpers (arvore). Names used across parts are also exported by their part, so the facade has more names than before (`CNPJ_CAMPUS_PALMAS`…). Largest file: 397 lines.
