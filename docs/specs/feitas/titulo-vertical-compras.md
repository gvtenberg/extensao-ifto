# "Título vertical" button in the Compras document editor

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · 8. What the tests of 26/11/2026 showed

- **Status:** coded in v0.45.0 (all 3 stages, 05/12/2026); waiting for the manual tests T490–T493
- **Requested on:** 26/11/2026 · **Deadline or priority:** not given
- **Planned version:** next free middle number at stage 1 (`git fetch origin` + master's `manifest.json`, and the versions other specs reserve); planned 26/11/2026 as 0.37.0, brought back from the local branch `docs/acumulado` on 05/12/2026

## 1. Goal (what for)

The Compras.gov.br document editor (TR, ETP, Mapa de Riscos...) cannot rotate text or use a landscape page. Wide tables, such as table 1.2 of the TR (one column per campus), are cut in half in the PDF that the Compras system makes. A "Título vertical" button turns the titles of the selected cells into images with vertical text, so the columns get narrow and the table fits a portrait page. The same button brings the original text back. It worked if the system's PDF shows the whole table on a portrait page.

## 2. Out of scope

- Copying documents from the SEI to the Compras (another improvement, later).
- Changing the page to landscape or editing the PDF.
- Bringing back the old fixed column widths when undoing.
- Other Compras pages that are not the document editor.

## 3. Decisions to confirm

All decided with the user on 26/11/2026 (section 4), except D1 (05/12/2026: R13 checked against today's rules).

- [x] D1 – R13 writes to the Compras document (it saves by itself) on the button click. Today's rule (`AGENTS.md`, "Conventions"): never write to an official system without the person seeing and confirming; the only exceptions are "Assinar e próximo" and the director's list. Options: (a) add the button as a third exception (the click is the confirmation; undo with the same button and Ctrl+Z) (b) a short confirmation before converting. Claude's suggestion: (a), written in `AGENTS.md` and `docs/convencoes.md`, because the person chooses the cells and can undo at once.
  - Answer (05/12/2026, user): (a), the click is enough; written as an exception in `AGENTS.md` and `docs/convencoes.md`.

## 4. Decided rules

- R1 – The button sits in the **editor's own toolbar**, next to the editor's buttons, with the name "Título vertical".
- R2 – It acts on the **selected table cells** (mouse selection across cells, or the cursor inside one cell). It reads what is typed in each cell; it never uses names written in the code.
- R3 – Each cell becomes one **PNG image** (stored inside the document, `data:image`) with the text reading from bottom to top, aligned to the bottom and centered in the cell.
- R4 – The image **copies the cell's style piece by piece**: font, size, bold, italic, underline and color of each piece of text.
- R5 – **Line breaks typed in the cell** (Enter or Shift+Enter) become separate vertical lines in the image; with no breaks, one line. The extension never splits by itself.
- R6 – The image's alternative text holds the plain title. The **original cell content (with styles)** is saved hidden inside the image file itself (a text field of the PNG), because the editor removes unknown attributes.
- R7 – When converting, the extension **clears the fixed widths of every cell of that table** and sets the table to 100% of the page width (needed for the PDF). Undoing does not restore old widths.
- R8 – **Undo with the same button:** when every selected cell is an image made by the extension, the click brings back the exact original content (R6). It works any time, not only right after. The editor's Ctrl+Z also works for the last change.
- R9 – **Mixed selection** (text cells and extension images): only the text cells are converted; image cells stay as they are.
- R10 – Images not made by the extension (no hidden content) are never touched; empty cells are skipped.
- R11 – Works on **all Compras document editors** (the "artefatos" area: TR, ETP, Mapa de Riscos, DFD...), in Firefox and Chrome, **without Google login**.
- R12 – **On by default** once the person allows the extension on the Compras site (same permission as the SICAF search); can be turned off in the settings.
- R13 – The Compras editor **saves automatically**: each click is a real change to the document; the extension changes nothing without the click. The click is the confirmation (D1, exception in `AGENTS.md`).
- R14 (05/12/2026, today's rules) – Console lines `Extensão IFTO: …` at each step (cells found, converted, skipped and why, undo) and every failure with its reason. Any text the person sees: KISS, correct Portuguese (`docs/padrao-visual.md`).

- Review 05/12/2026 (Opus): R7 changed (user, 05/12/2026): the old widths of every cell of the table are saved hidden with the images (PNG text, like R6) and **undo restores them** too; so the exception in `AGENTS.md` (undo with the same button or Ctrl+Z) is fully true.
- Review 05/12/2026 (Opus): every stage runs `npm test`, `npm run conferir`, `npm run testar-navegador`; stage 2 gets an automated test (convert → undo gives back the same content and widths).
- Review 05/12/2026 (Opus): nothing selected: short text "Selecione as células do título." in a `criarQuadro` window (movable, – and ×), never `alert`.
- Review 05/12/2026 (Opus): the settings switch comes in stage 1 (the button is on by default from the start); stage 3 only the README line, `docs/manual/` and the rules file.
- Review 05/12/2026 (Opus): stage 3 also points the exception in `AGENTS.md` and `docs/convencoes.md` to `docs/regras/compras-editor.md` (the spec goes to `feitas/`).
- Review 05/12/2026 (Opus): (uncertain) `world: 'MAIN'` in `registerContentScripts` needs a recent Firefox: check at stage 1 and say so in the chat if not.

## 5. What changes

- Sites and pages: `cnetmobile.estaleiro.serpro.gov.br/comprasnet-artefatos-web/...` (document editor pages, e.g. `/artefatos/edit/<number>`).
- Data written: only the document open in the Compras editor, on the person's click (R13). Nothing read from the spreadsheet.
- Extension screens: toolbar button in the Compras editor; one switch in the settings ("Título vertical no editor do Compras"); README section.
- Likely code files: `comum/titulo-vertical.js` (pure rules: split cell content into lines and styled pieces, write/read the hidden text in a PNG, decide convert/undo/skip per cell; tests in `testes/`); `sites/compras/titulo-vertical.js` (page part: drawing on a canvas, toolbar button); loading by `fundo/fundo.js` or a registered content script on the artefatos pages.
- Technical note: the editor (CKEditor 4, instance `editor1`) lives in the page's own context, not in the extension's. The page part must run in the page context (`world: 'MAIN'`) to use `CKEDITOR`. Cells selected with `CKEDITOR.plugins.tabletools.getSelectedCells`; after changing, fire `saveSnapshot` and `change` so the editor saves and Ctrl+Z works. Working prototype (local only): `ferramentas-de-teste/pagina-compras/titulos-verticais.js`; saved page: `ferramentas-de-teste/pagina-compras/Compras-Editor-Termo-de-referencia.html`.

## 6. Stages

Each stage fits in a short conversation (`/etapa titulo-vertical-compras <n>`) and ends with tests, version and commit.

- [x] Stage 1 – Convert: pure rules in `comum/` with tests (pieces and lines, hidden text in the PNG, convert/skip per cell); page part that draws the images (R3–R7, R10) and the toolbar button (R1, R2) on the artefatos pages, loaded with the Compras permission and on by default (R11, R12). Test: `npm test`, then on a draft TR in the Compras, select table titles, click, generate the PDF (critical: writes to the Compras document).
- [x] Stage 2 – Undo and mixed selection (R8, R9): the same click brings back the exact content from the image; Ctrl+Z still works. Test: convert, reload the page, select the images, click, compare with the original.
- [x] Stage 3 – Settings switch, short README line + `docs/manual/` page (Portuguese, for colleagues), rules to `docs/regras/compras-editor.md`, spec to `specs/feitas/`.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Always on a draft document or with a backup first: the editor saves automatically.

## 8. What the tests of 26/11/2026 showed

On a real TR (table 1.2, 18 columns, 971 px wide), via the browser console:
- The editor's filter removes `writing-mode` (vertical CSS): a CSS-only solution does not work.
- Letters stacked with line breaks are ignored by the system's PDF.
- `data:image` PNG images in the header cells are kept by the editor and printed in the PDF; with fixed widths cleared, the table fit the portrait page.
