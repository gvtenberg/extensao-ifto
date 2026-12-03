# Instrumento de Cobrança: filling the create page (stage 4)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 4a, 4b and 4c coded on 02/12/2026 (v0.41.0); waiting for the user's tests T352–T354 (T353 and T354 are critical: they open the real site). Not pushed yet
- **Requested on:** 23/11/2026 (planned 02/12/2026) · **Deadline or priority:** next in the Instrumento de Cobrança line
- **Planned version:** 0.41.0 (first stage of this spec: the open round `rodada/v0.40.1` becomes `rodada/v0.41.0`)

Stage 4 of `instrumento-cobranca.md` (its decisions D1–D45 still apply; here only what is new). Form fields and samples: `instrumento-cobranca-site.md`, "IC form fields" and "Sample filled IC".

## 1. Goal (what for)

When the user opens the create page from the SEI "Instrumento de Cobrança" button (invoice chosen and checked, stage 3), the extension fills the 6 tabs by itself and **does not save**. The user checks and clicks the site's save button. It worked when an IC like 1238 (contract 144270) appears filled with the right values.

## 2. Out of scope

- Saving, finding the new IC and attaching its PDF: stage 5 of the main spec.
- Empenho substitutivo items per subelemento (stage 4b of the main spec, postponed, D20); continuing contracts with two empenhos (D19).
- Tributações rows, Atestado Por, TRD, Informações Complementares (stay blank, D33); Tipo Lista suggestion (D36, still asked every time, D35).
- The create page opened from the contracts list (D45) or by hand: only the "Salvar este contrato?" box, no filling (F4).

## 3. Decisions to confirm

- [x] F1 – Start (02/12/2026, user): **fills by itself when the page opens** (no "Preencher" button). Only with an invoice chosen and checked in the SEI less than 2 hours before (same validity as the pending process).
- [x] F2 – DONE 02/12/2026 (result: `_flatpickr` is not on the input; Itens/Empenho/Subelemento come empty until the list is opened; Referência already has 1 row (min 1), Empenhos 0 rows). Console test (02/12/2026, user chose a console line over a test button): at the start of stage 4b Claude gives one line to paste in the console (F12) on the create page, **without saving**; it sets a date (flatpickr), a select2 list (Histórico → Itens) and a "+" row (Referência, Empenhos). The user tells what appeared. Blocks 4b and 4c.
- [x] F3 – DONE 02/12/2026: the pages only have the invoice's own date ("Data do Documento") and no inclusion date; the user chose the **ateste date** (day the ateste was signed in the SEI, not the typed "Palmas, 09 de setembro"). Inner frame of the SEI pages (02/12/2026): `pagina-consultar-andamento-processo.html` and `pagina-consultar-alterar-documento-externo.html` (in `ferramentas-de-teste/paginas-sei/`) came only with the outer frame. The user saves them again with right-click inside the content > "Este quadro" > "Salvar quadro como…". Blocks the Dt. Recebimento part of 4a.
- [x] F4 – Create page without a chosen invoice (02/12/2026, user): only the "Salvar este contrato?" box; the user then uses the SEI button.
- [x] F5 – Invoice data (02/12/2026, user): read from the invoice PDF text in the SEI; what cannot be read stays blank and highlighted for the user. Models in the first version: **NFS-e nacional, DANFE/NF-e and Fatura** (samples in `ferramentas-de-teste/notas-fiscais/`).
- [x] F6 – Dt. Recebimento (02/12/2026, user): from the SEI (date the invoice entered the process, D31), read from "Consultar Andamento" or "Consultar/Alterar Documento Externo" (F3).
- [x] F7 – Empenho (02/12/2026, user): the one named in the ateste or invoice; if none, and the site lists only one empenho for the contract, that one; with more than one, the user picks and the choice is saved with the contract.
- [x] F8 – Número Processo Sei (02/12/2026, user): always replaced by the payment process (the SEI process of the invoice).
- [x] F9 – Glosa, Juros, Multa (02/12/2026, user): always 0,00, no warning.
- [x] F10 – Optante pelo simples (02/12/2026, user; refines D33): from the "Consulta Simples Nacional" PDF in the process; without it, from the invoice text; neither = "Não" with a yellow warning. Which Consulta (fix 02/12/2026): first the ones after the invoice (found by id or SEI number), then the others in the tree, newest first (up to 6 opened); the CNPJ confirms the company (`consultasDaNota` in `comum/sicaf.js`).
- [x] F11 – Missing data (02/12/2026, user; D8): fills the rest, leaves the field blank with a red border and a box listing what is missing; never saves.
- [x] F13 – Invoice without IC found by the invoices window's search (02/12/2026, user): the extension opens the create page by itself (new tab, filled, not saved); no click needed, the site refuses a second IC for the same invoice. More than one possible contract: one button per contract. The SEI bar button keeps its confirmation before opening.
- [x] F12 – Stages (02/12/2026, user): 4a, 4b, 4c as below.
- [x] F14 – Same company with 2+ contracts saved for the process (02/12/2026, user): before the search, the window "De qual contrato é cada nota?" asks the contract of each invoice (option "Não sei: procurar em todos" = old way, every contract). Not saved (each invoice has its own number). Only 1 contract: no question. Coded (v0.41.0).
- [x] F16 – IC PDF (02/12/2026, user): the site's "PDF" is the browser printing the "Visualizar" page (window.print), which no extension can capture and send by itself; the user chose a **faithful automatic copy** built by the extension (same header, fields, order, tables and clickable links: edit the IC, view it, invoice PDF). Coded (v0.41.1).
- [x] F17 – After saving (02/12/2026, user: "Imprimir o IC e voltar para o SEI"): when the site returns to the IC list after "Salvar", the extension builds the PDF (F16) and goes back to the SEI tab with the process open, proposing to put it in the invoice's empty Anexo (the user confirms). Coded (v0.41.1).
- [x] F15 – Kind of ateste (02/12/2026, user): "Ateste Fatura Serviços" = continuing contract, search by CNPJ (as today). "Ateste Fatura Material" = "empenho substitutivo de contrato" (one contract per empenho, many on the site): search the site **by the empenho written in the ateste**. Found one contract: **show it and wait for the user's confirmation**. No empenho in the ateste, or no contract for it: back to the CNPJ search (F14). The contract found by empenho is **not saved** in the process list. Needs evidence first: a saved Contratos.gov.br contract list after searching an empenho (stage 4d).
- [x] F18 – Unidade do Instrumento de Cobrança (03/12/2026, user): if the field has no "158336 - IFTO/CAMPUS PALMAS" option, **never pick another IFTO unit** (Coordenação de Execução Financeira only sees Campus Palmas ICs): red notice "UASG 158336 is not a decentralized unit of this contract: register it in the contract on Contratos.gov.br" (Portuguese text for users), field with red border.
- [x] F19 – Valor unitário (03/12/2026, user): after "Itens do histórico", if the value the site filled by itself differs from the invoice value → write the invoice value and show a yellow notice with the site's value.
- [x] F20 – Quantidade (03/12/2026, user): the site sometimes fills a quantity other than 1 → set it to 1 and show a yellow notice.
- [x] F21 – Valor total (03/12/2026, user): must equal the invoice value; otherwise **red notice** (the same value goes to "Outras Informações": Referência "Valor" and Empenhos "Valor", D31/F7; check them too). Notices of F18–F21 in the page's box (red border on the field) **and** a confirmation when the user clicks Salvar while the unit is not 158336 or Valor total (or a Valor of Outras Informações) ≠ invoice value.

## 4. Decided rules

- Fields and their source (continuing contract): Unidade = 158336 · Processo = payment process (F8) · Tipo Lista = saved with the contract, else asked (D35, D40) · Tipo de Instrumento by model (D29: NF-e = "Nota Fiscal Eletrônica" + key without spaces; NFS-e = "Nota Fiscal"; Fatura = "Fatura") · Dt. Emissão = invoice date · Número, Série = invoice · Arquivo = invoice PDF from the SEI (D31) · Glosa, Juros, Multa = 0,00 (F9) · Histórico = most recent termo; Itens do histórico = saved item (D37) · one item, quantity 1, unit = total = invoice value, País "Não se aplica" (D34) · Repactuação = Não · Referência = month/year of the invoice period, value = invoice value (D31) · Empenho 2026NE000123 form, subelemento of the contract, value = invoice value (F7) · Optante (F10) · Dt. Recebimento = Dt. Liquidação = date in the SEI (F6) · Dt. Limite = the site's own; Justificativa blank (D38).
- UASG open on the site differs from the contract's: warn and stop, nothing filled (D13).
- Empenho balance lower than the invoice value: yellow "saldo do empenho insuficiente", fills anyway (D32).
- The data goes from the SEI tab to the site through the extension's storage, together with the invoice PDF, and is erased after filling or after 2 hours.

## 5. What changes

- Pages: SEI process (reads the invoice PDF, the Simples Consulta and the date in the history); Contratos.gov.br create page (fills, never saves).
- Data read: invoice PDF, ateste, Simples Consulta, SEI history. Written: only the fields of the form, never saved by the extension.
- Screens: the box on the create page lists what was filled and what is missing (F11).
- Likely files: `comum/instrumento-cobranca.js` (reading the invoice, pure rules with tests), `sites/sei/instrumento-cobranca.js` (sends the data), `sites/contratos/instrumento-cobranca.js` (fills).

## 6. Stages

- [x] Stage 4a (v0.41.0, Dt. Recebimento = ateste date; Série of NF-e goes without leading zeros, "001" → "1"; Referência uses the end month of a period that crosses months, with a warning) – Read the invoice (NFS-e, DANFE, Fatura: date, number, série, key, period, Optante) and the Simples Consulta, with automated tests from the samples; Dt. Recebimento from the SEI after F3. The "Instrumento de Cobrança" window in the SEI shows what was read. Nothing is filled on the site yet.
- [x] (coded, waiting for T353) Stage 4b – After F2: auto-fill of Dados básicos, Outras informações (Repactuação, Referência, Empenhos), Tributações (Optante) and Liquidação; box with what is missing (Crítico: the user checks the form and leaves without saving).
- [x] (coded, waiting for T354) Stage 4c – Itens (Histórico, Itens do histórico with the saved choice, the item row, Glosa/Juros/Multa) and the invoice PDF in "Arquivo do Instrumento de Cobrança" (Crítico).
- [ ] Stage 4e – F18–F21 (unit 158336 missing, Valor unitário, Quantidade, Valor total, confirmation on Salvar). Fix of round v0.41.1, no new spec.
- [ ] Stage 4d – F15: material ateste → contract searched by empenho on Contratos.gov.br, confirmed by the user. Waiting for the saved page of the site's contract list searched by an empenho.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).

## 8. Notes of the coding (02/12/2026)

- The fill runs in the page's own world (jQuery/select2/flatpickr of the site), started by the background (`fundo/preencher-ic.js`), the same way as the SEI editor helpers. Each field reports ok/missing; a missing one gets a red border.
- The saved choice of the item (D37) and of the empenho (F7) is learned by watching the lists (the site's select2 only warns jQuery) and kept in the saved contract (`itemIc`, `empenhoIc`).
- Unknown until the first real test: the item row appearing after "Itens do histórico"; the Subelemento list (native or searched); the masks of the money fields. The code reports instead of guessing.
- NF-e Série goes without leading zeros; a period crossing months uses its end month (warning); no period on the invoice = competência, then emission month (warning).
