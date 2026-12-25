# Site checks in parallel

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Rules: order and screen · 4a. Rules: skip, limits and login · 4b. Rules: invoices and CNPJ windows · 5. What changes · 5a. Care, seen in the code · 6. Stages · 7. Manual tests

- **Status:** ready to code (stages 1 to 5); stage 6 not planned
- **Requested on:** 25/12/2026 · **Reviewed on:** 25/12/2026 · **Deadline or priority:** none
- **Planned version:** last number +1 over master when coded (improves what exists; one number for the spec)

## 1. Goal (what for)

"Consultar habilitação" and the search of the CGOC invoices ask one site at a time, so a slow site or a login holds all the others. The sites that need nobody run in the background while the person logs in or solves captchas. It worked when the TCU is ready before the SICAF ends, and the person solves the captchas one after another without waiting for the SICAF reports.

## 2. Out of scope

- SICAF reports in parallel after the login (stage 6, left open by the user on 25/12/2026).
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

## 4. Rules: order and screen

"Consultar habilitação" runs three lines of work at the same time:

| Line of work | Order inside it | Waits for |
| --- | --- | --- |
| SICAF | reports, then Nível I (CPFs) | the person's login |
| Background | TCU (and CNJ by CNPJ, only when the TCU asks for it), then CNJ by CPF | CNJ by CPF: the CPFs |
| Front (one tab at a time) | CGU by CNPJ, Receita, CGU by CPF, Simples; Portal right after the CGU document with the sanction, or alone in "Tentar de novo" | first tab: the SICAF login (R1); CGU by CPF and Simples: the end of the SICAF |

- R1 – The login is over at the first `sicafPesquisei` of a `habilitacao` task (`marcarPesquisa`), not when a SICAF page opens (a public page also opens). The front also starts at the first `sicafPdf`, with or without error, when the SICAF ends or is skipped, and at once when nothing needs the SICAF.
- R2 – The Simples stays last because it uses the same saved task (`sicafTarefa`) as the SICAF. No second task is created.
- R3 – While a captcha is on the screen nothing else takes the front. When a site ends, the screen goes back to the SEI only if the tab that closed was the active one and no captcha is waiting.
- R4 – A line waiting for its turn says "Esperando"; only what is running says "Consultando…". The background says which captcha is on the screen (`t.passo` of CGU or Receita, or the Simples), and only then the captcha notice shows; never for the Portal.
- R5 – Each line of work catches its own errors and marks only its own lines. The check ends (`fim`), and the files are saved, only after the three have ended.
- R6 – Files and warnings are shown, saved and included in the SEI in the order of the list of checks, never in order of arrival. A Portal file comes right after its CGU line.
- R7 – Closing the window, or the × on a site's notice, stops everything and closes every tab the check opened, as today (D19 of `consulta-habilitacao-licitacao-regras.md`). "Tentar de novo" follows all these rules, only with the lines that failed.

## 4a. Rules: skip, limits and login

- R8 – "Pular" shows on each running line. The skipped line ends as "Não feito", "Você pulou esta consulta.", the others go on and "Tentar de novo" offers it. The message carries the number of the check and the id of the line: a late click never skips the next site.
  - SICAF: any of its lines skips the whole SICAF. Reports not delivered yet are lost; in the Nível I the reports are already in the background and stay. CGU by CPF and CNJ end with the reason that the CPF was not read.
  - CPF lines: all the CPFs still missing are skipped; the files that came stay.
  - TCU: if it is already asking the CNJ by CNPJ, the TCU PDF stays and the line ends "Pronto", with the TCU's warning about the CNJ.
  - CNJ: a skipped request does not count as "site down".
- R9 – No time limit closes a tab while the person may be typing the login or solving a captcha:
  - SICAF: no clock until the login is over (R1). Then one clock of 15 minutes for the reports and the Nível I together; it replaces the separate 2 minutes of the Nível I in this check, stops during a second login and starts again after it.
  - CGU, Receita and Simples: 2 minutes for the page to open. With the form on the screen the clock stops, as in the invoice site (`portalEsperando`), and only the person ends it. The limit of the page script goes away too. The 60 s for the CGU PDF stay.
  - Portal: 2 minutes, as today.
- R10 – Each clock belongs to one check and one attempt: an old one never ends a newer search.
- R11 – The SICAF asks for the login again (a page of `PAGINAS_SEM_SESSAO` after R1):
  - The tab waits: no navigation and no click on "Entrar com Gov.br" or SerproID until its turn. With a captcha open, its turn comes when that one ends, before the next captcha; without one, at once.
  - Then the tab comes to the front and the person logs in. Lost in the reports, the SICAF starts them again; lost in the Nível I, it goes back to the Nível I and the reports stay.
  - After the login the front goes on with the next captcha.
  - Only once per attempt. The next time the SICAF ends with "O SICAF pediu a entrada outra vez.", keeping what came.

## 4b. Rules: invoices and CNPJ windows

- R12 – One TCU query at a time in the whole extension: a second one waits. Each query has its own id and state (tab, cancelled, skipped); cancel and skip name the id. A query cancelled while waiting never opens a tab, and one window never stops the TCU of another.
- R13 – The TCU starts with the SICAF and Simples search, after the steps of the permission and "sites respondem", for the companies that today's filter would send with what is known then. At the end the same filter as today (`outraUnidade`, `jaTemTcu`, `forcarTcu`) runs again: a result it leaves out is dropped, and a company missing from the first query is asked then.
- R14 – `consultarTcu` receives the query already running and never repeats it.
- R15 – Every exit without a result stops the TCU: ×, "Cancelar", "ocupado", "A busca parou", and cancelling the Instrumento de Cobrança. "Pular o SICAF" and "Pular o Simples Nacional" do not touch it.
- R16 – The search of the matriz and "Consultar o TCU novamente" stay as today.

## 5. What changes

- **Sites:** the same as today (SICAF, Simples, TCU, CGU, Portal, Receita, CNJ). No new permission.
- **Data read or written:** the same. Nothing is written to the SEI before the person confirms.
- **Screens:** "Consultar habilitação" ("Pular" on each running line); search window of the invoices and of the CNPJ (TCU line). No new setting.
- **Likely code files:** `fundo/busca-habilitacao.js`, `fundo/busca-sicaf.js`, `fundo/busca-simples.js`, `fundo/busca-email.js` (`voltarAEntrada`, `emailEntrouNoSicaf`), `fundo/busca-tcu.js`, `fundo/busca-cnj.js`, `fundo/fundo.js`, `comum/habilitacao.js`, `comum/habilitacao-janela.js`, `sites/cgu/certidao.js`, `sites/receita/comprovante.js`, `sites/simples-nacional/consulta.js`, `sites/sicaf/consulta.js`, `sites/sei/sicaf-busca.js`, `sites/sei/sicaf-inclusao.js`.
- **Reuse:** `ajudas.emFila` (R12), `ajudas.comPrazo`, `comFundoLigado`, `prazoNoFundo`, `fecharAba`, `trazerAbaParaFrente`, `iniciarBusca`, `encerrarBuscaNoPrazo` (already delivers what came), `buscarTcu`, `buscarCnj`, `avisoDoSite.criarAviso`; the entry of the e-mail search (`soEntrada`, `voltarAEntrada`), extended to this check instead of copied; the way the invoice site stops its clock.
- **Docs to update in the same commits:** `docs/consultas-a-outros-sites.md` (queue and limits), D12 and D18 of `consulta-habilitacao-licitacao-regras.md`, `docs/manual/funcionalidades-licitacao-e-editor.md`, `docs/regras/habilitacao.md`; test T936 when stage 2 removes the 15 minutes.

## 5a. Care, seen in the code

Read on 25/12/2026:

- `fecharAbaDaBusca` and `emAba` always bring the SEI tab to the front (R3).
- `passoSicaf` marks the CPF lines as "andando" at the start (R4).
- The `catch` of `rodarFila` marks every line and `finally` sets `fim` (R5). `t.arquivos` keeps the order of arrival (R6).
- `t.passo` and `t.esperaSicaf` can stay single: only the front uses the first, and the Simples waits for the SICAF.
- `buscarTcu` clears the cancel flag when it starts, so a query cancelled in the queue would still run. `descartar` calls `cancelarTcu` even for another window's query (R12).
- An aborted CNJ request returns `foraDoAr: true`, and its abort control is the one of the whole check (R8).
- The four SICAF reports come in one message at the end, `sicafPdf` (R8).
- After the first search `tarefa.pesquisado` stays true, so a second login ends today in "O SICAF não encontrou este CNPJ." With `posicao` at the end, `qualCnpj` answers `fim`: the way back to the Nível I needs its own answer (R11).
- In the Nível I, login pages are ignored unless the search is the e-mail one (R11). Its 2-minute timer checks only the phase (R10).
- The window is redrawn every 1.5 s: a click on "Pular" can be lost. Redraw only when the state changes.
- Not verified: `pesquisarCnpj` gives the focus to the field and the SICAF mask reacts to it (T271); in a tab behind another one this may not happen. Pages behind another tab also have slower timers.

## 6. Stages

Each stage ends with `npm test`, `npm run conferir`, its browser tests, the docs of section 5 and a commit.

- [ ] Stage 1 – **TCU and CNJ in the background** in "Consultar habilitação" (R5, R6, R7, R12); the front still waits for the end of the SICAF. First extend `testes/fundo-de-mentira.js`: record `tabs.update`, fire `onUpdated` and `onRemoved`. Unit tests: the TCU ends while the SICAF waits for the login; one line of work throws an error and the others go on; same order of files whatever arrives first; closing stops everything; two TCU queries do not mix; cancel in the queue.
- [ ] Stage 2 – **"Pular" and no limit while the person acts** (R8, R9, R10), together: the limit only goes away when the button exists. Tests: skip each site, with the others going on; late click; "Tentar de novo" redoes only the skipped; the clock stops with the form on the screen; an old clock does not end a new search. Browser test of the button.
- [ ] Stage 3 – **Captchas right after the login** (R1 to R4).
  - Before coding, the user tries today's version in Firefox and Chrome: SICAF and CGU by CPF ticked, log in, go to another tab at once and stay there. If the reports or the Nível I fail, stop and plan again.
  - Until stage 4, a second login ends the SICAF with the reason of R11.
  - Tests: CGU opens on the first search; the end of the SICAF does not change the tab; CGU by CPF only with the CPFs; Simples only after the SICAF. Browser test of the active tab.
- [ ] Stage 4 – **Second login of the SICAF** (R11). Tests: login page in the reports and in the Nível I, with and without a captcha open; third time; the e-mail search as today.
- [ ] Stage 5 – **TCU together with SICAF and Simples in the invoices and CNPJ windows** (R12 to R16). Tests: TCU ready before and after the search; each exit of R15; document already in the process or of another unit; matriz; "Consultar o TCU novamente".
- [ ] Stage 6 – **Not done, not planned (user, 25/12/2026):** SICAF reports in parallel after the login. Risk: several tabs in the same login may mix the results. Before planning: test by hand on the real site with two SICAF tabs.

Cases that work today and need a test before stages 1 to 3 change them: no SICAF needed; only SICAF and TCU ticked; SICAF busy with another search; SICAF tab closed by the person; session already open; "Tentar de novo" of a CPF line with the CPFs already read.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (next free number: T937 on 25/12/2026, in Portuguese). The tests of stages 3 and 4 are critical and run on the real sites, in Firefox and Chrome.
