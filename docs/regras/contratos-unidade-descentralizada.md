# Contratos.gov.br: UASG 158336 as unidade descentralizada

A contract (often of type Empenho) without UASG 158336 among its "Unidades Descentralizadas" does not offer 158336 in the "Unidade" list of the Instrumento de Cobrança create page, so nothing can be filled (rule F18: only the campus UASG). Spec done: `specs/feitas/unidade-descentralizada-ic.md` (v0.43.0). Code: pure rules in `comum/instrumento-cobranca.js` (section "UASG 158336 como unidade descentralizada"), requests and the notice in `sites/contratos/unidade-descentralizada.js`, used by `sites/contratos/instrumento-cobranca-preencher.js` and `sites/contratos/lista-contratos.js`.

- **IC create page:** the "Unidade" list (`unidade_id`) is checked **before any field is filled**. No 158336 option → nothing is filled; the window shows the red notice, the link to the contract's units list and the button "Adicionar a UG 158336 a este contrato". Fechar/Esc stop the flow and erase the saved notes (`icCancelar`).
- **Contracts-list window (contract of type Empenho):** after the person picks the contract, the extension reads the create page in the background; 158336 missing → same notice and button in that window, then it goes on to the create page. Could not check (e.g. login asked) → goes on; the create page checks again.
- **One click is the confirmation** (the button says what it saves). Nothing is sent without it.
- **Requests** (steps 1–3, and the notice's link) always go to `contratos.comprasnet.gov.br` (`<site>` below): those pages do not exist on `contratos.sistema.gov.br` (404, user 03/12/2026; only the IC lives there). On a comprasnet page they go from the page itself; on the IC page (sistema) the background sends them (`contratosLer`, comprasnet addresses only). Step 4 uses the page's own address:
  1. `GET <site>/api/unidade?q=158336` → `data[]`; the item with `codigo` 158336 gives `id` (today 9298). None → red notice, nothing sent.
  2. `GET <site>/gescon/contrato/<id>/contratounidadedescentralizada/create` → `_token`.
  3. `POST <site>/gescon/contrato/<id>/contratounidadedescentralizada` with `_token`, `http_referrer` (the units list), `contrato_id`, `unidades[]`, `save_action=save_and_back`.
  4. **Check:** `GET <site>/meus-contratos/<id>/instrumento-cobranca/create` and look for "158336 - …" in the `unidade_id` options (the units list itself loads its rows by AJAX). Missing → red notice with the site's errors ("Por favor, corrija os seguintes erros") or status; nothing reloads.
- **After the check passes:** the create page reloads; the extension checks Unidade again and fills from the same saved package (the package is erased only after a successful fill).
- **Console:** `Extensão IFTO: unidade descentralizada: …` (contract id, unit code found, each status, check result, the reason of any failure).
- **Never:** another UASG, removing units, or changing anything else in the contract.
