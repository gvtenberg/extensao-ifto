# Invoice data: decisions

**Sections**: Decided rules (D1 to D17) · Decided while coding

Decisions of the spec `dados-da-nota.md`.

## Decided rules (D1 to D17)

- **D1 What is kept:** numbers, CNPJ, company, values, dates, key, items (quantity, unit value, total), and the other short data the checks need (list in `dados-da-nota-tecnico.md`). Never the PDF, its full text or the text read by OCR.
- **D2 How long:** 7 days, or until the Folha with that invoice is written in the editor. The check on the official site (cancelled or not) counts for **24 hours** only. A reading from meudanfe never counts as this check (it does not tell whether the invoice was cancelled): its data is used, red and unticked.
- **D3 What is not kept:** an ateste without signature (it can still change) and a reading that failed. Each window that uses kept data has "Ler novamente", because the PDF of an external document can be replaced under the same SEI number.
- **D4 Which document wins:** empenho PDF for CNPJ, company and maximum value; invoice (or the official site, when consulted) for number, date, key, value and items; ateste only for "consumo imediato" and the date of receipt. **Material or service: the natureza of the empenho decides**, the name of the ateste only when the empenho was not read; when they disagree, yellow. Without natureza, the checks of permanent and mixed invoices (F4, S6) are skipped: D17 already unticks. The SUAP report is only checked, never a source of invoice data (its entry date is used by the second spec).
- **D5 Differences:** always a warning with both values; the extension never changes a value without showing it. The person decides.
- **D6 Cancelled invoice:** the official site is always consulted **before the IC is registered**, for every invoice with a valid key. The check of the IC page of Contratos.gov.br does not detect a cancelled invoice (user). A check of the last 24 hours counts (D2). It happens even with the setting `conferirNotaSite` off, here and before the Folha (F13); the setting keeps its effect everywhere else. Site without permission or down: red, and the flow goes on (D16).
- **D13 Site shown as a window of the extension (user, 24/12/2026):** instead of a new tab, the official site appears in a small window, with the key filled and the challenge for the person to solve. Text: `dados-da-nota-conferencias.md`. Closing it stops the flow. Limits of the site and what to try: `dados-da-nota-tecnico.md`.
- **D7 Material invoices:** all the checks, with or without "consumo imediato".
- **D8 Service invoices:** keep every check of today and warn about every difference, including empenho without enough balance when the balance can be read. Nothing about SUAP or stock.
- **D9 SUAP items:** total, and item by item the quantity and unit value, ignoring description and order. Total different = red; item different = yellow. Items are compared only when the invoice and the report have the same number of rows; otherwise only the total (invoice 397: 4 rows × 2, and it is correct). Totals equal and difference explained (S4): a different unit value gives no warning. Values are rounded to cents before comparing (SUAP may have 4 decimals).
- **D10 SUAP invoice number:** mandatory in the report. Different from the invoice = red; the almoxarifado corrects the report before the payment.
- **D11 Balance:** keep the balance the extension already reads while filling the IC, with the date and time of the reading (S12). Without it, compare only with the value of the empenho. Several invoices of the **same empenho**: compare their sum. Never add by company, contract or process: each invoice counts only for its own empenho (cases in `dados-da-nota-casos.md`, "Two invoices, two empenhos"). An invoice whose empenho is not known is compared alone. In the Folha window, only the ticked invoices are added after it opens: the warning goes away or comes back with each tick.
- **D14 Type of the empenho:** material invoice above an Ordinário or Global one = red and unticked; above an Estimativo one = yellow "precisa de reforço", not unticked. Two empenhos in one invoice: only in a contract (S13); then, above their sum, yellow if one of them is Estimativo.
- **D16 A site that is down never blocks the extension (user, 24/12/2026):** valid for every site or system the extension reads. Each query has a time limit (2 minutes for the invoice sites, as today). When it ends or the site fails: a short warning with the name of the site, a button to try again, and the person can go on without the answer. Several invoices: after the first failure the site is not tried for the others; each one is red and unticked, with "Conferir novamente". What was read or typed is kept. Closing the window stops the flow.
- **D17 Empenho PDF not in the process** (rare for material invoices without a continued contract): material invoice red and unticked, with a field for the number of the SEI process where the empenho is. The extension looks for the empenho PDF there, reads it and checks it as usual; found, the warning goes away. Today's field for the SEI number of the document stays. Not checked yet whether it is possible: `dados-da-nota-tecnico.md`.
- **D15 Asset numbers:** a permanent item whose report has no page "Inventários da Entrada" gives no warning. Either page is accepted.
- **D12 One warning per problem:** the same difference never appears twice (e.g. CNPJ of the ateste against the invoice and against the empenho).

## Decided while coding

- Stage 1: a report with only "Inventários da Entrada" has no items (there is no quantity); only its total is compared.
- Stage 2: the kept invoice is a summary, not the text; the checks accept both. An image-only invoice keeps only the key and the site answer, as before.
- Stage 2: company names are searched in the invoice on the first reading; a name never searched makes the invoice be read again.
- Stage 2: "Ordens Bancárias", "Avisar a empresa" and "Enviar empenhos" still read the documents directly (the empenho comes from the kept readings).
- Stage 2: "Ler novamente" forgets the readings of every document of the process.
- Stage 7: the three places are a setting ("Notas fiscais"), tab by default. The frame also reads the result, so the trial tests the whole flow. NFS-e follows the same choice; meudanfe never goes in the frame (small window instead).
- Stage 7: the texts of D13 show only in the two places on trial (the tab keeps today's); window titles have no final period.
- Stage 7: the small window cannot be kept on top; clicking the SEI puts it behind, and the query ends in 2 minutes.
- Stage 9: the list includes the queries with a challenge and the SEI itself; spreadsheet reading does not exist in the code yet. Read in the code only, not tried with a site down.
- Stage 3: an ateste that cites the invoice by SEI number wins over a newer one that cites only the invoice number; same signing date: the later one in the tree.
- Stage 3: at the same distance in the tree, the document after the invoice comes first.
- Stage 3: a report with a wrong number inside, matching no invoice, stays with the invoice of its name (stage 4 warns).
- Stage 4 (D17): the tree of another process is not read. It would need opening that process, which may mark it as received in the unit. Today's field for the SEI number of the document stays, and the warning is "Nota N: não encontrei o PDF do empenho no processo.", without the field for the process number.
- Stage 4: a SUAP report without the invoice number is red, like a wrong number.
- Stage 4: the sum per empenho only counts invoices with one known empenho; a single invoice already above the value keeps only its own warning.
- Stage 5 (S4): the charges are read only from the totals block of the DANFE; the sum is tried with and without the general discount.
- Stage 5 (S7): "only some invoices" by the text means the line with "consumo imediato" names some of the invoice numbers, not all.
- Stage 6: the unit value is compared only when a single item of the empenho holds the quantity and the total of the invoice item.
- Stage 6: with the gross value not read from the invoice, the ateste value is checked as before.
- Stage 6 (S9): the new text replaces "Valor diferente – no ateste …" (card T369) when the gross value is known; image-only invoices keep the old text.
- Stage 8: a failed site is remembered until a new flow starts (a new search, the IC button or the Folha) or "Conferir novamente"; a missing permission is not remembered (nothing is opened).
- Stage 8: the balance is kept in `saldosDosEmpenhos`, by empenho number, without expiry: it is always shown with its date.
- Stage 8: the browser tests keep the site setting off; before the IC the test environment answers for the site with no difference.
- Stage 10: the process type is not read, so two empenhos in one invoice give a yellow warning (S13).
- Stage 10: in the CNPJ window the checks run for the invoices that have text, as the other checks of that window.
- Stage 10: an ateste without a signature is red, and it asks for the confirmation click like any red warning.
