# Instrumento de Cobrança (Contratos.gov.br)

**Sections**: 1. Goal (what for) · 2. Out of scope · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 1–5 done (stage 5 = F16/F17 in v0.41.1; substitutivo empenhos = `feitas/instrumento-cobranca-preencher.md` 4d1–4d3, v0.45.0); stage 6 discarded (05/12/2026); manual tests T353–T389 open. Left: code D36 (Tipo Lista "Fornecimento de bens" for materials empenho), then move this spec to `feitas/`. D11 postponed; D19 reviewed 05/12/2026 (no new code, the person fills 2+ empenho rows; F24 discarded).
- **Requested on:** 23/11/2026 · **Deadline or priority:** …
- **Planned version:** 0.40.0 (round `rodada/v0.40.0`)

Site navigation, login and form fields: `instrumento-cobranca-site.md`.

More on this subject: `instrumento-cobranca-decisoes.md` (3. Decisions to confirm).

## 1. Goal (what for)

Third CGOC payment document: register one Instrumento de Cobrança (IC) per invoice in Contratos.gov.br (even for two invoices of one company), and attach its PDF to the blank "Anexo Instrumento de Cobrança NF nº …" the extension already creates in the SEI. Starts with contracts and "empenhos substitutivos de contrato" whose Contratos.gov.br ID is known.

## 2. Out of scope

- "Importar XML NFe" (later: needs the invoice XML, untested by the user).
- Invoices without a known contract ID: finding or creating the empenho substitutivo is done in `feitas/instrumento-cobranca-preencher.md` (4d1–4d3).
- Reading the link from the main system (later, see D1). SIAFI appropriation (Finance does it).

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
- [x] (coded up to v0.45.0, waiting for tests) Stage 4 – Fill the 6 tabs without saving (Crítico): own spec `feitas/instrumento-cobranca-preencher.md` (4a–4e, 4d1–4d3)
- [x] Stage 4b – Empenho substitutivo: done in `feitas/instrumento-cobranca-preencher.md` 4d1–4d3 (v0.45.0, F15, F22, F23, F25, F26). Two empenhos with different subelementos: postponed (D19).
- [x] Stage 5 (v0.41.1) – After "Salvar" the extension builds the IC PDF and goes back to the SEI, proposing the invoice's empty Anexo (F16, F17 in `feitas/instrumento-cobranca-preencher-decisoes.md`).
- [-] Stage 6 – Help page and "Ajuda" buttons (D22): discarded 05/12/2026 (user: the extension already guides a newcomer).
- [ ] Stage 7 – Code D36 (small fix, no new spec); README and rules already done; then move this spec and its decision files to `feitas/`.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
