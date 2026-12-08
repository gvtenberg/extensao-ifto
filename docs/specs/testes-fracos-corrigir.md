# Browser tests: right files and full checks

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status (07/12/2026):** stages 1–3 and 7 done; 4–6 done except what waits for saved files (T293 comment page, T392, see `testes-automaticos-pendencias.md`); after `feitas/testes-todo-corrigir` (done) (same test files)
- **Requested on:** 06/12/2026 · **Deadline or priority:** normal
- **Planned version:** none (only `testes/`, `scripts/` and docs; no extension code). If a stage finds an extension bug, it goes to `testes-todo-corrigir`.

## 1. Goal (what for)

1. **Files thought missing.** Agents said about 16 tests had no saved file, but most files were already in `ferramentas-de-teste/` (saved on 05/12, list written on 06/12). Cause: the files are named after the **process** (`SEI - 23236.003685_2025-44.html`), while the cards cite **documents** (ateste 3406272, notes 9583/9584, empenho 2026NE167). Those numbers are only inside the hidden frames (`_files/controlador_xOJP.html`). The agents searched file names, found nothing and called the files missing. Nothing lists which test uses which file.
2. **Wrong files.** Some tests use another process than their card: **T356** (card: 23236.001586/2022-85, notes 9583/9584; test: 23236.010039/2022-91, note 1238) and **T406** (card: 23236.023830/2025-11, material, contract 1086787; test: the same 010039 process). A quick check on 06/12 compared only process numbers; document numbers were not compared.
3. **Weak tests.** About 50 tests check only part of their card's `E:` line, build a fake scenario instead of using a real file, or run in Chromium only.

Proof: every test uses the file its card names (or a listed reason why not), checks the whole `E:` line, and `npm test` fails when a new test points to another file.

## 2. Out of scope

- Extension bugs: `docs/specs/feitas/testes-todo-corrigir.md`. Out-of-date cards: `docs/specs/feitas/cartoes-desatualizados.md`.
- Tests that are manual only (`## Manual only` in `testes-automaticos-pendencias.md`).

## 3. Decisions to confirm

None.

## 4. Decided rules (user, 06/12/2026)

- New mode `procurar` in `scripts/ler-arquivo.js`: finds a number (process, document, note, empenho) inside every saved file of `ferramentas-de-teste/`, frames and PDFs included, and says which file has it.
- Each test in `testes/navegador/mapa-testes.json` gets `"arquivos": [...]` (the saved files it uses).
- **Rule:** a file is called "missing" only after `procurar` found none of the card's numbers. A test uses the file of its card's `F:` line (same process and documents); when it cannot, the reason is in `mapa-testes.json` (`"outroArquivo": "…"`).
- T472, T473: keep the Chromium test; the card says the final check is a manual one in the user's Chrome.

## 5. What changes

- `scripts/ler-arquivo.js`: mode `procurar <número>` (pure search; no new shared helper unless one is reused by the check below; then add it to `docs/arquitetura/ajudas.md`).
- New check in `npm test` (`testes/arquivos-dos-testes.test.js` or inside `testes/padroes.test.js`): for each browser test `Txxx`, every process number of its card must appear in its `arquivos` or the test has `outroArquivo`. It runs only when `ferramentas-de-teste/` exists (colleagues without the folder are not blocked); the card ↔ map part runs always.
- Docs: rule in `docs/testes.md` and in `docs/testes-automaticos.md`; one line in `AGENTS.md` "Tests" pointing to it; `docs/comandos.md` gets the new mode.
- Weak tests to complete (list in `testes-automaticos-pendencias.md`, "Tests that need a fix in the test"):
  - Signing, lists, windows: T31, T63 (critical), T85, T94, T99, T101, T137, T156, T173, T183, T236, T246, T308, T349, T394, T443, T461.
  - Instrumento de Cobrança: T352, T354, T355, T356, T362, T365 (second half), T373, T403, T404, T421, T423, T430, T431, T464, T469, T487, T521.
  - Diagnostic and others: T386, T524, T525, T526, T530, T537, T539, T540.
  - Fake scenario → real file when `procurar` finds one: T420, T430, T511, T513, T529, T530, T535, T439.
  - T472, T473: card note only.
- A test whose card is out of date is not changed here: it waits for `cartoes-desatualizados`.

## 6. Stages

Each: `npm test`, only the changed browser tests, commit locally.

- [x] Stage 1 (v0.53.1) – `procurar` mode + unit test with a small saved sample in `testes/`.
- [x] Stage 2 (v0.53.1; 07/12/2026 re-checked) – Fill `arquivos` in `mapa-testes.json` for every browser test (script reads the paths each test file uses); check every "Files still missing" line with `procurar` and move the found ones to the tests; the list keeps only what is truly missing.
- [x] Stage 3 (v0.53.1) – The check in `npm test` + the rule in the docs; fix T356 and T406 to use their card's process (and every other test the check finds).
- [~] Stage 4 (done in v0.53.1 and 07/12/2026; the rest waits for files, see `testes-automaticos-pendencias.md`) – Weak tests: signing, lists, windows (T63 first: critical).
- [~] Stage 5 (partly: T352, T355, T364, T366, T397, T399 a; the rest waits for files or card fixes) – Weak tests: Instrumento de Cobrança.
- [~] Stage 6 (not done: needs the saved files listed in the pendências file) – Weak tests: diagnostic and others; fake scenarios → real files; T472/T473 card note.
- [x] Stage 7 (07/12/2026: 377 passed, 1 failed T442 flaky under load, 1 skipped T392; 448 automated) – Whole `npm run testar-navegador` and `npm test`; update numbers in `testes-automaticos-pendencias.md` and `testes-automaticos.md`.

## 7. Manual tests

None new. Only T472/T473 get the note about the manual check in Chrome.
