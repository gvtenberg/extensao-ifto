# Browser tests: what is left to fix (round of 06/12/2026)

**Sections**: Status · Possible extension bugs · Saved pages re-saved on 06/12/2026 · Tests that need a fix in the test · Files still missing · Manual only

State after the round that wrote about 120 new browser tests (7 + 4 agents, branch `testes/navegador-final`). Totals and test files: `docs/testes-automaticos.md`. Rule: a test is "automated" only when its `test('…')` name cites `Txxx –`; "parte do Txxx" does not count.

## Status

- 547 tests (inventory of 08/12/2026, `node scripts/inventario-testes.js`): **458 automated**, 46 manual (reason in `testes/navegador/mapa-testes.json`), 13 not coded in the extension, 4 questions, **26 still to automate**; 26 automated ones are marked "fraco" in the map (`lista fraco`: the test checks less than the card). Done on 08/12/2026: T552, T553, T554 (part of the T427 test), T559, T561 (new `portal-no-sei.navegador.js`). Still open of the critical ones: T555, T346. (the old ones need a saved file or a card fix, see below; T541–T564 are the newest cards, v0.52.0–v0.54.0). Last full browser run (07/12/2026): 377 passed, T442 was flaky under load (fixed 07/12/2026, 6 of 6 runs pass under load), 1 skipped (T392, missing file).
- Suite (23/12/2026, v0.58.0): `npm test` 667 pass; `npm run testar-navegador` 453 pass, 0 fail, 1 skipped (runs only on days 2 to 9 of the month).
- **T20/T23/T24 failed once under load** (23/12/2026: "não clicou em Assinar Documento"), then passed alone, 48 times in a row under load and in the next full run. Cause not found. If it fails again, read the last console lines, now shown by the report.

## Possible extension bugs (fixed in v0.53.1, spec `feitas/testes-todo-corrigir`)

- **T365**: extension bug, fixed (`sites/sei/sicaf-ic.js`, `aoMudar` now replaces the paragraph's text nodes).
- **T391**: the extension was right: the date "Palmas, … de …" is in a locked section ("Data") of the SEI. Test and card fixed.
- **T227**: limit of the fake SEI (it wrote empty locked separators back into the document). Test fixed.
- T71/T404: the test served the ateste (saved in UTF-8, meta says iso-8859-1) with the wrong encoding; fixed in `ajudantes.js`. T439: passes, nothing to fix. T525: the extension writes "salvamento automático: cópia guardada…" (now checked in T192). T461: the window goes beside the IFTO bar, never over it (now checked at every height). T515: the warning is right for Produtos too (same invoice, 6.663,50 + 4.598,49 = 11.261,99); card fixed.

## Saved pages re-saved on 06/12/2026

Processes 23236.012601/2024-82 and 23236.021969/2024-31 were saved again as "closed" (no "Incluir Documento"); the old frames stay in `_files`. Tests use `processoAberto(rel)` (`ajudantes.js`), which makes a `-aberto.html` copy pointing to the old open frames. Never re-save a page used by tests without keeping the old frames.

## Tests that need a fix in the test

Round `testes-fracos-corrigir` (06/12/2026). Each test was compared with the card's `E:` line (`node scripts/inventario-testes.js texto Txxx`).

**Completed (07/12/2026, `testes-fracos-corrigir`):** T463 and T465 (CNPJ window, process 021489), T364 and T366 (process 021969, note 1800), T397 (console line of the 2-product DANFE, inside T398), T352 (NF-e summary: Série and Chave) and T355 (fatura 28942859 values), T399 (a) (contract of type Empenho: one line, inside T387).

**Completed:** T156 (list of signatures), T246 (list, tree, Bloco; editor was done), T236 (▲ too), T349 (notes window, HM filial), T394 (CNPJ window; no Anexo there), T443 (Compras IFTO list), T487 (processes are concluded), T521 (Ordens Bancárias off).

**Checked, nothing missing in the test:** T31, T85, T94, T137, T173, T183, T308. T99 and T101: the rest of the card (new document in the tree, key icon, model header) is the real SEI's work; the fake SEI only shows what the extension sends. T461: fixed in v0.53.1.

**Waiting for the card:** T63 (critical): the button "Incluir Sicaf, Consulta e Anexo" no longer exists (v0.18.0); the test covers the window and the three documents filled (`cartoes-desatualizados`).

**Still weak (not done in this round):**

- Instrumento de Cobrança: T354 (only UASG), T356 (needs the "Visualizar" pages of 9583/9584), T362 (only an expired session), T365 (second half), T373 (SEI side only), T403 and T430 (not the site search), T404 (`optante_simples` check), T421, T423 (the site fills quantity, unit value and country with scripts the saved pages do not have), T431 (Simples error part), T464 (last line needs the saved "Visualizar" page of the new Instrumento), T469 ("Cadastro preenchido" window).
- Diagnostic and others: T386, T524, T525, T526, T530, T537, T539, T540.
- Scenario built in the test instead of a real file: T420, T430 (substitute PDFs), T511 (temporary ateste), T513 (boleto renamed to "Fatura"), T529, T530 and T535 (synthetic PDFs), T439 (OB 3400572 simulated), T434 (copy of the two-faturas process; the real 23236.021489/2026-32 exists, see `outroArquivo`).
- **Fixed (21/12/2026): saved process `SEI - 23236.021489_2026-32` was saved again** and the note 7600 is no longer in its tree script (`Nos[]`): the browser saves a lazy folder as page text only. T352, T396, T397/T398, T463, T464, T465 now use note 7679 (`ic-7679.js`, `NOTA_7679.pdf`, `Ateste-NOTA_7679.html`); card titles still say 7600. The code finds the selected document by its internal SEI id, not the protocol number. Failing before this work and not related to it: T373, T538, T73/T80.
- Run in Chromium, not in the user's Chrome: T472, T473 (the cards already say "No Chrome"; the final check is manual).

## Files still missing

**Single list. Checked again on 07/12/2026 (night), after the user saved the files.** Never ask the user to save a file that is not below; check first with `node scripts/ler-arquivo.js procurar <number>`. Since v0.54.1 it marks a page that is only the SEI frame ("SÓ A MOLDURA DO SEI": the number is there but not the document text): that page does **not** count as saved.

**Saved now, tests coded (07/12/2026, `sei-listas-i1.navegador.js`):** T313 (atestes 3398441, 3398447, 3399129; notes 9852, 9853, 4492; process 017252) and T372 (ateste 3406272, fatura 5971). T442 (flaky) fixed in the test: under load a second window opens below the first and the extension refuses to overlap them, so the test now tries other drag directions.

**Still missing (the only ones; each with the exact thing to save):**

- **T293:** no saved editor page has a comment (checked 07/12/2026, night: Edital 3399512 final and "formatação AGU", Minuta de Edital 3384558, Termo de Referência 3399829, Edital Gabinete 3390039 and the Despacho have only the comment screen of the editor, no comment data: no `authorName`, no `capabilities`, no `comentario:<id>`). Needed: open a document in the editor, write a comment on a passage (yours; and, if possible, another person's), click Salvar, open the editor again and save the page (Ctrl+S, "Web Page, complete") as `paginas-sei/editor-com-comentario.html`.
- **T578 (was the second T535) with real files: done (07/12/2026, `nota-empenho-real.navegador.js`).** Uses `Nota-2195.pdf` / `Nota-2190.pdf` (capital N, with text; the old image-only ones are now `nota-2195_imagem.pdf` / `nota-2190_imagem.pdf`, kept for the OCR tests) and `ateste-sei-3388446.html` (the full ateste text was always there; my earlier "frame only" claim was wrong: the search term took `|` as plain text). Optional now: T529/T530 with the same real notes.

**Done on 07/12/2026 (night), nothing missing:** T468 (process 021490 with folder I: the folder comes from `controlador_data/controlador_002_i5oA.html`; the card was old: the window says "Nota 4 → vai para o Anexo vazio 3400884"), T393 (cancel the duplication window), T356 (card rewritten for the process 021490; the old text spoke of NFS-e numbers 9583/9584 as if they were Instrumentos), T399 (b) (card text), T465 and T82 (flaky under load; T82's card exists only on GitHub: it says "sem aviso de notas", but the notice also shows in CGOC with "Sempre ligada").
**Old copy of process 021490** (folder names `uEWh`): moved to `ferramentas-de-teste/_antigos/021490-nomes-uEWh/` after the user saved the process again (the folder names inside `_files` change on every save; `testes/sicaf.test.js` now points to `i5oA`). To undo: move the files back.
- **Checked, nothing to save:** T391, T534, T371 (already automated); T353 (manual, reason in the map); T423 (service note part automated; the rest depends on the real site); T525 ("salvamento automático" does not run in the fake editor; the rest is automated); T386 (items b and c automated; item a, Compras IFTO ×, and b with an external document are not coded).
- **T397/T398 (real process):** done on the process 021489 base; the card process (C M S MATOS, 23236.019425/2022-48) is saved but its note is already covered.

## Manual only

T100 (real editor window), T253 (card out of date; rest needs the real SEI), T326, T327 (browser permission), T353, T358 (site's jQuery/select2), T490, T491, T493 (Compras site and permission), T200 (too big; pieces covered in T192 and others).
