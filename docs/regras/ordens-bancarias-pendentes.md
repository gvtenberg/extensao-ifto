# Attested invoices without Ordem Bancária

Decided on 23/12/2026 (spec `../specs/feitas/ordens-bancarias-pendentes.md`, v0.59.0). Code: `comum/ordens-pendentes.js` (rules), `sites/sei/ordens-pendentes.js` (reading and screens).

- Place: inside the "Ordens Bancárias" window, only with the process open in this unit and no PDF in the list. Same setting as the window (`ordensBancarias`).
- Missing is decided by **tree names only** (no OB PDF, no SIAFI, no Instrumento de Cobrança). A wrong number in the OB name counts as missing. An empty OB document already counts as done.
- Listed: invoice with file cited in a **signed** ateste (read after the invoice, nearest first). Boleto only when an ateste cites its number. Invoice without number: nearest ateste after it with a single invoice that is no other invoice's.
- Number from the tree name never from a year or a date; without it, from the ateste.
- Two invoices with the same number: each OB counts for one, first by similar company name; when the name does not decide, both are listed unticked.
- Ticked: ateste in the last 12 months (limit included). Unticked with the reason: cancelled, no number, in doubt. Order: ateste date, newest first.
- Reading: whole process, last N folders (plus one before), or the invoices of chosen Folhas de Encaminhamento (folders opened backwards until found). A folder that fails or "Parar" lists nothing. An unreadable ateste is named in a yellow notice.
- "Pastas abertas na árvore" is not offered: in the saved trees most OBs are in another folder.
- Writes: only the empty documents, after the click (type "Ordem Bancária", today, no number, Nato-digital, Público). The tree is read again just before; an invoice that got an OB is skipped and reported.
- OB numbers in new formats (FATURA, BOLETO, "_NF", "NF/", number only, year + number) pick the empty document for a PDF only when the company name is similar (`ordemBancaria.mesmaOrdem`).
