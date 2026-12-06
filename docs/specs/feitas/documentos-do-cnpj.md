# Documents for a selected CNPJ (choice window)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.40.0, stages 1–3), waiting for tests T342–T349
- **Requested on:** 01/12/2026 · **Deadline or priority:** same round as the Instrumento de Cobrança
- **Planned version:** 0.40.0 (round `rodada/v0.40.0`, one version per round)

## 1. Goal (what for)

Selecting a CNPJ in the SEI lets the user choose which documents to add for that company (SICAF, Consulta Simples Nacional, Consulta TCU, Instrumento de Cobrança), in any process and any position in the tree. Origin: process 23236.012601/2024-82, where the invoice, its documents and an empty "Anexo Instrumento de Cobrança" sit **before** the last Folha de Encaminhamento (sent for payment while the IC system was down), so the invoices window sees nothing pending (rule D10 in `regras/sicaf.md`). It worked when the user selects the CNPJ in that ateste and the IC PDF lands in the empty Anexo after confirming.

## 2. Out of scope

- The invoices window and its "after the last Folha" rule (D10) stay as they are.
- Opening invoice PDFs to list a company's invoices (processes may have 100+ invoices).
- Own settings for the bidding team (`ideias.md`).

## 3. Decisions to confirm

None open. All answered in the chat on 01/12/2026 (D1–D16 below).

## 4. Decided rules

- D1 – Screen: next to the selected CNPJ, one button "Incluir documentos"; the click opens a small window with checkboxes and "Incluir". With only one document on in the settings, the button goes straight (e.g. "Incluir SICAF"), no window.
- D2 – Settings decide, in any unit: new group "Ao selecionar um CNPJ no SEI, mostrar" with 4 checkboxes (SICAF, Consulta Simples Nacional, Consulta TCU, Instrumento de Cobrança). The unit rule of today's selection buttons (CGOC × others, `regras/sicaf.md`, "Settings and units") stops applying to the selection; the other permissions asked today are still asked.
- D3 – Nothing ticked in the settings = selecting a CNPJ does nothing.
- D4 – Default: new installs start with none ticked. Update: whoever has the SICAF option on today keeps the same documents as before (CGOC with "Automática": SICAF + Simples + Instrumento de Cobrança if that function is on; otherwise: SICAF only).
- D5 – Ticking "Instrumento de Cobrança" there also turns on the "Instrumento de Cobrança (Contratos.gov.br)" function (and asks its site permission); turning the function off unticks it.
- D6 – The window's boxes start as in the settings every time; unticking is for that time only (no memory).
- D7 – The same window is used by the bar button "Incluir SICAF" (type or paste the CNPJ) and by the right-click menu in the PDF viewer.
- D8 – Which invoice for the Instrumento de Cobrança, without opening invoices: CNPJ selected in an **ateste** → that company's invoices in the ateste ("Número da nota fiscal: 3.626 (3384844)": number and SEI number), **all ticked**; selected in the **invoice itself** → that invoice; any other case (other document, bar button, PDF menu) → a field to type the invoice's SEI number.
- D9 – IC search by the invoice number on Contratos.gov.br, the same search as the invoices window (`specs/feitas/instrumento-cobranca.md`).
- D10 – Where the IC PDF goes: an empty Anexo with that invoice number **anywhere in the process** (before or after the Folhas); none → a new Anexo at the end (name rule D7 of `regras/sicaf.md`).
- D11 – (user, 01/12/2026) Putting the PDF into an existing empty Anexo **always asks for confirmation first**, naming the Anexo (e.g. "Colocar o PDF no Anexo Instrumento de Cobrança NF nº 63 … (3400117)?"). SICAF, Simples and TCU are added at the end of the process, as with today's selection.

- D12 – Company name (user, 01/12/2026): the window shows the name next to the CNPJ, from the ateste (CNPJ selected in an ateste) or from the invoice's name in the tree (selected in the invoice); no name found (bar button, PDF menu, other document) = only the CNPJ.
- D13 – "Já tem" (user, 01/12/2026): the Sicaf and the Consulta come **after the ateste** of the invoice. So, with the CNPJ selected in an ateste, a Sicaf (or Consulta Simples / Consulta TCU) whose tree name looks like the company's (`nomesParecidos`), between that ateste and the next Folha de Encaminhamento (or the end), means "já tem". No PDF is opened and no date is shown; the window says "já tem: Sicaf … (3400115)". Other cases (Claude's reading, confirm in the stage-3 test): CNPJ selected in the invoice = the block from that invoice to the next Folha; bar button and PDF menu = after the last Folha (D10 of `regras/sicaf.md`).
- D14 – With "já tem", that box comes **unticked**; the user may tick it again.
- D15 – Branch without SICAF (from `ideias.md`): when the SICAF finds nothing for a branch CNPJ (ending other than 0001-xx), a button "Buscar a matriz 14.159.957/0001-90" (same first 8 digits + 0001 + recalculated check digits) in **every SICAF search**: this window and the invoices window.
- D16 – (user, 01/12/2026) Two old ideas are solved by D2 and leave `ideias.md` at the end of this improvement: "own settings for the bidding team" (they tick only SICAF) and "in the CGOC settings, choose which document types the button creates". The Gmail draft for suppliers (e.g. SICAF irregular) stays in `ideias.md` (own spec later).

## 5. What changes

- Sites and pages: `sei.ifto.edu.br` (any process page, documents, PDF viewer menu); Contratos.gov.br (IC search already built).
- Data read or written: reads the open ateste or invoice text and the tree; writes to the SEI (new documents, PDF into an empty Anexo) only after the user's click and the confirmation in D11.
- Extension screens: settings page (new group, D2–D5); selection button and new small window (D1, D6, D8); bar button and PDF menu use the window (D7).
- Likely code files: `sites/sei/cnpj-selecionado.js`, `sites/sei/sicaf.js`, `comum/configuracoes.js`, `comum/sicaf.js`, `configuracoes/index.html` + `index.js`, `fundo/fundo.js`; README (user manual) and `regras/sicaf.md` ("Selected CNPJ").

## 6. Stages

- [x] Stage 1 – Settings group (D2–D5, update kept as before), selection button and window with SICAF, Simples and TCU (D1, D3, D6), same window in the bar button and PDF menu (D7). Test: tick/untick in the settings and see the button change; none ticked = no button; add SICAF + Simples from a CNPJ in an old ateste before the last Folha.
- [x] Stage 2 – Instrumento de Cobrança from the selection (D8–D11): invoices from the ateste or the open invoice, SEI number field otherwise, search on Contratos.gov.br, PDF into the empty Anexo after confirmation or new Anexo. Test (critical, writes to the SEI): process 23236.012601/2024-82, CNPJ in the ateste of the Fatura.

- [x] Stage 3 – Company name (D12), "já tem" with the box unticked (D13, D14) and "Buscar a matriz" for a branch without SICAF in every SICAF search (D15). Test: CNPJ in the ateste of process 23236.012601/2024-82 shows the name and "já tem" for the Sicaf and the Consulta; a branch CNPJ without SICAF offers the head office.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers after T341, in Portuguese).
