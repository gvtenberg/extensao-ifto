# Instrumento de Cobrança (Contratos.gov.br)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 1–3 and 2b done (v0.40.0, merged); D45 and fixes in v0.40.1 (branch `rodada/v0.40.1`, local only, T351). Next: stage 4, planned in `instrumento-cobranca-preencher.md` (stages 4a–4c; waits for the console test F2 and the SEI inner-frame pages F3). Open: D29 (to test), D36 (user researching)
- **Requested on:** 23/11/2026 · **Deadline or priority:** …
- **Planned version:** 0.40.0 (round `rodada/v0.40.0`)

Site navigation, login and form fields: `instrumento-cobranca-site.md`.

## 1. Goal (what for)

Third CGOC payment document: register one Instrumento de Cobrança (IC) per invoice in Contratos.gov.br (even for two invoices of one company), and attach its PDF to the blank "Anexo Instrumento de Cobrança NF nº …" the extension already creates in the SEI. Starts with contracts and "empenhos substitutivos de contrato" whose Contratos.gov.br ID is known.

## 2. Out of scope

- "Importar XML NFe" (later: needs the invoice XML, untested by the user).
- Invoices without a known contract ID: finding or creating the empenho substitutivo is `empenho-substitutivo.md`.
- Reading the link from the main system (later, see D1). SIAFI appropriation (Finance does it).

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
- [x] D19 – Continuing contracts with two empenhos and different subelementos (01/12/2026, user): **postponed**; first version = one item, one subelemento. Separate items appear only when the subelementos differ: rare in continuing contracts, almost always in materials empenhos (old IC 907 of 144270, `instrumento-cobranca-antigo-contrato-144270-itens-separados.html`; the Ver page does not show the items).
- [x] D20 – Empenho substitutivo (01/12/2026, user): **postponed** (more complex); the first version covers only continuing contracts, billed every month, whose ID is fixed for the whole term (up to 10 years; the empenho may change, the ID does not). Facts: one empenho belongs to one contract only (a contract has one or more empenhos); companies issue one invoice per contract. A substitutivo gets a new ID per empenho, usually used once.
- [x] D21 – Empenho named in the ateste or invoice not found in the process (01/12/2026): yellow (it may be in another process); the user confirms the number in the summary.
- [x] D23 – How the extension learns each ID (01/12/2026, user): **on the site**. When a contract page is opened on Contratos.gov.br, the extension reads the ID from the address (`/meus-contratos/<id>/…`) and the number, company, CNPJ and UASG from the page, and asks "Ligar ao processo …?" (the user confirms). Typing by hand in the settings stays as a fallback. Needs a saved contract page.
- [x] D24 – Which ID the SEI button uses (01/12/2026, user): the SEI **process number** picks the ID; with more than one ID in the process, the contract number (or the empenho, for substitutivos, D20) read from the invoice or ateste decides; still in doubt, the user picks (D6).
- [x] D25 – Order of work (01/12/2026, user): **plan everything first**: collect the pages and answer D9–D13 before coding any stage.
- [x] D26 – IC already registered but its PDF missing in the SEI (01/12/2026, user): the extension flags both an "Anexo Instrumento de Cobrança" without a PDF and an invoice without any IC Anexo; it looks for that invoice's IC on the site by invoice number (D12) and offers to attach its PDF.
- [x] D27 – Order (01/12/2026, user): attaching the PDF of an existing IC comes before filling the 6 tabs (needs only `lista.html` and `ver.html`).
- [x] D28 – Dates (01/12/2026, user): Dt. Emissão = date printed on the invoice; Dt. Recebimento = Dt. Liquidação de Despesa = date the invoice arrived in the SEI process (how to read it in the SEI: to check); Dt. Limite Pagamento = the site's own value.
- [x] D29 – Tipo de Instrumento (01/12/2026, user, **tested on the site 01/12/2026**): only "Nota Fiscal Eletrônica" requires the key (NF-e/DANFE of materials, 44 digits), typed in "Chave NFE" **without spaces** (the DANFE prints a space every 4 digits); NFS-e = "Nota Fiscal"; Fatura = "Fatura". The 44-digit key may be typed for other types (e.g. the new NFS-e) but is not required: left blank.
- [x] D30 – After saving, read the "Visualizar" page and compare every field with what was filled; any difference = red warning, no PDF until fixed (user ok, 01/12/2026; the unstable site once changed every date by itself).
- [x] D31 – Answers of 01/12/2026 (user "ok"): Recebimento date = inclusion date of the invoice document in the SEI process; "Arquivo do Instrumento de Cobrança" = the invoice PDF taken from the SEI; Referência = month/year of "Período" written on the invoice; Histórico do contrato = the most recent termo.
- [x] D32 – Empenho balance (01/12/2026, user): when "Saldo Empenho a Liquidar" is lower than the invoice value, warn "saldo do empenho insuficiente" but still create the IC; when the balance is not shown, skip the check. v0.41.1 (03/12/2026, user): the warning shows both values ("saldo do empenho no sistema (R$ 78,62) menor que o valor da nota (R$ 1.234,56): confira o saldo real"), since the site balance is not always reliable.
- [x] D32b – Which empenho (03/12/2026, user): without an empenho on the invoice or saved for the contract, only empenhos of UG 158336 are accepted (**never pick another UG automatically**, not even the empenho written on the invoice: then a red warning) (list text "2026NE000013 - (UG 158336) - CNPJ - date - Saldo Empenho a Liquidar: 78,62"; never another UG, not even in contracts decentralized to Palmas). Search the current year; with none of the campus, the previous year (restos a pagar), then two years back. Exactly one of the campus in that year = picked; more than one = the user picks; none in the 3 years = red warning. The notice says the empenho's year ("Empenho de 2025 (restos a pagar)" in yellow when not the current year). The chosen empenho is **not saved** for the next invoice (03/12/2026, user): a contract may have several empenhos, each used by a campus coordination, and only the user knows which one the invoice uses (D37 now covers only the item).
- [x] D33 – Tributações, Atestado Por, TRD, Informações Complementares stay blank (Finance fills them); "Optante pelo simples" (01/12/2026, user): from the Simples Nacional lookup; without a lookup, from the invoice; neither = "Não".
- [x] D34 – Items of a continuing contract (01/12/2026, user): **one item for all posts**, quantity 1, unit value = total = invoice value (as IC 1238 and the other contracts). Item values come from the apostilamento in the bidding contract: not read by the extension. Possible later: save each item's quantity and unit value in the settings and ask to update them when the value changes.
- [x] D35 – Tipo Lista (Fornecimento de bens, Locações, Pequenos credores, Prestação de serviços, Realização de obras, Vinculações específicas) (01/12/2026, user): **asked every time** the user starts the IC; usually Prestação de serviços or Fornecimento de bens, sometimes another.
- [x] D37 – "Itens do histórico" with several items (01/12/2026, user): the user picks the item the first time; saved with the contract ID and reused (asked again if it leaves the histórico).
- [x] D38 – Justificativa Dt. Limite Pagamento (01/12/2026, user): blank when the date is the site's own; if the site demands it, stop and ask the user.
- [x] D39 – Version (01/12/2026, user): stage 1 starts in a new round, after round v0.39.0 (printing) is merged.
- [x] D40 – Saving a contract (01/12/2026, user; refines D23, D35): on the site's "Cadastrar instrumento de cobrança" page (`…/<id>/instrumento-cobranca/create`, whose header has Unidade, Contrato, Fornecedor with CNPJ) a box asks "Salvar este contrato para o processo …?" with the Tipo Lista; the process number comes from the SEI click and can be corrected; "Salvar" keeps process, ID, contract, company, CNPJ, UASG and Tipo Lista; "Agora não" saves nothing. Saved contract = Tipo Lista reused (useful for continuing contracts); not saved = asked every time. Typing in the settings stays as a fallback.
- [x] D41 – SEI button (01/12/2026, user): exactly the SICAF rules (option "Automática" = CGOC only, process with an invoice after the last Folha), plus the new option on; saved contract = opens the create page of its ID; none = opens Contratos.gov.br and waits for D40.
- [x] D42 – Missing or empty documents (01/12/2026, user): the bar notice that counts invoices without SICAF or Simples also counts invoices without TCU (when chosen) or without Instrumento de Cobrança, including an IC Anexo **with a name but no PDF** (many processes have it). In the invoices window, the Instrumento de Cobrança box looks for the IC PDF on Contratos.gov.br and puts it into the empty Anexo (blank documents are reused, as today, after the confirmation window).
- [x] D43b – TCU lookup (01/12/2026, user): no tab; the extension makes the same public requests as the page's "Consultar" and "Baixar PDF" (`/api/rest/publico/certidoes/<CNPJ>`, JSON and PDF); a register down (e.g. CNJ) does not block: the PDF goes in with a yellow warning and the "consultar manualmente" link, no retry. Saved boxes: checkbox "Usar estas caixas sempre neste processo" in the invoices window (per process). Changed the same day (user): the boxes became 4 on/off buttons without explanations, and the choice is saved by itself at each search (`caixasParaGuardar`).
- [x] D43 – TCU (01/12/2026, user): when the TCU box is checked, the extension fetches the Consulta Consolidada do TCU too (a new stage; needs saved TCU pages first, rule "External sites: evidence first"). Most processes use SICAF + Simples + IC; a few swap SICAF or Simples for the TCU: after a search the extension asks to save the boxes chosen for that contract/process and reuses them.
- [x] D44 – One invoices window (01/12/2026, user): the SICAF, Simples, TCU and Instrumento de Cobrança boxes start checked **only for what the extension did not find** in the process (IC missing → only IC checked, and the search brings only it). The user may also check a document already there (e.g. SICAF: the companies' certificates expire, so a process stopped for a long time, waiting for budget to reinforce an empenho, should get a new SICAF): the extension then fetches and includes it again. Changes today's rule in `regras/sicaf.md` ("a Sicaf/Consulta already there is never added again") only when the user checks it (stage 2).
- [x] D45 – No saved contract, from the invoices window (02/12/2026, user): the notice "this process has no linked contract" has the button "Abrir Contratos.gov.br" (a click, not automatic). It leaves process + the invoice's CNPJ for 2 hours and opens the site's contract list (`contratos.comprasnet.gov.br/gescon/contrato`, as in the saved page). There the extension removes the filters ("Remover filtros"), searches the formatted CNPJ in "Pesquisar" and lists the contracts found (ID from the "Visualizar" link); the person clicks one and the create page opens with the D40 box. The list only shows the unit (UASG) in use: with none found, the box says the contract may belong to another UASG, to change the unit on the site and click "Procurar de novo" (the extension does not switch units). The button asks the background to open the tab and handle the login like the SICAF: on the site's login page it clicks "Entrar com gov.br" (`#acessogov`) once; on the Gov.br login page it clicks SerproID once, only with the `entrarComSerproId` option on (QR code and code stay with the person); after the login the site goes to its home and the tab returns to the list (up to 3 times). Not tested on the real site (T351).
- [ ] D36 – Tipo Lista suggestion rule (**pending, user will research**): a materials empenho (339030 or 449052) = Fornecimento de bens; a services empenho may also be goods (e.g. meals contracted as a service but paid as material). Follow the invoice (DANFE = goods, else services) or the empenho? Until then, no preselection.
- [x] D22 – Help with the step-by-step of adding an IC, so a newcomer can do it alone (24/11/2026): both a full help page in the extension and "Ajuda" buttons (SEI IC window and Contratos.gov.br pages) opening it at the current step. Includes the steps by hand of `empenho-substitutivo.md`.

## 4. Decided rules

- **Steps by hand today** (user, 23/11/2026): open the contract's IC list → "Cadastrar instrumento de cobrança" → fill almost all of the 6 tabs (Dados básicos, Itens, TRD, Outras Informações, Tributações, Liquidação) → save (the site returns to the list) → filter Situação = Pendente → find the IC by the invoice number → "Ver" → print the page to PDF → attach it to the SEI process. Finance of each IFTO unit later appropriates it in SIAFI.
- **What the invoice mentions** (user, 24/11/2026): not always the empenho. Continuing contracts: usually only the contract number. Materials: usually the empenho, in the footer. A missing empenho on the invoice is normal, not a divergence.
- **Empenho number:** written as 2026NE123 or 2026NE000123 (the empenho itself uses 2026NE123); both are the same empenho. Contratos.gov.br accepts **only 2026NE000123** (6 digits after NE): convert when filling. Reading both forms already exists (`empenhosDoTexto` and `lerAteste` in `comum/sicaf.js`, both give 2026NE123; checked 24/11/2026); new: the 6-digit form, with an automated test.
- **Empenho in the process** (user, 24/11/2026): the empenho that pays the invoice or bill is almost always in the same SEI process, so the extension checks that the empenho named in the ateste or invoice exists there. "Almost always": not found is not proof of an error (D21).
- **Atestes** do not always mention the empenho; the CGOC wants to make it mandatory (D16 meanwhile).
- **Why the checks matter:** one IC per invoice even for the same company; the CNPJ must match the process's contract and the ateste, since a wrong one would register the payment in another company's contract.
- **Empenho substitutivo** (never a continuing contract): the invoice items are registered in the IC, then their values are entered added up per subelemento de despesa, read from the empenho in the process (usually named in the ateste; the CGOC wants that to become mandatory). Continuing contracts: almost always one subelemento, so this step is skipped; a few use two empenhos (D19).
- Example: ID 144270 = contract 11/2022, RG SEGURANÇA E VIGILÂNCIA LTDA, CNPJ 13.019.295/0002-70, process 23236.010039/2022-91. A continuing contract's payment process has invoices of that company and contract only.
- Addresses: list `https://contratos.sistema.gov.br/meus-contratos/<id>/instrumento-cobranca`; form `…/instrumento-cobranca/create` (may be opened directly).
- Saved per link: process, ID, number, company, CNPJ, UASG.
- Before filling: invoice × ateste × contract. Invoice × ateste exists (`regras/sicaf.md`, "Invoice × ateste check"); new: CNPJ × contract, value × earlier ICs, duplicates. Today's value check only looks for the ateste value anywhere in the invoice (may match the net value) and cannot check scanned invoices.
- Value: nearly the same every month; changes with aditivo/apostilamento; lower with a glosa.
- After saving the site returns to the list. Filtering Situação = Pendente shows ICs of every IFTO unit, plus old paid ones left pending by SIAFI sync errors: **identify by the invoice number** (and company, value, month), never by "Pendente" alone. Then "Ver" → PDF → SEI.
- Site down or slow (the 525 page seen on 23/11/2026): general rule "External systems can be down". After an uncertain save, never save again before looking for the invoice in the list.

## 5. What changes

- Sites: `contratos.sistema.gov.br` (new **optional** permission, off by default, explained in the settings) and the SEI process screen.
- Data read: invoice, ateste, empenho, list of ICs. Written: IC in Contratos.gov.br; PDF in the SEI Anexo.
- Screens: settings (links process → ID), SEI bar button, summary window, notices on the site.
- Samples (01/12/2026, user): the site changed in the last two weeks, so **only pages saved from 01/12/2026 on count**, in `ferramentas-de-teste/paginas-contratos-ic-2026-12/` (outside git); the older folders `paginas-contratos-instrumento-cobranca/` and `paginas-contratos-empenhos/` are outdated (kept, not used). Needed, copied with F12 > Inspector > right-click `<html>` > Copiar > HTML externo, without saving the form on the site: `contrato.html` (a contract's own page, D23), `formulario.html` (create page; ideally one copy per tab after clicking it), `lista.html` (IC list with rows), `ver.html` (an IC's "Ver" page), and for substitutivos `formulario-substitutivo.html` (form with an item added in the Itens tab) plus an invoice + empenho + ateste with two or more subelementos.

## 6. Stages

Provisional, to review after the open decisions (continuing contracts first, as they are simpler):

- [x] Stage 1 (v0.40.0, 01/12/2026) – Optional permission; process → ID links saved on the create page (D40) and typed in the settings; SEI button opens `…/<id>/instrumento-cobranca/create` on the right ID (D24, D41)
- [x] Stage 2 (v0.40.0, 01/12/2026) – Missing IC PDF (D26, D27): count empty IC Anexos (name, no PDF) and invoices without one in the bar notice; the invoices window's IC box finds the IC on the site by invoice number and puts its PDF into the Anexo (D42); boxes as D44 (Crítico)
- [x] Stage 2b (v0.40.0, 01/12/2026) – TCU lookup and boxes saved per contract/process (D43; needs saved TCU pages)
- [x] Stage 3 (v0.40.0, 01/12/2026) – Checks (contract, value, duplicate) with the double warning (D14), no writing; same double warning in the SICAF/Simples search (D15)
- [ ] Stage 4 – Fill the 6 tabs without saving (Crítico): own spec `instrumento-cobranca-preencher.md` (4a–4c)
- [ ] Stage 4b – Empenho substitutivo: items and totals per subelemento from the empenho (Crítico) — **postponed** (D20)
- [ ] Stage 5 – Summary, save, find the new IC and attach its PDF (reuses stage 2) (Crítico)
- [ ] Stage 6 – Help page and "Ajuda" buttons (D22)
- [ ] Stage 7 – README, rules, tests, end of the improvement

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
