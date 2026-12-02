# Instrumento de Cobrança: filling the create page (stage 4)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stage 4a done on 02/12/2026 except Dt. Recebimento (waits for F3); 4b and 4c wait for the console test (F2)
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
- [ ] F2 – Console test (02/12/2026, user chose a console line over a test button): at the start of stage 4b Claude gives one line to paste in the console (F12) on the create page, **without saving**; it sets a date (flatpickr), a select2 list (Histórico → Itens) and a "+" row (Referência, Empenhos). The user tells what appeared. Blocks 4b and 4c.
- [ ] F3 – Inner frame of the SEI pages (02/12/2026): `pagina-consultar-andamento-processo.html` and `pagina-consultar-alterar-documento-externo.html` (in `ferramentas-de-teste/paginas-sei/`) came only with the outer frame. The user saves them again with right-click inside the content > "Este quadro" > "Salvar quadro como…". Blocks the Dt. Recebimento part of 4a.
- [x] F4 – Create page without a chosen invoice (02/12/2026, user): only the "Salvar este contrato?" box; the user then uses the SEI button.
- [x] F5 – Invoice data (02/12/2026, user): read from the invoice PDF text in the SEI; what cannot be read stays blank and highlighted for the user. Models in the first version: **NFS-e nacional, DANFE/NF-e and Fatura** (samples in `ferramentas-de-teste/notas-fiscais/`).
- [x] F6 – Dt. Recebimento (02/12/2026, user): from the SEI (date the invoice entered the process, D31), read from "Consultar Andamento" or "Consultar/Alterar Documento Externo" (F3).
- [x] F7 – Empenho (02/12/2026, user): the one named in the ateste or invoice; if none, and the site lists only one empenho for the contract, that one; with more than one, the user picks and the choice is saved with the contract.
- [x] F8 – Número Processo Sei (02/12/2026, user): always replaced by the payment process (the SEI process of the invoice).
- [x] F9 – Glosa, Juros, Multa (02/12/2026, user): always 0,00, no warning.
- [x] F10 – Optante pelo simples (02/12/2026, user; refines D33): from the "Consulta Simples Nacional" PDF in the process; without it, from the invoice text; neither = "Não" with a yellow warning.
- [x] F11 – Missing data (02/12/2026, user; D8): fills the rest, leaves the field blank with a red border and a box listing what is missing; never saves.
- [x] F12 – Stages (02/12/2026, user): 4a, 4b, 4c as below.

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

- [~] Stage 4a (v0.41.0, done except Dt. Recebimento = F3; Série of NF-e goes without leading zeros, "001" → "1"; Referência uses the end month of a period that crosses months, with a warning) – Read the invoice (NFS-e, DANFE, Fatura: date, number, série, key, period, Optante) and the Simples Consulta, with automated tests from the samples; Dt. Recebimento from the SEI after F3. The "Instrumento de Cobrança" window in the SEI shows what was read. Nothing is filled on the site yet.
- [ ] Stage 4b – After F2: auto-fill of Dados básicos, Outras informações (Repactuação, Referência, Empenhos), Tributações (Optante) and Liquidação; box with what is missing (Crítico: the user checks the form and leaves without saving).
- [ ] Stage 4c – Itens (Histórico, Itens do histórico with the saved choice, the item row, Glosa/Juros/Multa) and the invoice PDF in "Arquivo do Instrumento de Cobrança" (Crítico).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
