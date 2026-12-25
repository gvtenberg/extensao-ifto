# Faster browser tests

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code. Reviewed twice on 25/12/2026; the findings are in this text. Start when the user says that `rodada/v0.66.2` is over (it changes the same test files): bring it into the work branch and count tests, time and `waitForTimeout` again
- **Requested on:** 25/12/2026 · **Deadline or priority:** normal
- **Planned version:** none (only `testes/`, `scripts/` and docs; the installed extension does not change)

## 1. Goal (what for)

A complete `npm run testar-navegador` takes 522 s (619 tests, 25/12/2026). Goal: about 300 s, with no check lost and no test less stable. 300 s needs 42% less work, and fixed waits are at most 17%: it is not certain. Stage 3 writes the expected gain of each stage; if the sum does not reach 42%, tell the user the realistic number before stage 4.

Measurements of 25/12/2026: `testes-navegador-rapidos-medidas.md`. In short: loops that wait for the extension 37%, opening saved pages 22% to 25%, fixed waits 17%, opening the browser 6%.

## 2. Out of scope

- Any change to the extension code or to its real pauses.
- More than 12 tests at once (14 made tests fail, 23/12/2026).
- Removing or joining tests without the user's yes.
- Making `npm test` faster.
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
- R2 – Batches of at most 5 tests, from one file. Run only those tests, then go to the next batch. One commit per file. In a file that runs whole the batch is the file, chosen by its name: the test number does not select inside it.
- R3 – Before changing: 5 runs alone (`TESTES_PARALELOS=1`) and 10 under load (`--repetir=10`, stage 2) of the unchanged test. Already fails: it goes to the list of stage 4 and is not changed now. After changing: the same runs, with no failure. One failure: put the old wait back, note it in the table and go on. Never raise a time limit to make it pass.
- R4 – Replace a wait with the condition the next line needs (window open, button there, request noted, console line), and assert that it was met: `esperar`, `esperarEmQuadro` and `esperarJanela` do not fail when the time runs out.
- R5 – A wait before checking that something did **not** happen (window did not open, nothing was sent) keeps its time, unless the extension gives a sure sign that it has finished deciding. Without that sign, a shorter wait would pass without checking anything.
- R6 – After changing a test of type R5, break the extension on purpose with `QUEBRAR` (technical file) and see the test fail. Never edit the extension files for this.
- R7 – The number of checks (`assert`) and of tests that passed does not go down, except in a join approved in D3. **A skipped test does not count as passed**: the numbers of passed and skipped are the same before and after each batch.
- R8 – The complete run is done once at the end of each stage, with no one else running tests (`pgrep -af testar-navegador` shows nothing).
- R9 – Own branch, in the open folder when no other agent uses it. In a worktree, link `node_modules` and `ferramentas-de-teste` first: without the saved pages the tests skip and the run looks green. Commit with explicit paths, never `git add -A` (the links appear in `git status`).
- R10 – A run leaves nothing useless behind, and what still helps to find the cause of a failure is never erased: technical file, "Cleaning and failures".
- R11 – Pauses of the extension (D2) are shortened only by an explicit list: technical file, "Pauses".

## 5. What changes

- Sites and pages, data, extension screens: nothing.
- Likely files: `scripts/testar-navegador.js` (times, cleaning, order), `testes/navegador/ajudantes.js` (opening pages, test copy), `testes/navegador/relatorio.js`, the test files, `docs/testes.md`, `docs/comandos.md`.
- Reuse: `esperar`, `ate`, `esperarJanela`, `esperarEmQuadro` (`testes/navegador/ajudantes.js`), `esperarBotao`, `esperarJanelaComTexto` (`ajudantes-janelas.js`), `tarefas` and `somar` (`scripts/testar-navegador.js`), `montarPasta` (already used by `abrirNavegador`). No new wait helper before checking these.

## 6. Stages

Each stage reads this file and only the section it names of the technical file, `testes-navegador-rapidos-tecnico.md`.

- [ ] Stage 1 – Run folder and old copies ("Cleaning and failures": Run folder, Interrupted). Test: unit tests of what is erased (ended process yes, running no); a run stopped with Ctrl+C leaves no process and no folder.
- [ ] Stage 2 – Failures kept and tools ("Cleaning and failures": Failures; "Tools": `--repetir`, `QUEBRAR`). Test: a test failing on purpose leaves its folder; a passing one leaves nothing; `--repetir` prints passed, failed and skipped per test.
- [ ] Stage 3 – Copies in `ferramentas-de-teste/` ("Cleaning and failures": Edited copies), then measure ("Tools": times). Longest task first in the queue. In the measurements file: the 20 slowest tests, the unstable ones and the expected gain of each stage. Test: unit tests of the list and of the order; one complete run leaves no new file.
- [ ] Stage 4 – Unstable tests: T664 "F5 com a criação em andamento" and the list of stage 3. Find the cause and fix it. Test: 20 runs under load without failure.
- [ ] Stage 5 – Only `abrirNavegador` (the fixed 300 ms becomes a sure sign: the settings written on install, `documentosCnpj` in `fundo/fundo.js`; check that it is the last write) and the interval between two checks of `esperar`, `ate`, `esperarEmQuadro`, `esperarJanela` and `esperarBotao`, keeping the same total time. Test: three complete runs.
- [ ] Stage 6 – Pauses of the extension ("Pauses"). The part expected to reduce the loops (37%). Test: three complete runs and one with `PAUSAS_REAIS=1`.
- [ ] Stage 7 – Opening saved pages: measure in the browser the requests per page, the scripts of the saved page, the frames, and `load` against `domcontentloaded`. Write the numbers and propose; change nothing that gains less than 20 s of the run. Test: three complete runs.
- [ ] Stage 8 – Fixed waits of 1 s or more that stage 3 shows as expensive (R1 to R7); shorter ones stay. At most 5 batches per conversation, as many conversations as needed. Table in the measurements file: file, changed, kept with the reason, where to continue. Order: SEI lists and documents; SEI editor and sending; Contratos.gov.br and other sites; the rest.
- [ ] Stage 9 – List of tests that check the same thing, shown to the user (D3); join the approved ones. Final numbers in `docs/testes.md`, with the rule "wait for a condition, not for a time" for new tests.

Stop after any stage that reaches about 300 s; ask the user whether to do the rest.

## 7. Manual tests

One card at the end (Portuguese, `TESTES-PENDENTES.md`): the user runs `npm run testar-navegador` and sees the total time and no failure.
