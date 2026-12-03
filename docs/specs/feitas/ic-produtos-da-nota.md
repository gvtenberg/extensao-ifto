# IC of a material invoice in a regular contract: one item row per invoice product

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.47.0, 03/12/2026), waiting for the user's tests
- **Requested on:** 03/12/2026 · **Deadline or priority:** next round (user is testing the IC now)
- **Planned version:** 0.47.0

## 1. Goal (what for)

A material invoice (ateste "Ateste Fatura Materiais") paid by a **regular contract** often has several products of the same contract item, each with its own quantity and unit value (e.g. invoice C M S MATOS: 2.859 × R$ 20,05 + 7.210 × R$ 12,05 = R$ 144.203,45, contract item "refeição" at R$ 20,05). Today the extension fills one row with quantity 1 and the whole value. Goal: the IC registration gets **one row of the item per invoice product** (the site's copy button), with the invoice quantity and unit value, and the IC value checked to be **equal** to the invoice value.

## 2. Out of scope

- **Contract of type Empenho** (empenho substitutivo de contrato): stays as today (one row, quantity 1). Later, own spec: the type-Empenho contract has every empenho item, the invoice may have fewer; descriptions differ, unit value equal, invoice quantity ≤ empenho quantity (line in `docs/ideias.md`).
- Regular contract with **more than one item**: stays as today, with a yellow warning to split by hand (D4).
- Service invoices (other atestes): unchanged.
- Never saves the IC (as today).

## 3. Decisions to confirm

None open (all answered in the chat on 03/12/2026).

## 4. Decided rules

- D1 (user, 03/12/2026): quantity and unit value come from the **product table of the DANFE** read in the SEI (same PDF text with positions the IC already reads, `lerNotaParaIc`).
- D2 (user): only for a material invoice (`atesteDeMaterial`) in a **regular contract**. A contract of type Empenho is recognized by its number being an empenho (`2026NE000105`, "Número do instrumento" = empenho number, `specs/feitas/instrumento-cobranca-empenho-site.md`) or by having come through the type-Empenho flow; then: as today.
- D3 (user): the invoice unit value **may be lower than or equal to** the contract item's, **never higher**. Lower: uses the invoice value with a **yellow warning every time** (both values shown). Higher: **does not fill the item** (rows blank) and red warning with both values.
- D4 (user): contract with more than one item in "Itens do histórico": does not split; as today + yellow warning "a nota tem N produtos: divida à mão".
- D5 (user): invoice products not read (scanned PDF, unknown DANFE layout, no table): **does not fill the item**; red warning "não consegui ler os produtos da nota: preencha o item à mão".
- D6 (user): **the IC value must be equal to the invoice value** and the extension checks it. Sum of rows (quantity × unit, in cents) ≠ invoice value: does not fill the item, red warning with the sum and the invoice value. After filling, the item totals read back from the site are summed again; different from the invoice: red warning (as F21 today).
- D7: a product row is valid only when quantity × unit value = the row's total (cents; the DANFE prints 2 or 4 decimals, e.g. "7,0000", "285,0000"). Product with discount (DESCONTO ≠ 0): treated as not read (D5), since the IC rows would not add up.
- D8: rows are created with the site's copy button on the item row (`button.copy-item.btn-acao-item`, icon `fa-copy`, given by the user 03/12/2026); one copy per extra product, then each row `contratofaturasitem[i][…]` gets quantity, unit value and total. Rows that do not appear in 15 s: red warning, nothing else written in the item.
- Console lines (`Extensão IFTO: …`) for: products read (count, quantity and unit of each, no names), contract type decided, each row created, why the item was not filled.

## 5. What changes

- Sites: SEI (reading the invoice PDF, already done for the IC) and the IC registration screen on Contratos.gov.br.
- Data: nothing new saved; the IC "pacote" carries the product rows. Nothing written to official systems beyond today's filling (never saves).
- Screens: the result window of the filling lists each row (green/yellow/red) as today.
- Likely code: `comum/instrumento-cobranca.js` (pure: read product rows from positioned text, check sums, contract type, plan), `sites/sei/sicaf.js` (puts the rows and the ateste type in the pacote), `sites/contratos/ic-pagina.js` (copy button and rows), `testes/` with the two sample DANFEs as positioned-text fixtures (no names in git: only the needed numbers).

## 6. Stages

- [x] Stage 1 – Pure rules in `comum/instrumento-cobranca.js`: `produtosDaNota(itens)` reads the DANFE product rows (quantity, unit, total, discount) from positioned text; `planoDosItens(produtos, notaValor, unitarioDoContrato)` returns rows or the reason not to fill (D3, D5–D7); `contratoTipoEmpenho(contrato)` (D2). Automated tests with the two samples in `ferramentas-de-teste/notas-fiscais/` turned into anonymous fixtures. Test: `npm test`.
- [x] Stage 2 – SEI side: for a material ateste, reads the products with the invoice and puts them, the ateste type and the contract type in the pacote; console lines. Test: console on the SEI shows the products read for the test invoice.
- [x] Stage 3 – Contratos.gov.br side: for a regular contract with one item, compares with the unit value the site fills, copies the row with `copy-item`, fills each row, checks the sum against the invoice (D6), warnings in the result window; other cases as today. Test: fill the C M S MATOS invoice (2 rows) and see the window; never saves.

## 7. Manual tests

T397 (stage 2), T398 (stage 3, critical), T399 (stage 3, other cases). Found while coding: the site reads the quantity with `parseFloat`, so it is written without thousands dot ("2859"); the contract's unit value comes from the hidden field `contratofaturasitem[0][valorunitario]` ("20.05").


Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 3 test is **critical** (writes on the official screen, without saving).
