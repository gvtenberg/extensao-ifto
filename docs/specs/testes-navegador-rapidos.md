# Faster browser tests

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code from stage 1, after `rodada/v0.66.2` is finished (it changes the same test files): bring it in and count again first. Reviewed on 25/12/2026; the findings are in this text
- **Requested on:** 25/12/2026 · **Deadline or priority:** normal
- **Planned version:** none (only `testes/`, `scripts/` and docs; the installed extension does not change)

## 1. Goal (what for)

A complete `npm run testar-navegador` takes 522 s (619 tests, 25/12/2026). Goal: about 300 s, with no check lost and no test less stable. 300 s needs 42% less work, and fixed waits are at most 17%: it is not certain. Stage 2 writes the expected gain of each stage; if the sum does not reach 42%, tell the user the realistic number before stage 3.

Measurements of 25/12/2026: `testes-navegador-rapidos-medidas.md`. In short: loops that wait for the extension 37%, opening saved pages 22% to 25%, fixed waits 17%, opening the browser 6%.

## 2. Out of scope

- Any change to the extension code or to its real pauses.
- More than 12 tests at once (14 made tests fail, 23/12/2026).
- Removing or joining tests without the user's yes.
- `npm test`.
- The rule against leftovers in the other projects (it is in the general rules).

## 3. Decisions to confirm

All answered by the user on 25/12/2026.

- [x] D1 – Goal? → about 5 minutes; not "the minimum possible".
- [x] D2 – Shorten the extension's own pauses (1 to 5 s) in the tests? → yes, only in the copy used by the tests. A test that checks the pause or a time limit keeps the real time.
- [x] D3 – Tests that check the same thing? → show the list first; join only what the user approves.
- [x] D4 – Old extension copies? → the test command erases, when it starts, only the copies whose test has ended. Added on 25/12/2026 (user: no leftovers from runs on the computer): the other temporary folders of the tests too (R10).
- [x] D5 – How to change the fixed waits? → few tests at a time, because many waits were added to tests that were failing.

## 4. Decided rules

- R1 – A fixed wait is there for a reason until proven otherwise. Before changing one, read `git log -S` or `git blame` of the line and the test's comments, and write down what it was waiting for.
- R2 – Batches of at most 5 tests, from one file. Run only those tests, then go to the next batch. One commit per file.
- R3 – A changed test must pass 5 times in a row alone and 3 times with 12 running at once, the free places filled with other tests (`--repetir=N`, stage 1). One failure: put the old wait back, note the test in the table of its stage and go on. Never raise a time limit to make it pass.
- R4 – Replace a wait with the condition the next line needs (window open, button there, request noted, console line), and assert that it was met: `esperar`, `esperarEmQuadro` and `esperarJanela` do not fail when the time runs out.
- R5 – A wait before checking that something did **not** happen (window did not open, nothing was sent) keeps its time, unless the extension gives a sure sign that it has finished deciding. Without that sign, a shorter wait would pass without checking anything.
- R6 – After changing a test of type R5, break the extension on purpose, only in the test copy and never in the extension files, and see the test fail.
- R7 – The number of checks (`assert`) and of tests that passed does not go down, except in a join approved in D3. **A skipped test does not count as passed**: the numbers of passed and skipped are the same before and after each batch.
- R8 – The complete run is done once at the end of each stage, with no other agent running tests.
- R9 – Own branch, in the open folder when no other agent uses it. In a worktree, link `node_modules` and `ferramentas-de-teste` first: without the saved pages the tests skip and the run looks green. Commit with explicit paths.
- R10 – A run leaves nothing useless behind, and nothing useful for finding a failure is erased:
  - One folder per run, `/tmp/extensao-ifto-testes-<process of the command>`, set as `TMPDIR` for the tests: profiles, OCR folders, Playwright and Chromium files go there. Short on purpose: Chromium's socket path has a limit of about 107 characters. Stage 1 checks that Playwright and Chromium follow it.
  - Passed: erased at once. Failed: the message, the whole console and the page (HTML) of **every** failed test are kept in a folder ignored by git, and the output says where. Erased when the same test passes later or the cause is fixed; after 7 days without a solution, ask the user.
  - Ctrl+C or kill: empty the queue, stop the children, wait for them, then erase. Old folders at the start: only when the process ended **and** no running process uses the folder. Never by a general name in `/tmp`.
  - `abrirNavegador` erases its folders also when opening fails, `fechar` also when closing fails. A test started without the command puts the process number in the profile name.
  - Tests also write edited copies in `ferramentas-de-teste/` (`copiarProcesso`, `ic-e4-comum`, `sei-enviar-email`, others). Every such name gets the process number and is noted in a list inside the run folder; the cleaning erases only what is in the list, because real saved files also have numbers in the name. Leftovers already there are shown to the user first. Until then, never run the same test twice at the same time.
- R11 – Pauses (D2): an explicit list (file, exact text, new value), applied to the test copy after `montarPasta`. Never change `ajudas.esperar` itself nor a pause inside a counted loop: they are also time limits (SICAF 60 × 500 ms, Instrumento de Cobrança 360 × 250 ms). A text of the list no longer in the code stops the run with an error. A test asks for the real pauses before `abrirNavegador`; `PAUSAS_REAIS=1` runs everything with them.

## 5. What changes

- Sites and pages, data, extension screens: nothing.
- Likely files: `scripts/testar-navegador.js` (times, cleaning, order), `testes/navegador/ajudantes.js` (opening pages, test copy), `testes/navegador/relatorio.js`, the test files, `docs/testes.md`, `docs/comandos.md`.
- Reuse: `esperar`, `ate`, `esperarJanela`, `esperarEmQuadro` (`testes/navegador/ajudantes.js`), `esperarBotao`, `esperarJanelaComTexto` (`ajudantes-janelas.js`), `tarefas` and `somar` (`scripts/testar-navegador.js`), `montarPasta` (already used by `abrirNavegador`). No new wait helper before checking these.

## 6. Stages

- [ ] Stage 1 – Clean (R10). Test: unit tests of what is erased (ended process yes, running no, failure kept, file not in the list kept); a run stopped with Ctrl+C leaves nothing; one test failing on purpose leaves its files.
- [ ] Stage 2 – Measure. Time of each task saved in a file outside git, longest first in the queue; list of the 20 slowest tests with fixed waits (`setTimeout` too), loops and page opening; `--repetir=N` with passed, failed and skipped per test; the same group with 8, 10 and 12 at once, keeping the best. Write the expected gain of each stage in the measurements file. Test: unit tests of the order and one complete run.
- [ ] Stage 3 – Unstable tests: T664 "F5 com a criação em andamento" and the others found in stage 2. Find the cause and fix it, so that a later failure is not blamed on the wrong change. Test: R3.
- [ ] Stage 4 – Shared helpers and `abrirNavegador`: the fixed 300 ms becomes a sure sign that the settings were saved. Every test uses them. Test: R3 on a group of each site, then the complete run.
- [ ] Stage 5 – Pauses of the extension (R11). Keep the real ones in the tests that click × during a pause or check a time limit (T661, T664 "três leituras", T711, T89, T91, T93). Test: R3 and one complete run with `PAUSAS_REAIS=1`.
- [ ] Stage 6 – Opening saved pages: measure in the browser the requests per page, the scripts of the saved page, the frames, and `load` against `domcontentloaded`. Test: a group of each site by R3, then the complete run.
- [ ] Stage 7 – Fixed waits of 1 s or more that stage 2 shows as expensive (R1 to R7); shorter ones stay. At most 5 batches per conversation, as many conversations as needed; a table says file, changed, kept with the reason, and where to continue. Order: SEI lists and documents; SEI editor and sending; Contratos.gov.br and other sites; the rest (`sei-sicaf`, `sei-arvore`, `sei-certidoes`, `sei-varios`, `sei-geral`, `sei-baixar-*`, `govbr-*`, `ic-sites-folha`, `habilitacao`).
- [ ] Stage 8 – List of tests that check the same thing, shown to the user (D3); join the approved ones. Final numbers in `docs/testes.md`, with the rule "wait for a condition, not for a time" for new tests.
- Optional: only if a whole file still runs when the queue is empty, write in full the test names of the 6 files with names built at run time. The 17 files with `before` stay whole: separate tests would open more browsers.

Stop after any stage that reaches about 300 s; ask the user whether to do the rest.

## 7. Manual tests

One card at the end (Portuguese, `TESTES-PENDENTES.md`): the user runs `npm run testar-navegador` and sees the total time and no failure.
