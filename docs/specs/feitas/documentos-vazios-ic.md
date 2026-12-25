# Empty documents, IC texts, tree scroll and one IC at a time

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done in v0.53.0 (stages 1–4 coded 06/12/2026); waiting for the manual tests T551–T555
- **Requested on:** 06/12/2026 · **Deadline or priority:** normal
- **Planned version:** next free middle number at stage 1 (master is 0.49.0; 0.50 and 0.51 are taken by local rounds: check `git branch` and `git show origin/master:manifest.json`)

## 1. Goal (what for)

Five problems the user found on 06/12/2026 (processes of QUALIVIDROS and BRIGHT TELECOM, 23236.010366/2024-12):

1. In the CNPJ window, an empty Sicaf/Consulta (no PDF) shows "já tem" and starts unchecked, as if it had the PDF. The person must see the PDF goes to the empty document and choose, per document, to create a new one instead.
2. "Instrumento de Cobrança destas notas: Nota 798 (3403054) – novo documento externo" looks like a new invoice will be added.
3. When the extension opens a document by itself, the tree scrolls sideways again (fixed in v0.43.2, came back).
4. The red bar notice "Consulta sem PDF: BRIGHT TELECOM LTDA" is followed by the bar buttons "Folha de Encaminhamento", "Instrumento de Cobrança", "Ordens Bancárias", which look like items of the notice.
5. IC of two invoices of the same contract at once: note 798 (R$ 330,78) got the value of note 965 (R$ 344,12) in "Referência" and "Empenho", the "Confira antes de criar" alert compared with 344,12, the save failed on the site and the extension went on to the next note.

It works when tests T… (stage by stage) pass on the user's processes.

## 2. Out of scope

- The ateste of note 965 says R$ 334,12 and the invoice R$ 344,12: a typing error in the ateste (the ateste-valores warning should already show it; not changed here).
- The Folha de Encaminhamento's own use of `jaTemNoTrecho` (`sites/sei/folha-encaminhamento.js:144`): stays as today.
- Reading the IC values of other invoice models (`specs/feitas/ic-valor-bruto.md`, `specs/ic-total-danfe-sem-ponto.md`).

## 3. Decisions to confirm

None open: all answered in the chat on 06/12/2026 (section 4).

## 4. Decided rules

- **R1 – "já tem" only with PDF** (cause found): `jaTemNoTrecho` (`comum/sicaf-selecao.js:139`) counts any Sicaf/Consulta with the company name, with or without file. In the CNPJ window it counts only documents with the file (`doc.temArquivo`, from the tree icon, `comum/sei.js:146`) or made in the SEI. An empty one goes to `destinosNoProcesso` and shows "vai para o vazio 3412490".
- **R2 – one "Criar documento novo" box per document** (user, 06/12/2026): under each Sicaf, Simples Nacional and Instrumento de Cobrança (per note) whose PDF would go to an empty document of the process, a box "Criar documento novo":
  - **unchecked** when the empty document has the company name or no name at all ("Sicaf (3412490)");
  - **checked** (or no box, the text says "documento novo") when there is no empty document of the company nor without name, or only one of another company.
  - Checked = the PDF goes to a new external document; the empty one stays as it is. The person always decides (top rule).
- **R3 – IC text with the document name** (user, 06/12/2026): title "PDF do Instrumento de Cobrança (Contratos.gov.br):"; per note "Nota 798 → novo documento "Anexo Instrumento de Cobrança NF nº 798 BRIGHT TELECOM"" or "Nota 965 → vai para o Anexo vazio 3412492". The name comes from the same rule that creates it (`nomeDoAnexo` / `nomeDoItem`, `comum/sicaf-inclusao.js`). KISS: nothing else.
- **R4 – "sem PDF" notice at the end of the bar** (user, 06/12/2026): the red notice gets the last place in the IFTO bar (order after "Ordens Bancárias", 45) and the text "Sem PDF: Consulta BRIGHT TELECOM LTDA" (2+: "Sem PDF: 2 documentos"). Click and title as today.
- **R5 – tree keeps its sideways position** when the extension opens a document: before, the extension notes the horizontal position of the tree; after the click, the SEI's own selection and the tree reload, it puts it back. Cause first, with console lines (below).
- **R6 – one IC at a time** (user, 06/12/2026): with 2+ notes without IC, the extension opens the cadastro of the first note only; the next opens only after the previous one is saved on the site and its PDF reached the SEI. Save error on the site = the flow stops with a notice in the IC window ("Não salvei a nota 798: …"); it never goes on to the next note by itself. The IC window title shows the note number ("Instrumento de Cobrança – Nota 798"), so the person sees which note is on the screen.

## 5. What changes

- Sites and pages: SEI (CNPJ window, IFTO bar, tree), Contratos.gov.br (IC cadastro screen and contract list).
- Data written: SEI as today (PDF into empty or new external document, after the person's click). Nothing new is written without confirmation.
- Causes found while planning (06/12/2026):
  - Item 1: `jaTemNoTrecho` ignores `temArquivo` (R1). `destinosNoProcesso` and `aproveitarEmBranco` (`comum/sicaf-inclusao.js:220-262`) already choose empty vs new; they get a list of documents the person sent to "novo".
  - Item 4: the bar notice (`sites/sei/sicaf.js:286-296`, `ordem: 14`) comes before the buttons of order 15–45; the three "items" are separate buttons.
  - Item 5: `cadastrarFaltantes` (`sites/sei/sicaf-ic.js:211`) opens one tab per note at once and saves one package per note in `icPreencher`. Each tab takes "the oldest package of its contract" (`tirarPacote`, `comum/ic-preencher.js:44`); the two notes have the same contract, so which tab gets which note depends on load order, and two tabs can read the list before either removes its package. Proved: R$ 344,12 is "VALOR TOTAL NF" of `ferramentas-de-teste/notas-fiscais/nota-965.pdf`. The step "went on to the next note after the save error" must be seen in the console lines (`fundo/busca-ic.js` `esperas`, list screen).
  - Item 3: `rolarSoNaVertical` (`sites/sei/sei-pedidos.js:349`) restores the sideways position only right after `scrollIntoView`; the `link.click()` that follows, the SEI's selection of the node and the path that changes the tree address (`abrirIncluido`, `peloLink`) can scroll again afterwards. Not proved yet.
- Console: `Extensão IFTO: …` lines for each choice (empty or new, per document), the tree's `scrollLeft` before/after each step, which note each IC tab got, save result and why the flow stopped.
- Likely files: `comum/sicaf-selecao.js`, `comum/sicaf-inclusao.js`, `sites/sei/sicaf-cnpj.js`, `sites/sei/sicaf.js`, `sites/sei/sei-pedidos.js`, `sites/sei/sicaf-ic.js`, `comum/ic-preencher.js`, `sites/contratos/instrumento-cobranca-preencher.js`, `fundo/busca-ic.js`.
- Reuse (`docs/arquitetura/ajudas.md`): `registro.criar` for console lines; `janela.abrir` / `janela.criar` (CNPJ window); `barra.botao` (order); `seiPedidos.incluirExternos`, `anexarAoExterno`, `abrirIncluido`, `abrirDepoisDeAnexar`; `recadoFundo.pedir`; `nomeNaArvore`.

## 6. Stages

Each stage: `npm test`, `npm run conferir`, `npm run testar-navegador`, version, commit.

- [x] Stage 1 – Empty documents and IC text (R1, R2, R3): "já tem" only with PDF; "Criar documento novo" box per document with the default of R2; IC lines with the document name. Unit tests for `jaTemNoTrecho` (empty × with PDF), `destinosNoProcesso` with the "novo" list (company name, no name, other company); browser test on a saved tree with empty Sicaf/Consulta/Anexo.
- [x] Stage 2 – Bar notice at the end (R4). Test: order and text in the bar test.
- [x] Stage 3 – Tree sideways scroll (R5): console lines first, find the step that scrolls, then keep the position through the whole opening. Browser test on a saved tree with a long name: `scrollLeft` stays 0 after opening.
- [x] Stage 4 – One IC at a time (R6): only the first note opens; the next after save + PDF in the SEI; save error stops the flow; note number in the window title; the "Confira antes de criar" check uses the note of that screen. Unit tests for the package of the open screen (two notes, same contract); the user tests with two real invoices (critical: writes to Contratos.gov.br and the SEI).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 4 has a **critical** test (two invoices of the same contract, process 23236.010366/2024-12 or another with two notes).
