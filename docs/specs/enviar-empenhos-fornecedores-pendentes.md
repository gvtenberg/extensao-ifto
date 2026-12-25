# Send material empenhos to the suppliers: pending stages

**Sections**: Stage 7 - Formatting and read receipt · Stage 8 - E-mail of the area from the SUAP · Stage 9 - Overdue deliveries · Stage 10 - Empenho without an ata

Continuation of `enviar-empenhos-fornecedores.md`. None of these stops stages 1 to 6.

## Stage 7 - Formatting and read receipt

**Closed on 25/12/2026, nothing to code.** The user sent a test e-mail from the SEI to Gmail (`ferramentas-de-teste/paginas-sei/`: `Teste de formatação.eml` and `3437632.html`).

- **Italics (D17): no.** The SEI sends the message only as `text/plain`; the tags `<i>`, `<em>` and `<b>` arrive written out, in Gmail and in the document of the SEI. The model stays plain. Do not use the italic-looking Unicode letters: screen readers and searches do not read them as the word.
- **Read receipt (D8): no.** The e-mail has no `Disposition-Notification-To` or similar header, and the form has no field for it, so the extension cannot ask for one. The model already asks the company to confirm by answering ("Pedimos que confirme o recebimento…").

## Stage 8 - E-mail of the area from the SUAP

Depends on the SUAP API, not researched yet (`ideias.md`). Until then the person types it (D4). Kept pending by the user on 25/12/2026.

## Stage 9 - Overdue deliveries

Planned on 25/12/2026, ready to code: `enviar-empenhos-fornecedores-atrasos.md`.

## Stage 10 - Empenho without an ata

Planned on 25/12/2026, ready to code: `enviar-empenhos-fornecedores-dispensa.md`. Only for a dispensa; an empenho of a pregão without registro de preços has no sample yet and stays unticked.
