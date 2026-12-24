# Folha de Encaminhamento filled by the extension (v0.43.0 to v0.46.0)

**Sections**: What it does · Data and rules · Where the code is · Limits

Spec: `specs/feitas/folha-encaminhamento.md` (decisions D1 to D10).

## What it does

- CGOC only, process open: button **Folha de Encaminhamento** in the extension bar, and the last step of the Sicaf + Consulta (+ Anexo) window ("Criar Folha de Encaminhamento" after the documents are included).
- The window lists, per nota (everything after the last Folha): company, emission date, nota number, ateste, Sicaf, Consulta and empenho, and yellow notices. Nothing is written before the click.
- "Criar Folha de Encaminhamento": saves a task (valid 10 minutes, key `folhaPendente`) and duplicates the last Folha with the same code as "Duplicar documento". The editor the SEI opens receives the new table and date **without saving**; the person checks and clicks Salvar. Never signs.
- Closing the window (×, Esc, Cancelar) of the duplication erases the task. No Folha in the process (D6/D10): the person types the SEI number of a Folha of another process; the SEI copies it, the task has no model row, and the Assunto notice appears.

## Data and rules

- Nota number (D3): 13 digits "year + zeros + number" (`2026000001800`) or "2026-1800"/"2026 1800" in the tree name become `2026-1800` in the Folha (the IC keeps `1800`); any other form stays as it is.
- Last Folha with several invoices (v0.58.1): a merged cell counts for every row it covers; only the signature row goes to the new Folha, and the new rows have no merged cells.
- Competência (D4): same company as the last Folha → month after the one written in its last row of that company; otherwise month before the nota's emission. "Mês/aaaa".
- One row per nota (D5). Header "SIMPLES NACIONAL" or "CONSULTA TCU" follows the Consulta found (D7). Date line = today; Assunto kept (D8).
- Empenho (D9): same as in any row of the last Folha → keeps its link; otherwise the tree document whose name has the number (or, for "Empenho" documents made in the SEI, whose text has it); none → number without link + notice. Different empenho → notice about the Assunto.
- Company name written in capitals (as in the sample). "Comprovante SUAP" column (materials): "Consumo Imediato" with yellow background when the ateste says so (v0.60.19); otherwise empty with a notice (the SEI number of the SUAP entry report is still to be planned).
- SEI links: `<a class="ancora_sei" id="lnkSei<id>">number</a>`; the text `#{id|number}#` only works when pasted.

- **Empenho PDF (v0.49.0, D9 of `ateste-nao-confiavel`):** company or empenho number that differ between the empenho PDF and the ateste appear in the window with a choice per field (PDF pre-selected); the choice is what gets written. Rules: `nota-empenho.md`.

## Where the code is

- `comum/folha-encaminhamento.js`: pure rules (read the Folha table by text, build rows, competência, task) with tests in `testes/folha-encaminhamento.test.js` (sample page `ferramentas-de-teste/paginas-sei/Folha-de-encaminhamento.html`, not in git; those tests skip without it).
- `sites/sei/folha-encaminhamento.js`: button, reading, window, task. `sites/sei/duplicar-documento.js` exposes `duplicarDocumentoFluxo.duplicar(lida, documento, aoInterromper)`. `sites/sei/sei-pedidos.js` (`incluirNaJanela`) offers the last step.
- `fundo/folha.js` (message `folhaNoEditor`) writes in the editor using `editorLer`/`editorGravar`; `sites/sei/folha-editor.js` shows the result and notices in the editor window.

## Limits

- Never tested on the live SEI by the programmer (tests T390–T395 are the first real use). The Sicaf/Consulta match uses the company name (`jaTemNoTrecho`).
