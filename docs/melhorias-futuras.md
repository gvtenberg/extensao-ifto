# Future improvements and project status

**Sections**: Status (done, in progress, pending)

## Status (done, in progress, pending)

Summary to resume work (on another machine or by another person) without reading everything. Update at the end of each stage or round.

### In progress

- **Round v0.43.0 (04/12/2026, branch `rodada/v0.43.0`, not pushed; master is v0.42.0 = PR #462 merged, with everything from v0.41.2 to v0.47.3):** one version for the whole round. Contains: spec `quadro-unico-e-cores` (all 6 stages: one window frame and one colour list, T441–T449); fixes of v0.42.1 (material ateste with selected CNPJ searches the empenho; NF-e key with spaces; Simples Consulta in a closed folder; T403–T404), UASG 158336 as unidade descentralizada before filling the IC (`specs/feitas/unidade-descentralizada-ic.md`, rules `regras/contratos-unidade-descentralizada.md`, T405–T407, T406 critical), Empenho-type contract by UG and short editor notices, Sicaf/TCU name matching and ateste value fixes (T432–T434), Ordens Bancárias stages 1–4 (below, T435–T440) and the review fixes of 04/12/2026 (windows movable, × and Esc stop the flow, `comum/aviso-do-site.js`, stricter company-name matching, user texts). Before the pull request: `git fetch origin` + `git merge origin/master`, `npm test`, check that the version is the next after master's.
- **Ordens Bancárias (CEF, Finance):** `specs/ordens-bancarias.md`: stages 1–4 done; T455–T456 passed (05/12/2026), T439 pending. Stages 5–6 re-planned (05/12/2026, after T457 failed) in `specs/ordens-bancarias-conclusao.md`: "Incluir", check, "Concluir e próximo"; "Reabrir e incluir"; automatic mode with "Concluir os processos" checkbox. Next: `/etapa ordens-bancarias-conclusao 1`; then stage 7 (tree drag) of the old spec.
- **In progress:** `specs/base-e-sei.md`: stages 1, 2, 3 and 5 done (v0.1.0; v0.27.0 pre-filled external document and type from the file name; v0.27.1 drag files onto the tree; v0.27.2 copy of the settings to a file); stage 4 postponed (D8); stage 6 (other SEI++ features): T01 and T02 passed without comments, ask the user which features. Tests T168–T175 (T171 critical: writes to the SEI).

### Planned (with spec)

- **Console messages in every feature (`specs/mensagens-console.md`, planned 05/12/2026, urgent):** shared helper `comum/registro.js`, last 200 lines kept, "Copiar diagnóstico"/"Apagar diagnóstico" behind a settings checkbox (off by default), 5 stages (external sites first, then SEI documents, editor, rest + `npm run conferir` guard). Ready to code: `/etapa mensagens-console 1`.
- **Ateste não confiável (`specs/ateste-nao-confiavel.md`, planned 05/12/2026):** empenho PDF (found by tree name, latest version) as the truth for CNPJ, company, empenho number and value limit (material red, service yellow) in the payment flow and the Folha (person picks per field); not found = yellow notice + optional SEI number. 5 stages, no open decisions; after `mensagens-console`. Next: `/etapa ateste-nao-confiavel 1`. Items empenho × invoice: future (`ideias.md`).
- **Browser tests (`specs/testes-no-navegador.md`, 05/12/2026):** stages 1–2 done (05/12/2026, `npm run testar-navegador`, map in `testes-automaticos.md`); stage 3 almost done (05/12/2026: 50 tests; 11 wait for pages listed in `testes-automaticos.md`). Playwright + Chromium with the extension on the saved pages; `npm run testar-navegador`; as many cards as possible (only what truly needs the real world stays manual); SEI first. Next: the 11 stage-3 tests once the pages are saved, then stage 4 (move the shared helpers to `ajudantes.js` first).
- **Review leftovers (04/12/2026, Opus review):** `valorDaNota` gives the single ateste value to every note when the ateste has several notes and one value (a test requires it; ask the user); `*://*/*` in `optional_host_permissions` (landscape printing) could be limited.
- **Instrumento de Cobrança (`specs/instrumento-cobranca.md` + `instrumento-cobranca-site.md`):** stages done and published up to v0.42.0. Open decisions: D34 (splitting the value among a contract's items), D35 (Tipo Lista), D19–D20 (substitutivos), D29 to test, D11 postponed. Chat on this subject in Portuguese.
- **`specs/empenho-substitutivo.md`** (after the IC; draft); **remind the user of the pages listed in its section 5**.

### Pending

- **Pending (future improvement, user, 04/12/2026):** setting (on/off) to **check the documents the extension added**: when it adds more than one at once, a small movable extension window with Anterior/Próximo (like the Direção-Geral signature list, `docs/regras/lista-direcao.md`) shows only those documents, one at a time, for the person to check each. Today it opens only the first one added.
- **Pending (future improvement, user, 04/12/2026):** add the **Planos Internos (PI)** to the extension, to use in the SIAFI when detailing the budget (detalhamento de orçamento). Sources: the PI spreadsheet https://docs.google.com/spreadsheets/d/14aLW-PIBUJsMniglOySvqgoBfAq55Dx-F0jK4xkgNgc/edit , the system made by the Reitoria https://planointerno.onrender.com/ and the MEC rule (Portaria nº 3, de 10/12/2021) https://www.in.gov.br/en/web/dou/-/portaria-n-3-de-10-de-dezembro-de-2021-367474980 . No spec yet; plan it with `/planejar`.
- **Pending (future improvement, user, 03/12/2026):** the IC must always take the **gross** value of the invoice (before taxes); it is almost always the largest value on the invoice. Today only "Bruto s/imp." (Corp Travel, v0.47.2) is handled; other models still take the total label. No spec yet.
- **Pending (future improvement, user, 03/12/2026):** review every text the extension shows against the wording rule (`padrao-visual.md`, "Clear and correct wording"): find what is informal (e.g. "dá para", "Não consegui", "de novo") or too technical, propose new wording to the user in a list and change only what is approved. No spec yet.
- **Pending, to plan (19/11/2026, user):** the "Salvo no SEI hoje às hh:mm" text next to Salvar (auto-save, `sites/sei/salvamento-automatico.js`) makes the editor's first toolbar row very tall and hides "A versão deste computador foi apagada". Options: (a) only a small mark next to Salvar, full text in the button's tooltip (suggested: little code, nothing over the editor); (b) small floating window, movable, with close button and an on/off setting, fixed while the page scrolls, never over the editor icons, saying the document is also saved on this computer and can be restored if the SEI fails to save. Decide in `/planejar`.
- **Pending, to plan (26/11/2026, user gave up for now):** open the SICAF by itself after the Gov.br login. On the Compras.gov.br Área de Trabalho the extension stays on "Abrindo o SICAF…" and then asks the user to click their name and "SICAF" (T307 failed again in v0.37.0, after several tries: direct link, menu click, waits). Before coding again: console lines "[extensão IFTO] …" and the saved Área de Trabalho page (`ferramentas-de-teste/`).
- v0.39.0 was merged on 01/12/2026 (PR #411) but the Mozilla signing failed: to look at later (user).

### Waiting for tests

Every done version waiting for the user's tests has open GitHub cards (label `teste`, source `TESTES-PENDENTES.md`); what went into each version: `historico.md`. Not repeated here.

Ideas for later, one line each: `ideias.md`, `ideias-gerais.md` (lines marked **[spec]** have a spec).
