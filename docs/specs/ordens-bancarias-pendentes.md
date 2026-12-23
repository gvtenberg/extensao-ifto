# Attested invoices without Ordem Bancária (Finance, CEF)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code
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

## 4. Decided rules

**Who and where**
- Same setting as today, `ordensBancarias` ("Automática" = CEF only). No Google login.
- With a process on screen, the first screen of the "Ordens Bancárias" window has the button "Ver notas sem Ordem Bancária". Not shown while there are PDFs in the list.
- The empty documents belong to the unit that creates them, and the SEI only lets that unit attach the PDF.

**What to read (D2, D3)**
- "Processo todo" (selected at the start), "Últimas pastas" with a number (starts at 3), "Folhas de Encaminhamento" with checkboxes. No folders in the process: "Últimas pastas" is not shown.
- "Pastas abertas na árvore" is not offered: in the saved trees, 264 of the 437 matched invoices have the OB in another folder, so an open folder alone would point out a false lack.
- "Últimas pastas" goes from that folder to the end. No OB came before its invoice in the saved trees, so the end of the process has every OB of that part. An ateste in range whose invoice is one folder earlier still counts.
- "Folhas de Encaminhamento": newest first, from the folders already loaded, with "Mostrar mais antigas". The invoices are the rows of the table in the Folha, not its position in the tree. OBs are searched from the Folha's folder to the end.
- Closed folders are opened by request only, one at a time. The person's tree on screen does not change.
- While reading: "Lendo a pasta 12 de 50…" and "Parar". Stopped: nothing is listed, because OBs may be missing. A folder that fails stops the reading with the reason.

**Which invoices are listed**
- Invoice with file (nota fiscal, fatura, boleto), cited in a **signed** ateste, with no "Ordem Bancária" document of that invoice, with or without file.
- The number comes from the tree name; "Fatura" without a number uses the ateste's.
- One OB is enough, a partial one too.
- Cancelled invoice (document "Cancelamento" with its number, or "CANCELADA" in the name) that is in a signed ateste: listed unticked, "nota cancelada".
- Two invoices with the same number: the OB goes to the one with a similar company name. If the name does not decide, both are listed unticked, "confira a Ordem Bancária 1234567".

**List**
- Order: signature date of the ateste, newest first. Never the invoice date. More than one signature: the first one, as in the rest of the extension.
- Line: checkbox, "NF 2150 - CORP TRAVEL", "ateste em 17/12/2026". The invoice opens in the tree with a click.
- Ticked: ateste in the last 12 months. Links "Marcar todas" and "Desmarcar todas".
- Nothing missing: "Todas as notas atestadas têm Ordem Bancária."
- Ateste that could not be read: yellow "Não consegui ler o ateste 3352243." The rest goes on.

**Creating**
- Button "Criar 3 documentos vazios" (the number follows the ticks). The click is the confirmation.
- Each one: type "Ordem Bancária", date of today, no Número, Nato-digital, Público, name "EMPRESA - NF 2150" (same rule as the OB PDFs, up to 50 letters). The company comes from the ateste, or from the invoice name when the ateste has none.
- The name is shown and can be changed before creating.
- Just before creating, the tree is read again: an invoice that got an OB meanwhile is skipped and reported.
- Process not open in this unit: the list appears, but the button does not; "O processo não está aberto nesta unidade."
- "Parar" stops after the current document. × and Esc also stop.

## 5. What changes

- Site: `sei.ifto.edu.br` only. Reads the tree, the atestes and the chosen Folhas. Writes only the empty documents, after the click.
- Screens: "Ordens Bancárias" window. No new setting.
- New files: `comum/ordens-pendentes.js` (rules), `sites/sei/ordens-pendentes.js` (reading and screens). `sites/sei/ordem-bancaria.js` has 768 lines: it only gets the button.
- Helpers reused, changes to them, matching rules and measured cases: `ordens-bancarias-pendentes-tecnico.md`.

## 6. Stages

One round, one version. Stages 1 to 3 write nothing to the SEI.

- [ ] Stage 1 – Rules in Node: numbers in the OB name, invoice × OB, invoice × ateste, order, 12 months. Test: `npm test` with the names of the technical file.
- [ ] Stage 2 – Reading: all folders or the last ones, atestes, progress and Parar; list on screen without creating. Browser test first, with the saved process 23236.000808/2025-95. Measure the time in a process of 50 folders.
- [ ] Stage 3 – "Folhas de Encaminhamento" choice. Browser test with a saved Folha.
- [ ] Stage 4 – Create the empty documents. **Critical test** (writes to the SEI). User manual (`docs/manual/`) and rules file (`docs/regras/`).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Critical: stage 4, with one invoice first, then the OB PDF put in that empty document by the existing window.
