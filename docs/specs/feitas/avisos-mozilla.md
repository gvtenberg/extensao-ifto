# Mozilla validation warnings

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.52.0, waiting for the user's tests T541–T543)
- **Requested on:** 06/12/2026 · **Deadline or priority:** no deadline; small round
- **Planned version:** 0.52.0 (the round after v0.51.0; check master's version before the first commit, `docs/versao-e-git.md`)

## 1. Goal (what for)

The Mozilla signing of v0.49.0 showed 10 warnings (https://addons.mozilla.org/en-US/developers/addon/545a16831158414c9df9/file/5359402/validation). Fix the ones in our code, accept with a written reason the ones we cannot fix, and make `npm run conferir` fail on any new warning. Done when the signing shows only the accepted warnings and `npm run conferir` lists them as accepted.

The 10 warnings:

| # | Where | What |
|---|---|---|
| 1–2 | `manifest.json` | `strict_min_version` 128 is older than `data_collection_permissions` (Firefox 140, Android 142) |
| 3–4 | `sites/sei/pdf-texto.js` lines 18–19 | `import()` with an address built at run time |
| 5 | `sites/sei/editor-tabelas.js` line 152 | `innerHTML` (fixed text with the margin names) |
| 6 | `sites/compras/titulo-vertical.js` line 142 | `innerHTML` with HTML read back from the PNG kept in the cell (real risk: a PNG in a TR could carry harmful HTML) |
| 7–10 | `bibliotecas/pdfjs/pdf.min.mjs`, `pdf.worker.min.mjs` | `Function` constructor and `import()` inside the pdf.js library |

## 2. Out of scope

- Changing or updating the pdf.js library (D3).
- The `*://*/*` optional permission (another pending item in `melhorias-futuras.md`).
- The failed Mozilla signing of v0.39.0 (another pending item).

## 3. Decisions to confirm

None open. All answered by the user on 06/12/2026 (section 4).

## 4. Decided rules

- **D1 (warnings 1–2):** minimum Firefox **140.0** (the current ESR) in `browser_specific_settings.gecko.strict_min_version`, and `browser_specific_settings.gecko_android.strict_min_version` **142.0**. `data_collection_permissions` stays. Whoever uses Firefox older than 140 stops getting updates until they update the browser.
- **D2 (warnings 3–4):** try a fixed address in `import()` (e.g. `import('/bibliotecas/pdfjs/pdf.min.mjs')`). Keep it only if PDF reading still works in **both** Firefox (page and background) and Chrome (page). If it breaks either one, go back to the current code and record the 2 warnings as accepted, with the reason.
- **D3 (warnings 7–10):** pdf.js is third-party code; accept and record. The reading already turns this feature off (`isEvalSupported: false` in `pdf-texto.js`), so the flagged code never runs.
- **D4 (warning check):** `npm run conferir` fails on a Mozilla warning that is not in the accepted list. Each accepted warning has file, warning code and the reason.
- Warnings 5 and 6 are always fixed (no `innerHTML` with built HTML):
  - 5: build the margin box with `document.createElement` and `textContent` (the file runs in the page's MAIN world, where `janela.criar` is not loaded).
  - 6: the HTML read from the PNG is parsed with `DOMParser`, cleaned (no `script`, `iframe`, `object`, `embed`; no `on…` attributes; no `javascript:` addresses) and only then moved into the cell. Tables, text, formatting and images stay as they are today (`compras-editor-autosave`: images kept).

## 5. What changes

- Sites and pages: SEI editor (margin box of the table properties, `editor-tabelas.js`), Compras editor ("Título vertical" undo, `titulo-vertical.js`), PDF reading everywhere it is used (`pdf-texto.js`).
- Data read or written: nothing new.
- Extension screens: none change in looks.
- Likely code files: `manifest.json`, `sites/sei/editor-tabelas.js`, `sites/compras/titulo-vertical.js` (cleaning rule in `comum/titulo-vertical.js`, testable in Node), `sites/sei/pdf-texto.js`, `package.json` (`conferir`), new `scripts/conferir-mozilla.js` (runs `web-ext lint --output json`, compares with the accepted list).
- Reuse: `ExtensaoIFTO.registro.criar` for console lines; the `web-ext lint` call already in `npm run conferir`; `npm run testar-navegador` for PDF reading in Chromium. If the HTML cleaning is generic enough, it becomes a shared helper with its line in `docs/arquitetura/ajudas.md` and its check in `testes/padroes.test.js`.

## 6. Stages

Each stage fits in a short conversation (`/etapa avisos-mozilla <n>`) and ends with tests, version and commit. One round, one version.

- [x] Stage 1 – **Manifest and margin box (warnings 1, 2, 5).** Minimum versions (D1); margin box built without `innerHTML`, same looks and behaviour. Test: `npm run conferir` no longer shows warnings 1, 2 and 5; in the SEI editor, table properties show the 4 margin fields as before.
- [x] Stage 2 – **"Título vertical" undo (warning 6).** Cleaning rule in `comum/titulo-vertical.js` with automated tests (harmful HTML removed, tables, text and images kept); `titulo-vertical.js` uses it. Test: `npm test`; in the Compras editor, make and undo a vertical title and see the cell come back as before.
- [x] Stage 3 – **PDF reading (warnings 3, 4) and accepted list (D2, D3, D4).** Try the fixed address; check PDF reading in Firefox (page and background) and in Chromium (`npm run testar-navegador`); keep or revert per D2. `scripts/conferir-mozilla.js` with the accepted list (pdf.js warnings, and 3–4 if reverted) inside `npm run conferir`; rule written in `docs/regras/geral.md` or `docs/versao-e-git.md`. Test: `npm run conferir` passes; adding a test `innerHTML` makes it fail; a payment process reads the invoice PDF as before.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). No critical test (nothing writes to an official system in a new way). After the merge: look at the Mozilla validation page of the new version and confirm only the accepted warnings remain.
