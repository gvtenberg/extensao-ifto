# Site checks in parallel

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code (stages 1 to 4); stage 5 not planned
- **Requested on:** 25/12/2026 · **Deadline or priority:** none
- **Planned version:** last number +1 over master when coded (improves what exists; one number for the spec)

## 1. Goal (what for)

"Consultar habilitação" and the search of the CGOC invoices ask one site at a time, so a slow site or a login holds all the others. The sites that need nobody run in the background while the person logs in or solves captchas. It worked when the TCU is ready before the SICAF ends, and the person solves the captchas one after another without waiting for the SICAF reports.

## 2. Out of scope

- SICAF reports in parallel after the login (stage 5, left open by the user on 25/12/2026).
- Two captchas on the screen at the same time; solving a captcha for the person.
- Instrumento de Cobrança (Contratos.gov.br) in parallel in the CGOC flow: it stays after SICAF and Simples.
- Several companies at once in "Consultar habilitação".

## 3. Decisions to confirm

None open. Answered by the user on 25/12/2026:

- [x] D1 – Which flows? Both: "Consultar habilitação" and the CGOC invoices (last coded stage).
- [x] D2 – When does the first captcha open? After the SICAF login; the SICAF then goes on alone in its tab.
- [x] D3 – Where does the screen go after a captcha? Straight to the next captcha; back to the window only when none is waiting.
- [x] D4 – SICAF reports in parallel? Left out for now; kept in this file as a stage not done.
- [x] D5 – Skip button? "Pular" on every running line of "Consultar habilitação".
- [x] D6 – TCU in the CGOC window? One line in the same window ("TCU: consultando…", "TCU: pronto"); the window "Consultando o TCU", with "Pular o TCU", opens only if it has not finished at the end.

## 4. Decided rules

"Consultar habilitação" runs three lines of work at the same time:

| Line of work | Order inside it | Waits for |
| --- | --- | --- |
| SICAF | reports, then Nível I (CPFs) | the person's login |
| Background | TCU (and CNJ by CNPJ, only when the TCU asks for it), then CNJ by CPF | CNJ by CPF: the CPFs |
| Front (one tab at a time) | CGU by CNPJ, Receita, CGU by CPF, Simples | first tab: the SICAF login (R1); CGU by CPF and Simples: the end of the SICAF |

- R1 – The login is over when the SICAF page reports the first search (`sicafPesquisei`, `marcarPesquisa`), not when a SICAF page opens (a public page also opens). The front also starts when the SICAF ends, fails or is skipped, and at once when nothing needs the SICAF.
- R2 – The Simples stays last because it uses the same saved task (`sicafTarefa`) as the SICAF. No second task is created.
- R3 – The Portal da Transparência opens in the front line, right after the CGU document that showed the sanction, as today.
- R4 – While a captcha is on the screen, nothing else takes the front: the end of the SICAF, of the TCU or of the CNJ never changes the tab.
- R5 – If the SICAF asks for the login again, its tab waits for the current captcha to end, then comes to the front before the next captcha.
- R6 – A time limit counts only from the moment the site is in front of the person. A site waiting its turn has no clock. The limits stay the same: 15 minutes for SICAF, CGU, Receita and Simples.
- R7 – A line waiting for its turn says "Esperando"; only what is running says "Consultando…". The captcha notice shows only with a captcha on the screen.
- R8 – "Pular" stops only that line ("Não feito", "Você pulou esta consulta.") and "Tentar de novo" offers it at the end. Skipping the SICAF leaves CGU by CPF and CNJ without the CPF, with that reason.
- R9 – One site that fails does not stop the others. The check ends when the three lines of work end; only then the files are saved.
- R10 – Closing the window, or the × on a site's notice, stops everything and closes every tab the check opened, as today (D19 of `consulta-habilitacao-licitacao-regras.md`).
- R11 – "Tentar de novo" follows the same rules, only with the lines that failed.
- R12 – One TCU query at a time in the whole extension: a second one waits. Cancelling one never stops the other's (today `abaTcu` and `tcuCancelado` are shared).
- R13 – CGOC: the TCU starts together with the SICAF and Simples search, for the companies without a TCU document in the process. If a name read later in the SICAF shows that the document was already there, the result is dropped.
- R14 – CGOC: × or "Cancelar" in the search window also stops the TCU. "Pular o SICAF" and "Pular o Simples Nacional" do not touch it.

## 5. What changes

- **Sites:** the same as today (SICAF, Simples, TCU, CGU, Portal, Receita, CNJ). No new permission.
- **Data read or written:** the same. Nothing is written to the SEI before the person confirms.
- **Screens:** "Consultar habilitação" ("Pular" on each running line); the search window of the invoices (TCU line). No new setting.
- **Likely code files:** `fundo/busca-habilitacao.js` (`rodarFila`, `passoSicaf`, `emAba`, `umDocumentoPorVez`, `descartar`), `fundo/busca-sicaf.js` (`marcarPesquisa`, `fecharAbaDaBusca`), `fundo/busca-tcu.js`, `fundo/fundo.js` (skip message), `comum/habilitacao.js`, `comum/habilitacao-janela.js`, `sites/sei/sicaf-busca.js`, `sites/sei/sicaf-inclusao.js`.
- **Care, seen in the code on 25/12/2026:**
  - `fecharAbaDaBusca` always brings the SEI tab to the front: it would cover an open captcha (R4). `emAba` also goes back to the SEI after each site (D3).
  - `passoSicaf` marks the CPF lines as "andando" at the start: the captcha notice would show too early (R7).
  - `t.passo` can stay single: only the front line uses it. `t.esperaSicaf` can stay single because the Simples waits for the SICAF (R2).
  - The CNJ uses the abort control of the whole check: "Pular" needs one of its own.
  - `descartar` calls `cancelarTcu` even when the running query belongs to the invoices window (R12).
  - A tab in the background has slower timers: check in stage 2 that the SICAF reports and Nível I finish with another tab in front, in Firefox and Chrome.
- **Reuse:** `ajudas.emFila` (R12), `ajudas.comPrazo`, `comFundoLigado`, `fecharAba`, `trazerAbaParaFrente`, `iniciarBusca`, `buscarTcu`, `buscarCnj`, `avisoDoSite.criarAviso`, `cancelarTcu(true)` (already skips).

## 6. Stages

Each stage ends with `npm test`, `npm run conferir`, its browser tests and a commit.

- [ ] Stage 1 – **TCU and CNJ in the background** in "Consultar habilitação" (R9, R10, R11, R12); the front still waits for the end of the SICAF. Unit tests with false sites: the TCU ends while the SICAF waits for the login; one failure does not stop the others; closing stops everything; two TCU queries do not mix.
- [ ] Stage 2 – **Captchas right after the login** (R1 to R7). Tests: CGU opens on the first SICAF search; the end of the SICAF does not change the tab; CGU by CPF only with the CPFs; Simples only after the SICAF; the clock starts with the tab in front. Critical manual test on the real sites, in Firefox and Chrome.
- [ ] Stage 3 – **"Pular" on each running line** (R8). Tests: skip each site, with the others going on; "Tentar de novo" redoes only the skipped one.
- [ ] Stage 4 – **TCU together with the SICAF in the CGOC invoices** (R13, R14, D6). Tests: TCU ready before and after the end of the search; ×; "Pular o SICAF"; the search of the matriz and "Consultar o TCU novamente" as today.
- [ ] Stage 5 – **Not done, not planned (user, 25/12/2026):** SICAF reports in parallel after the login. Risk: several tabs in the same login may mix the results of one report with another. Before planning: test by hand on the real site with two SICAF tabs.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (next free number: T937 on 25/12/2026, in Portuguese). The test of stage 2 is critical.
