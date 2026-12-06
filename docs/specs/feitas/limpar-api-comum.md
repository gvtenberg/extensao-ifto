# Remove unused names from the api of comum/ files

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.43.3, 05/12/2026)
- **Requested on:** 05/12/2026 · **Deadline or priority:** code cleanup (item 3 of the duplication review in `docs/melhorias-futuras.md`)
- **Planned version:** 0.43.3 (`rodada/v0.43.3`); if that round was already merged, last +1

## 1. Goal (what for)

Each `comum/` file's `api` lists only what other files use, so it is clear what is shared and dead code does not pile up. Scan of 05/12/2026: 34 names in 21 files are used by no other file; 3 of them are dead code. A check in `npm run conferir` keeps it that way.

## 2. Out of scope

- The ~60 names used only by tests (internal helpers tested one by one): they stay in the `api`.
- `sites/` and `fundo/` files (no `api` list there).

## 3. Decisions to confirm

None open.

- [x] D1 – Scope. Answer (05/12/2026): the names used by no other file leave the `api`; the 3 dead ones (`ENDERECO_ANDAMENTO` in `atualizacao.js`, `dataPorExtenso` in `data-documento.js`, `ENDERECO_MINUTAS` in `instrumento-cobranca.js`) are deleted with their code; names used only by tests stay.
- [x] D2 – Check. Answer: yes, `scripts/conferir-api.js` run by `npm run conferir`.
- [x] D3 – When. Answer: v0.43.3, last (the two other cleanups of the round also change these lists; the scan is redone before deleting).
- [x] D4 – Manual test. Answer: none; automated only (`npm test`, `npm run conferir`, `npm run testar-navegador`).

## 4. Decided rules

- "Used" = the name appears as a whole word in any other `.js` or `.html` file of the extension or of `testes/` (not `node_modules`, `web-ext-artifacts`, `ferramentas-de-teste`). A name that is only a local variable elsewhere counts as used (safe side: nothing is removed by mistake).
- A name leaves the `api` only; its code stays when the file itself uses it. Deleted only when nothing uses it (D1's 3, plus any new one found by the new scan).
- `scripts/conferir-api.js`: reads `const api = { … }` of each `comum/*.js`, prints `arquivo: nome` for each unused name and exits with an error; `"conferir": "node scripts/conferir-api.js && web-ext lint …"` in `package.json`. Base: the scan script of 05/12/2026 (planning session).

- Review 05/12/2026 (Opus): keep the pass-through names promised by `specs/feitas/juntar-ajudas.md` D1 (`sei.esperar`, `sei.escapar`, `sei.doisDigitos`) while any file uses them; the scan counts the extension pages `configuracoes/index.html` and `janela/index.html` (they load `comum/` files with `<script src>`) and `configuracoes/index.js` as users.

## 5. What changes

- Sites and pages: none for the user.
- Data read or written: none.
- Extension screens: none.
- Likely code files: the 21 `comum/` files of the scan (`atualizacao`, `conferir-documento`, `data-documento`, `documento-externo`, `documentos-pagamento`, `espacamento-documento`, `folha-encaminhamento`, `formatacao-agu`, `instrumento-cobranca`, `lista-assinaturas`, `numeracao-digitada`, `ordem-bancaria`, `salvamento-automatico`, `sicaf`, `tcu`, `todos-os-estilos`…); new `scripts/conferir-api.js`; `package.json`; `docs/comandos.md` (the new check).

## 6. Stages

- [x] Stage 1 – Write `scripts/conferir-api.js`, run it (list in the chat), remove the names and the dead code, add it to `npm run conferir`, note it in `docs/comandos.md`. Test: `npm test`, `npm run conferir` (passes, and fails if a test name is added back by hand), `npm run testar-navegador`.

- Done 05/12/2026: 37 names left the `api` (the 34 of the plan plus `UNIDADE_DA_FUNCAO`, `UNIDADE_CCL`, `UNIDADE_CEF` of `comum/sei.js`, unused outside it after `juntar-funcao-ligada`); dead code deleted: `ENDERECO_ANDAMENTO`, `dataPorExtenso`, `ENDERECO_MINUTAS`.

## 7. Manual tests

None (D4).
