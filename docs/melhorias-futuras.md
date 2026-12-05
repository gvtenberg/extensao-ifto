# Future improvements and project status

**Sections**: Status (done, in progress, pending)

## Status (done, in progress, pending)

Summary to resume work (on another machine or by another person) without reading everything. Update at the end of each stage or round.

### In progress

- **Ordens Bancárias (CEF, Finance):** `specs/ordens-bancarias.md`: stages 1–4 done; T439, T455–T456 passed (05/12/2026). Stages 5–6 re-planned (05/12/2026, after T457 failed) in `specs/ordens-bancarias-conclusao.md`: "Incluir", check, "Concluir e próximo"; "Reabrir e incluir"; automatic mode with "Concluir os processos" checkbox. Next: `/etapa ordens-bancarias-conclusao 1`; then stage 7 (tree drag) of the old spec.
- **In progress:** `specs/base-e-sei.md`: stages 1, 2, 3 and 5 done (v0.1.0; v0.27.0 pre-filled external document and type from the file name; v0.27.1 drag files onto the tree; v0.27.2 copy of the settings to a file); stage 4 postponed (D8); stage 6 (other SEI++ features): T01 and T02 passed without comments, ask the user which features. Tests T168–T175 (T171 critical: writes to the SEI).

### Planned (with spec)

- **Console messages in every feature (`specs/mensagens-console.md`, planned 05/12/2026, urgent):** shared helper `comum/registro.js`, last 200 lines kept, "Copiar diagnóstico"/"Apagar diagnóstico" behind a settings checkbox (off by default), 5 stages (external sites first, then SEI documents, editor, rest + `npm run conferir` guard). Ready to code: `/etapa mensagens-console 1`.
- **Ateste não confiável (`specs/ateste-nao-confiavel.md`, planned 05/12/2026):** empenho PDF (found by tree name, latest version) as the truth for CNPJ, company, empenho number and value limit (material red, service yellow) in the payment flow and the Folha (person picks per field); not found = yellow notice + optional SEI number. 5 stages, no open decisions; after `mensagens-console`. Next: `/etapa ateste-nao-confiavel 1`. Items empenho × invoice: future (`ideias.md`).
- **Browser tests (`specs/testes-no-navegador.md`, 05/12/2026):** stages 1–3 done, stages 4–7 mostly written by parallel agents (`npm run testar-navegador`, short output; map in `testes-automaticos.md`). Next: (1) bugs found and not fixed yet: `numeracao-edital.js` warning never returns after "Corrigir" (T124), `caixa-editor.js` pedirAoFundo error after reload (T212), `todos-os-estilos.js` textoSimples with accents (T181/T188), Desfazer of automatic spacing (T411), Compras IFTO test after the fix (T96/T97, todo); (2) move the helpers copied between test files (`abrirEditor`, window readers, `entregar`, `sitesFalsos`) into `ajudantes.js`; (3) tests waiting for pages ("Still to save") and not reached (`node scripts/inventario-testes.js lista a automatizar`); (4) stage 8 (rule in the flow); (5) fix the outdated E: lines of the manual tests (list in the agents' notes, `testes-automaticos.md`).
- **Review leftover, decided (05/12/2026, user):** ateste with several notes and only one value → `valorDaNota` (`comum/sicaf.js`) leaves the value blank and asks the person to check (today it gives the same value to every note; change the test that requires it). Small fix, not coded yet.
- **Instrumento de Cobrança (`specs/instrumento-cobranca.md`):** stages 1–5 done, substitutivo empenhos included (v0.45.0); stage 6 (help) discarded. Left: code D36 (materials empenho 339030/449052 = Tipo Lista "Fornecimento de bens"). D11 and D19 postponed. Chat on this subject in Portuguese.

### Pending

- **Pending (future improvement, user, 05/12/2026):** limit the `*://*/*` optional permission (landscape printing). It broke the SEI printing, so the user uses landscape printing only on the Compras page. Analyse later.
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
