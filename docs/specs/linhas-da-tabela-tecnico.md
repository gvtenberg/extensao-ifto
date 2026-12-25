# Number of rows in the table menu: technical part

**Sections**: How the editor works · Watch out

Part of `linhas-da-tabela.md` (goal, rules R1 to R11 and stages). Read it before coding either stage.

## How the editor works

24/12/2026: read in the saved editor files and tried in Chromium with document 3399442.

- `editor.ui.componentFactory.create('tableRow')` gives the menu; the SEI keeps one shared menu, so every call returns the same one. Its list (`listView`) exists only after the first opening.
- Listen to `change:isOpen` with `on` (not `once`) and `low` priority: the list is ready by then. At each opening, put in the fields that are missing, set both to 1 and clear the message.
- A click fires `execute` on the menu, and the editor then runs `source.commandName`. Listen there with `high` priority and stop the event only for `insertTableRowAbove` and `insertTableRowBelow`; the other options go on to the SEI, and Tab in the last cell is not touched.
- Stopping the event also stops the closing of the menu and the return of the focus to the text. After inserting, the extension does both: `isOpen = false` and `editor.editing.view.focus()`. With a wrong number it stops the event and leaves the menu open (R5).
- Enter in the field fires `execute` on the button of its option: click and Enter follow the same path.
- The SEI replaces the action of both commands (`_customizeTableCellInsertion`) and copies the formatting only for "abaixo". Each run inserts one row; neither accepts a number. Several runs inside one `model.change` are one Ctrl+Z, and the cursor and the selected rows stay.

## Watch out

- The field goes beside the button of the option, never inside it (a field inside a button does not work well in Firefox). The button fills the whole line and pushes the field out of the menu: make those two lines `display:flex; flex-wrap:wrap`, with the button `flex:1; min-width:0; width:auto` and the field `flex:none`. The message of R5 goes in the same line with `flex-basis:100%`, so it falls below the option (without the wrap it lands beside the field).
- The menu handles arrows, Home, End, Space and Enter: stop `keydown` in the field for every key except Esc and Tab. Tab goes from the "acima" field to the "abaixo" one; Tab in the second and Shift+Tab in the first close the menu without inserting (accepted).
- With the focus in the field, the table bar and the menu stay open and the selected cells are kept (tried in Chromium). Firefox was not tried: it goes in the manual test of stage 1. Do not stop to wait for that test (user, 24/12/2026): code the whole stage.
- Merged cells: the SEI's "abaixo" uses the column number as a position in the row, so the cells to the right of a merged one get the style and colour of a cell further to the right, or none (tried in Chromium). R8 corrects it with `TableUtils.createTableWalker`. In the tests compare the new rows with the source row, never with what the SEI makes. A cell merged across the insertion point grows, as in the SEI.
