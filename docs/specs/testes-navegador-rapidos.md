# Faster browser tests

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code, after `rodada/v0.66.2` is committed (it changes the same test files)
- **Requested on:** 25/12/2026 · **Deadline or priority:** normal
- **Planned version:** none (only `testes/`, `scripts/` and docs; the installed extension does not change)

## 1. Goal (what for)

A complete `npm run testar-navegador` takes 522 s (619 tests, 25/12/2026). Goal: about 300 s, with no check lost and no test less stable. The 300 s is an estimate; each stage measures again and the work stops when the goal is reached.

### What was measured (25/12/2026)

Two samples, 12 at once: 58 tasks (603 s added up) and 52 other tasks (767 s). A task is one test, or one file that runs whole. Another agent was running tests during the second sample (load 49), so its times are too high; use the shares, not the seconds.

| Where the time goes | Share | Source |
| --- | --- | --- |
| Loops that wait for the extension to answer | about 35% | 2nd sample |
| Opening saved pages (`goto`) | 22% to 25% | both |
| Fixed waits (`waitForTimeout` outside a loop) | about 17% | 2nd sample |
| Opening and closing the browser (0.8 s with the computer idle) | about 6% | both |
| The rest: reading, clicking, starting the process | about 15% to 20% | what is left |

- The 505 `waitForTimeout` calls written in the tests add up to 672 s, about 56 s of a run with 12 at once. Some are inside loops or shared helpers and run many times. Removing only the fixed waits would give about 435 s.
- 17 of the 117 files run whole, one test after the other, because they open one browser for all their tests (`before`). `sei-editor-5` took 88 s and `sei-documento-incluido` 74 s in the second sample.
- "T664 – F5 com a criação em andamento…" passed in 32 s alone with its group and failed after 72 s in the first sample. It is sensitive to load.
- 503 old extension copies (5 GB) are in `web-ext-artifacts/teste-navegador/`, left by interrupted runs.

## 2. Out of scope

- Any change to the extension code or to its real pauses.
- More than 12 tests at once (14 made tests fail, 23/12/2026).
- Removing or joining tests without the user's yes.
- `npm test`.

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
- R3 – A changed test must pass 5 times in a row alone and 3 times with 12 tests running at once. One failure: put the old wait back, note the test in the table of its stage and go on. Never raise a time limit to make it pass.
- R4 – Replace a wait with the condition the next line needs (window open, button there, request noted, console line).
- R5 – A wait before checking that something did **not** happen (window did not open, nothing was sent) keeps its time, unless the extension gives a sure sign that it has finished deciding. Without that sign, a shorter wait would pass without checking anything.
- R6 – After changing a test of type R5, break the extension on purpose in the test copy and see the test fail.
- R7 – The number of checks (`assert`) in a file does not go down, except in a join approved in D3.
- R8 – The complete run is done once at the end of each stage, with no other agent running tests.
- R9 – Work in a separate worktree and commit with explicit paths.

- R10 – A run leaves nothing behind. Folders to clean: `web-ext-artifacts/teste-navegador/extensao-<process>`, and in the system temporary folder `extensao-ifto-perfil-*`, `playwright-artifacts-*`, `org.chromium.Chromium.*` and the folders of the two OCR tests. Erase only what a test created and no running process uses. The Chromium and Playwright names can belong to other programs: point the temporary folder of the tests (`TMPDIR`) to one folder of the run and erase that folder, never by name in `/tmp`.

## 5. What changes

- Sites and pages, data, extension screens: nothing.
- Likely files: `scripts/testar-navegador.js` (times, cleaning, order), `testes/navegador/ajudantes.js` (opening pages, test copy), `testes/navegador/relatorio.js`, the test files, `docs/testes.md`, `docs/comandos.md`.
- Reuse: `esperar`, `ate`, `esperarJanela`, `esperarEmQuadro` (`testes/navegador/ajudantes.js`), `esperarBotao`, `esperarJanelaComTexto` (`ajudantes-janelas.js`), `tarefas` and `somar` (`scripts/testar-navegador.js`), `montarPasta` (already used by `abrirNavegador`). No new wait helper before checking these.

## 6. Stages

- [ ] Stage 1 – Measure and clean. An option of `testar-navegador` shows the 20 slowest tests and, for each, the time in fixed waits, loops and opening pages. Leftovers (R10) erased at the end, also with Ctrl+C or a failure, and old ones at the start: the folder name has the process number; erase only when that process no longer exists. Save the complete list as the starting point. Test: unit tests of the choice of folders (running process kept, ended one erased); one complete run.
- [ ] Stage 2 – Unstable tests first. Run T664 "F5 com a criação em andamento" and the slowest tests of stage 1 several times under load, find why they fail or take long and fix the cause. Without this, a failure in the next stages could be blamed on the wrong change. Test: R3.
- [ ] Stage 3 – Pauses of the extension shortened in the test copy (D2). List the pauses first and mark the tests that need the real time. Test: these tests keep the real time; the others pass by R3.
- [ ] Stage 4 – Files that run whole: split the slowest ones into independent tests, or into two files when opening the browser costs more. Start with `sei-editor-5` and `sei-documento-incluido`. Test: same number of tests and checks before and after.
- [ ] Stage 5 – Opening saved pages: find what makes `goto` slow (page rewritten at each opening, images, waiting for the full load) and fix it in `ajudantes.js`. Test: a group of each site by R3, then the complete run.
- [ ] Stage 6 – Fixed waits, SEI lists and documents (`sei-listas-*`, `sei-documento-*`), by R1 to R7. Table with file, waits changed and waits kept with the reason.
- [ ] Stage 7 – Fixed waits, SEI editor and sending (`sei-editor-*`, `sei-enviar-*`, `sei-envio-*`), same way.
- [ ] Stage 8 – Fixed waits, Contratos.gov.br and other sites (`contratos-*`, `sites-*`), same way.
- [ ] Stage 9 – List of tests that check the same thing, shown to the user (D3); join the approved ones. Final numbers in `docs/testes.md`, with the rule "wait for a condition, not for a time" for new tests.

Stop after any stage that reaches about 300 s; ask the user whether to do the rest.

## 7. Manual tests

One card at the end (Portuguese, `TESTES-PENDENTES.md`): the user runs `npm run testar-navegador` and sees the total time and no failure.
