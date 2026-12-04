# Unidade descentralizada in the Instrumento de Cobrança

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (03/12/2026, v0.43.0, branch `rodada/v0.43.0`), waiting for tests T405–T407
- **Requested on:** 03/12/2026 · **Deadline or priority:** after round v0.42.1 is published (separate rounds, user)
- **Planned version:** 0.43.0 (master middle +1 when the round starts; recompute from master then)

## 1. Goal (what for)

A contract of type Empenho (material invoice) often lacks UASG 158336 as "unidade descentralizada", so the IC page cannot pick it in Unidade and the fill ends in red (process 23236.023830/2025-11, contract 1086787). The extension finds this early, shows a button that adds the unit on Contratos.gov.br, checks it worked and only then fills the IC.

## 2. Out of scope

- Any UASG other than 158336 (rule F18: only the campus UASG).
- Removing units, or changing anything else in the contract.
- Adding the unit without the person's click.

## 3. Decisions to confirm

None open (all answered by the user on 03/12/2026, see section 4).

## 4. Decided rules

- D1 – IC create page: check Unidade (`unidade_id`) **before** filling anything. 158336 missing = stop, fill nothing else, red notice in the extension window with the link `https://contratos.comprasnet.gov.br/gescon/contrato/<id>/contratounidadedescentralizada` and the button "Adicionar a UG 158336 a este contrato". The extension always warns when the right unit cannot be chosen in Unidade.
- D2 – One click is the confirmation (button text says what it saves on the site; like "Assinar e próximo").
- D3 – The site's unit code (today 9298) comes from the site's own unit search each time: `GET https://contratos.comprasnet.gov.br/api/unidade?q=158336` → `data[]` with `codigo` (UASG) and `id` (code to send). No match with `codigo` 158336 = red notice, nothing sent.
- D4 – Saving: `GET …/gescon/contrato/<id>/contratounidadedescentralizada/create`, read `_token` from the form, `POST …/gescon/contrato/<id>/contratounidadedescentralizada` with `_token`, `http_referrer` (the list address), `contrato_id`, `unidades[]=<id from D3>`, `save_action=save_and_back` (fields of `ferramentas-de-teste/paginas-contratos-ic-2026-12/pagina-selecao-unidade-descentralizada.html`).
- D5 – Checking it worked: read again before reloading. The units list (`…/contratounidadedescentralizada`) loads its rows by AJAX (`…/search`), so the check reads the IC create page in the background and looks for 158336 in the `unidade_id` options (the field that matters). Missing = red notice with the site's answer and the link; nothing reloads.
- D6 – After the check passes: the IC page reloads by itself, the extension checks Unidade again (D1) and fills the rest from the saved package (the PDF is attached again from the package).
- D7 – Also when choosing: after the person confirms the contract of type Empenho in the contracts-list window, the extension checks Unidade there (same background read as D5) and, if missing, shows the same button in that window before opening the IC page.
- D8 – Closing any of these windows (×, Esc, Cancelar) stops the flow and erases what it saved (top rule).
- D9 – Console: `Extensão IFTO: unidade descentralizada: …` lines for each step (contract id, unit code found, site status, check result) and the reason of any failure.

## 5. What changes

- Sites and pages: Contratos.gov.br IC create page (`meus-contratos/<id>/instrumento-cobranca/create`), contracts-list window, background requests to `api/unidade` and `gescon/contrato/<id>/contratounidadedescentralizada`.
- Data written: one unit added to the contract on Contratos.gov.br (official system, after the person's click).
- Screens: red notice + button in the IC fill window and in the contracts-list window.
- Likely code files: pure rules in `comum/instrumento-cobranca.js` (read the unit search answer, read `_token`, find 158336 in options, build the POST body); `sites/contratos/ic-pagina.js` (check first, stop, button, reload); `sites/contratos/lista-contratos.js` and `fundo/busca-ic.js` (D7); requests in the background if the page cannot make them (reuse the "Trocar UASG" background request pattern of `comum/trocar-uasg.js`).

## 6. Stages

Coding note (03/12/2026): the requests go from the page itself, on the page's own address (`contratos.sistema.gov.br` on the create page, `contratos.comprasnet.gov.br` on the list), not always on comprasnet as D3–D5 say: same site, and the page's session is the one that is open (pattern of "Trocar UASG"). Code in `sites/contratos/unidade-descentralizada.js`. In the contracts list, when the check cannot be done (e.g. login asked) the flow goes on and the create page checks again (D1).


- [x] (coded 03/12/2026, v0.43.0) Stage 1 – Pure rules + tests (`testes/instrumento-cobranca.test.js`) with the saved pages: unit code from the search answer, `_token` from the create page, 158336 in `unidade_id` options, POST body. Test: `npm test`.
- [x] (coded 03/12/2026, v0.43.0, T406) Stage 2 – IC page: check Unidade first (D1), stop with red notice, link and button; click = D3, D4, D5, then reload and fill (D6); console lines. Test: process 23236.023830/2025-11 on a contract without 158336 (critical: writes to Contratos.gov.br).
- [x] (coded 03/12/2026, v0.43.0, T407) Stage 3 – Contracts-list window: same check and button after choosing the Empenho contract (D7). Test: choose a contract without 158336 in the list.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
