# Compras.gov.br document editor: "Título vertical" button

**Sections**: What it does · Write exception (AGENTS.md) · Settings and permission · Code

Spec done: `docs/specs/feitas/titulo-vertical-compras.md` (v0.45.0, decided 26/11/2026 and 05/12/2026).

## What it does

- Button **"Título vertical"** in the editor's own toolbar (CKEditor 4, "artefatos" pages: TR, ETP, Mapa de Riscos, DFD...), Firefox and Chrome, no Google login.
- Acts on the selected table cells (or the cell with the cursor). Each cell with text becomes one PNG (`data:image`) with the text from bottom to top, bottom-aligned and centered. The image copies the pieces' font, size, bold, italic, underline and colour. Line breaks (Enter, Shift+Enter) make separate vertical lines; with none, one line; the extension never splits by itself.
- Alternative text of the image = plain title. The original cell content, the cell's own style and the table's widths are hidden inside the PNG (iTXt block `ExtensaoIFTO`, JSON), because the editor strips unknown attributes.
- When converting, the fixed widths of every cell of that table are cleared and the table gets 100% width (the PDF then fits the page).
- **Undo = the same button:** when the selected cells are images made by the extension, the click brings back the exact content, style and widths (the table's width comes back when no image of ours is left in it). Ctrl+Z also works (`saveSnapshot` before and after).
- Mixed selection: only the text cells are converted. Images not made by the extension and empty cells are never touched.
- Nothing selected: window "Selecione as células do título." (`criarQuadro`, movable). Failures also go to the Console (`Extensão IFTO: título vertical: …`).

## Write exception (AGENTS.md)

The Compras editor saves by itself, so each click is a real change to the document. The click on the chosen cells is the confirmation (D1, 05/12/2026); the person can undo at once.

## Settings and permission

- Switch "Título vertical no editor do Compras" (`tituloVertical`, on by default); the page needs a reload (F5) after changing it.
- Works only with the optional permission for `cnetmobile.estaleiro.serpro.gov.br` (the same one given for the SICAF search). The background (`fundo/titulo-vertical.js`) injects the page part with `world: 'MAIN'` (needs Firefox 128+, the minimum in the manifest) when a tab finishes loading and right after the permission is given.

## Code

`comum/titulo-vertical.js` (pure rules, tests in `testes/titulo-vertical.test.js`), `sites/compras/titulo-vertical.js` (page part; browser test `testes/navegador/compras-titulo-vertical.navegador.js`: convert, undo, mixed selection, reload), `fundo/titulo-vertical.js`.
