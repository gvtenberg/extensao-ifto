# Folha de Encaminhamento: decided while coding

**Sections**: Stages 1 to 3: rules and window · Stage 4: left-out invoices and expired SICAF · Stage 6: writing in the editor

Detail of `folha-encaminhamento-material.md`.

## Stages 1 to 3: rules and window

- Stage 1: the rules of each invoice went to a new file, `comum/folha-regras.js`; `comum/folha-encaminhamento.js` keeps reading and writing the Folha.
- Stage 1: the search of the SUAP report (F6, F7, F15, S2, S5) is the one of `dados-da-nota` (`comum/nota-documentos.js`); nothing was written again.
- Stage 1: a report that is only an image is not kept and is read again the next time; the number in its name counts.
- Stage 1: the column in the editor (report link and new column, F14) is written by stage 6.
- Stage 2: F11 is silent when the date (issue, or entry in SUAP) is after today.
- Stage 2: a service invoice left out of a Folha carries the mark `ficouFora` (set by stage 4).
- Stage 2: "Não consegui calcular a competência…" became "Nota N: preencha a competência." for every invoice.
- Stage 3: the window uses `notasDoProcesso.conferir` and `conferenciasDaNota.conferir`, so it also consults the official site when `conferirNotaSite` is on, and runs the checks even with `conferirNotaAteste` off.
- Stage 3: for an image-only invoice the issue date of the IC PDF comes before the site; for one with text, the site comes before the PDF.
- Stage 3: the sum above the empenho (D11) counts all invoices until the person changes a box, then only the ticked ones.
- Joining stages 1 to 3 with 4 and 6: an unticked left-out invoice shows only its reason (the other warnings appear when ticked); it is read without the official site and without opening folders.
- Stage 5: an invoice whose consulta failed shows "Conferir novamente a NF N"; only that invoice is asked again.
- Stage 5: a left-out invoice is consulted when the person ticks it; if it is cancelled or the site fails, it unticks and the person decides.
- Stage 5: closing the consulta closes the Folha window; closing the Folha window also cancels the consulta.
- Stage 3: card and test T727 no longer say that the Portal does not open (F13 replaces it).

## Stage 4: left-out invoices and expired SICAF

- The Folhas are read only from the first old invoice on. A signed one is kept 7 days, with the other readings; "Ler novamente" reads it again.
- A row of a Folha whose link points to a document that is not an invoice (an Anexo, for example) counts by number and company.
- When the tree name of the invoice has no company, the number is enough to call it sent.
- A boleto is never "left out": it is the payment slip, not the invoice.
- An invoice left out opens no folder by itself, not even to find its empenho PDF, and does not open the official site. Image-only and left out: the date stays empty.
- "Conferir novamente" reads the process again; boxes ticked by hand go back to the start.
- The e-mail about the SICAF is looked for after the last Folha: SEI e-mails and PDFs with "e-mail" in the name.

## Stage 6: writing in the editor

- The new column takes the width of Folha 41 (66 px); the other widths stay.
- A note without the fields of the material (only "consumo imediato" from the ateste) still writes "Consumo Imediato".
- The warning "Preencha a coluna Comprovante SUAP" was removed by stage 3.
