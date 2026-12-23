# Oldest empenho with balance

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code; reviewed three times against the code on 23/12/2026
- **Requested on:** 21/12/2026 · **Priority:** urgent, turn of the year
- **Planned version:** the next free one when stage 1 starts (one version with every stage, D8)

## 1. Goal (what for)

In continuing contracts the Instrumento de Cobrança (IC) uses the oldest campus empenho with balance, restos a pagar included, and splits the invoice between empenhos when one balance is not enough. It worked when, in January, an invoice that names no empenho is filled with the 2025 empenho until its balance ends.

## 2. Out of scope

- Contracts of type Empenho (material): the empenho is the contract itself, so the choice does not change. Only the subelemento rule (D10) and its double check also apply.
- Empenhos of units other than UG 158336, or older than two years before the current one.
- Guessing which subelemento or coordination an invoice belongs to: those contracts go to the exception list (D4).
- Two invoices counting on the same balance before the first is liquidated (the site only lowers it then): no warning, because the ateste and the apropriação already catch it (23/12/2026).
- The empenho written in the Folha de Encaminhamento: it still comes from the PDF or the ateste, so it can differ from the one of the IC.
- Saving balances or the chosen empenho for the next invoice.

## 3. Decisions to confirm

All answered on 23/12/2026.

- [x] D1 - The documents name an empenho and there is an older one with balance? Keep the named one, with a yellow warning.
- [x] D2 - The oldest balance is lower than the invoice? Split the invoice between empenhos.
- [x] D3 - Contract 63/2024 (each empenho belongs to one edital)? List of exceptions in the settings, already with 63/2024. There the empenho of the ateste counts; without it, the person picks.
- [x] D4 - Other contracts whose empenhos serve different things? A few; the person adds them to the same list.
- [x] D5 - Does a number found only in the names of the SEI tree documents count as named? No: the oldest is used.
- [x] D6 - The named empenho has no balance? With 0,00, use the oldest with balance (split if needed). Above zero but below the invoice, keep it with today's yellow warning.
- [x] D7 - Two empenhos do not cover the invoice? Use as many as needed, one row each. If all together are not enough, the rest goes to the last one, with a red warning.
- [x] D8 - Delivery? Everything in one version.
- [x] D9 - Old or unstable balance? Check it twice, with the direct query and the balance written by the site.
- [x] D10 - The empenho has several subelementos, each with its own balance? Invoice equal to the sum of the balances: one row per subelemento, filled. Otherwise the person picks the subelemento, with a warning if its balance is not enough.
- [x] D11 - In a split, an empenho used whole has several subelementos with balance? One row per subelemento.
- [x] D12 - Several subelementos, only one with balance? The person still picks.
- [x] D13 - Change of empenho by click in the window? Same subelemento rule as the first filling.

## 4. Decided rules

**Named empenho**
- Named = linked to that invoice in the ateste, written on the invoice, or picked by the person in the SEI window. An ateste or invoice with several different empenhos and none linked to this invoice names nothing, also when they are on the same line of the ateste (today the first one is taken, which in 63/2024 may be of another edital). A pre-selected PDF counts only if its number is named; from the tree names alone it does not (D5).
- Several PDFs ticked by the person: the first is used, as today, with yellow "Você marcou também o 2026NE20: confira a divisão."
- With balance: stays. If an older campus empenho has balance: yellow "O 2025NE45 é mais antigo e tem saldo (R$ 1.234,56)." An older one not read goes only to the console.
- Balance not read: stays, today's way; the older ones are still checked.
- With 0,00: goes to the choice below, with "O 2026NE12 está sem saldo: usei o 2025NE45." No other with balance read: stays, with today's "escolha o empenho certo".
- "Usar mesmo assim" (empenho from outside the process, number unknown): only one candidate, it is used, as today; more than one, field empty, yellow "Você indicou um empenho de fora do processo: escolha na lista."
- Of another UG or not in the site's list: today's red warning, no choice.

**Double check of the balance** (D9): a balance counts only when the total of the empenho is equal to the sum of its subelementos, 0,00 included. The empenho put in a row is checked again with the balance the site writes. Steps and notices: "Double check" in the technical file.

**Choice (nothing named, or named with 0,00)**
- Candidates: campus empenhos of the contract, current year and the two before, by year and number, compared as numbers. 0,00 is skipped (the list in the window shows it in grey). No candidate: today's red message.
- The oldest covers the invoice: one row. This replaces "exactly one in the year, otherwise the person picks" (D32b) and "exactly one that covers" (v0.55.7).
- It does not cover: split. Invoice value not read: the oldest, no split, yellow "Não li o valor da nota: confira os valores.", because the check on save has nothing to compare.
- Nothing named and all with 0,00: field left empty, red "Nenhum empenho do campus tem saldo: escolha."
- **Balance not read is never zero.** A candidate not read is not used, and the notice names it: "Não consegui ler o saldo do 2025NE45: confira."
- Nothing named, no candidate with balance and exactly one not read: that one is used, with the "Não consegui ler o saldo" notice (as today with a single candidate).
- List not read, or nothing named, no candidate with balance and two or more not read: today's way, plus yellow "Não li os saldos: pode haver empenho mais antigo."

**Split** (D2, D7): oldest first, one row per empenho, adding up exactly to the invoice. Full rules: `empenho-mais-antigo-com-saldo-divisao.md`.

**Several subelementos** (D10 to D13): `empenho-mais-antigo-com-saldo-subelementos.md`.

**Exception list**
- Setting "Contratos sem a regra do empenho mais antigo", one number per line, default `63/2024`. Zeros on the left do not matter ("00063/2024" is the same). A line out of the format is reported and skipped; the others are saved.
- In these contracts: named empenho stays, no "older" warning and no swap, not even with 0,00 (today's yellow warning). Nothing named: field empty, red "Escolha o empenho na lista."
- Contract number not read on the page: treated as an exception, with yellow "Não li o número do contrato: confira o empenho."

**Always:** the extension only fills; the person checks and saves on the site. Console: candidates with balance, the reason for the choice, each confirmation and each row.

**Limit:** a wrong value the site always repeats is only seen in the SIAFI (critical test).

## 5. What changes

Pages, files, helpers to reuse and tests that change: `empenho-mais-antigo-com-saldo-tecnico.md` (**read it before coding any stage**); split: `empenho-mais-antigo-com-saldo-divisao.md` (stages 1 and 4); subelementos: `empenho-mais-antigo-com-saldo-subelementos.md` (stages 1, 3 and 5).

## 6. Stages

All in the same round; published only after stage 6.

- [ ] **Stage 1 - The rule and the origin of the empenho.** `escolherEmpenhos`, `linhasPorSubelemento`, `saldoConfirmado` and the "named" mark in the package; nothing changes on the page yet. Test: `npm test` with every case of section 4 (named, 0,00, not read, 0,00 plus one or two not read, split in 2 and 3, total equal to the sum, different and failed, not enough, exception, no value; ateste with two empenhos, on one line and on two; "Usar mesmo assim"; empenho only in the tree; subelementos: exact sum, one cent off, one with 0,00, only one with balance, one not read, no value).
- [ ] **Stage 2 - Exception list in the settings.** Field, reading, skipped lines, copy to file and back. Test: `npm test` and the browser test of the settings page.
- [ ] **Stage 3 - Oldest on the page, one row.** Reading of the subelementos (list and balances), the rule, the double check, the exception and the type Empenho flag. When it would split, one row and the balance warning. The check on save starts before the filling and works after a refused save. Test: browser tests, updated ones included, plus: `/0` always wrong (0,00 and higher), site's answer different, late answer of an earlier choice, balance never confirmed, refused save with a wrong sum.
- [ ] **Stage 4 - Split.** Row index in the helpers, rows 1 onward, one row per empenho. Test: browser tests with 2 and 3 rows, balance corrected by the site after row 0, not enough, window closed between rows and then save (asks for confirmation), row not created.
- [ ] **Stage 5 - Subelementos.** One row for each, the warning when the person picks. Test: browser tests with 3 subelementos (exact sum, another value, only one with balance, one not read), balance changed after the rows, contract of type Empenho, exception list, split with an empenho used whole, change by click with and without typed values, warning shown and removed.
- [ ] **Stage 6 - Closing.** `docs/regras/nota-empenho.md`, a note in D32b, manual (`docs/manual/`), history, `npm run testar-navegador`, spec to `feitas/`.

## 7. Manual tests

Go to `TESTES-PENDENTES.md` (in Portuguese), from the next free number (T674 on 23/12/2026).

- Invoice equal to the sum of the subelementos: one row for each; another value: the person picks and sees the warning.
- Invoice that names no empenho: the oldest with balance.
- Ateste that names a newer one: it stays, with the warning.
- Contract 63/2024: the empenho of the ateste.
- **Critical:** invoice split between two empenhos, checked and saved on the site; compare rows and balances with the SIAFI.
