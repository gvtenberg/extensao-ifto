# Split sites/sei/sicaf.js

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (05/12/2026, v0.44.0; `sicaf.js` 310 lines; T484)
- **Requested on:** 05/12/2026 · **Deadline or priority:** code cleanup, no deadline
- **Planned version:** 0.44.0 (own round `rodada/v0.44.0`, started after round v0.43.3 is merged). Order in round v0.44.0 (05/12/2026, user): 1) `dividir-sicaf-sei`; 2) `mensagens-console` stage 1 (`comum/registro.js`); 3) `juntar-pedir-ao-fundo`; 4) `ordens-bancarias-conclusao` (moved into this round by the review); 5) `juntar-arvore-e-quadros`; then round v0.45.0 (user, 05/12/2026): `mensagens-console` stages 2–5, after v0.44.0 is merged. Start only after round v0.43.3 is merged (it also changes `sites/sei/sicaf.js` and `caixa-editor.js`).

## 1. Goal (what for)

`sites/sei/sicaf.js` has 1602 lines in one closure: hard to read and to change safely. Split it into smaller files, **only moving code** (same behaviour). The person sees no difference; the SICAF, Simples, TCU, notes, inclusion and IC flows work as before.

## 2. Out of scope

- Any change of behaviour, text or rule (bugs found go to `docs/ideias.md`, not fixed here).
- `comum/sicaf.js` (1140 lines) and `comum/instrumento-cobranca.js` (860): another spec later.
- Other cleanups listed in "Status" of `docs/melhorias-futuras.md` (`funcaoLigada`, `pedirAoFundo` copies…). `pedirAoFundo`: `specs/feitas/juntar-pedir-ao-fundo.md`, same round, after this spec's stages.

## 3. Decisions to confirm

None open.

## 4. Decided rules

- D1 (05/12/2026, user) Whole file in this spec, one piece per stage, notes first.
- D2 (05/12/2026, user) **Factory with a list:** each new file loads before `sites/sei/sicaf.js` in `manifest.json` and only offers `ExtensaoIFTO.sicafX = { criar (contexto) }`; `sicaf.js` calls `criar` passing exactly the names that piece uses (the list shows what is shared). Pieces that call each other (e.g. notes ↔ IC) get a shared `partes` object filled after every `criar`, read at call time (`partes.notas.pacoteDoCadastro(...)`), never at load time. Changing values (`opcoes`, `pedidoAtual`…) are passed as getters (`() => opcoes`), never copied.
- D3 (05/12/2026, user) Flat names, like `sicaf-janela.js`: `sites/sei/sicaf-notas.js`, `sicaf-ic.js`, `sicaf-inclusao.js`, `sicaf-busca.js`, `sicaf-cnpj.js`.
- D4 (05/12/2026, user) The IC filling functions (`pacoteDoCadastro`, `cadastrarNoEmpenho`, `avisarAbertura`) go with the notes.
- D5 (05/12/2026, user) `sicaf.js` keeps the centre: start (options, shared state), process reading (`lerUmaVez` … `analisar`), bar buttons and the `criar` calls (~250 lines).
- D6 (05/12/2026, user) Own round v0.44.0; the user tests by hand only at the end.

- Review 05/12/2026 (Opus): line ranges in this spec were measured before v0.43.3 (e.g. `lerSelecao` is now near line 111): measure again at stage 1.
- Review 05/12/2026 (Opus): the `ExtensaoIFTO.sicafX` names here (e.g. `sicafCnpj`, `sicafInclusao`) are kept; `specs/dividir-sicaf-comum.md` uses `regrasSicaf…` names so the two never overwrite each other on the SEI page.

## 5. What changes

- Sites and pages: none (same SEI pages). Data read or written: none new. Screens: none.
- Code: `sites/sei/sicaf.js` and the new files; `manifest.json` (load order: new files after `sicaf-janela.js`, before `sicaf.js`); comments `// v0.44.0: ...` on top of each new file. Pieces (lines on 05/12/2026, v0.43.2):
  - notes: 1228–1573 (`clicou` → `botaoVerNota`, with the IC filling functions);
  - IC: 523–833 (`buscarIcs` → `avisoSemContrato`, `esperandoEmpenho`);
  - inclusion: 854–1058 (matrix of a branch, `mostrarResultadoDoSicaf`);
  - search: 346–522, 834–853 and 1574–1601 (`conferirSites`, `buscarNoSicaf`, `aoChegarDoSicaf`, `linkDoPdf`, `buscarTcu`, `buscarFornecedores`);
  - CNPJ: 40–345 (`lerSelecao`, `comJaTem`, `janelaDoCnpj`, `buscarCnpj`).
- Docs: file map in `docs/arquitetura/` (grep `sicaf.js`); line in `docs/historico.md`; "Status" in `docs/melhorias-futuras.md`.

## 6. Stages

Each stage: move one piece, `npm test`, `npm run conferir`, `npm run testar-navegador` (mainly `testes/navegador/sei-sicaf.navegador.js`) with no new failure; console with no error on a process page; commit in `rodada/v0.44.0`.

- [x] Stage 1 – `sicaf-notas.js` (notes + IC filling) and the `partes` pattern (D2). Version 0.44.0 (whole round: one version, one signing).
- [x] Stage 2 – `sicaf-ic.js` (IC already registered, contracts, empenho wait).
- [x] Stage 3 – `sicaf-inclusao.js` (result window, branch matrix, inclusion in the SEI).
- [x] Stage 4 – `sicaf-busca.js` (SICAF, Simples, TCU search and suppliers).
- [x] Stage 5 – `sicaf-cnpj.js` (CNPJ window and selection); check `sicaf.js` ≈ 250 lines and no name left unused; manual test in `TESTES-PENDENTES.md`; docs.

## 7. Manual tests

One test at the end (stage 5), in `TESTES-PENDENTES.md`: quick payment run on a CGOC process: CNPJ selected → SICAF/Simples search → "Notas sem SICAF" window with the notes read → inclusion in the SEI → IC (registered or filling). Same result as before, no error in the console.
