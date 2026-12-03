# Switch UASG on Contratos.gov.br

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done, waiting for the user's tests (v0.42.0, branch `rodada/v0.42.0`)
- **Requested on:** 03/12/2026 · **Deadline or priority:** normal
- **Planned version:** middle +1 at stage 1 (next after master's at that time; `specs/folha-encaminhamento.md` may take 0.42.0 first)

## 1. Goal (what for)

The contracts list of Contratos.gov.br only shows contracts of the UASG (unit) the site is using. Most contracts are in 158131 (Reitoria), some in 158336 (Campus Palmas); other colleagues use other UASGs. When the CNPJ search finds nothing, the extension window offers "Trocar UASG": one click switches the site's UASG and searches again, without the user going to the site's menu. Works when a contract of another UASG is found after the switch.

## 2. Out of scope

- The "Cadastrar instrumento de cobrança" page warning (D13 of `instrumento-cobranca.md`, "Este contrato é da UASG X, mas o site está na UASG Y"): stays as it is (user, 03/12/2026).
- No automatic switch based on another process's saved contract of the same CNPJ (user, 03/12/2026): switching only by the button.
- No automatic search in every UASG one after another.

## 3. Decisions to confirm

None open.

## 4. Decided rules

- R1 (user, 03/12/2026) – "Procurar de novo" becomes **"Procurar novamente"** (also in the "lista não abriu" notice).
- R2 – No contract found: text "Não encontrei contrato da empresa <CNPJ> na UASG <atual>, que o site está usando. O contrato pode ser de outra UASG: clique em "Trocar UASG"." Buttons: **"Trocar UASG"** and **"Procurar novamente"**. Current UASG read from the site header (`div.pull-left.info small b`, "UG/UASG: 158131"); not readable: "na UASG que o site está usando".
- R3 – UASG list (user: "Both"): a settings field "UASGs do Contratos.gov.br" where each person types, changes or removes UASGs (6 digits, separated by comma or space), **empty by default**. When the field is empty, the extension uses the UASGs the site offers on its "Mudar UG" page (`/mudar-ug`, `select#ug`, options "158336 - IFTO/CAMPUS PALMAS", value = the site's internal number).
- R4 – "Trocar UASG": the options are the site's UASGs (from `/mudar-ug`) minus the current one. **Only one other** → switches at once. **More than one** → drop-down list inside the extension window: saved UASGs (settings) first, then the others from the site (a person may have dozens); picking one switches. A saved UASG the site does not offer the person is not shown (console line).
- R5 – A UASG picked in the window that is not in the settings is **added to the settings by itself** (only when the field is not empty, so an empty field keeps meaning "use the site's list").
- R6 – How it switches: **in the background** first: reads `/mudar-ug` (same site the list is on: `contratos.comprasnet.gov.br` or `contratos.sistema.gov.br`), takes `_token` and the option of the chosen UASG and sends the same form (`POST /mudaug`, `_method=PUT`, `_token`, `ug=<internal value>`), then reloads the list. If the background switch fails (no form, no option, refused, or the header still shows the old UASG after reload): **fallback** opens `/mudar-ug` in the same tab, the extension picks the UASG, clicks "Alterar" and goes back to the contracts list. The site reloading the page must not lose the work: the CNPJ is already kept in `icProcessoPendente`; the switch keeps a short note (UASG asked, time) so the window reappears after the reload saying "UASG trocada para X. Procurando o contrato…" and searches again by itself.
- R7 – Changing the UASG is a setting of the user's session on the site, not data written to an official record; the click on "Trocar UASG" (or on a drop-down option) is the confirmation. Nothing else is written.
- R8 – Console lines `Extensão IFTO:` at each step: UASG before, list of options found (numbers only), the one chosen, background result (HTTP status, header after reload), fallback used and why.
- R9 – Top rule (`AGENTS.md`): the contracts-list window must be **movable** (`comum/janela-movel.js`) and look like the other windows; done in stage 2 if it is not yet.

## 5. What changes

- Sites and pages: Contratos.gov.br contracts list (`/gescon/contrato`, both domains) and the "Mudar UG" page (`/mudar-ug`, new content script for the fallback, both domains).
- Data read or written: reads `/mudar-ug`; sends the site's own UASG change form. Extension storage: settings field (R3, R5) and a short switch note (R6). Nothing in the SEI or the spreadsheet.
- Extension screens: settings page (new field in the Instrumento de Cobrança card); contracts-list window (new text, "Trocar UASG", drop-down, "Procurar novamente").
- Likely code files: `comum/instrumento-cobranca.js` (pure rules: read the UASG list field, read header UASG, read `/mudar-ug` options, choose the options/order; tests in `testes/`), `comum/configuracoes.js`, `configuracoes/index.html` and `index.js`, `sites/contratos/lista-contratos.js`, new `sites/contratos/mudar-ug.js`, `manifest.json`. Reference page: `ferramentas-de-teste/paginas-contratos-ic-2026-12/Contratos-mudar-ug.gov.br.html` (updated by the user on 03/12/2026).

## 6. Stages

- [x] Stage 1 (v0.42.0, T376) – Rules and settings: pure functions (R2 header, R3 list field and `/mudar-ug` options, R4 order, R5 adding) with automated tests on the saved page; settings field. Test: `npm test`; type UASGs in the settings and see them kept.
- [x] Stage 2 (v0.42.0, T377–T379) – Contracts-list window: R1, R2 texts, "Trocar UASG" with the background switch (R6), drop-down (R4), adding to settings (R5), reappearing after reload, console lines (R8), movable window (R9). Test: with the site on 158131, search a 158336 contract's CNPJ; click "Trocar UASG"; the window comes back and finds the contract.
- [x] Stage 3 (v0.42.0, T380) – Fallback through the "Mudar UG" page (R6): content script on `/mudar-ug` picks the UASG, clicks "Alterar" and returns to the list. Test: force the fallback (e.g. a UASG the background read did not confirm) and see the page switch and the search resume.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). The switch changes only the user's session on the site; no critical test.
