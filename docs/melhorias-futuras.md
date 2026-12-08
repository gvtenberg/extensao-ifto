# Future improvements and project status

**Sections**: Status (done, in progress, pending)

## Status (done, in progress, pending)

Summary to resume work (on another machine or by another person) without reading everything. Update at the end of each stage or round. What is coded and only waits for the user's tests is not listed here: see the open GitHub cards (label `teste`, source `TESTES-PENDENTES.md`) and `historico.md`.

### In progress

- **In progress:** `specs/base-e-sei.md`: stages 1, 2, 3 and 5 done (v0.1.0; v0.27.0 pre-filled external document and type from the file name; v0.27.1 drag files onto the tree; v0.27.2 copy of the settings to a file); stage 4 postponed (D8); stage 6 (other SEI++ features): T01 and T02 passed without comments, ask the user which features. Tests T168–T175 (T171 critical: writes to the SEI).

### Planned (with spec)

- **Bugs of 07/12/2026, seen in v0.54.0 (`specs/bugs-compras-ic-descentralizar.md`, planned 07/12/2026, 3 stages):** contract list with no way out when no contract is clearly from UG 158336 (stages 1 and 2 coded in v0.54.6, T574–T576, wait for the user's tests; T576 asks for the copied diagnostic text, stage 3 is planned from it); IC not filled and unit window missing: console lines first, the user repeats with "Copiar diagnóstico", then the fix (stages 2–3).
- **Image-only invoices, stage 6 (`specs/nota-imagem.md`, D13):** DANFE products by OCR; try on the samples and code only if the reading is good, otherwise record why and close.
- **Browser tests: right files and full checks (`specs/testes-fracos-corrigir.md`, planned 06/12/2026, 7 stages; 07/12/2026: stages 1–3 and 7 done, 4–6 done except what waits for files):** search mode `procurar`, test→file map, `npm test` check; T442, T465, T82 flaky tests fixed; T313, T372, T393, T468 and T535 (real files) written; still missing: a saved editor page with a comment (T293), the editor page of the Folha copy (T392), see `testes-automaticos-pendencias.md`.
- **Out-of-date test cards (`specs/feitas/cartoes-desatualizados.md`, planned 06/12/2026, 2 stages):** ~22 cards and T346.
- **Browser tests (`specs/testes-no-navegador.md`, 05/12/2026):** stages 1–3 done, stages 4–7 mostly written by parallel agents (`npm run testar-navegador`, short output; map in `testes-automaticos.md`). The 4 editor bugs (T124, T212, T181/T188, T411) done in v0.43.3 (`specs/feitas/bugs-editor-v0-43-3.md`). Next: (1) Compras IFTO test after the fix (T96/T97, todo); (2) move the helpers copied between test files (`abrirEditor`, window readers, `entregar`, `sitesFalsos`) into `ajudantes.js`; (3) tests waiting for pages ("Still to save") and not reached (`node scripts/inventario-testes.js lista a automatizar`); (4) stage 8 (rule in the flow); (5) fix the outdated E: lines of the manual tests (list in the agents' notes, `testes-automaticos.md`).
- **Instrumento de Cobrança:** D11 postponed; reading empenho data to fill the IC: `ideias.md`. Chat on this subject in Portuguese.

### Pending

- **Idea to test (always show when the user asks what is pending; user, 26/11/2026):** code review by "2 judges" with free AIs (`ideias.md`, first line of "Ideas").
- **Pending (future improvement, user, 04/12/2026):** download SEI internal documents (made in the SEI editor) as an `.html` file, with a button on the document; Settings option to turn it off (`ideias.md`). No spec yet; plan it with `/planejar`.
- **Pending (future improvement, user, 05/12/2026):** limit the `*://*/*` optional permission (landscape printing). It broke the SEI printing, so the user uses landscape printing only on the Compras page. Analyse later.
- **Pending (future improvement, user, 04/12/2026):** add the **Planos Internos (PI)** to the extension, to use in the SIAFI when detailing the budget (detalhamento de orçamento). Sources: the PI spreadsheet https://docs.google.com/spreadsheets/d/14aLW-PIBUJsMniglOySvqgoBfAq55Dx-F0jK4xkgNgc/edit , the system made by the Reitoria https://planointerno.onrender.com/ and the MEC rule (Portaria nº 3, de 10/12/2021) https://www.in.gov.br/en/web/dou/-/portaria-n-3-de-10-de-dezembro-de-2021-367474980 . No spec yet; plan it with `/planejar`.
- **Pending (future improvement, user, 03/12/2026):** review every text the extension shows against the wording rule (`padrao-visual.md`, "Clear and correct wording"): find what is informal (e.g. "dá para", "Não consegui", "de novo") or too technical, propose new wording to the user in a list and change only what is approved. No spec yet.
- **Pending, to plan (19/11/2026, user):** the "Salvo no SEI hoje às hh:mm" text next to Salvar (auto-save, `sites/sei/salvamento-automatico.js`) makes the editor's first toolbar row very tall and hides "A versão deste computador foi apagada". Options: (a) only a small mark next to Salvar, full text in the button's tooltip (suggested: little code, nothing over the editor); (b) small floating window, movable, with close button and an on/off setting, fixed while the page scrolls, never over the editor icons, saying the document is also saved on this computer and can be restored if the SEI fails to save. Decide in `/planejar`.
- **Pending, to plan (26/11/2026, user gave up for now):** open the SICAF by itself after the Gov.br login. On the Compras.gov.br Área de Trabalho the extension stays on "Abrindo o SICAF…" and then asks the user to click their name and "SICAF" (T307 failed again in v0.37.0, after several tries: direct link, menu click, waits). Before coding again: console lines "[extensão IFTO] …" and the saved Área de Trabalho page (`ferramentas-de-teste/`).
- **Decided not needed (07/12/2026, user):** Mozilla `build-for-amo` script (only used when source code with a `package.json` build is sent; we sign plain JS without source) and Firefox enterprise add-on policies (for Firefox managed by an IT team, still manual review). Reopen only if Mozilla asks for our source or campus IT manages Firefox.

Ideas for later, one line each: `ideias.md`, `ideias-gerais.md` (lines marked **[spec]** have a spec).
