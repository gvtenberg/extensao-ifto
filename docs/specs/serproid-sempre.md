# SerproID selected on every Gov.br login

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · Decided while coding

- **Status:** stages 1 and 2 coded (v0.64.1); waiting for the tests on the real Gov.br (T850 to T856), then move to `feitas/`
- **Requested on:** 23/12/2026, planned 24/12/2026 · **Deadline or priority:** normal
- **Version:** 0.64.1, both stages

## 1. Goal (what for)

Today the extension selects SerproID only when it opened the Gov.br login itself (SICAF search, contract list, IC). With a new option on, the QR code page also opens when the person reaches `https://sso.acesso.gov.br/login` by any other way. Done when the person opens any system with Gov.br login and gets to the QR code without a click.

## 2. Out of scope

- Reading the QR code, typing the code and solving image checks: always the person (`docs/regras/sicaf.md`).
- Other certificates or banks, and choosing which systems the option is for: it is for all of them.
- Changing how the SICAF, contract list and IC searches log in.
- The automatic opening of the SICAF after the login (T307).

## 3. Decisions to confirm

None open. Answers of 24/12/2026 (user):

- [x] D1 – How the option appears: a second box, below the current one and dependent on it.
- [x] D2 – While the page gets ready for the click: nothing on the screen.
- [x] D3 – Back from the QR code page to the login: no click; a small notice with the button "Usar SerproID".

## 4. Decided rules

**Settings**
- R1 – New box "Também quando eu mesmo abrir o login do Gov.br", off by default, below "Selecionar automaticamente o certificado SerproID no login do Gov.br". Disabled while the first is off.
- R2 – Unticking the first box turns both off and removes the Gov.br access, as today. Unticking only the second keeps the access and the first box. No new permission request.
- R3 – A settings copy brought from another computer: without the Gov.br access in this browser, both stay off (today's rule for the first).

**Click** (R4 to R13 are only for the new part; the searches keep today's click, notice and texts)
- R4 – Only on `sso.acesso.gov.br/login`, with both boxes on, the access given and the SerproID button (`#login-external-authentication-neoid`) on the page. A page without the button gets no click and no notice: the next steps of the CPF login may use the same address.
- R5 – A tab in which a search already clicked "Entrar com Gov.br" (`cliqueiEntrar`) belongs to that search: the new part does nothing there. Four places to check: `sicafTarefa` (`idAbaSicaf`), the IC search (`idAba`), the entry of the tab in `icEsperaSalvar`, and `icListaTarefa` (`idAba`). Accepted: an abandoned search keeps its tab until it ends, expires or the tab closes.
- R6 – It waits for the hCaptcha of the page, as today, and clicks SerproID once. One wait per page, even if the browser says twice that the page finished opening.
- R7 – If the person clicked or typed on the page before that, the extension gives up: they chose another way. Checked right before the click with `navigator.userActivation.hasBeenActive`, which also counts what was done before the script arrived and ignores the extension's own click (not tried here yet: confirm in Firefox and Chrome in stage 1). A filled CPF field is not a sign: the browser may have filled it.

**Back to the login**
- R8 – The background notes, per tab, the time and what happened: "clicou" or "desistiu" (R7). The same tab on the login again within 10 minutes: after "clicou" = came back, no click and the notice with "Usar SerproID"; after "desistiu" = still entering another way, no click and no notice. After 10 minutes, or in another tab, it is a new login. Accepted: leaving and entering again in the same tab within 10 minutes shows the notice instead of clicking.
- R9 – Only the tab number, the time and "clicou"/"desistiu" are kept, never the address (it has a one-time login code). Erased when the tab closes and when the browser starts.
- R10 – The page asks for the note right before clicking (or on giving up) and clicks only after the background answers that it was saved; the page may close with the click. No answer = no click, with the reason in the console. The note is never written when the script is injected. "Usar SerproID" does the same and renews the time.
- R11 – If Gov.br shows the check error (`#hcaptcha-error`, "Tente novamente") after the click, the notice appears.
- R12 – The notice is titled "Login do Gov.br", movable, with "–" and "×". It does not take the focus: Gov.br puts the cursor in the CPF field. Closing it (× or, with the focus in it, Esc) only closes it and never cancels a SICAF search running in another tab.
- R13 – Texts: on the return, "Entre de outro jeito ou abra um novo QR code."; on the check error, "O Gov.br não aceitou o clique. Tente novamente." Both with the button "Usar SerproID".

## 5. What changes

- **Sites and pages:** `https://sso.acesso.gov.br/login`, with the optional permission that already exists. No change in `manifest.json` permissions.
- **Data read or written:** the new setting and the note of R8, only in the browser. On the login page it looks only at the SerproID button, the hCaptcha state and whether the person already used the page.
- **Extension screens:** the box in the settings and the notice of R8 and R11. The card text changes: today it says the access is used "apenas quando a própria extensão abriu essa página", which is no longer true with the new box on.
- **Likely code files:** `comum/configuracoes.js` (`entrarComSerproIdSempre: false`), `configuracoes/index.html`, `configuracoes/index.js`, `fundo/base.js` or a small new `fundo/login-govbr.js` (a new file goes in `manifest.json` and in the `importScripts` of `fundo/fundo.js`), `fundo/fundo.js` (new message of R10 in `tratarRecado`, answered only to a tab on the Gov.br login), `sites/compras/aviso.js`, `comum/aviso-do-site.js`.
- **Reuse:**
  - `aoAbrirPagina` (`fundo/base.js`) for each login page that opens; without `origens`, so ticking the box does not click in tabs already open
  - `paginaDoCompras(url) === 'loginGovBr'` and `ORIGENS_GOVBR` (`comum/sicaf-inclusao.js`)
  - `injetar` and `ARQUIVOS_AVISO_COMPRAS` (`fundo/base.js`)
  - the `loginGovBr` mode of `sites/compras/aviso.js`: the wait for the hCaptcha, the click and the error check become one function used by the searches and by the new part, never copied. R7 and R10 enter as options of the new part, so the searches do not change
  - `lerTarefaGuardada`, `gravarTarefaGuardada`, `apagarAoIniciar` (`fundo/base.js`) for the note of R8; `recadoFundo.pedir` (`comum/recado-fundo.js`) for R10; `lerTarefa`, `lerTarefaIc`, `lerEsperasIc` and `CHAVE_LISTA` for R5
  - `temAcessoProprio(navegador, ORIGENS_GOVBR, 'govBr')` (`comum/impressao.js`) for R4
  - `criarAviso` (`comum/aviso-do-site.js`): today it always sends `tipoParar`; make it optional, and accept a button, the "–" (`recolher`) and `focar: false` (today it always takes the focus). The calls that exist stay as they are
- **Watch out:** `aviso.js` creates the notice at the top of the file, before looking at the mode; with D2 it can only be created when it has something to show. The background may sleep between the click and the return, so the note of R8 cannot live only in a variable. The guard of R6 lives in the page, which the browser may bring back as it was when the person goes back: it blocks a second wait, never the notice of R8.
- **Console lines:** login page found, why it did not click (option off, no access, tab of a search, came back, the person started another way), click done, hCaptcha error. Never the address of the page.

## 6. Stages

- [x] Stage 1 – Setting and click (R1 to R10; on the return it only does not click). Browser test first:
  - Page: `pagina-gov.br/gov.br - Acesse sua conta.html` served as `sso.acesso.gov.br/login` with `r.contexto.route`; access with `liberarPermissoesOpcionais(['https://sso.acesso.gov.br/*'])`. SerproID is a submit button: the test counts the clicks and stops the form, or the page would reload as a return.
  - One click with both boxes on, also when the page is reported as open twice; no click with the second box off, on the return, or on a page without the button.
  - The saved page already has the hCaptcha, so the click is immediate: for R7, take its `iframe` out, type, put it back, and see no click, nor on the next login page of the tab.
  - Tab of a search with the first box on: exactly one click, the search's own. No test covers that click today; write this one before touching `aviso.js`.
  - Settings: turning the first off turns both off. `npm test` for the defaults and the settings copy.
- [x] Stage 2 – Notice with "Usar SerproID" (R8, R10 to R13). Browser test first: appears on the return and on the hCaptcha error; the button clicks; the cursor stays in the CPF field; × does not cancel a search in progress. Then `docs/regras/sicaf.md`, `docs/manual/configuracoes.md`, `docs/manual/dados-lidos-e-guardados.md` (note of R9), `README.md` (Gov.br line), `docs/arquitetura/` and the spec to `feitas/`. A new shared function gets its line in `docs/arquitetura/ajudas.md` and its check in `testes/padroes.test.js` in the stage that creates it.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (next free number, in Portuguese). On the real site, because the saved page has no working hCaptcha:

- Stage 1: open a system with Gov.br login by hand and reach the QR code page without a click; enter with CPF and password with nothing in the way; a SICAF search without login still clicks only once (**critical**: login of the searches).
- Stage 2: read the QR code and enter: the notice must not appear on the way (not checked: whether Gov.br passes through `/login` again); go back from the QR code page, see the notice, enter with CPF; again, and use "Usar SerproID".

## Decided while coding

- The new part is its own page file (`sites/govbr/serproid-sempre.js`), not a mode of `aviso.js` (D2: nothing on screen). Shared wait and click: `sites/govbr/login.js`; note: `fundo/login-govbr.js`.
- R7 confirmed on 24/12/2026 (Firefox 162 and the test Chromium): counts clicks and typing made before the script, ignores the script's click. Chromium keeps it between pages of the same address, so there it does not click (the side that clicks less). Unknown = no click; used while the note was being saved = "desistiu".
- The page remembers it has just clicked, so a double "finished opening" shows no notice; `pageshow` with `persisted` forgets it. A real back navigation was not tried (T854).
- No answer to "Usar SerproID": no click, the notice stays.
- The spec stays in `specs/` until the user tests.
