# Direct query of the empenho balance

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 1 to 3 coded in v0.57.0 (21/12/2026), waiting for the user's tests; stage 4 decided on 23/12/2026, last tests pending; stage 5 (wrong total) proposed
- **Requested on:** 21/12/2026 · **Priority:** stage 1 first, the oldest-empenho rule depends on it (section 2)
- **Planned version:** 0.57.0

## 1. Goal (what for)

Read the current balance of an empenho straight from Contratos.gov.br, without choosing the subelemento and waiting for the screen. It worked when the Instrumento de Cobrança (IC) window lists every campus empenho of the contract with its balance. The same reading will serve other parts of the extension later.

## 2. Out of scope

- **Always using the oldest empenho with balance** in continuing contracts: own spec, `empenho-mais-antigo-com-saldo.md`.
- Empenhos of units other than UG 158336 (stages 1 to 3). The menu of stage 4 lists them, always after the ones of 158336, the only UG the extension is tested with.
- Splitting an invoice between two empenhos (D19 of the IC spec, still postponed).
- Saving balances: every reading is made at the moment, nothing is stored.

## 3. Decisions to confirm

- [x] D1 - Where does the oldest-empenho rule go? (21/12/2026) Only recorded as pending, high priority.
- [x] D2 - What does the IC window show? (21/12/2026) The list of the campus empenhos of the contract with the balance, the one in use marked.
- [x] D3 - What if the direct query fails? (21/12/2026) Use today's way (choose the subelemento and wait for the site to write the balance).
- [x] D4 - Can the person change the empenho in the list? (21/12/2026) Yes: a click chooses it in the site's field. Nothing is saved.
- [x] D5 - Which empenhos are listed? (21/12/2026) Current year and the two before; the ones with 0,00 at the end, in grey.
- [x] D6 - Invoice without an empenho and several of the campus in the contract? (21/12/2026) The extension still does not choose; it shows the list and the person picks.
- [x] D7 - Menu "Consultar Saldo Empenho"? (21/12/2026) Last stage, blocked until we know where the site gives the id from the number.
- [x] D8 - IC with two or more empenho rows: what does the click do? (21/12/2026) Nothing: the list only shows the balances and the person changes the empenho on the site.
- [x] D9 - Do empenhos with several subelementos, whose balance can now be read, count for the 0,00 swap? (21/12/2026) Yes, with the same yellow warning; the person chooses the subelemento.
- [x] D10 - (stage 4) How does the menu work? (23/12/2026) The person types the number, the extension searches the minutas, shows the empenhos found, the person picks one and sees the total balance and the balance of each subelemento when there is more than one. Not in the list: offer the UG switch and search again.
- [x] D11 - (stage 4) Which UGs are listed? (23/12/2026) All the issuing UGs, 158336 always first.
- [x] D12 - (stage 4) Only one empenho found? (23/12/2026) Shows the balance at once, without a click, with the UG and the supplier visible.

## 4. Decided rules

**Balance**
- `GET /consultasaldocontabilempenho/<empenho id>/0`, only with ids that came from the site's own list. Never a typed or guessed id: an id that does not exist also answers "0,00".
- The whole answer, trimmed, must match `^\d{1,3}(\.\d{3})*,\d{2}$`; only then `centavos` is used (alone, it accepts a value inside HTML and drops the minus sign). Anything else (empty, HTML, negative, error, no answer in 15 s) = **not read**, never zero.
- Not read: the empenho in use falls back to today's way (D3), which calls the same route with the real subelemento. With the site down both fail: the IC is filled without a balance warning. The other empenhos show "saldo não lido".

**Empenho list**
- POST through the site's jQuery to the `data-data-source` of the empenho field (it already has the contract id), with `q` = "<year>NE" and `page`: one search per year, following `current_page`/`last_page` when they come, at most 20 pages per year. Remove repeated ids, then filter with `empenhosDoAno` (UG 158336 in the text).
- All requests: `global: false` (the site restarts its progress bar otherwise) and `timeout: 15000`; at most 4 balances at a time.
- List not read: the IC stays filled and the window shows "Não consegui ler os empenhos do contrato."

**Which empenho is filled in**
- As today (D32, D32b, v0.55.7), the 0,00 swap included. Balance below the invoice value: yellow warning only. Two expected differences: D9, and all pages of the year count, not only the first. A candidate not read does not count and goes to the console.

**Window**
- The list "Empenhos do campus" is read after "Cadastro preenchido (não salvo)" appears, with the line "Lendo os saldos…"; it never delays the filling and does not appear when nothing was filled.
- Order: with balance, oldest first (year, then number, compared as numbers); then "saldo não lido"; then 0,00 in grey. All campus empenhos of the 3 years are shown. The empenho in use always appears, even if older.
- The mark "em uso" follows the site's field, read every second. The list shows only the balance of the direct query, never the text of the site's field, which can hold an old one.
- Closing the window stops the reading and any change in progress with the event `extensao-ifto-ic-parar` **only**. Never send `icCancelar` here: it erases `icEsperaSalvar`, and the PDF would not go to the SEI after saving. Each new request starts with `parado = false`.

**Click (change the empenho)**
- Only with one empenho row (D8). Uses `escolherNaBusca` (search by `empenhoLongo`; accepts only `empenhoCombina` and `empenhoDoCampus`).
- The site chooses the subelemento by itself when there is only one: wait up to 15 s. If it does not come, show "Escolha o subelemento." and leave it to the person.
- One change at a time: the list is disabled until it ends. The site does not check whether a late answer still belongs to the chosen empenho, so two quick changes could mix subelemento and balance.
- The row value is written only when empty; a value already there is never overwritten. The person still clicks the site's save button.
- Afterwards the window updates the lines of empenho, balance, subelemento and value, and removes the red border of the fields filled.

**Menu "Consultar Saldo Empenho" (stage 4)**
- The total is the **sum of the subelementos**, never `/0`, which can be old or wrong (measured on 23/12/2026: `../referencias/contratos-gov-br.md`).
- Item in the side menu of `contratos.comprasnet.gov.br`, Gestão orçamentária, below "Empenho"; opens an extension window with one field.
- Accepts "2026NE123" and "2026NE000123"; always searches the long number, in the year of the number.
- Each row of the list: number, issuing UG, supplier. The same number exists in several UGs with different ids: the UG is always on the screen, also next to the balance.
- The id comes from the CNPJ, UG and number of the chosen row, exact number only. No id, or more than one: say so, never show a balance.
- Balance not read = "saldo não lido", never 0,00. Never show the values saved on the site as the balance. One subelemento not read: the others are shown and the total is "não lido".
- Not found: "Não encontrei o 2026NE123 na UG <header UG>." with "Trocar UG/UASG" and "Procurar novamente".

**Console:** empenho, id, balance, time taken, and the reason when it was not read.

## 5. What changes

Pages, files, helpers to reuse and how the site answers: `consulta-direta-saldo-empenho-tecnico.md` (**read it before coding any stage**).

## 6. Stages

- [x] **Stage 1 - Direct reading in the IC.** `comum/saldo-empenho.js` and the two readers in `ic-pagina.js`. `conferirSaldoDoEmpenho` uses the id that `escolherNaBusca` already returns (`valor`). Only when that balance is 0,00 it reads the list of the same year and queries the other campus empenhos, without selecting them; if the list cannot be read, today's loop. Same texts on the screen as today.
  - First make T371 independent of the date: it has 2026, 2025 and 2024 fixed and fails from 01/01/2027, with or without this work. New tests also compute the years from today.
  - Unit tests: value, 0,00, empty, HTML, HTML with a value inside, negative, error.
  - Browser tests: T371 and T614 pass; the fake route answers empty only for `/<id>/0` and the fallback finds the balance; both fail and the IC is still filled; swap by an empenho with several subelementos (D9).
- [x] **Stage 2 - List in the window, only showing.** Uses the list reader of stage 1 for the 3 years. Also shown when the extension did not choose (D6).
  - Browser tests: 3 years, 0,00 at the end, another UG absent, one not read, two pages, list not read, window closed during the reading with `icEsperaSalvar` still saved.
- [x] **Stage 3 - Change by click.** The filling of the row (subelemento, value, balance warning) becomes one function, used by the first fill and by the click.
  - Browser tests: the click changes the field and sends no save request; second click ignored during a change; several subelementos; typed value kept; two rows = no change (D8).
- [ ] **Stage 4 - Menu "Consultar Saldo Empenho" (waits for the tests).** Rules: section 4, D10 to D12. Routes and what was checked: `../referencias/contratos-gov-br.md` (**read it first**). From UG 158131 the id of an empenho of 158336 is found (site, 23/12/2026).
  - Reuse: `empenhoLongo`, `lerSaldo`, `enderecoDoSaldo`, `quadroContratos`, `trocarUasgJanela`.
  - Checked on the site (23/12/2026): balance and subelemento list outside the IC page. Still to test: the subelementos equal to the SIAFI (T637); the first subelemento read last; login only on `comprasnet`.
- [ ] **Stage 5 - Stop using `/0` in the IC (proposed 23/12/2026, waits for the user's yes).** The window list (stage 2) shows `/0`, which can be old, and the double check compares it with the sum: after one reading of an empenho with several subelementos the two differ, and the balance is treated as not read. Use the sum of the subelementos in both. First a test that reproduces it.
  - Browser tests: short and long number, 158336 first, one result, not found, balance and subelementos not read, two UGs with the same number.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (in Portuguese). One of them, critical: compare the balance shown with the SIAFI for an empenho that had a reforço, anulação or appropriation on the same day.
