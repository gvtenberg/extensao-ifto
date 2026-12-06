# Split comum/instrumento-cobranca.js

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code, after `specs/ic-valor-bruto.md` (same file, invoice reading) and after round v0.43.3 (`juntar-ajudas` and `limpar-api-comum` change this file; `conferir-listas-carregamento` protects the new lists)
- **Requested on:** 05/12/2026 (idea of 04/12/2026 in `docs/ideias.md`) · **Deadline or priority:** code cleanup
- **Planned version:** own round, next free middle number at stage 1 (`git fetch origin` + master's `manifest.json`, and the versions other specs reserve); then last +1 per stage

## 1. Goal (what for)

`comum/instrumento-cobranca.js` (870 lines, 05/12/2026) becomes 3 smaller files, **only moving code** (same behaviour), so each part of the Instrumento de Cobrança rules is easy to find and change. Nothing changes for the people who use the extension.

## 2. Out of scope

- Changing any rule or text; renaming functions.
- `sites/contratos/*` and `fundo/*` code (only their load lists change).
- `comum/sicaf.js` (another spec, after round v0.44.0).

## 3. Decisions to confirm

None open.

- [x] D1 – Pieces. Answer (05/12/2026): 3 files: `comum/ic-contratos.js` (process ↔ contract, pending CNPJ/empenho, list search, IC already on the site and its PDF, checks before the form; ~330 lines), `comum/ic-nota.js` (invoice reading, ~235), `comum/ic-preencher.js` (package, form plan, items, decentralized unit; ~300).
- [x] D2 – Facade. Answer: `comum/instrumento-cobranca.js` stays small and joins the 3 into the same `ExtensaoIFTO.instrumentoCobranca`; no page, background or test call changes.
- [x] D3 – Order. Answer: after `specs/ic-valor-bruto.md` (the split carries the new reading along).
- [x] D4 – Manual test. Answer: none; automated only (`npm test`, `npm run conferir`, `npm run testar-navegador`).

## 4. Decided rules

- Each piece: same wrapper as other `comum/` files; `ExtensaoIFTO.icContratos` / `icNota` / `icPreencher` in the browser, `module.exports` in Node.
- Load order: `ic-contratos` → `ic-nota` → `ic-preencher` → `instrumento-cobranca`. A piece uses only pieces before it (read at call time, like `formatacao-agu.js` reads `sei`); if a function is needed by an earlier piece, it moves to that piece (list it in the chat).
- Facade: `Object.assign({}, icContratos, icNota, icPreencher)` exported as today (`require` in Node); a name present in two pieces = test failure.
- The 3 new files go into every list that loads `comum/instrumento-cobranca.js` (`manifest.json` groups, `fundo/fundo.js`, `fundo/busca-ic.js`, `fundo/preencher-ic.js`, browser tests), before the facade; `testes/listas-carregamento.test.js` confirms it.
- Comments and `// vX.Y.Z` notes move with their code; the top comment of each file says what it holds.

- Review 05/12/2026 (Opus): load lists also: the extension pages `configuracoes/index.html` and `janela/index.html` (they load `comum/` files with `<script src>`) (they load this file today).

## 5. What changes

- Sites and pages: none for the user (SEI, Contratos.gov.br, background: same behaviour).
- Data read or written: none.
- Extension screens: none.
- Likely code files: new `comum/ic-contratos.js`, `comum/ic-nota.js`, `comum/ic-preencher.js`; `comum/instrumento-cobranca.js`; `manifest.json`; `fundo/fundo.js`, `fundo/busca-ic.js`, `fundo/preencher-ic.js`; `docs/arquitetura/` (file map).

## 6. Stages

- [x] Stage 1 (v0.50.0, 05/12/2026; `ic-contratos.js` already holds `simples`, `semZeros`, `centavos` because `ic-nota.js` needs them) – Facade + `comum/ic-nota.js` (the invoice reading); load lists. Test: `npm test` (all `instrumento-cobranca` tests pass unchanged), `npm run conferir`, `npm run testar-navegador`.
- [x] Stage 2 (v0.50.1, done with stage 3) – `comum/ic-preencher.js`. Test: same commands.
- [x] Stage 3 (v0.50.1) – `comum/ic-contratos.js`; `instrumento-cobranca.js` keeps only the facade (~20 lines); file map in `docs/arquitetura/`. Test: same commands; `wc -l comum/ic-*.js` all under ~400.

## 7. Manual tests

None (D4).
