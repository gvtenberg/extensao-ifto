# Folha de Encaminhamento: material invoices

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. Columns · 6. Cases · 7. What changes · 8. Stages · 9. Manual tests · 10. Files (decisions taken while coding: `folha-encaminhamento-material-decisoes.md`)

- **Status:** coded in v0.65.0 (25/12/2026), stages 1 to 7; waiting for the tests in the live SEI
- **Requested on:** 24/12/2026
- **Planned version:** the same as `dados-da-nota.md`

## 1. Goal (what for)

The Folha is filled correctly for material, permanent and service invoices, and an invoice that cannot be paid does not go unnoticed. It worked when the row of invoice 51 comes out with the report 3079998 in "Comprovante SUAP", a service invoice shows nothing about SUAP, and a material invoice without the report starts unticked.

How the work goes: the sector that received the goods signs the ateste; the almoxarifado adds the SUAP entry report; the CGOC checks everything and lists the documents in the Folha, which goes to payment.

## 2. Out of scope

- Creating the Folha straight from "Incluir documentos do CNPJ" (15/12/2026): own spec, after the warnings here are right.
- Saving or signing the Folha: always the person.

## 3. Decisions to confirm

None open (F1 to F15 answered on 24/12/2026).

## 4. Decided rules

- **F1 Service:** cell empty, no warning about SUAP. Service = natureza of the empenho; without it, the ateste is not a material one (`atesteDeMaterial`). D4 of `dados-da-nota.md`.
- **F2 Consumo imediato** in the ateste and no report: "Consumo Imediato" with yellow background (done in v0.60.19). With a report: S8. Permanent: F4, the cell stays empty without a report.
- **F3 Consumption without "consumo imediato":** the SEI number of the report goes in the column, as a link.
- **F4 Permanent** (natureza 449052): the report is always required, the same report as consumption; "consumo imediato" is not allowed and gives a red warning (the column, F10 and F11 follow the report).
- **F5 No report** where it is required (F3, F4): red "Nota 51: falta o comprovante do SUAP." and the invoice unticked. The person can tick it: the cell stays empty.
- **F6 Finding the report:** external document with PDF named "Relatório …" or with "SUAP" in the name (e.g. "Comprovante SUAP … nº 397"), near the invoice, before or after it (S2), whose name has the invoice number (`numeroDoIc`; 051, 39.855 and "N º2421" all work). A "Relatório …" also needs "entrada", "SUAP" or "nota". Other reports ("Relatório SCDP", "Relatório Medição") are never used. Two with the same number: F15. A PDF that was read and is not a SUAP report is discarded, whatever its name.
- **F7 Report without the number in its name:** with "SUAP", "entrada" or "inventário" in the name, the extension reads each of those PDFs once and gives it to the invoice whose number **and** company CNPJ are inside. An invoice still without a report: the other "Relatório …" PDFs from the Folha before it to the end of the process are read too (except SCDP and Medição) and used only when the text is a SUAP report. None matches: a field for its SEI number; the document typed is read and checked like any other.
- **F15 Two SUAP documents for one invoice** (entry and inventory): only the **inventory** goes in the column; the entry one is still read, for the total and quantities. Only one of them in the process: that one. Two of the same kind: the newest, and the person can change it (S5).
- **F8 Wrong number inside the report:** red and unticked: the almoxarifado corrects it before the payment. If the number and CNPJ inside are of another invoice of the process, the report is of that one (S2).
- **F9 Unticked at first:** only what the table in `dados-da-nota-conferencias.md` marks, plus F5, F8, red dates (F11) and S1 to S13. This includes the empenho PDF that is not in the process (D17 of `dados-da-nota.md`).
- **F10 Competência:**
  - Service: as today (month after the last Folha of the same company, or month before the issue).
  - Material with report (consumption and permanent): month of the entry in SUAP. Never the "month after" rule.
  - Consumo imediato without report: month of the ateste's signature.
  - Date missing (no report, report not read, ateste without signature): empty, yellow, and no check of F11.
  - Confirmed twice by the user, knowing that the old Folhas have the month of issue: the tests follow this rule, not those Folhas.
- **F11 Sending dates**, compared with today:
  - Service: yellow from day 21 to 25 of the month of issue; red after day 25 or in another month (the taxes are due in the middle of the next month).
  - Material with report: yellow after day 25 of the month of entry; red when today's month is not the month of the entry in SUAP (SUAP and SIAFI are compared at the start of each month).
  - Consumo imediato without report: no date check.
- **F12 Settings:** "Conferir datas: material de consumo em estoque" (on) and "Conferir datas: material permanente" (off; not compared with SIAFI today). F10 does not depend on them.
- **F13 Cancelled invoice:** without a check in the last 24 hours, the official site opens by itself before the Folha window (in a small window, D13 of `dados-da-nota.md`), one invoice at a time. Closing it stops the flow (top rule). Site down, or only meudanfe answered: red, unticked, with the button "Conferir novamente"; the Folha window opens anyway and the person can tick the invoice (D16). The setting `conferirNotaSite` off does not skip this check (D6). Invoice without a key (Fatura, boleto): not consulted, no warning.
- **F14 Column missing** in the last Folha and there is a material invoice: the column is created between "Ateste / Liquidação" and "SICAF", as in Folha 41. The column exists and there are only service invoices: it stays, empty, no warning.

**Less common situations (S1 to S13, they win over the rules above): `dados-da-nota-situacoes.md`.**

## 5. Columns

Use first what is in the process; the official site only for F13 or when nothing else has the data.

| Column | Comes from | If two differ | If missing |
| --- | --- | --- | --- |
| Empresa | Empenho PDF | The person picks (today's choice, empenho first) | Invoice, then ateste, then tree name; yellow |
| Executado (issue date) | Invoice | Official site, then invoice; red | IC PDF, official site, OCR; yellow |
| Número da Fatura + link | Invoice | Official site, then invoice; red | IC, then ateste, then tree name; yellow |
| Competência | F10 | – | Empty; yellow |
| Ateste / Liquidação | Tree: the ateste that cites the invoice | Newest signed one; yellow (S2) | Red, unticked |
| Comprovante SUAP | F1 to F8 | F6 | F5 |
| SICAF, Simples or TCU | Tree, after the last Folha | Sicaf: the newest with PDF; the others: document with PDF first (today) | Yellow |
| Nº do Empenho + link | Empenho PDF | The person picks (today's choice, empenho first) | Ateste, then invoice; number without link; yellow |

## 6. Cases

Several invoices, empenhos or reports together, closed folders, image-only documents: `folha-encaminhamento-material-casos.md`. **Read it before coding any stage.**

## 7. What changes

- **Sites:** SEI only. Written: the same copy of the Folha as today, not saved.
- **Screens:** Folha window: red warnings (today all are yellow), unticked invoices with the reason, SEI number field, button "Conferir novamente". Settings: 2 options.
- **Code:** `comum/folha-encaminhamento.js` (column, competência, dates), `sites/sei/folha-encaminhamento.js` (window), `comum/sicaf-arvore.js` (type of the report), settings.
- **Reuse:** checks, kept data and report search (its stage 3) of `dados-da-nota.md`; `numeroDoIc`, `mesmoNumero`, `trechoPendente`, `atesteDeMaterial`, `linkSei`, `lerFolha` and `montarFolha`; `menuDocumento.arvoreComFolha` and `arvoreCompleta` (`desde`); the SEI number field inside `bloco` of `notaEmpenhoArvore.criar(...)` (make it shared, do not copy); `cancelamentoDaNota` for the unticked pattern.
- **Shared functions that may change, and who else uses them (checked 24/12/2026):**
  - `lerFolha`: Ordens Bancárias (`sites/sei/ordens-pendentes.js`), `fundo/folha.js`.
  - `tipoNaArvore` (E4): Sicaf and CNPJ windows and inclusion, Ordens Bancárias, `avisar-empresa.js`.
  - `numeroDoIc`: Sicaf rules (`sicaf-arvore.js`, `sicaf-selecao.js`), Ordens Bancárias.
  - `arvoreComFolha`: `sites/sei/sicaf.js`.
- **Removed:** the yellow "Preencha a coluna "Comprovante SUAP"".

## 8. Stages

In every stage the automatic tests of each rule are written **first** and must fail before the code. **"Protect what already works" (`dados-da-nota-tecnico.md`) is mandatory here too, including the update of every affected test.**

- [x] Stage 1 – Column (F1 to F8, F14, F15, S5, S8), pure rules, with E3 and E4 fixed: the real report names, the names that are not reports, several invoices of the same company with reports without number in the name and one missing, Folha with and without the column. Expected result: the rows of Folhas 41 and 141, except the competência and, in 141, the "Simples Nacional" link. Test: `npm test`.
- [x] Stage 2 – Competência and dates (F10 to F12, S10), pure rules + settings. Fixed dates in the tests: day 20, 21, 25 and 26, turn of the month and of the year.
- [x] Stage 3 – Window: colours, unticked invoices, SEI number field, no repeated warnings (F5, F7, F9). Browser test with the saved tree of 23236.023830/2025-11 cut before Folha 41.
- [x] Stage 4 – Invoices left out of a Folha (S1) and expired SICAF (S11, with its button and E5; `dados-da-nota-sicaf.md`). Changes `folhaQueLevouANota`, used by the CNPJ window and the inclusion of documents: their browser tests run too.
- [x] Stage 5 – Official site before the Folha (F13), also with the site down: the Folha window still opens. **Critical test.**
- [x] Stage 6 – Writing in the editor: report link and new column; a Folha with only service invoices comes out as today. **Critical test** (writes in the SEI editor, without saving).
- [x] Stage 7 – `docs/regras/folha-encaminhamento.md`, manual. The spec goes to `feitas/` after the tests in the live SEI.

## 9. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).

## 10. Files

Real files, expected values and what is missing: `dados-da-nota-casos.md`.
