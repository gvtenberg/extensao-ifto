# Instrumento de Cobrança: filling the create page (stage 4)

**Sections**: 1. Goal (what for) · 2. Out of scope · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · 8. Notes of the coding (02/12/2026)

- **Status:** all stages coded (4a–4c v0.41.0, 4e v0.41.2, 4d1–4d3 v0.45.0 on 03/12/2026); waiting for the user's tests (T352–T354, T376–T377, T387–T389). Spec done; rules in `regras/contratos-empenho-material.md`.
- **Requested on:** 23/11/2026 (planned 02/12/2026) · **Deadline or priority:** next in the Instrumento de Cobrança line
- **Planned version:** 0.41.0 (first stage of this spec: the open round `rodada/v0.40.1` becomes `rodada/v0.41.0`)

Stage 4 of `../instrumento-cobranca.md` (its decisions D1–D45 still apply; here only what is new). Form fields and samples: `../instrumento-cobranca-site.md`, "IC form fields" and "Sample filled IC".

More on this subject: `instrumento-cobranca-preencher-decisoes.md` (3. Decisions to confirm).

## 1. Goal (what for)

When the user opens the create page from the SEI "Instrumento de Cobrança" button (invoice chosen and checked, stage 3), the extension fills the 6 tabs by itself and **does not save**. The user checks and clicks the site's save button. It worked when an IC like 1238 (contract 144270) appears filled with the right values.

## 2. Out of scope

- Saving, finding the new IC and attaching its PDF: stage 5 of the main spec.
- Empenho substitutivo items per subelemento (stage 4b of the main spec, postponed, D20); continuing contracts with two empenhos (D19).
- Tributações rows, Atestado Por, TRD, Informações Complementares (stay blank, D33); Tipo Lista suggestion (D36, still asked every time, D35).
- The create page opened from the contracts list (D45) or by hand: only the "Salvar este contrato?" box, no filling (F4).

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
- [x] (coded 03/12/2026, v0.41.2, waiting for T376–T377) Stage 4e – F18–F21 (unit 158336 missing, Valor unitário, Quantidade, Valor total, confirmation on Salvar). Fix of round v0.41.2, no new spec.
- [x] (coded 03/12/2026, v0.45.0, waiting for T387–T389) Stage 4d1 – F15, F25: material ateste → the contract list searches the empenho (long form) and keeps only rows with the invoice CNPJ; one found = shown, the person confirms before the cadastro opens (not saved in the process list); none = next stage's path, or the CNPJ search (F14) when the ateste has no empenho.
- [x] (coded 03/12/2026, v0.45.0, waiting for T387–T389) Stage 4d2 – F22: not in the list → the same page's modal "Minutas de Empenho Substitutivas de Contrato" (rows already in the HTML): finds the empenho + CNPJ, checks its row and highlights "Criar Contrato(s) do tipo Empenho"; the person clicks; after the site reloads, 4d1 searches again.
- [x] (coded 03/12/2026, v0.45.0, waiting for T387–T389) Stage 4d3 – F22, F23: not in the modal → opens Minutas de empenho, searches the number, keeps Unidade Emitente 158336, reads the state (table in `instrumento-cobranca-empenho-site.md`), opens the "Ações" menu and highlights the option, or explains; not found = warning to check the number. Every window of 4d stops its flow with × (top rule).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).

## 8. Notes of the coding (02/12/2026)

- The fill runs in the page's own world (jQuery/select2/flatpickr of the site), started by the background (`fundo/preencher-ic.js`), the same way as the SEI editor helpers. Each field reports ok/missing; a missing one gets a red border.
- The item the person chooses (D37) is kept in the saved contract (`itemIc`). The site clears the list as soon as it adds the item to the table, so `ic-pagina.js` listens to the site's select2 and tells the window with the event `extensao-ifto-ic-item` (v0.66.7). The empenho is not kept (v0.41.2).
- Unknown until the first real test: the item row appearing after "Itens do histórico"; the Subelemento list (native or searched); the masks of the money fields. The code reports instead of guessing.
- NF-e Série goes without leading zeros; a period crossing months uses its end month (warning); no period on the invoice = competência, then emission month (warning).
- Stage 4e (03/12/2026): pure checks in `comum/instrumento-cobranca.js` (`mesmoValor` in cents, `quantidadeEhUm`, `problemasAoSalvar`); the site's own value and quantity of the item row are read 1.5 s after the row appears, then overwritten with a yellow notice. The confirmation on "Criar" is a `submit` listener in the capture phase (`sites/contratos/instrumento-cobranca-preencher.js`), `window.confirm`; each group (item, Referência, Empenho) is summed and compared with the invoice. Unknown until the real test: the masks of the item's money fields.
