# Browser tests: what is left to fix (round of 06/12/2026)

**Sections**: Status · Possible extension bugs · Tests that need a fix in the test · Files still missing · Manual only

State after the round that wrote about 120 new browser tests (7 + 4 agents, branch `testes/navegador-final`). Totals and test files: `docs/testes-automaticos.md`. Rule: a test is "automated" only when its `test('…')` name cites `Txxx –`; "parte do Txxx" does not count.

## Status

- 521 manual tests: **442 automated**, 46 manual (reason in `testes/navegador/mapa-testes.json`), 13 not coded in the extension, 4 questions, **16 still to automate** (all need a saved file or a card fix, see below).
- Suite: `npm test` 539 pass; `npm run testar-navegador` 355 pass, 0 fail, 0 todo, 1 skipped (T392) (v0.53.1).

## Possible extension bugs (fixed in v0.53.1, spec `feitas/testes-todo-corrigir`)

- **T365**: extension bug, fixed (`sites/sei/sicaf-ic.js`, `aoMudar` now replaces the paragraph's text nodes).
- **T391**: the extension was right: the date "Palmas, … de …" is in a locked section ("Data") of the SEI. Test and card fixed.
- **T227**: limit of the fake SEI (it wrote empty locked separators back into the document). Test fixed.
- T71/T404: the test served the ateste (saved in UTF-8, meta says iso-8859-1) with the wrong encoding; fixed in `ajudantes.js`. T439: passes, nothing to fix. T525: the extension writes "salvamento automático: cópia guardada…" (now checked in T192). T461: the window goes beside the IFTO bar, never over it (now checked at every height). T515: the warning is right for Produtos too (same invoice, 6.663,50 + 4.598,49 = 11.261,99); card fixed.

## Saved pages re-saved on 06/12/2026

Processes 23236.012601/2024-82 and 23236.021969/2024-31 were saved again as "closed" (no "Incluir Documento"); the old frames stay in `_files`. Tests use `processoAberto(rel)` (`ajudantes.js`), which makes a `-aberto.html` copy pointing to the old open frames. Never re-save a page used by tests without keeping the old frames.

## Tests that need a fix in the test

Weak or partial (cover only part of the card's E: line; the name has "parte do" or the check is thin):

- Signing, lists, windows: T31, T63 (critical, only the main part), T85, T94, T99, T101, T137, T156 (skipped when the ateste date is no longer wrong), T173, T183, T236, T246, T308, T349 and T394 (enter through the CNPJ window, not the notes window), T443 (not the Compras IFTO list), T461.
- Instrumento de Cobrança: T352 (only NFS-e), T354 (only UASG), T355 (values), T356 (notes 9583/9584), T362 (only an expired session), T365 (second half), T373 (SEI side only), T403 and T430 (not the site search), T404 (`optante_simples` check is weak), T421, T423 (only that the note is a service, value 42.705,02), T431 (part 1 only; the Simples error part is missing), T464 (last line), T469 (not the "Cadastro preenchido" window), T487 (conclusion), T521 (OB off).
- Diagnostic and others: T386 (only b and c), T524, T525, T526, T540, T530, T537, T539 (only one side).
- Scenario built in the test instead of a real file: T420, T430 (substitute PDFs), T511 (temporary ateste), T513 (boleto renamed to "Fatura"), T529, T530 and T535 (synthetic PDFs), T439 (OB 3400572 simulated).
- Run in Chromium, not in the user's Chrome: T472, T473.

## Files still missing

**Warning (06/12/2026):** most of these files already exist; the documents are inside the frames of the process pages. Check with the `procurar` mode (`specs/testes-fracos-corrigir.md`, stage 2) before asking the user to save anything.

Save with Ctrl+S, "Página web completa", into `ferramentas-de-teste/paginas-sei/` (PDFs into `notas-fiscais/`):

- T313, T372, T364: PDFs of notes 9853 and 4492 (process 23236.017252/2025-76); ateste 3406272 (process 23236.003685/2025-44); process 23236.021969/2024-31 with the old folders open and note 1800 (PDF 3398462). T366 needs the same process (old folders).
- T463, T465, T468: process 23236.021490/2026-67 with ateste 3400637 and its note; open tree of 23236.021489/2026-32 with a readable note name.
- T397, T399: process 23236.024744/2023-56 (Volus) saved from the unit's tree (with "Incluir Documento") and the ateste 3380631.
- T293: editor of a document with comments (yours and from another person). T391, T393: CGOC process with a Folha and notes after it, with all folders open, and the "Incluir Documento" page that lists "Folha de Encaminhamento".
- T356: "Visualizar" pages of Instrumentos 9583 and 9584 (contract of process 23236.001586/2022-85). T423, T353: the Contratos.gov.br cadastro page with items and empenho filled. T352: processes of an NF-e (DANFE) and a fatura with contract.
- T535 (real): process 23236.023830/2025-11 with notes 002.195 and 002.190 and empenhos 2026NE167 and 2026NE171; T529, T530: a DANFE with a wrong sum; T534: an empenho of a service (natureza 339039).
- T386: CCL process with pending Compras IFTO pieces; process with an external document to duplicate. T525: editor page with the SEI "Salvar" button.
- T371: Contratos.gov.br lists without an empenho of the campus (2026, 2025, 2024).

## Manual only

T100 (real editor window), T253 (card out of date; rest needs the real SEI), T326, T327 (browser permission), T353, T358 (site's jQuery/select2), T490, T491, T493 (Compras site and permission), T200 (too big; pieces covered in T192 and others).
