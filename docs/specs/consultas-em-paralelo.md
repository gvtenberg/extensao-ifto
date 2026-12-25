# Site checks in parallel

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Rules: order and screen · 4a. Rules: skip, limits and login · 4b. Rules: invoices and CNPJ windows · 5. What changes · 5a. Care, seen in the code · 6. Stages · 7. Manual tests

- **Status:** changed on 25/12/2026 after the user's tests; waiting for a new review. Stage 1 coded without docs on the branch `consultas-em-paralelo/etapa-1`; stage 7 not planned
- **Requested on:** 25/12/2026 · **Reviewed on:** 25/12/2026 (twice) · **Deadline or priority:** none
- **Planned version:** last number +1 over master when coded (improves what exists; one number for the spec)

## 1. Goal (what for)

"Consultar habilitação" and the search of the CGOC invoices ask one site at a time, so a slow site or a login holds all the others. The sites that need nobody run in the background while the person logs in or solves captchas. It worked when the TCU is ready before the SICAF ends, and the person solves the captchas one after another without waiting for the SICAF reports.

## 2. Out of scope

- SICAF reports in parallel after the login (stage 7, left open by the user on 25/12/2026).
- Two captchas on the screen at the same time; solving a captcha for the person.
- Instrumento de Cobrança (Contratos.gov.br) in parallel: it stays after SICAF and Simples.
- Several companies at once in "Consultar habilitação".
- The second login (R11) in the invoices and CNPJ windows: they stay as today.

## 3. Decisions to confirm

None open. Answered by the user on 25/12/2026 (D7 to D10 after the review):

- [x] D1 – Which flows? Both: "Consultar habilitação" and the CGOC invoices (last coded stage).
- [x] D2 – When does the first captcha open? After the SICAF login; the SICAF then goes on alone in its tab.
- [x] D3 – Where does the screen go after a captcha? Straight to the next one; back to the window only when none is waiting.
- [x] D4 – SICAF reports in parallel? Left out for now; kept here as a stage not done.
- [x] D5 – Skip button? "Pular" on every running line of "Consultar habilitação".
- [x] D6 – TCU in the search window of the invoices? One line in the same window ("TCU: consultando…", "TCU: pronto"); the window "Consultando o TCU", with "Pular o TCU", opens only if it has not finished at the end.
- [x] D7 – SICAF asks for the login a second time? The person logs in again (R11).
- [x] D8 – Time limit during a login or captcha? None in "Consultar habilitação" (R9).
- [x] D9 – "Pular" on a SICAF line? Skips the whole SICAF (R8).
- [x] D10 – Parallel TCU also in "Incluir documentos do CNPJ"? Yes, the same function.
- [x] D11 – When does the Simples run? After the SICAF, together with the CGU and the Receita (it no longer waits for them).
- [x] D12 – Which tabs show? Only when the person is needed (login or captcha); the others open and work behind.

## 4. Rules: order and screen

"Consultar habilitação" runs these lines of work at the same time:

| Line of work | Order inside it | Waits for |
| --- | --- | --- |
| SICAF | reports, then Nível I (CPFs) | the person's login |
| Background | TCU (and CNJ by CNPJ, only when the TCU asks for it), then CNJ by CPF | CNJ by CPF: the CPFs |
| Captcha sites (one tab at a time) | CGU by CNPJ, Receita, CGU by CPF; Portal right after the CGU document with the sanction, or alone in "Tentar de novo" | first tab: the SICAF login (R1); CGU by CPF: the end of the SICAF |
| Simples | alone | the end of the SICAF (R2) |

- R1 – The login is over at the first `sicafPesquisei` or `sicafPdf` (with or without error) of a `habilitacao` task, not when a SICAF page opens (a public page also opens). That moment starts the captcha sites and the clock of R9. They also start when the SICAF ends or is skipped, and at once when nothing needs the SICAF.
- R2 – The Simples uses the same saved task (`sicafTarefa`) as the SICAF, so it starts when the SICAF ends. No second task is created. It runs together with the captcha sites.
- R3 – A tab opens behind the current one and works there. It comes to the front only when the person is needed: the SICAF login; the CGU when its captcha shows; the Receita when the CNPJ is typed (always has a captcha); the Simples when the site asks for a verification or for the click. The Portal never comes to the front.
  - One tab at a time asks for the person. A second one that needs the person waits behind, and its line says "Esperando". The window shows nothing about its captcha.
  - When the person's part ends, the next waiting tab comes to the front. With none waiting, the screen goes back to the SEI only if the tab that asked was still the active one.
  - A tab with no result 20 seconds after the extension clicked "Consultar" also comes to the front, even if no captcha was recognised, so nothing stays hidden.
- R4 – A line waiting for its turn says "Esperando"; only what is running says "Consultando…". The state sent by `fundo/` says which tab is asking for the person (R3), and only then the captcha notice shows. With no SICAF line ticked, the SICAF still runs to read the CPFs: the CPF lines are then the ones running, so there is always a "Pular".
- R5 – Each line of work catches its own errors and marks only its own lines. The check ends (`fim`), and the files are saved, only after the three have ended.
- R6 – Files and warnings are shown, saved and included in the SEI in the order of the list of checks, never in order of arrival. A Portal file comes right after its CGU line.
- R7 – Closing the window, or the × on a site's notice, stops everything and closes every tab the check opened, as today (D19 of `consulta-habilitacao-licitacao-regras.md`). "Tentar de novo" follows all these rules, only with the lines that failed.

## 4a. Rules: skip, limits and login

- R8 – "Pular" shows on each running line. The skipped line ends as "Não feito", "Você pulou esta consulta.", the others go on and "Tentar de novo" offers it. The message carries the number of the check and the id of the line: a late click never skips the next site.
  - SICAF: any of its lines skips the whole SICAF. Reports not delivered yet are lost; in the Nível I they are already in `fundo/`, so their lines end "Pronto" as soon as they arrive. CGU by CPF and CNJ end with the reason that the CPF was not read.
  - CPF lines while the SICAF still reads the CPF (no SICAF line ticked): skips the SICAF.
  - CPF lines after that: all the CPFs still missing are skipped; the files that came stay. "Tentar de novo" works as today: the CNJ asks only what is missing, the CGU asks all its CPFs again.
  - CGU: also stops the Portal that the line opened.
  - TCU: if it is already asking the CNJ by CNPJ, the TCU PDF stays and the line ends "Pronto", with the TCU's warning about the CNJ.
  - CNJ: a skipped request does not count as "site down".
- R9 – No time limit closes a tab while the person may be typing the login or solving a captcha:
  - SICAF: no clock until the login is over (R1). Then one clock of 15 minutes for the reports and the Nível I together; it replaces the separate 2 minutes of the Nível I in this check. A second login stops it, and a new one of 15 minutes starts when that login is over (R11).
  - CGU, Receita and Simples: 2 minutes for the work behind (page open, fields filled). When the tab needs the person (R3) the clock stops, as in the invoice site (`portalEsperando`), and only the person ends it. The limit of the page script goes away too. A site that fails after the captcha without showing a result waits for "Pular". The 60 s for the CGU PDF stay.
  - Portal: 2 minutes, as today.
- R10 – Each clock belongs to one check and one attempt: an old one never ends a newer search.
- R11 – The SICAF asks for the login again (a page of `PAGINAS_SEM_SESSAO` after R1):
  - The tab waits: no navigation and no click on "Entrar com Gov.br" or SerproID until its turn. With a captcha open, its turn comes when that one ends, before the next captcha; without one, at once.
  - Then the tab comes to the front and the person logs in. Lost in the reports, the SICAF starts them again; lost in the Nível I, it goes back to the Nível I and the reports stay.
  - While it waits, the task keeps a "waiting for its turn" mark, because the tab gets no new event: when the turn comes, `fundo/` handles the page that is open in it. The tab still counts as a search tab for `fundo/login-govbr.js`, otherwise "SerproID sempre" would click in it.
  - When the turn comes the marks of the first entry are cleared: `foiAoLogin`, `cliqueiEntrar`, `cliqueiSerpro`, `idasAreaDeTrabalho`, `pesquisado`, `nivel1Pesquisado`.
  - The second login is over at the first `sicafPesquisei`, `sicafPdf` or `nivel1QualCnpj` after it, or when the SICAF ends or is skipped. Then the front goes on with the next captcha.
  - All the pages of one login count once. The `sicafPublico` page up to 60 s after the Área de Trabalho is part of an entry, not a lost session.
  - Only one second login per attempt. If the session is lost again after it, the SICAF ends with "O SICAF pediu a entrada outra vez.", keeping what came.

## 4b. Rules: invoices and CNPJ windows

- R12 – One TCU query at a time in the whole extension: a second one waits. Each query has its own id and state (tab, cancelled, skipped); the page that asks creates the id and sends it in `tcuBuscar`, `tcuCancelar` and `tcuPular` (`sites/sei/sicaf-busca.js` already in stage 1). In "Consultar habilitação", a query waiting its turn shows "Esperando". A query cancelled while waiting never opens a tab, and one window never stops the TCU of another.
- R13 – The TCU starts with the SICAF and Simples search, after the steps of the permission and "sites respondem", for the companies without a TCU document in the tree (`jaTemTcu`, `forcarTcu`), with the names known then. It opens no document and does not delay the SICAF. At the end the whole filter of today runs, now with `outraUnidade` and the names read in the SICAF: a result it leaves out is dropped, and a company missing from the first query is asked then.
- R14 – `consultarTcu` receives the query already running and never asks again a company that is in it.
- R15 – Every exit without a result stops the TCU: ×, "Cancelar", "ocupado", "A busca parou", and cancelling the Instrumento de Cobrança. "Pular o SICAF" and "Pular o Simples Nacional" do not touch it.
- R16 – The search of the matriz and "Consultar o TCU novamente" stay as today.

## 5. What changes

- **Sites:** the same as today (SICAF, Simples, TCU, CGU, Portal, Receita, CNJ). No new permission.
- **Data read or written:** the same. Nothing is written to the SEI before the person confirms.
- **Screens:** "Consultar habilitação" ("Pular" on each running line); search window of the invoices and of the CNPJ (TCU line). No new setting.
- **CGU:** since v0.66.3 it enters by the home page (opened directly, the form goes to the login page) and clicks "Emitir Certidão de Entes Privados ou Agentes Públicos"; a tab sent to `/signin` ends the line.
- **Likely code files:** `sites/portal/sancoes.js`, `fundo/busca-habilitacao.js`, `fundo/busca-sicaf.js`, `fundo/busca-simples.js`, `fundo/busca-email.js` (`voltarAEntrada`, `emailEntrouNoSicaf`), `fundo/busca-tcu.js`, `fundo/busca-cnj.js`, `fundo/login-govbr.js`, `fundo/fundo.js`, `comum/habilitacao.js`, `comum/habilitacao-janela.js`, `sites/cgu/certidao.js`, `sites/receita/comprovante.js`, `sites/simples-nacional/consulta.js`, `sites/sicaf/consulta.js`, `sites/sei/sicaf-busca.js`, `sites/sei/sicaf-inclusao.js`.
- **Reuse:** `ajudas.emFila` (R12), `ajudas.comPrazo`, `comFundoLigado`, `prazoNoFundo`, `fecharAba`, `trazerAbaParaFrente`, `iniciarBusca`, `encerrarBuscaNoPrazo` (already delivers what came), `buscarTcu`, `buscarCnj`, `avisoDoSite.criarAviso`; the entry of the e-mail search (`soEntrada`, `voltarAEntrada`), extended to this check instead of copied; the way the invoice site stops its clock.
- **Docs to update in the same commits:** `docs/consultas-a-outros-sites.md` (queue and limits), D12 and D18 of `consulta-habilitacao-licitacao-regras.md`, `docs/manual/funcionalidades-licitacao-e-editor.md`, `docs/regras/habilitacao.md`; test T936 when stage 3 removes the 15 minutes.

## 5a. Care, seen in the code

Read on 25/12/2026:

- `fecharAbaDaBusca` and `emAba` always bring the SEI tab to the front (R3). See if the tab was the active one before closing it, and change `fecharAbaDaBusca` only for `habilitacao` tasks: the invoices and the e-mail search use it too.
- `passoSicaf` marks the CPF lines as "andando" at the start (R4).
- The `catch` of `rodarFila` marks every line and `finally` sets `fim` (R5). `t.arquivos` keeps the order of arrival (R6).
- `t.passo` and `t.esperaSicaf` can stay single: only the front uses the first, and the Simples waits for the SICAF.
- `buscarTcu` clears the cancel flag when it starts, so a query cancelled in the queue would still run. `descartar` calls `cancelarTcu` even for another window's query (R12).
- An aborted CNJ request returns `foraDoAr: true`, and its abort control is the one of the whole check (R8).
- The four SICAF reports come in one message at the end, `sicafPdf` (R8).
- After the first search `tarefa.pesquisado` stays true, so a second login ends today in "O SICAF não encontrou este CNPJ." With `posicao` at the end, `qualCnpj` answers `fim`: the way back to the Nível I needs its own answer (R11).
- In the Nível I, login pages are ignored unless the search is the e-mail one (R11). Its 2-minute timer checks only the phase (R10).
- The window is redrawn every 1.5 s: a click on "Pular" can be lost. Redraw only when the state changes.
- Firefox: a new tab is "complete" while still blank and refuses scripts there (v0.66.3); inject only when the tab has the site's address.
- The CGU asks the captcha only after "Consultar" (`AwsWafCaptcha.renderCaptcha` in its own container). Not verified: how the page script sees it, and whether the site works in a tab behind (form, list of certificates, captcha, PDF).
- Tabs behind have slower timers in both browsers, and the Simples and Receita pages may need focus to type. Not verified.
- Not verified: if the CGU can show its challenge before the form; if a session lost while a report is asked shows a login page or only "O SICAF não devolveu o PDF."
- Not verified: `pesquisarCnpj` gives the focus to the field and the SICAF mask reacts to it (T271); in a tab behind another one this may not happen. Pages behind another tab also have slower timers.

## 6. Stages

Each stage ends with `npm test`, `npm run conferir`, its browser tests, the docs of section 5 and a commit.

- [ ] Stage 1 – **TCU and CNJ in the background** in "Consultar habilitação" (R5, R6, R7, R12); the front still waits for the end of the SICAF. First extend `testes/fundo-de-mentira.js`: record `tabs.update`, fire `onUpdated` and `onRemoved`. Unit tests: the TCU ends while the SICAF waits for the login; one line of work throws an error and the others go on; same order of files whatever arrives first; closing stops everything; two TCU queries do not mix; cancel in the queue.
- [ ] Stage 2 – **"Pular" on each running line** (R4, R8, R10) and the signal that the login is over (R1, only the signal: the captchas still wait for the SICAF). The time limits stay. Tests: skip each site, with the others going on; late click; only CPF lines ticked; "Tentar de novo" redoes only the skipped; an old clock does not end a new search. Browser test of the button.
- [ ] Stage 3 – **No limit while the person acts** (R9, without the second login), only after the button exists. Tests: no clock before the login is over; the clock starts also when the search fails; it stops with the form on the screen in CGU, Receita and Simples; the page that never opens ends in 2 minutes.
- [ ] Stage 3b – **Tabs behind** (R3, R2): CGU, Receita, Portal and Simples open behind and come to the front only when the person is needed; the Simples no longer waits for the CGU and the Receita. The captcha sites still wait for the end of the SICAF.
  - Before coding, the user runs today's version and, in the CGU and Receita tabs, leaves them behind after the CNPJ is typed. If a site does not work behind, stop and plan again.
  - Tests: each site comes forward only when it asks; two asking at once; no result in 20 s; the Portal never comes forward; the screen goes back to the SEI only from the active tab. Browser test of the active tab. Manual test on the real sites, **critical**.
- [ ] Stage 4 – **Captchas right after the login** (R1 to R3).
  - Before coding, the user tries today's version in Firefox and Chrome: tick all the SICAF lines and CGU by CPF, log in, wait until the SICAF shows the line of the company, only then go to another tab and stay there. If the reports or the Nível I fail, stop and plan again.
  - Until stage 5, a second login ends the SICAF with the reason of R11.
  - Tests: CGU opens on the first search; the end of the SICAF does not change the tab; CGU by CPF only with the CPFs; Simples only after the SICAF. Browser test of the active tab.
  - Today's version: the SICAF part of this test passed in Firefox if the user confirms having left the tab (25/12/2026); Chrome not tried.
- [ ] Stage 5 – **Second login of the SICAF** (R11, and its part of R9). Tests: login page in the reports and in the Nível I, with and without a captcha open; several pages in one login; "SerproID sempre" on; session lost again; closing the window while the tab waits; the e-mail search as today.
- [ ] Stage 6 – **TCU together with SICAF and Simples in the invoices and CNPJ windows** (R13 to R16). Tests: TCU ready before and after the search; each exit of R15; document already in the process or of another unit; matriz; "Consultar o TCU novamente".
- [ ] Stage 7 – **Not done, not planned (user, 25/12/2026):** SICAF reports in parallel after the login. Risk: several tabs in the same login may mix the results. Before planning: test by hand on the real site with two SICAF tabs.

Cases that work today and need a test before stages 1 to 4 change them: no SICAF needed; only SICAF and TCU ticked; SICAF busy with another search; SICAF tab closed by the person; session already open; "Tentar de novo" of a CPF line with the CPFs already read.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (next free number: T937 on 25/12/2026, in Portuguese). The tests of stages 4 and 5 are critical and run on the real sites, in Firefox and Chrome.
