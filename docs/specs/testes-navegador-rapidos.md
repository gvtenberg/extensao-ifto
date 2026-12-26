# Faster browser tests

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 1 to 8 and the new tests of stage 9 coded on 26/12/2026; where to continue: end of the measurements file. Reviewed three times on 25/12/2026, then adjusted the same day to v0.66.5 (new tests) and reviewed twice more. Commits go on the current round branch, without waiting for the merge. `feitas/consultas-em-paralelo.md`, which had to come first (user, 25/12/2026; R12), is coded
- **Requested on:** 25/12/2026 · **Deadline or priority:** normal
- **Planned version:** none, in every stage: `manifest.json` does not change, no line in `historico.md`, commits `test: …` or `chore: …`, with the prefix `vX.Y.Z: ` of the `manifest.json` of that moment while it is ahead of `master` (the hook asks for it) (only `testes/`, `scripts/` and docs change)

## 1. Goal (what for)

A complete `npm run testar-navegador` takes 522 s (619 tests, 25/12/2026). Goal: about 300 s, with no check lost and no test less stable. 300 s needs 42% less work, and fixed waits are at most 17%: it is not certain. Stage 3 writes the expected gain of each stage; if the sum does not reach 42%, tell the user the realistic number before stage 4. 222 s must go. Fixed waits, page opening and browser opening are about 250 s together, and only part of that can go: the goal also depends on the loops (37%).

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
- R3 – Before changing: `--repetir=12` of the unchanged test. Already fails: it goes to the list of stage 5 and is not changed now. After changing: `--repetir=24` and 2 runs alone (`TESTES_PARALELOS=1`), with no failure. One failure: put the old wait back, note it in the table and go on. Never raise a time limit to make it pass.
- R4 – Replace a wait with the condition the next line needs (window open, button there, request noted, console line), and assert that it was met: `esperar`, `esperarEmQuadro` and `esperarJanela` do not fail when the time runs out.
- R5 – A wait before checking that something did **not** happen (window did not open, nothing was sent) keeps its time, unless the extension gives a sure sign that it has finished deciding. Without that sign, a shorter wait would pass without checking anything.
- R6 – After changing a test of type R5, break the extension on purpose with `QUEBRAR` (technical file) and see the test fail. Never edit the extension files for this. In the 6 files that do not use `abrirNavegador` (technical file, "Tools") this is not possible: keep their waits, except the DANFSe one (technical file, "New tests").
- R7 – The number of checks (`assert`) and of tests that passed does not go down, except in a join approved in D3. **A skipped test does not count as passed**: the numbers of passed and skipped are the same before and after each batch.
- R8 – One complete run at the end of each stage that changes how tests run (stages 3 to 9), three at stage 7 and at the end of the work, with no one else running tests (`pgrep -af testar-navegador` shows nothing). Stages 1 and 2: only the tests of the stage and a few files.
- R9 – Commit on the round branch, in the open folder. Only if a worktree is needed: own branch, created again from the round branch at each stage. In a worktree, link `node_modules` and `ferramentas-de-teste` first: without the saved pages the tests skip and the run looks green. Commit with explicit paths, never `git add -A` (the links appear in `git status`). Before deleting a worktree, run the cleaning of the command in it once: its lists of copies are lost with it.
- R10 – A run leaves nothing useless behind, and what still helps to find the cause of a failure is never erased: technical file, "Cleaning and failures".
- R11 – Pauses of the extension (D2) are shortened only by an explicit list: technical file, "Pauses".
- R12 – Before each stage: `git status` clean and no other spec being coded. While a stage of this spec runs, no other chat codes or runs tests in the folder. New tests that entered since the last stage follow the rules of this spec.

## 5. What changes

- Sites and pages, data, extension screens: nothing.
- Likely files: `scripts/testar-navegador.js` (times, cleaning, order), `testes/navegador/ajudantes.js` (opening pages, test copy), `testes/navegador/relatorio.js`, the test files, `docs/testes.md`, `docs/comandos.md`.
- Reuse: `esperar`, `ate`, `esperarJanela`, `esperarEmQuadro` (`testes/navegador/ajudantes.js`), `esperarBotao`, `esperarJanelaComTexto` (`ajudantes-janelas.js`), `tarefas` and `somar` (`scripts/testar-navegador.js`), `montarPasta` (already used by `abrirNavegador`), `encurtarLimiteDosSites` (becomes a use of the shared text change, stage 4). No new wait helper before checking these.

## 6. Stages

Each stage reads this file and only the section it names of the technical file, `testes-navegador-rapidos-tecnico.md`.

- [x] Stage 1 – Run folder, old copies and interruption ("Cleaning and failures": Run folder, Old folders, Interrupted). Test: unit tests of what is erased (ended process yes, running no); a run stopped with Ctrl+C, and one with the terminal closed, leaves no process and no folder.
- [x] Stage 2 – Unique names ("Cleaning and failures": Edited copies), then `--repetir` ("Tools"). In this order: repeating a test that writes a file with a fixed name makes it fail. Test: each file of the list with `--repetir=2`; no new file is left in `ferramentas-de-teste/`.
- [x] Stage 3 – Measure ("Tools": Console, Times), longest task first in the queue. First count again files, tasks, tests and waits, as in the measurements file. In the measurements file: the 20 slowest tests, the unstable ones, the pauses table and the expected gain of each stage. **Tell the user the realistic number.** Test: unit tests of the order and of the sum; one complete run.
- [x] Stage 4 – Failures kept ("Cleaning and failures": Failures) and `QUEBRAR` with the shared text change ("Tools"). Test: T930 and T931 still pass with `encurtarLimiteDosSites` on it; a test failing on purpose leaves its folder; a passing one leaves nothing; `QUEBRAR` in a file that cannot use it is an error.
- [x] Stage 5 (did not fail in 48 repetitions: nothing changed) – Unstable tests: T664 "F5 com a criação em andamento" and the list of stage 3. Find the cause and fix it. Test: `--repetir=24` without failure.
- [x] Stage 6 – `abrirNavegador`: the fixed 300 ms becomes a sure sign, `documentosCnpj` present in the settings (last write on install, `fundo/fundo.js`). Expected gain about 13 s. Test: one complete run.
- [x] Stage 7 – Pauses of the extension ("Pauses"), chosen from the table of stage 3. Under 10 s of gain in the whole run: skip the stage and tell the user. Test: three complete runs and one with `PAUSAS_REAIS=1`.
- [x] Stage 8 (measured; nothing changed) – Opening saved pages: measure in the browser the requests per page, the scripts of the saved page, the frames, and `load` against `domcontentloaded`. Write the numbers and propose; change nothing that gains less than 20 s of the run. Test: R3 on a group of each site.
- [ ] Stage 9 – Always: the tests of "New tests" (technical file). Then the fixed waits, only if stages 6 to 8 did not reach the goal: the 20 tests with most seconds of fixed waits in the table of stage 3 (R1 to R7). At most 5 batches per conversation. Table in the measurements file: file, changed, kept with the reason, where to continue. All of them would cost about 5 hours of runs (estimate) for at most 49 s.
- [ ] Stage 10 – List of tests that check the same thing, shown to the user (D3); join the approved ones. Final numbers in `docs/testes.md`, with the rule "wait for a condition, not for a time" for new tests.

Stop after any stage that reaches about 300 s; ask the user whether to do the rest ("New tests", in stage 9, is done anyway).

## 7. Manual tests

One card at the end (Portuguese, `TESTES-PENDENTES.md`): the user runs `npm run testar-navegador` and sees the total time and no failure.
