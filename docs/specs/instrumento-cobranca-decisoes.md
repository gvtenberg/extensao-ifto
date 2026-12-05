# Decisions of the spec instrumento-cobranca

**Sections**: 3. Decisions to confirm

Continuation of `instrumento-cobranca.md` (moved on 03/12/2026 to keep files small).

## 3. Decisions to confirm

- [x] D1 – Where the link payment process → ID is saved? Answer (23/11/2026): in the extension now; later read from the main system through an API, possibly public without login (data already public in the Reitoria's Painel de Gestão). Never straight from the spreadsheet.
- [x] D2 – Who saves the IC? Answer: the extension, after the user confirms a summary with all values.
- [x] D3 – UASG? Answer: 158131 (Reitoria) for this contract; so saved per contract (others may be 158336).
- [x] D4 – Value different from earlier months? Answer: higher = red, two confirmations (D14; possible aditivo/apostilamento); lower = yellow (possible glosa).
- [x] D5 – Empenho substitutivo: its own ID, one per empenho.
- [x] D6 – More than one ID per process? Answer: yes; with more than one, the extension asks which for each invoice.
- [x] D7 – Several invoices: one at a time (summary, click, save, next).
- [x] D8 – Doubt (scanned invoice, missing field, value refused by the site; data that was read and differs follows D14): do not save; fill what is possible, highlight the doubt, leave the form open and the user clicks Salvar.
- [x] D9 – Fields of the 6 tabs: answered by D28, D31, D33–D38 (01/12/2026).
- [x] D10 – IC PDF (01/12/2026, user): the extension builds it from the "Visualizar" page (`…/<ic>/show`) with `comum/pdf-texto.js`, like the Simples Nacional PDF: real text, no print window; then attaches it to the SEI Anexo.
- [ ] D11 – Value check against earlier ICs: **postponed** (user, 01/12/2026). The IC list shows ICs of every IFTO unit, not only Campus Palmas.
- [x] D12 – Invoice already registered: the site refuses a repeated invoice; the extension checks too and never registers again. Answer (01/12/2026): warn "Esta nota já tem Instrumento de Cobrança" and offer to put that IC's PDF into the SEI Anexo.
- [x] D13 – UASG open on the site differs from the contract's (01/12/2026): warn and stop ("Troque a UASG para <n> no site e clique de novo"), nothing filled. Review after testing (user recalls ICs are made in the UASG that published the contract, today 158131).
- [x] D14 – Different value or wrong CNPJ (23/11/2026): never goes on by itself; the divergence is shown very clearly (both values side by side); to go on, the user confirms **twice** (the warning appears two times). Applies to invoice × ateste, invoice × contract CNPJ (wrong CNPJ) and value higher than earlier months.
- [x] D15 – Same two confirmations in the SICAF/Simples search, for value or CNPJ (today one extra click). Update `regras/sicaf.md` when coded; the other red warnings there stay with one extra click. Coded in v0.40.0 (stage 3). Value × earlier ICs stays postponed (D11).
- [x] D16 – Empenho substitutivo, ateste without the empenho (23/11/2026): yellow notice "O ateste não menciona o empenho" and a list of the empenhos found in the process; the user picks (only one: preselected, still confirmed). Order of the list: empenho of the invoice's company nearest to the invoice in the tree comes first and preselected (user, 24/11/2026: there is almost always only one per company near the invoice); other cases when they come up.
- [x] D17 – Invoice item → subelemento: the empenho lists each item under its subelemento; matched with the invoice item by description, quantity or value.
- [x] D18 – Item not matched for sure, partial delivery, several empenhos or subelementos, discount or freight (01/12/2026): never guess; the user picks the subelemento in the summary and can only go on when the sum equals the invoice value.
- [x] D19 – Continuing contracts with two empenhos and different subelementos (01/12/2026, user): **postponed**; (05/12/2026, user) still no new code: the extension never guesses the value per empenho when 2+ valid empenhos have saldo, the person fills the rows; continuing contracts rarely name the empenho in the ateste, so the ateste is not a source here; with only one empenho named, as today; the sum check already exists (confirmation on save when the Empenho values do not add up to the invoice, `problemasAoSalvar`, v0.41.2). Filling the rows from the empenho data: future (`ideias.md`, empenho items × invoice items). F24 discarded (`ideias.md`). Earlier text: first version = one item, one subelemento. Separate items appear only when the subelementos differ: rare in continuing contracts, almost always in materials empenhos (old IC 907 of 144270, `instrumento-cobranca-antigo-contrato-144270-itens-separados.html`; the Ver page does not show the items).
- [x] D20 – Empenho substitutivo (01/12/2026, user): **postponed** (more complex); the first version covers only continuing contracts, billed every month, whose ID is fixed for the whole term (up to 10 years; the empenho may change, the ID does not). Facts: one empenho belongs to one contract only (a contract has one or more empenhos); companies issue one invoice per contract. A substitutivo gets a new ID per empenho, usually used once.
- [x] D21 – Empenho named in the ateste or invoice not found in the process (01/12/2026): yellow (it may be in another process); the user confirms the number in the summary.
- [x] D23 – How the extension learns each ID (01/12/2026, user): **on the site**. When a contract page is opened on Contratos.gov.br, the extension reads the ID from the address (`/meus-contratos/<id>/…`) and the number, company, CNPJ and UASG from the page, and asks "Ligar ao processo …?" (the user confirms). Typing by hand in the settings stays as a fallback. Needs a saved contract page.
- [x] D24 – Which ID the SEI button uses (01/12/2026, user): the SEI **process number** picks the ID; with more than one ID in the process, the contract number (or the empenho, for substitutivos, D20) read from the invoice or ateste decides; still in doubt, the user picks (D6).
- [x] D25 – Order of work (01/12/2026, user): **plan everything first**: collect the pages and answer D9–D13 before coding any stage.

D26 onward: `instrumento-cobranca-decisoes-2.md`.
