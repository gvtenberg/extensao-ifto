# Folha de Encaminhamento filled by the extension (v0.43.0 to v0.65.0)

**Sections**: What it does · Data and rules · Material invoices and checks · Where the code is · Limits

Specs: `specs/feitas/folha-encaminhamento.md` (decisions D1 to D10) and `specs/folha-encaminhamento-material.md` (rules F1 to F15).

## What it does

- CGOC only, process open: button **Folha de Encaminhamento** in the extension bar, and the last step of the Sicaf + Consulta (+ Anexo) window ("Criar Folha de Encaminhamento" after the documents are included).
- The window lists, per nota (everything after the last Folha, plus those left out of one): company, emission date, nota number, ateste, Sicaf, Consulta, empenho and SUAP report, with red and yellow notices. Nothing is written before the click.
- "Criar Folha de Encaminhamento": saves a task (valid 10 minutes, key `folhaPendente`) and duplicates the last Folha with the same code as "Duplicar documento". The editor the SEI opens receives the new table and date **without saving**; the person checks and clicks Salvar. Never signs.
- Closing the window (×, Esc, Cancelar) of the duplication erases the task. No Folha in the process (D6/D10): the person types the SEI number of a Folha of another process; the SEI copies it, the task has no model row, and the Assunto notice appears.

## Data and rules

- Nota number (D3): 13 digits "year + zeros + number" (`2026000001800`) or "2026-1800"/"2026 1800" in the tree name become `2026-1800` in the Folha (the IC keeps `1800`); any other form stays as it is.
- Last Folha with several invoices (v0.58.1): a merged cell counts for every row it covers; only the signature row goes to the new Folha, and the new rows have no merged cells.
- Competência (D4, services; material: see below): same company as the last Folha → month after the one written in its last row of that company; otherwise month before the nota's emission. "Mês/aaaa".
- One row per nota (D5). Header "SIMPLES NACIONAL" or "CONSULTA TCU" follows the Consulta found (D7). Date line = today; Assunto kept (D8).
- Empenho (D9): same as in any row of the last Folha → keeps its link; otherwise the tree document whose name has the number (or, for "Empenho" documents made in the SEI, whose text has it); none → number without link + notice. Different empenho → notice about the Assunto.
- Company name written in capitals (as in the sample).
- SEI links: `<a class="ancora_sei" id="lnkSei<id>">number</a>`; the text `#{id|number}#` only works when pasted.

- **Empenho PDF (v0.49.0, D9 of `ateste-nao-confiavel`):** company or empenho number that differ between the empenho PDF and the ateste appear in the window with a choice per field (PDF pre-selected); the choice is what gets written. Rules: `nota-empenho.md`.

## Material invoices and checks (v0.65.0)

- "Comprovante SUAP": the SEI link of the SUAP report; "Consumo Imediato" (yellow) without report when the ateste says so; permanent items always need the report. A Folha without the column gets it when there is a material invoice.
- Competência of material: month of the entry in SUAP; "consumo imediato" without report: month of the ateste.
- Sending dates (red unticks): service after day 25 or in another month; material when the month of the entry in SUAP is over. Settings `conferirDatasConsumo` (on) and `conferirDatasPermanente` (off).
- Each invoice with a key is consulted at the official site before the window, also with `conferirNotaSite` off; closing the consulta stops the flow.
- The invoices are read and checked as in the invoice windows (`notasDoProcesso.conferir`, `conferenciasDaNota.conferir`). A serious reason unticks; the person can tick.
- Left out of a Folha (S1): unticked, no folder or site opened until ticked. Expired SICAF without e-mail (S11): unticked, "Avisar a empresa".

## Where the code is

- `comum/folha-regras.js`: column, competência and sending dates of each invoice. `sites/sei/folha-pendencias.js`: left out invoices and expired SICAF.
- `comum/folha-encaminhamento.js`: pure rules (read the Folha table by text, build rows, competência, task) with tests in `testes/folha-encaminhamento.test.js` (sample page `ferramentas-de-teste/paginas-sei/Folha-de-encaminhamento.html`, not in git; those tests skip without it).
- `sites/sei/folha-encaminhamento.js`: button, reading, window, task. `sites/sei/duplicar-documento.js` exposes `duplicarDocumentoFluxo.duplicar(lida, documento, aoInterromper)`. `sites/sei/sei-pedidos.js` (`incluirNaJanela`) offers the last step.
- `fundo/folha.js` (message `folhaNoEditor`) writes in the editor using `editorLer`/`editorGravar`; `sites/sei/folha-editor.js` shows the result and notices in the editor window.

## Limits

- Never tested on the live SEI by the programmer (tests T390–T395 are the first real use). The Sicaf/Consulta match uses the company name (`jaTemNoTrecho`).
