# Attested invoices without Ordem Bancária (Finance, CEF)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code; reviewed against the code on 23/12/2026
- **Requested on:** 23/12/2026 · **Deadline or priority:** future improvement, no deadline
- **Planned version:** next free middle number (new feature; 0.59.0 is planned for `certidoes-sicaf.md`; check master before the first commit)

## 1. Goal (what for)

In an open process, Finance sees which attested invoices have no "Ordem Bancária" (OB) document and creates the empty ones for the invoices it ticks. The PDF goes in later, when the SIAFI releases it for printing. It worked when nobody has to open folder by folder to find what is missing.

## 2. Out of scope

- Looking at the Instrumento de Cobrança: many processes in use are older than it (2020 to 2022).
- Reading the OB PDFs of the process, or the SIAFI, to find the invoice (D6).
- Several processes at once.
- Attaching the PDF: the "Ordens Bancárias" window and the tree drag already put it in the empty document of the same NF.
- Creating a Despacho or another document with the list.

## 3. Decisions to confirm

None open. Answered on 23/12/2026:

- [x] D1 – What the list creates: empty external documents "Ordem Bancária", one per ticked invoice.
- [x] D2 – How much of the process to read: asked each time (whole process, last folders, or chosen Folhas de Encaminhamento).
- [x] D3 – Folha de Encaminhamento: the person picks one or more; the extension finds the invoices of those Folhas and lists the ones without OB in the process.
- [x] D4 – Ticked at the start: attested in the last 12 months and without OB. Older ones are listed unticked.
- [x] D5 – Invoice that already has an empty OB document: not shown.
- [x] D6 – Number in the OB name different from the invoice's: counts as missing. Only the tree name is compared.
- [x] D7 – Invoice without a signed ateste: not shown.
- [x] D8 – Place: inside the "Ordens Bancárias" window, no new button in the bar.
- [x] D9 – Boleto: listed only when a signed ateste cites its number, so that a boleto sent with the nota fiscal is not a second invoice.

## 4. Decided rules

**Who and where**
- Same setting as today, `ordensBancarias` ("Automática" = CEF only). No Google login.
- Only with the process open in this unit, as the bar button today. The first screen of the "Ordens Bancárias" window has the button "Ver notas sem Ordem Bancária". Not shown while there are PDFs in the list.
- The empty documents belong to the unit that creates them, and the SEI only lets that unit attach the PDF.
- ×, Esc and "Cancelar" stop the reading and the creation.

**What to read (D2, D3)**
- "Processo todo" (selected at the start), "Últimas pastas" with a number (starts at 3), "Folhas de Encaminhamento" with checkboxes. No folders in the process: "Últimas pastas" is not shown.
- "Pastas abertas na árvore" is not offered: in the saved trees, 264 of the 437 matched invoices have the OB in another folder, so an open folder alone would point out a false lack.
- "Últimas pastas" goes from that folder to the end. No OB came before its invoice in the saved trees, so the end of the process has every OB of that part. One folder earlier is read too: its invoices count when their ateste is in the chosen folders.
- "Folhas de Encaminhamento": newest first, from the folders already loaded, with "Mostrar mais antigas". The invoices are the ones in the table of the Folha, not its position in the tree. Folders are opened backwards until those invoices and atestes are found; OBs are searched from the oldest of them to the end. Folha that cannot be read: "Não consegui ler a Folha de Encaminhamento 290.", and the others go on.
- Closed folders are opened by request only, one at a time. The person's tree on screen does not change.
- While reading: "Lendo a pasta 12 de 50…", then "Lendo o ateste 3 de 8…", with "Parar". Stopped: nothing is listed, because OBs may be missing. A folder that fails stops the reading with the reason.

**Which invoices are listed**
- Invoice with file (nota fiscal, fatura; boleto as in D9), cited in a **signed** ateste, with no "Ordem Bancária" document of that invoice, with or without file.
- The number comes from the tree name, never from a year or a date ("CIEE - Novembro 2024" has no number); without it, from the ateste. In neither: listed unticked, "sem número", and it can only be ticked after the person puts the number in the name.
- One OB is enough, a partial one too.
- Cancelled invoice (document "Cancelamento" with its number, or "CANCELADA" in the name) that is in a signed ateste: listed unticked, "nota cancelada".
- Two invoices with the same number: each OB counts for one invoice, first the one with a similar company name. Two OBs for the two invoices: neither is listed. One OB and the name does not decide: both are listed unticked, "confira a Ordem Bancária 1234567".

**List**
- Order: signature date of the ateste, newest first. Never the invoice date. More than one signature: the first one, as in the rest of the extension.
- Line: checkbox, "NF 2150 - CORP TRAVEL", "ateste em 17/12/2026". The invoice opens in the tree with a click.
- Ticked: ateste in the last 12 months, by the calendar, limit included (on 23/12/2026, from 23/12/2025). Links "Marcar todas" and "Desmarcar todas".
- Nothing missing: "Todas as notas atestadas têm Ordem Bancária."
- Ateste that did not open, or where no invoice was recognized: yellow "Não consegui ler o ateste 3352243." The rest goes on. With this notice, "Todas as notas atestadas têm Ordem Bancária." is not shown.

**Creating**
- Button "Criar 3 documentos vazios" (the number follows the ticks). The click is the confirmation.
- Each one: type "Ordem Bancária", date of today, no Número, Nato-digital, Público, name "EMPRESA - NF 2150" (same rule as the OB PDFs, up to 50 letters). The company comes from the ateste, or from the invoice name when the ateste has none.
- The name is shown and can be changed before creating.
- Just before creating, the tree is read again, from the folder of the oldest ticked invoice to the end: an invoice that got an OB meanwhile is skipped and reported.
- "Parar" stops after the current document.

## 5. What changes

- Site: `sei.ifto.edu.br` only. Reads the tree, the atestes and the chosen Folhas. Writes only the empty documents, after the click.
- Screens: "Ordens Bancárias" window. No new setting.
- New files: `comum/ordens-pendentes.js` (rules), `sites/sei/ordens-pendentes.js` (reading and screens). `sites/sei/ordem-bancaria.js` has 768 lines: it only gets the button and the call. Both new files go in `manifest.json`.
- Helpers reused, changes to them, matching rules and measured cases: `ordens-bancarias-pendentes-tecnico.md`.

## 6. Stages

One round, one version. Stages 1 to 4 write nothing to the SEI.

- [ ] Stage 1 – Rules in Node: numbers in the OB and invoice names, invoice × OB, invoice × ateste, order, 12 months, and the change in `mesmaOrdem`. Test: `npm test` with the names of the technical file; the current OB tests stay green.
- [ ] Stage 2 – Reading of the folders (all, or from one to the end) and of the atestes, with progress and Parar. Browser test first, with folder answers and atestes simulated from the saved pages of 23236.000808/2025-95.
- [ ] Stage 3 – Choice "Processo todo" / "Últimas pastas" and the list on screen, without creating. Manual test in the SEI in a process of 50 folders, writing down the time.
- [ ] Stage 4 – "Folhas de Encaminhamento" choice. Browser test with a saved Folha of two or more invoices.
- [ ] Stage 5 – Create the empty documents. **Critical test** (writes to the SEI). User manual (`docs/manual/`) and rules file (`docs/regras/`).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Critical: stage 5, with one invoice first, then the OB PDF put in that empty document by the existing window. Also in stage 1: OB PDF added to an empty document that already existed, as today.
