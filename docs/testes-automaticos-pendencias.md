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

Round `testes-fracos-corrigir` (06/12/2026). Each test was compared with the card's `E:` line (`node scripts/inventario-testes.js texto Txxx`).

**Completed:** T156 (list of signatures), T246 (list, tree, Bloco; editor was done), T236 (▲ too), T349 (notes window, HM filial), T394 (CNPJ window; no Anexo there), T443 (Compras IFTO list), T487 (processes are concluded), T521 (Ordens Bancárias off).

**Checked, nothing missing in the test:** T31, T85, T94, T137, T173, T183, T308. T99 and T101: the rest of the card (new document in the tree, key icon, model header) is the real SEI's work; the fake SEI only shows what the extension sends. T461: fixed in v0.53.1.

**Waiting for the card:** T63 (critical): the button "Incluir Sicaf, Consulta e Anexo" no longer exists (v0.18.0); the test covers the window and the three documents filled (`cartoes-desatualizados`).

**Still weak (not done in this round):**

- Instrumento de Cobrança: T352 (only NFS-e; NF-e and fatura processes), T354 (only UASG), T355 (values), T356 (needs the "Visualizar" pages of 9583/9584), T362 (only an expired session), T365 (second half), T373 (SEI side only), T403 and T430 (not the site search), T404 (`optante_simples` check), T421, T423 (the site fills quantity, unit value and country with scripts the saved pages do not have), T431 (Simples error part), T464 (last line needs the saved "Visualizar" page of the new Instrumento), T469 ("Cadastro preenchido" window).
- Diagnostic and others: T386, T524, T525, T526, T530, T537, T539, T540.
- Scenario built in the test instead of a real file: T420, T430 (substitute PDFs), T511 (temporary ateste), T513 (boleto renamed to "Fatura"), T529, T530 and T535 (synthetic PDFs), T439 (OB 3400572 simulated), T434 (copy of the two-faturas process; the real 23236.021489/2026-32 exists, see `outroArquivo`).
- Run in Chromium, not in the user's Chrome: T472, T473 (the cards already say "No Chrome"; the final check is manual).

## Files still missing

Checked with `node scripts/ler-arquivo.js procurar <number>` on 06/12/2026 (spec `testes-fracos-corrigir`, stage 2). **Found: the file exists, the test can be coded** (the documents are inside the `_files/controlador_*.html` frames):

- T313, T372, T364, T366: process 23236.017252/2025-76 (`SEI - 23236.017252_2025-76.html`); ateste 3406272 in `SEI - 23236.003685_2025-44_files`; process 23236.021969/2024-31 (and its `-aberto` copy); note 1800 in `notas-fiscais/16___2026000001800___IFTO_PALMAS.pdf` and `ateste-nota-fiscal-servico-2026-1800.html`; note 9852 in `notas-fiscais/009852.pdf`.
- T463, T465, T468: processes 23236.021490/2026-67 (ateste 3400637 in its frames) and 23236.021489/2026-32 (ateste 3400591, Sicaf 3400868, Consulta 3400869).
- T397, T399: process 23236.024744/2023-56 (ateste 3380631 in its frame).
- T535, T529, T530: process 23236.023830/2025-11 (empenhos 2026NE167/171 in the ateste 3388446; note PDFs 002.195/002.190 not found by number: check the file names).
- T356: process 23236.001586/2022-85 exists; **truly missing:** the "Visualizar" pages of Instrumentos 9583 and 9584 (no `Instrumentos de cobrança 9583` page).
- T406: process 23236.023830/2025-11 and contract 1086787 pages exist; the test starts at the cadastro page (`outroArquivo` in the map).

**Not checked yet** (still ask the user to save only after `procurar` finds nothing): T293 (editor with comments), T391/T393 (CGOC process with a Folha and all folders open), T423/T353 (cadastro page with items and empenho filled), T352 (NF-e/DANFE process with contract), T534 (empenho of a service), T386, T525 (editor page with "Salvar"), T371 (Contratos.gov.br lists without an empenho of the campus).

## Manual only

T100 (real editor window), T253 (card out of date; rest needs the real SEI), T326, T327 (browser permission), T353, T358 (site's jQuery/select2), T490, T491, T493 (Compras site and permission), T200 (too big; pieces covered in T192 and others).
