# Number of rows to insert in the SEI editor table menu

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · Decided while coding

- **Status:** stages 1 and 2 coded (25/12/2026); waiting for the manual tests T860 to T868 in the real SEI, then `feitas/`
- **Requested on:** 21/12/2026, planned 24/12/2026 · **Deadline or priority:** normal
- **Planned version:** 0.64.2 (improves the table functions the extension already has: last number; 25/12/2026)

## 1. Goal (what for)

Today the "Linha" menu of a table in the SEI editor inserts one row per click. With a small number field next to "Inserir linha acima" and "Inserir linha abaixo", the person inserts several rows at once. Done when typing 10 and clicking the option adds 10 rows, and one Ctrl+Z removes them all.

## 2. Out of scope

- Columns: the "Coluna" menu does not change (several columns at once are rare).
- Copying the text of the row: new rows are empty, as today.
- The Tab key in the last cell, which adds one row.
- The Compras.gov.br editor.

## 3. Decisions to confirm

None open. Answers of 24/12/2026 (user):

- [x] D1 – Where to type: a small field on the right of each of the two options, digits only, without the up and down arrows (little space).
- [x] D2 – "Inserir linha acima" also copies the formatting, which the SEI does only for "abaixo".
- [x] D3 – At most 50 rows at a time.
- [x] D4 – Own box in the settings, on by default.
- [x] D5 – "Inserir linha abaixo" is corrected too: in rows with merged cells the SEI gives some cells the colour and style of another cell, or none.

## 4. Decided rules

**Field**
- R1 – One field on the right of "Inserir linha acima" and one on the right of "Inserir linha abaixo", about 2 digits wide. A text field with `inputmode="numeric"`, never `type="number"` (it brings the arrows). Tooltip: "Quantidade de linhas (1 a 50)".
- R2 – Both show 1 each time the menu opens. Whoever ignores them inserts 1 row, as today.
- R3 – Only digits go in; anything else typed or pasted is dropped. Clicking the field selects its number and inserts nothing.
- R4 – Clicking the option uses the number of its own field. Enter in the field does the same as clicking its option.
- R5 – Empty counts as 1. Zero or more than 50: inserts nothing, the menu stays open and shows "Use de 1 a 50." below that option. The message goes away on typing or when the menu opens again.
- R6 – Where the SEI disables the option (part that cannot be edited), the field is disabled too.

**Insertion**
- R7 – Both options run the SEI's own command once per row.
- R8 – Then one function, used by both, gives the new rows the formatting of the source row: the `tableCell…` attributes of each cell and the `estilo` of its first paragraph, the same things the SEI copies for "abaixo". It applies to 1 row too. Cells are matched by column; the source is the cell that covers that column in the source row, even when it starts in a row above. A `tableCell…` attribute or `estilo` that the source does not have is removed from the new cell (the SEI's "abaixo" may have copied it from the wrong cell).
- R9 – Several rows selected: "acima" goes above the first and "abaixo" below the last, as today. For R8 the source is the first selected row in "acima" and the last in "abaixo".
- R10 – Everything in one change of the editor: one Ctrl+Z undoes it. The cursor stays in the cell where it was. Never saves.

**Setting**
- R11 – New box "Quantidade de linhas a inserir" in "Editor do SEI", after "Margens da tabela", on by default. Off: the menu, "acima" and "abaixo" work exactly as the SEI makes them.

## 5. What changes

- **Sites and pages:** SEI editor window (`sei.ifto.edu.br`), every unit and document type. No new permission, no login.
- **Data read or written:** only the open text, on the person's click; the new setting `quantidadeDeLinhas: true`.
- **Extension screens:** the two fields in the "Linha" menu and the box in the settings.
- **Likely code files:** `comum/tabelas-editor.js` (pure rule: text of the field to a number from 1 to 50, or null), `sites/sei/editor-tabelas.js` (fields and insertion; 303 lines today), `sites/sei/tabelas.js` (new option `linhas`, also in the early `return` when the other two are off and in the console line), `tabelasNoEditor` in `fundo/editor.js` (passes `linhas` on), `comum/configuracoes.js`, `configuracoes/index.html` (`index.js` already handles simple boxes by `id`).
- **Reuse:**
  - `preparar` of `editor-tabelas.js`, with the message `tabelasPreparar`: already runs in the editor page and again when the editor is rebuilt
  - `ajudas.soDigitos` for R3 (`comum/ajudas.js`, already in the editor page)
  - `ajudas.noEditor`, `ajudas.criarElemento` and `tabelaSelecionada` (same file)
  - the SEI commands `insertTableRowAbove` and `insertTableRowBelow`, and the editor's `TableUtils` (`getSelectionAffectedTableCells`, `getRowIndexes`, `getCellLocation`)
- **How the editor works and what to watch out for:** `linhas-da-tabela-tecnico.md`, read before coding either stage.
- **Console lines:** fields placed, rows asked and inserted (number and side), and why it failed (menu or command not found). Never the text of the table.

## 6. Stages

- [x] Stage 1 – Fields, insertion and setting (R1 to R7, R9 to R11). Browser test first, in `testes/navegador/`, with `paginas-sei/SEI_IFTO - 3399442 - Solicitação de nota de empenho.htm` (has a table), in `sei-editor-1b.navegador.js` (`abrirEditor` is in `sei-editor-1-comum.js`); take the part of `abrirPropriedades` that puts the cursor in the table into a function used by both:
  - 5 rows below and 3 above land in the right place, with one Ctrl+Z each; without touching the field, 1 row. Two rows selected: above the first and below the last.
  - Rows below have the same style and cell attributes as those made by the SEI command alone. No cell of that table has a `tableCell…` attribute: first set a background colour and a border on the source row through the editor model.
  - The fields are inside the menu panel; with the focus in the field, the bar stays open and the cell stays selected; arrows do not close the menu; after inserting, the menu closes and the focus is in the text.
  - Letters do not go in; empty inserts 1; 0 and 51 insert nothing and show the message below the option; Enter in the field inserts; clicking the field inserts nothing; the menu opened again shows 1.
  - R6: with `editor.commands.get('insertTableRowBelow').forceDisabled('teste')`, its field is disabled and the other is not.
  - Setting off: no field. Only this setting on, the other two table settings off: the fields appear. `npm test`: the pure rule and the default of the setting.
  - Same commit: `docs/regras/sei-editor.md`, `docs/arquitetura/sei-editor.md`, `docs/arquitetura/comum-editor.md`, `docs/manual/configuracoes.md`, `docs/manual/funcionalidades-licitacao-e-editor.md`, `manifest.json`, `docs/historico.md` (and `historico/`), `testes/navegador/mapa-testes.json`.
- [x] Stage 2 – Formatting in "acima" and "abaixo" (R8, D5). Browser test first: rows above and below get the style and the cell attributes of the cursor's row, for 1 and for 3 rows; two rows selected; setting off keeps the SEI's way. Set the colours as in stage 1. Merged cells: the last row of that table has a cell across 5 columns; make one across rows in the test. Same commit: what R8 changes in the docs of stage 1, version, history and test map. The spec goes to `feitas/` after the manual tests.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (next free number, in Portuguese):

- Stage 1: insert 5 rows below and undo with one Ctrl+Z; type 60 and see the message; insert 1 row without touching the field. In Firefox: clicking the field keeps the menu open and selects the number.
- Stage 2: insert 3 rows above and 3 below a row with coloured cells, one of them merged, save, and check the saved document.

## Decided while coding

- **Version 0.64.2**, not 0.65.0: the extension already has table functions in the SEI editor, so this improves what exists (asked by the session that coordinates the specs, 25/12/2026).
- **Stage 1, checked first:** with the focus in the field (mouse click, arrows, Home, End, space), the menu stays open and the cell stays selected in Chromium; no other way of typing the number was needed.
- **Menu closing in the test:** the SEI's editor moves the focus to the text 500 ms after mounting, which closes a menu opened before that; the browser tests wait. Nothing to change in the extension.
- **Log of the field's text:** the console line has the number typed and the side, never text of the table.
- **Stage 2, merged cells:** the test merges two rows with the editor's own command and uses the cell across 5 columns of the last row.
- **Cards:** T866 to T868 added for stage 2; T867 is marked critical because it asks to save a test document.
