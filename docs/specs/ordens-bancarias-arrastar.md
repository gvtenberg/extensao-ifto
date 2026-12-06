# Ordens Bancárias: OB PDF dragged onto the tree

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** coded in v0.48.0 (all 3 stages), waiting for the manual tests T520–T522
- **Requested on:** 04/12/2026 (D18 of `ordens-bancarias.md`), planned 05/12/2026 · **Deadline or priority:** after `ordens-bancarias-conclusao`
- **Planned version:** own round, next free middle number after the v0.44.0/v0.45.0 rounds (check master's `manifest.json`)

Stage 7 of `ordens-bancarias.md` (its D18). Reading the PDF (D3–D6), blank choice (D7–D11) and writing (D12) of that spec are reused as they are.

## 1. Goal (what for)

Finance often drags the OB PDF straight onto the process tree. Today it goes in with the file name and a type from the person's rules, and the blank "Ordem Bancária" of the same NF stays empty. With this, a SIAFI OB PDF dragged onto the tree gets type "Ordem Bancária", the tree name from the PDF and goes into the blank of the same NF when there is one. It worked when the OB lands in the right blank (or a new document) with the right name, and other files behave as before.

## 2. Out of scope

- Concluding the process after the drag (stays in the "Ordens Bancárias" window).
- Reopening a process closed in the unit (the tree drag already refuses: unchanged).
- Scanned OB PDFs (no text): treated as any other file.
- Changes to the "Ordens Bancárias" window.

## 3. Decisions to confirm

None open (answered in the chat on 05/12/2026, recorded in section 4).

## 4. Decided rules

- **A1 When:** only where the "Ordens Bancárias" setting is on (D2: Automática = only in CEF; Sempre ligada = any unit; Desligada = nowhere), and the tree drag setting (`arrastarArquivos`) is on. Elsewhere an OB PDF is a file like any other.
- **A2 Detection:** a dropped PDF whose text is a SIAFI OB (`ordemBancaria.ehOrdemBancaria`, D3). Other files and PDFs that cannot be read: unchanged (file name, person's rules).
- **A3 OB line in the check list:** type "Ordem Bancária" (wins over the person's rules), tree name from D5 (editable, 50-letter limit), date today, Nato-digital, Público (as every dragged file).
- **A4 Blank of the same NF** (D8, same unit checked with the read-only Alterar page; D10 first one + warning): the line says it goes into the blank ("Vai para o documento vazio 3400572.") and only the file is added; the blank's name, date and fields are kept (D12, `seiPedidos.anexarAoExterno`). Blank of another unit: new document + the D9 warning. No blank: new document.
- **A5 OB of another process** (PDF process ≠ open process): line unchecked, "Esta OB é do processo 23236.…" (number as a link); the person may check it and send it to the open process as a new document.
- **A6 Already has an "Ordem Bancária" WITH file for the same NF** (D11): line unchecked, "Já existe a Ordem Bancária da NF 1299 com arquivo neste processo."; the person may check it.
- **A7 Same OB twice in one drop** (D6): the copy is unchecked with the reason.
- **A8 PDF dropped on a blank document opened on the right** (v0.32.0 drop): if the PDF is an OB whose process or NF differs from the open process / the blank's name, a yellow warning in the confirm window; the person still decides; the blank's name is kept.
- **A9 Console:** `Extensão IFTO: Ordens Bancárias (arrastar): …` lines (file read, OB found or not, fields, blank chosen or why not usable, SEI answer, why it failed).

## 5. What changes

- Sites and pages: `sei.ifto.edu.br`, process tree and blank external document. Writes to SEI only after "Incluir no processo" / "Anexar" (as today).
- Data read: the dropped PDFs (`pdfTexto`), the tree (`menuDocumento.arvoreCompleta`), the blank's Alterar page (GET).
- Screens: lines of the existing drag check list and the blank-drop confirm window; no new window or setting.
- Likely code files: `comum/ordem-bancaria.js` (pure decision for a dragged OB), `sites/sei/arrastar-arquivos.js`, the blank/unit check of `sites/sei/ordem-bancaria.js` (reuse; move to a shared place if both need it), `manifest.json` (load order), `testes/`, `docs/regras/sei-documentos.md`, `docs/manual/`.

## 6. Stages

- [x] Stage 1 – Pure rules in `comum/ordem-bancaria.js`: given the OB data, the open process and the tree, return the line (type, name, target blank or new, unchecked + reason for A5–A7, warnings D9/D10). Node tests with the short fixtures already in `testes/`. Test: `npm test`.
- [x] Stage 2 – Tree drag (A1–A4, A9): read the PDFs before the check list, show the OB lines, send to the blank (`anexarAoExterno`) or as new (`incluirNaJanela`) in the same run. **Critical test** (writes to SEI): drag an OB PDF onto a process with a CEF blank of the same NF, and a mixed drop (OB + another file).
- [x] Stage 3 – Blank drop warning (A8) + `docs/regras/sei-documentos.md` and manual. Test: drop an OB of another NF on a blank.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
