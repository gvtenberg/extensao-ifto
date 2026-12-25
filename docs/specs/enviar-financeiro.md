# Send the process to Finance (and to other units) with one click

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · Decided while coding

- **Status:** stages 1 to 4 coded in v0.63.0 (24/12/2026), waiting for T780 to T791 on the real SEI
- **Requested on:** 15/12/2026 · planned and reviewed 24/12/2026 · **Priority:** normal
- **For the coder:** `enviar-financeiro-tecnico.md` (SEI form, unit search, type list, reuse, traps)
- **Planned version:** the next middle number when coding starts (new feature); check master first

## 1. Goal (what for)

A button in the IFTO bar opens the SEI screen "Enviar Processo" with the destination unit already chosen. Before that, the extension warns about what seems to be missing in the payment. The person checks and clicks the SEI's own "Enviar". It worked when a payment process goes to the CEF without typing the unit.

## 2. Out of scope

- Clicking "Enviar" for the person: the extension never sends.
- Sending several processes at once (Controle de Processos).
- Opening closed processes to send them; assigning the process; "Retorno Programado" and "Reabertura Programada".
- Checking the content of the documents (values, expired certificates): other features do it.

## 3. Decisions to confirm

None open. Answers of 24/12/2026:

- [x] D1 – After the click: open the SEI screen filled in; the person clicks the SEI's "Enviar".
- [x] D2 – Where the button appears: the person types the sector (its code in the SEI) and chooses the process types, so it serves other sectors too.
- [x] D3 – Box "Só em processo com Folha de Encaminhamento", ticked in the ready-made envio. Unticked: no payment warnings.
- [x] D4 – Several envios, each with its own name and button.
- [x] D5 – Process types chosen in a list with checkboxes, read from the SEI.
- [x] D6 – Ready-made types: "Gestão de Contrato: Processo de Pagamento" and "Finanças: Execução Financeira".
- [x] D7 – Ready-made destination: CEF/DAP/PAL/REI/IFTO; it can be changed.
- [x] D8 – "Manter processo aberto na unidade atual" stays as the SEI opens it (unticked).
- [x] D9 – Four warnings (section 4), always with the choice to go on.
- [x] D10 – "No PDF" always includes a blank Anexo.
- [x] D11 – "No Sicaf or Consulta" only when the last block has an invoice.
- [x] D12 – A Sicaf or Consulta with a file placed after the last Folha counts as present.

## 4. Decided rules

**Envio** (one item of the list in the settings): name, sector, process types, destination unit, box of D3.

- Ready-made envio: "Enviar para o financeiro", CGOC/GAC/DAP/PAL/REI/IFTO, the two types of D6, CEF, box ticked. Once removed it stays removed, except when the person restores the default settings.
- Each envio has a fixed id. A change in the settings updates the name on the bar and hides a removed one; the click reads the envio again.
- An envio without name, sector, type or destination shows no button; the settings say what is missing.
- Sector and destination are compared whole, ignoring capitals and spaces at the ends.

**The button appears** when all are true:

1. the open unit is the sector of the envio;
2. the process type is one of the chosen ones (compared without accents and in capitals);
3. the process is open in the unit and the SEI shows its own "Enviar Processo" link;
4. with the box of D3 ticked, the process has a Folha de Encaminhamento. In a long process with folders, use the same reading of the closed folders as today (up to 2).

**Warnings** (only with the box of D3 ticked)

The "last block" ends at the last Folha. It starts right after the previous Folha that is not next to the last one (two Folhas in a row count as one), or at the first document.

| Warning | When |
| --- | --- |
| Invoice after the last Folha | invoice, fatura or boleto placed after the last Folha |
| Not signed | the last Folha, or an ateste of the last block, made in the SEI and with no signature |
| No PDF | Sicaf, Consulta, Anexo or invoice, external and without a file, in the last block or after it |
| No Sicaf or Consulta | the last block has an invoice, and from its start to the end of the process there is no Sicaf, or neither Consulta nor TCU, with a file |

- Other blank documents (such as the one that waits for the Ordem Bancária) never cause a warning; cancelled ones do not count.
- On the click a window opens at once: "Lendo os documentos…", with "Cancelar". A new click cancels the previous one.
- The tree is read from the SEI again, because the one on the screen may be old. Closed folders are opened, from the newest to the oldest, until the whole last block was read.
- A folder did not open: the window says "Não consegui ler todas as pastas do processo.", shows only the warnings that are certain ("No Sicaf or Consulta" is not) and lets the person go on.
- Nothing missing: the window closes and the SEI screen opens. Something missing: the window lists the documents (name and SEI number), with "Enviar mesmo assim" and "Cancelar". ×, Esc and "Cancelar" stop everything.
- "Enviar mesmo assim" only opens the SEI screen; nothing is sent.
- The warnings come from the tree only (names, icons, signatures); no PDF is opened.

**Filling the SEI screen**

- Open the process's own "Enviar Processo" link in the document frame on the right.
- Ask the SEI's unit search for the destination. Use only the result whose code (before " - ") is exactly the destination. None or more than one: choose nothing and say "Não encontrei a unidade X. Escolha no SEI.".
- Add the unit to the SEI's list, keeping what is already there. If the unit is already there, do nothing.
- Touch no other field. Never click "Enviar".
- The process in the form must be the one of the click; if not, fill nothing and warn.
- The person changed process or page before the screen opened: stop. The screen did not open in time or the session ended: say so.

**Process types in the settings**

- "Buscar os tipos no SEI" reads the list from the SEI's "Pesquisa" page through an open SEI tab. No SEI tab open: "Abra o SEI em outra aba e tente novamente.". Session ended or no answer: say so and keep the old list.
- The list is kept in the browser with the date; the button updates it. The chosen types are kept by name, stay ticked and visible even when the SEI list was never read or no longer has them.
- The list is long (about 430): a search field above it, ticked ones first.

## 5. What changes

- **Pages:** process page of the SEI (bar and right frame), "Enviar Processo", settings page. "Pesquisa" is only read.
- **Data:** read: process tree, unit search, type list. Written: the unit field on the open screen, not saved until the person clicks "Enviar". In the browser: `envios` in the settings (goes in the copy of the settings) and the type list (does not go).
- **No new permission.**
- **Screens:** one button per envio in the IFTO bar; warning window; settings group "Enviar processo".
- **Likely files, reuse and evidence:** `enviar-financeiro-tecnico.md`.

## 6. Stages

- [x] Stage 1 – Rules and setting, no screen: `comum/enviar-processo.js` (when the button appears, last block, four warnings, exact unit, body of the unit search) and the `envios` setting with the ready-made one. Unit tests with the saved trees.
- [x] Stage 2 – Settings group "Enviar processo": add, change, remove, and the type list read from the SEI. Browser test first.
- [x] Stage 3 – Button and filled-in screen, without the warnings. Before coding, save one real answer of the unit search (steps in the technical file). Browser test first.
- [x] Stage 4 – Reading window and warnings before the screen. Browser test first. Then manual, history and shared helpers table.

The automated cases of each stage are in the technical file.

## 7. Manual tests

Written in `TESTES-PENDENTES.md` at each stage (next free numbers):

- Stage 2: add, change and remove an envio; read the types from the SEI.
- Stage 3 (critical): real payment process, the CEF comes chosen, and the person sends; the process reaches the CEF.
- Stage 3: another type or another unit shows no button.
- Stage 4: process with an invoice after the Folha and with an unsigned Folha; long process with folders.

## Decided while coding

- Stage 1: a blank "Consulta Consolidada TCU" in the last block also counts as "No PDF" (it is a Consulta).
- Stage 1: the "No PDF" warning ignores documents made in the SEI and e-mails.
- Stage 2: the type list is read from the "Pesquisa" form already parsed (`pesquisaProtocolo.abrirPesquisa`), so `opcoesDaLista` was not exported.
- Stage 2: a new envio starts with the Folha box unticked and is saved at its first change; removing asks "Remover o envio?".
- Stage 3: if the SEI already lists the destination unit, nothing is written; other units in the list are kept.
- Stage 3: if another page opens in the frame before the screen arrives, it stops without a message.
- Stage 3: without a Folha in the open folder, the folders before it (up to 2) are read to decide whether the button appears.
- Stage 4: if a folder does not open, "Enviar mesmo assim" is offered even with no certain warning.
- Stage 4: a folder with no document with a file counts as not opened.
- Stage 4: the settings box label also says that it turns the warnings on.
