# Future improvements and project status

**Sections**: Status (done, in progress, pending)

## Status (done, in progress, pending)

Summary to resume work (on another machine or by another person) without reading everything. Update at the end of each stage or round.

### In progress

- **Ordens Bancárias (CEF, Finance):** all coded (v0.44.0 and v0.48.0 tree drag; critical tests T486, T487, T520, T521; T457 replaced: close its card). After the tests, move `specs/ordens-bancarias-arrastar.md` to `specs/feitas/`.
- **`specs/base-e-sei.md`:** stages 1, 2, 3 and 5 done; stage 4 postponed (D8); stage 6 (other SEI++ features): ask the user which. Tests T168–T175 (T171 critical: writes to the SEI).

### Planned (with spec)

- **Browser tests: right files and full checks (`specs/testes-fracos-corrigir.md`, planned 06/12/2026, 7 stages):** search mode `procurar`, test→file map, `npm test` check; T356/T406 use another process than the card; ~50 weak tests.
- **Out-of-date test cards (`specs/feitas/cartoes-desatualizados.md`, planned 06/12/2026, 2 stages):** ~22 cards and T346.
- **Empty documents, IC text, tree scroll, one IC at a time (`specs/feitas/documentos-vazios-ic.md`, coded 06/12/2026 in v0.53.0, stages 1–4; waiting for the manual tests T551–T555):** empty Sicaf/Consulta no longer "já tem", box "Criar documento novo" per document; IC line with the document name; "sem PDF" notice last in the bar; tree keeps its sideways position; two IC notes of the same contract got mixed (798 took 965's value): one at a time, stop on save error. Stage 4 has a critical test.
- **Image-only invoices (`specs/nota-imagem.md`):** stages 1–3 coded in v0.54.0 (T559–T564; the real Portal run with captcha is not tested yet); stages 4–6 (fallbacks, OCR) to code; stage 7 decided later.
- **Coded, waiting for tests:** "Título vertical" in the Compras editor (v0.45.0, T490–T493); `specs/conferir-incluidos.md` (v0.46.0, T500–T505); `specs/ic-valor-bruto.md` (v0.47.0, T510–T515: gross labels first, yellow warning when the invoice has a larger value, phone/energy/CIEE fixes); the spec goes to `specs/feitas/` after the tests.
- **Console messages in every feature (`specs/feitas/mensagens-console.md`):** all 5 stages done (v0.44.0 stage 1; v0.49.0 stages 2–5 and the move of the page files to `registro.criar`); waits for tests T523–T527 and T540.
- **Empenho PDF as the truth (`specs/feitas/ateste-nao-confiavel.md`):** done in v0.49.0 (5 stages: `comum/nota-empenho.js`, `sites/sei/nota-empenho-arvore.js`; rules in `regras/nota-empenho.md`, manual `manual/nota-de-empenho.md`); waits for the user's manual tests T531–T538. Items empenho × invoice: future (`ideias.md`).
- **Browser tests (`specs/testes-no-navegador.md`, 05/12/2026):** stages 1–3 done, stages 4–7 mostly written by parallel agents (`npm run testar-navegador`, short output; map in `testes-automaticos.md`). The 4 editor bugs (T124, T212, T181/T188, T411) done in v0.43.3 (`specs/feitas/bugs-editor-v0-43-3.md`). Next: (1) Compras IFTO test after the fix (T96/T97, todo); (2) move the helpers copied between test files (`abrirEditor`, window readers, `entregar`, `sitesFalsos`) into `ajudantes.js`; (3) tests waiting for pages ("Still to save") and not reached (`node scripts/inventario-testes.js lista a automatizar`); (4) stage 8 (rule in the flow); (5) fix the outdated E: lines of the manual tests (list in the agents' notes, `testes-automaticos.md`).
- **Wrong values in the ateste and the invoice:** done in v0.49.0 (`specs/feitas/ateste-valores.md`); waits for the user's manual tests T528–T530.
- **Instrumento de Cobrança (`specs/feitas/instrumento-cobranca.md`):** stages 1–5 done, substitutivo empenhos included (v0.45.0); stage 6 (help) discarded. Stage 7 (D36, Tipo Lista "Fornecimento de bens" for material) done in v0.49.0, T539; spec moved to `feitas/`. D11 postponed; D19 reviewed 05/12/2026: no new code (person fills 2+ empenho rows; sum check on save already exists), F24 discarded; reading empenho data to fill the IC: `ideias.md`. Chat on this subject in Portuguese.

### Pending

- **Idea to test (always show when the user asks what is pending; user, 26/11/2026):** code review by "2 judges" with free AIs (`ideias.md`, first line of "Ideas").
- **Pending (future improvement, user, 04/12/2026):** download SEI internal documents (made in the SEI editor) as an `.html` file, with a button on the document; Settings option to turn it off (`ideias.md`). No spec yet; plan it with `/planejar`.
- **Pending (future improvement, user, 05/12/2026):** limit the `*://*/*` optional permission (landscape printing). It broke the SEI printing, so the user uses landscape printing only on the Compras page. Analyse later.
- **Pending (future improvement, user, 04/12/2026):** add the **Planos Internos (PI)** to the extension, to use in the SIAFI when detailing the budget (detalhamento de orçamento). Sources: the PI spreadsheet https://docs.google.com/spreadsheets/d/14aLW-PIBUJsMniglOySvqgoBfAq55Dx-F0jK4xkgNgc/edit , the system made by the Reitoria https://planointerno.onrender.com/ and the MEC rule (Portaria nº 3, de 10/12/2021) https://www.in.gov.br/en/web/dou/-/portaria-n-3-de-10-de-dezembro-de-2021-367474980 . No spec yet; plan it with `/planejar`.
- **Pending (future improvement, user, 03/12/2026):** review every text the extension shows against the wording rule (`padrao-visual.md`, "Clear and correct wording"): find what is informal (e.g. "dá para", "Não consegui", "de novo") or too technical, propose new wording to the user in a list and change only what is approved. No spec yet.
- **Pending, to plan (19/11/2026, user):** the "Salvo no SEI hoje às hh:mm" text next to Salvar (auto-save, `sites/sei/salvamento-automatico.js`) makes the editor's first toolbar row very tall and hides "A versão deste computador foi apagada". Options: (a) only a small mark next to Salvar, full text in the button's tooltip (suggested: little code, nothing over the editor); (b) small floating window, movable, with close button and an on/off setting, fixed while the page scrolls, never over the editor icons, saying the document is also saved on this computer and can be restored if the SEI fails to save. Decide in `/planejar`.
- **Pending, to plan (26/11/2026, user gave up for now):** open the SICAF by itself after the Gov.br login. On the Compras.gov.br Área de Trabalho the extension stays on "Abrindo o SICAF…" and then asks the user to click their name and "SICAF" (T307 failed again in v0.37.0, after several tries: direct link, menu click, waits). Before coding again: console lines "[extensão IFTO] …" and the saved Área de Trabalho page (`ferramentas-de-teste/`).
- v0.39.0 was merged on 01/12/2026 (PR #411) but the Mozilla signing failed: to look at later (user).
- **Pending, code cleanup (duplication review, 05/12/2026):** done in v0.43.3 and v0.44.0 (sicaf.js split, `funcaoLigada`, `textoDoHtml`, `ajudas.js`, `api` check, load lists, `pedirAoFundo` → `comum/recado-fundo.js`, tree and frames → `sei-pedidos.js`). Also done: `instrumento-cobranca.js` split into 3 (v0.50.0–v0.50.1, branch `rodada/v0.50.0`) and `sicaf.js` split into 5 (v0.51.0, branch `rodada/v0.51.0`, 06/12/2026; local commits, not pushed). Code cleanup finished; the user tests with `npm run rodar-sei`.

- **Pending (future improvement, user, 07/12/2026):** add a `build-for-amo` script to help Mozilla's source code review (AMO): https://discourse.mozilla.org/t/help-our-source-code-review-process-add-a-build-for-amo-script/148822 . No spec yet; plan it with `/planejar`.
- **Pending (to check, user, 07/12/2026):** check if it is worth using Firefox **enterprise add-on policies**, since Mozilla's manual review of extensions is very slow: https://blog.mozilla.org/addons/2026/10/28/introducing-enterprise-add-on-policies/ . Analyse first (cost, install steps for the campus computers), then decide.

- **Pending (bug fix, user, 07/12/2026, seen in v0.54.0):** searching a contract on Compras.gov, when the extension finds no contract of type "empenho" from campus Palmas: (1) it did not show the buttons to change UG and to search "minutas de empenho", and stayed stuck on the contracts page, although none of the 3 results was from Palmas (so none valid); the user asked that these buttons (add contract of type empenho, change UG) **always** appear when no result is valid; (2) it did not show the column "Unidade Gestora Origem do Contrato", which must appear for contracts of type empenho. Not planned or fixed yet; plan it with `/planejar`.

- **Pending (bug fix, user, 07/12/2026, seen in v0.54.0):** Instrumento de Cobrança (IC): after the user turned the empenho into a contract by hand, the extension opened the IC page, then the extension's own page closed by itself and only the IC page stayed, **not filled**. The invoice (nota fiscal) is an image; it seems v0.54.0 still does not read the invoice barcode. Console lines: `Extensão IFTO: impressão em paisagem: Retrato/Paisagem liberado nesta página` and `Extensão IFTO: Instrumento de Cobrança: contrato 2026NE000195 é do tipo Empenho: não pergunto se deve ser salvo.` (nothing after them: the cause is not known, no guess). Not planned or fixed yet; plan it with `/planejar`.

- **Pending (bug fix, user, 07/12/2026, seen in v0.54.0):** the window to decentralize ("descentralizar") the contract to UG 158336 did not appear: the extension simply closed. Cause not known; ask for the console lines `Extensão IFTO: …` when planning. May be related to the IC bug above (same session). Not planned or fixed yet; plan it with `/planejar`.

### Waiting for tests

Every done version waiting for the user's tests has open GitHub cards (label `teste`, source `TESTES-PENDENTES.md`); what went into each version: `historico.md`. Not repeated here.

Ideas for later, one line each: `ideias.md`, `ideias-gerais.md` (lines marked **[spec]** have a spec).
