# Wrong values in the ateste and the invoice

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code (after `ateste-nao-confiavel`)
- **Requested on:** 05/12/2026 (replaces the "review leftover" small fix in `melhorias-futuras.md`) · **Deadline or priority:** right after `ateste-nao-confiavel` (both change the ateste checks in `comum/sicaf.js`)
- **Planned version:** own round, next free middle number (`git fetch origin` + master's `manifest.json`)

## 1. Goal (what for)

Two errors make the payment wrong and must be redone, but today pass silently: an ateste with several invoices and only one value (today the same value goes to every invoice), and an invoice whose item math is wrong (quantity × unit value ≠ item total, or the items do not add up to the invoice value). The extension shows a red warning with the fix to ask for. It worked when both cases are warned in the payment check window and in the Instrumento de Cobrança, and correct atestes and invoices show nothing new.

## 2. Out of scope

- Blocking anything: the person always decides (AGENTS.md top rule).
- Atestes with an item list (none seen so far; the ateste has only the total).
- Invoices without a readable products table (most NFS-e, scanned PDFs): no check, no warning.
- The Folha de encaminhamento.

## 3. Decisions to confirm

None open (answered in the chat on 05/12/2026, recorded in section 4).

## 4. Decided rules

- **V1 Several invoices, one value:** an ateste with 2+ invoices and exactly 1 value: `valorDaNota` (`comum/sicaf.js`) returns '' (today it returns that value for every invoice; change the test that requires it). Red warning, never blocks: "O ateste tem 2 notas e um valor só. Peça para refazer o ateste com o valor de cada nota." The IC value of each invoice stays blank for the person to fill.
- **V2 Item math:** for each row of the invoice products table (columns QUANTIDADE, UNITÁRIO, TOTAL, as `produtosDaNota` reads them), quantity × unit value must equal the row total; a difference above **1 cent per item** is an error (rounding of 4-decimal unit values is not). Red, e.g. "Item 2: 10 × R$ 10,00 = R$ 100,00, mas a nota diz R$ 110,00. Peça à empresa outra nota fiscal."
- **V3 Items sum:** the sum of the row totals must equal the invoice value; tolerance 1 cent per item. Red with both values + "Peça à empresa outra nota fiscal."
- **V4 Which invoices:** every invoice (material or service) whose PDF has the products table. Rows with a discount: compare quantity × unit − discount with the total.
- **V5 Where:** the payment check window (`conferirNota` warnings, payment flow / SICAF) and the Instrumento de Cobrança window. Red never blocks; the person can go on.
- **V6 Do not break the IC products fill** (`docs/regras/ic-produtos-da-nota.md`): today `produtosDaNota` drops rows whose math is wrong; it must keep them marked so V2 can warn, and the IC fill keeps refusing them (red, item not filled) as today.
- **V7 Console:** `Extensão IFTO: valores do ateste/nota: …` lines (number of invoices and values in the ateste, rows read, each row's math without product names, sum vs invoice value, why the check was skipped).
- Texts KISS: only the numbers and the fix, no explanation of how the extension checks.

## 5. What changes

- Sites and pages: `sei.ifto.edu.br` (payment check window, IC window). Nothing is written.
- Data read: ateste text (`lerAteste`), invoice PDF with positions (`pdfTexto`, the same reading as the IC products).
- Screens: new red lines in existing windows; no new window or setting.
- Likely code files: `comum/sicaf.js` (`valorDaNota`, `conferirNota`), `comum/instrumento-cobranca.js` (`produtosDaNota`, a pure "item math" check), `sites/sei/sicaf.js` (pass the positioned items to the check), `testes/`, `docs/regras/sicaf.md`, `docs/regras/ic-produtos-da-nota.md`.

## 6. Stages

- [ ] Stage 1 – Pure rules + Node tests: V1 (`valorDaNota` + its warning), V2–V4 (check over the products, 1-cent tolerance, discount), V6 (`produtosDaNota` keeps wrong rows marked; old IC tests still pass). Test: `npm test`, with short fixtures (the 28 invoices of `ic-valor-bruto` give real tables).
- [ ] Stage 2 – Show the warnings in the payment check window and the IC window (V5) + console (V7) + rules docs. Test: an ateste with 2 invoices and 1 value; an invoice with a wrong row (edited copy of a saved PDF, `npm run testar-navegador`).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
