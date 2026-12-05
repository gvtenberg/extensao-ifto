# Join arvoreDoProcesso and vigiarQuadros

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code, round v0.44.0 after `specs/feitas/ordens-bancarias-conclusao.md` (moved into the same round, review 05/12/2026); order in `specs/feitas/dividir-sicaf-sei.md`
- **Requested on:** 05/12/2026 · **Deadline or priority:** code cleanup (item 2 of the duplication review in `docs/melhorias-futuras.md`)
- **Planned version:** 0.44.0 (`rodada/v0.44.0`, see the order in `specs/feitas/dividir-sicaf-sei.md`); if that round was already merged, last +1

## 1. Goal (what for)

One way to get "the tree of this process" and one way to notice when the SEI reloads the tree or the document area. Today `arvoreDoProcesso` is in `sites/sei/lista-direcao.js` (asks to open) and `sites/sei/ordem-bancaria.js` (waits up to 20 s); `vigiarQuadros` is in `sites/sei/lista-assinaturas.js` (simple) and `sites/sei/ordem-bancaria.js` (also the inner frame, v0.43.2 fix).

## 2. Out of scope

- What each list does after the tree is read or a frame reloads.
- Other scripts that read `ifrArvore` directly (e.g. `lista-assinaturas.js` line ~127, `ordem-bancaria.js` ~404, ~662).

## 3. Decisions to confirm

None open.

- [x] D1 – Shape. Answer (05/12/2026): both, with options, in `sites/sei/sei-pedidos.js` (loaded before the three files, already has `arvoreAberta`).
- [x] D2 – The signature list also watches the inner frame of the right area (like the bank orders since v0.43.2). Answer: yes.
- [x] D3 – When. Answer: v0.44.0, with the other cleanups.
- [x] D4 – Manual test. Answer: none; automated only (`npm test`, `npm run conferir`, `npm run testar-navegador`).

## 4. Decided rules

- `seiPedidos.arvoreDoProcesso(processo)`: **returns at once** (no Promise) the open tree if its number is `processo`, else `null` (the director's list calls it without `await`, `lista-direcao.js:161,166`). `seiPedidos.esperarArvore(processo, { esperar, continua })`: async, tries every 500 ms until `esperar` ms or `continua()` is false.
- Director's list: keeps its question "Para isso, o processo … precisa estar aberto. Abrir agora? …" and opens with `sei.pesquisaRapida` (its own form code is removed).
- Bank orders: `await esperarArvore(processo, { esperar: 20000, continua })`.
- `seiPedidos.vigiarQuadros(aoCarregar, { signal })`: the bank-order version (WeakSet, `ifrArvore`, `ifrVisualizacao`, `ifrConteudoVisualizacao` and the `ifrVisualizacao` inside it); calls `aoCarregar({ id, visualizacao })` on each `load`.
- Signature list: its callback keeps the 300 ms wait, `conferirPendente()` on every frame and `conferirIntervalo(false)` only for `ifrArvore`; now also on the inner frame (D2). The `dataset.extensaoIftoVigiado` mark goes away (WeakSet instead).
- Console (through `comum/registro.js`): `Extensão IFTO: …` when a frame is watched and when a process did not open in time.

- Review 05/12/2026 (Opus): director's list: ask "Abrir agora?" only when the page has the SEI search box (as today); check it before asking, then `sei.pesquisaRapida`.

## 5. What changes

- Sites and pages: SEI main page (signature list, director's list, bank orders): same behaviour; the signature list notices one more kind of reload (D2).
- Data read or written: none.
- Extension screens: none.
- Likely code files: `sites/sei/sei-pedidos.js`, `sites/sei/lista-direcao.js`, `sites/sei/lista-assinaturas.js`, `sites/sei/ordem-bancaria.js`; browser tests in `testes/navegador/` (fake SEI with the frames).

## 6. Stages

- [ ] Stage 1 – `arvoreDoProcesso` and `vigiarQuadros` in `sei-pedidos.js`; switch the three files; browser tests: tree of the open process / of another process / waiting until it opens; a reload of each frame (inner one too) calls the callback once. Test: `npm test`, `npm run conferir`, `npm run testar-navegador` (existing signature-list and bank-order tests pass).

## 7. Manual tests

None (D4).
