# Invoice data read once and checked across all documents

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · 8. Files

- **Status:** the 10 stages coded in v0.64.0 (25/12/2026), waiting for T800 to T807 and T840 to T842 on the real SEI; stage 7 waits for the choice of T842. Order of the work: `dados-da-nota-tecnico.md`, "How it will be coded". First of two specs; the second is `folha-encaminhamento-material.md`.
- **Requested on:** 24/12/2026 (includes the idea of 23/12/2026 "check every field of the invoice")
- **Version:** v0.64.0 (v0.63.0 belongs to another spec)

## 1. Goal (what for)

The CGOC is the last sector to check an invoice before payment. Each document (invoice, ateste, empenho, SUAP entry report, official site) is read **once**, its data kept for some days, and every window compares the same data. It worked when the same document is not opened twice in the flow ateste → Contratos.gov.br → Instrumento de Cobrança (IC) → Folha, and the problems in `dados-da-nota-conferencias.md` appear.

## 2. Out of scope

- The Folha window, the column "Comprovante SUAP", the competência and the forwarding dates: second spec.
- Matching items by description; products of an image-only invoice.
- RANFS, retentions and tax values (`docs/ideias-plano.md`).
- Creating the Folha straight from "Incluir documentos do CNPJ" (own spec).

## 3. Decisions to confirm

None open (D1 to D17 answered on 24/12/2026).

## 4. Decided rules

D1 to D17: `dados-da-nota-decisoes.md`. **Read them before coding any stage.** The list of checks, colours and what unticks the invoice: `dados-da-nota-conferencias.md`. **Less common situations (S1 to S13, they win over the rules above): `dados-da-nota-situacoes.md`.**

## 5. What changes

Sites, kept data, files, reuse and what is replaced: `dados-da-nota-tecnico.md`. **Read it before coding any stage.**

## 6. Stages

In every stage the automatic tests of each rule are written **first** and must fail before the code.

**Mandatory in every stage:** "Protect what already works" in `dados-da-nota-tecnico.md`.

- [x] Stage 1 – Read the SUAP report (pure): invoice number and date, CNPJ, company, empenho, campus, entry date and type, items, total. "Detalhamento de Entrada", "Inventários da Entrada" or both pages; any other text is not a report. Traps in the real PDF: `dados-da-nota-casos.md`. Test: `npm test`.
- [x] Stage 2 – Keep the readings (D1 to D3, with "Ler novamente") and use them in the windows that exist. Test: go through the flow and see in the console one reading per document; reload the page and see none (except the PDF sent to the IC).
- [x] Stage 3 – Find the SUAP report (F6, F7 and F15 of the second spec, S2, S3, S5) and the ateste (S2) of each invoice: pure shared functions over the tree and the readings. Test: `npm test` with the real trees.
- [x] Stage 4 – Checks of the material invoice (D4, D5, D7, D9, D10, D12, D14, D15, D17), pure except the process field of D17 (browser test), including the swapped invoices of ateste 3388446. Fix E1 and E2 and read the type of the empenho (Ordinário, Estimativo, Global) into a new field: `tipo` already means material or service. The balance (D11) enters as an optional value, filled in stage 8. Test: `npm test` with the real files; invoice 51 and invoice 397 give no warning.
- [x] Stage 5 – Less common situations of the material invoice (S4, S6, S7, S8, S13), pure. Test: `npm test`.
- [x] Stage 6 – Checks of the service invoice (D8), value in the ateste (S9, material too) and the general ones (repeated invoice with S3, already sent or paid (by position, as today; stage 4 of the second spec changes it to the links of the Folha), cancelled empenho, dates in the wrong order). The warnings of today stay. Also every row of the conferencias tables not covered by stages 4 and 5, except S1, S10, S11 and the site (second spec and stage 8). Test: `npm test`.
- [x] Stage 7 – Official site in a small window (D13). Starts with a short trial in Firefox and Chrome, with the user solving the challenge, which decides between embedded, small browser window and tab. Until the user does the trial, today's tab stays; stage 8 and F13 work with any of the three. **Critical test.** Coded; the trial (T840 to T842) and the choice are the user's.
- [x] Stage 8 – Official site always before the IC (D6), site down or meudanfe (D2, D16) and balance kept (D11, S12). Tests with the site that does not answer, answers with an error and has no permission: the IC can go on in all three. **Critical test.**
- [x] Stage 9 – The other sites (D16): list every query of the extension to another site or system, check the time limit, the warning and the way to go on, and which ones can block. Only the list is made in the one-go round; it goes to the user with the doubts at the end, and the fixes wait for the yes. List: `docs/consultas-a-outros-sites.md`.
- [x] Stage 10 – Show the warnings in the invoice, CNPJ and IC windows, without repeats (D12), with their browser tests; manual and rules (`docs/regras/`).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).

## 8. Files

Real files, expected values, errors found (E1 to E5) and what is missing: `dados-da-nota-casos.md`.

What was decided while coding: `dados-da-nota-decisoes.md`.
