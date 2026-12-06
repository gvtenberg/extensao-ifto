# Browser tests: what is left to fix (round of 06/12/2026)

**Sections**: Status · Possible extension bugs · Tests that need a fix in the test · Cards out of date · Files still missing · Manual only

State after the round that wrote about 120 new browser tests (7 + 4 agents, branch `testes/navegador-final`). Totals and test files: `docs/testes-automaticos.md`. Rule: a test is "automated" only when its `test('…')` name cites `Txxx –`; "parte do Txxx" does not count.

## Status

- 521 manual tests: **442 automated**, 46 manual (reason in `testes/navegador/mapa-testes.json`), 13 not coded in the extension, 4 questions, **16 still to automate** (all need a saved file or a card fix, see below).
- Suite: `npm test` 529 pass; `npm run testar-navegador` 350 pass, 0 fail, 4 todo, 1 skipped (about 10 minutes at 3 in parallel).

## Possible extension bugs (tests marked `todo`, nothing fixed)

- **T365**: after the contract is saved the notice text does not change (`sites/sei/sicaf-ic.js`, `aoMudar`: `texto.textContent` is set on an array of nodes).
- **T391**: the date "Palmas, … de …" of the copied Folha stays the old one (it is in another section than the table; `montarFolha` only changes the table's section).
- **T227**: Notificação: after saving and reopening, the box "A extensão atualizou o espaçamento…" comes back (maybe a limit of the fake SEI).
- **T432** (plan ready: `docs/specs/ic-total-danfe-sem-ponto.md`; cause found: the values come before the title "CÁLCULO DO IMPOSTO"): in the browser the note PDF (`NOTA_1-SEI-3400582.pdf`) gives "valor lido: ?" and 0 products; in Node the same text gives 4.391,80 (look at `valorDaNota`/`lerPelaPosicao` in `comum/ic-nota.js` and `produtosDaNota` in `comum/ic-preencher.js`).
- To check (may be the test): "Não encontrei o ateste desta nota" for note 3626 even with ateste 3384848 served (T71/T404 scenarios); after including an OB, "Próximo" and "Ver o resumo" did not answer in the test (T439); T525 "salvamento automático" writes no diagnostic line; T461 at 520 px of height the window may start above the bottom of the IFTO bar; T515 the Produtos note also shows the yellow warning (the card says only Serviços).

## Saved pages re-saved on 06/12/2026

Processes 23236.012601/2024-82 and 23236.021969/2024-31 were saved again as "closed" (no "Incluir Documento"); the old frames stay in `_files`. Tests use `processoAberto(rel)` (`ajudantes.js`), which makes a `-aberto.html` copy pointing to the old open frames. Never re-save a page used by tests without keeping the old frames.

## Tests that need a fix in the test

Weak or partial (cover only part of the card's E: line; the name has "parte do" or the check is thin):

- Signing, lists, windows: T31, T63 (critical, only the main part), T85, T94, T99, T101, T137, T156 (skipped when the ateste date is no longer wrong), T173, T183, T236, T246, T308, T349 and T394 (enter through the CNPJ window, not the notes window), T443 (not the Compras IFTO list), T461.
- Instrumento de Cobrança: T352 (only NFS-e), T354 (only UASG), T355 (values), T356 (notes 9583/9584), T362 (only an expired session), T365 (second half), T373 (SEI side only), T403 and T430 (not the site search), T404 (`optante_simples` check is weak), T421, T423 (only that the note is a service, value 42.705,02), T431 (part 1 only; the Simples error part is missing), T464 (last line), T469 (not the "Cadastro preenchido" window), T487 (conclusion), T521 (OB off).
- Diagnostic and others: T386 (only b and c), T524, T525, T526, T540, T530, T537, T539 (only one side).
- Scenario built in the test instead of a real file: T420, T430 (substitute PDFs), T511 (temporary ateste), T513 (boleto renamed to "Fatura"), T529, T530 and T535 (synthetic PDFs), T439 (OB 3400572 simulated).
- Run in Chromium, not in the user's Chrome: T472, T473.

## Cards out of date (fix the card, never the test)

T31, T64, T85, T124, T141, T143, T156, T227, T236, T249 (ambiguous E:), T253, T296, T331, T400 and T401 (console text), T403, T420, T421, T430 (window text), T524, T526, T540. **T346**: the card says "Nota 3626 (3384844)" for process 23236.012601/2024-82, but that process has no note 3626 (the card is wrong or points to another process).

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
