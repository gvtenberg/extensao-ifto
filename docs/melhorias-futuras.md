# Future improvements and project status

**Sections**: Status (done, in progress, pending)

## Status (done, in progress, pending)

Summary to resume work (on another machine or by another person) without reading everything. Update at the end of each stage or round.

### In progress

- **Round v0.43.0 (03/12/2026, branch `rodada/v0.43.0`, on top of `rodada/v0.42.1`, not pushed):** UASG 158336 as unidade descentralizada before filling the IC, `specs/feitas/unidade-descentralizada-ic.md` (all 3 stages), rules in `regras/contratos-unidade-descentralizada.md`. Tests T405–T407 (T406 critical). Publish after v0.42.1 is merged.
- **Round v0.41.2 (03/12/2026, branch `rodada/v0.41.2`, pull request #462 open, not merged):** changes after v0.41.1 (PR #446): IC empenho only of the campus, invoice CNPJ without dots, Sicaf+Consulta+IC together, duplicate external document fixes and the "open for change" option. Tests T371–T377 (T376–T377: stage 4e, F18–F21, coded 03/12/2026 on `rodada/v0.41.2-ic`). IC stage 4d (material invoice → contract of type Empenho) coded as v0.45.0 on `rodada/v0.43.0-empenho` (merged locally into `rodada/v0.41.2`), tests T387–T389; spec `instrumento-cobranca-preencher` done (`specs/feitas/`).
- **In progress:** `specs/base-e-sei.md`: stages 1, 2, 3 and 5 done (v0.1.0; v0.27.0 pre-filled external document and type from the file name; v0.27.1 drag files onto the tree; v0.27.2 copy of the settings to a file); stage 4 postponed (D8); stage 6 (other SEI++ features): T01 and T02 passed without comments, ask the user which features. Tests T168–T175 (T171 critical: writes to the SEI).

### Planned (with spec)

- **In progress (04/12/2026):** first Finance (CEF) feature, Ordens Bancárias PDFs into their SEI processes, `specs/ordens-bancarias.md`: stages 1–4 coded as v0.44.0 on `rodada/v0.43.0` (T435–T440, T439 critical). Next: T439 by the user, then stage 5 (needs the saved page with "Concluir Processo"), 6 (automatic mode) and 7 (OB PDF dragged onto the tree).
- **Round v0.42.1 (03/12/2026, branch `rodada/v0.42.1`, not pushed):** fixes: material ateste with selected CNPJ searches the empenho; NF-e key with several spaces; Simples Consulta in a closed folder. Tests T403–T404.
- **Done, waiting for tests (03/12/2026, v0.47.0, branch `rodada/v0.47.0` merged locally into `rodada/v0.41.2`, not pushed):** IC of a material invoice in a regular contract, one item row per invoice product, `specs/feitas/ic-produtos-da-nota.md`, rules in `regras/ic-produtos-da-nota.md`. Tests T397–T399 (T398 critical). Also v0.46.1 (IC filling goes on after the site's "Série" error; background kept awake), T396.
- **Done, waiting for tests (03/12/2026, v0.42.0, merged locally into `rodada/v0.41.2`, not pushed):** "Trocar UASG" in the contracts-list window, `specs/feitas/trocar-uasg-contratos.md`, rules in `regras/contratos-trocar-uasg.md`. Tests T378–T382; the version and test numbers may need renumbering before the merge (other round may take 0.42.0).
- **Done, waiting for tests (03/12/2026, v0.43.0 to v0.46.0, local in `rodada/v0.41.2`, not pushed):** Folha de Encaminhamento filled by the extension, `specs/feitas/folha-encaminhamento.md`, rules in `regras/folha-encaminhamento.md`, tests T390–T395 (T391 critical). Later: Comprovante SUAP column for material notas.
- **Planning (01/12/2026):** Instrumento de Cobrança in Contratos.gov.br, `specs/instrumento-cobranca.md` + `specs/instrumento-cobranca-site.md` (site, fields, samples of 01/12/2026). Almost all decisions answered; open: D34 (splitting the value among a contract's items), D35 (Tipo Lista), D19–D20 (substitutivos), D29 to test, D11 postponed. Stages 1–3 and 2b coded (see the round line above). Chat on this subject in Portuguese.
- **Planning (24/11/2026):** `specs/empenho-substitutivo.md` (after the IC); **remind the user of the pages listed in its section 5**.

### Pending

- **Pending (future improvement, user, 04/12/2026):** setting (on/off) to **check the documents the extension added**: when it adds more than one at once, a small movable extension window with Anterior/Próximo (like the Direção-Geral signature list, `docs/regras/lista-direcao.md`) shows only those documents, one at a time, for the person to check each. Today it opens only the first one added.
- **Pending (future improvement, user, 04/12/2026):** add the **Planos Internos (PI)** to the extension, to use in the SIAFI when detailing the budget (detalhamento de orçamento). Sources: the PI spreadsheet https://docs.google.com/spreadsheets/d/14aLW-PIBUJsMniglOySvqgoBfAq55Dx-F0jK4xkgNgc/edit , the system made by the Reitoria https://planointerno.onrender.com/ and the MEC rule (Portaria nº 3, de 10/12/2021) https://www.in.gov.br/en/web/dou/-/portaria-n-3-de-10-de-dezembro-de-2021-367474980 . No spec yet; plan it with `/planejar`.
- **Pending (future improvement, user, 03/12/2026):** the IC must always take the **gross** value of the invoice (before taxes); it is almost always the largest value on the invoice. Today only "Bruto s/imp." (Corp Travel, v0.47.2) is handled; other models still take the total label. No spec yet.
- **Pending (future improvement, user, 03/12/2026):** review every text the extension shows against the wording rule (`padrao-visual.md`, "Clear and correct wording"): find what is informal (e.g. "dá para", "Não consegui", "de novo") or too technical, propose new wording to the user in a list and change only what is approved. No spec yet.
- **URGENT, pending (03/12/2026, user; later, not now):** add debug messages in the browser console to **every existing feature** (rule in `AGENTS.md`, Conventions), so the user can copy the error details into the chat. No spec yet; plan it with `/planejar`.
- **Pending, to plan (19/11/2026, user):** the "Salvo no SEI hoje às hh:mm" text next to Salvar (auto-save, `sites/sei/salvamento-automatico.js`) makes the editor's first toolbar row very tall and hides "A versão deste computador foi apagada". Options: (a) only a small mark next to Salvar, full text in the button's tooltip (suggested: little code, nothing over the editor); (b) small floating window, movable, with close button and an on/off setting, fixed while the page scrolls, never over the editor icons, saying the document is also saved on this computer and can be restored if the SEI fails to save. Decide in `/planejar`.
- **Pending, to plan (26/11/2026, user gave up for now):** open the SICAF by itself after the Gov.br login. On the Compras.gov.br Área de Trabalho the extension stays on "Abrindo o SICAF…" and then asks the user to click their name and "SICAF" (T307 failed again in v0.37.0, after several tries: direct link, menu click, waits). Before coding again: console lines "[extensão IFTO] …" and the saved Área de Trabalho page (`ferramentas-de-teste/`).
- v0.39.0 was merged on 01/12/2026 (PR #411) but the Mozilla signing failed: to look at later (user).

### Waiting for tests

Every done version waiting for the user's tests has open GitHub cards (label `teste`, source `TESTES-PENDENTES.md`); what went into each version: `historico.md`. Not repeated here.

Ideas for later, one line each: `ideias.md` (lines marked **[spec]** have a spec).
