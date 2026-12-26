# Faster browser tests: measurements

**Sections**: What was measured · Counted again with v0.66.2 · Counted again with v0.66.5 · Complete measurement (stage 3) · Unstable tests (stage 5) · Pauses (stage 7) · Opening pages (stage 8) · Fixed waits and form filling (stage 9) · Where to continue (stages 9 and 10)

Part of `testes-navegador-rapidos.md`. Stage 3 adds the complete measurement and the expected gain of each stage here.

## What was measured (25/12/2026)

Two samples, 12 at once: 58 tasks (603 s added up) and 52 other tasks (767 s). A task is one test, or one file that runs whole. Another agent was running tests during the second sample (load 49), so its times are too high; use the shares, not the seconds.

| Where the time goes | Share | Source |
| --- | --- | --- |
| Loops that wait for the extension to answer | about 37% | 2nd sample |
| Opening saved pages (`goto`) | 22% to 25% | both |
| Fixed waits (`waitForTimeout` outside a loop) | about 17% | 2nd sample |
| Opening and closing the browser (0.8 s with the computer idle) | about 6% | both |
| The rest: reading, clicking, starting the process | about 15% to 20% | what is left |

- The 505 `waitForTimeout` calls written in the tests add up to 672 s, about 56 s of a run with 12 at once. Some are inside loops or shared helpers and run many times. Removing only the fixed waits would give 435 s at best: with fewer idle waits, more browsers use the processors at once and the rest may get slower.
- 23 of the 117 files run whole: 17 open one browser for all their tests (`before`) and 6 have a test name built at run time (`contratos-ic-nota-site`, `govbr-serproid`, `sei-documento-incluido`, `sei-editor-3`, `sei-enviar-email`, `sei-listas-g1`). They start first, so they do not hold the end. `sei-editor-5` took 88 s and `sei-documento-incluido` 74 s in the second sample.
- "T664 – F5 com a criação em andamento…" passed in 32 s alone with its group and failed after 72 s in the first sample. It is sensitive to load.
- Not measured: waits with `setTimeout` in the tests, among them a fixed 300 ms at every browser opening (about 13 s of a run).
- Rewriting a saved page is not what makes opening slow (median 2 ms, measured by the review).
- 507 old extension copies (5 GB) were in `web-ext-artifacts/teste-navegador/`; erased on 25/12/2026. Empty profile folders also stay in `/tmp`, cause not known yet.

## Counted again with v0.66.2 (25/12/2026)

| Item | Before | With v0.66.2 |
| --- | --- | --- |
| Files that run whole | 23 of 117 | 24 of 117 (`site-da-nota` joined, name built at run time) |
| `waitForTimeout` in the tests | 505, 672 s | 507, 689 s |
| Tasks in the queue | not counted | 467 |

The two new waits of 17 s (T934) check a time limit: they can only be shortened together with the limit (technical file, "New tests").

## Counted again with v0.66.5 (25/12/2026)

117 files, 24 run whole, 468 tasks, 508 `waitForTimeout` (506 with a number: 690 s). Two waits use a variable and are not in the sum: `portal-nfse` and `govbr-serproid`.

New tests, six files at the same time, all passed. The total of the run was not measured again.

| Test | Time of the test |
| --- | --- |
| T934, tab and embedded | 20 s and 19 s (`site-da-nota` whole: 60 s) |
| NFS-e, DANFSe that does not arrive | 22 s |
| T932 | 19 s |
| T930 | 11 s |
| T931 | 6 s |
| T946 | 5 s |

Process open longer than its test, because of a timer left by the fake site: T932 43 s, T930 28 s, T931 23 s.

Repeated tests: the text of the 609 `test(` blocks was compared in pairs. None is equal; 4 pairs share 60% or more (T246 list and tree; T750 and T754; the form of `portal-nfe` and `portal-nfse`; T500 and T721) and each checks another screen or case. This does not find tests that check the same thing with other words: stage 10.

## Complete measurement (stage 3)

25/12/2026, before any change that makes the run faster. 119 files, 24 run whole, 471 tasks, 510 `waitForTimeout` (508 with a number: 693 s), 3318 lines with `assert`. Two complete runs: 516 s and 517 s, 632 passed, 0 failed, 1 skipped. The tasks add up to 6050 s; divided by 12 it is 504 s, so the queue has almost no idle place. Tables at any time: `node scripts/tempos-dos-testes.js [lines]`.

| Where the time goes | Seconds added up | Share |
| --- | --- | --- |
| Loops that wait for the extension | 2381 | 39% |
| Opening pages (`goto`) | 1379 | 23% |
| Fixed waits | 1143 | 19% |
| Opening the browser (607 times) | 1054 | 17% |
| Closing the browser | 129 | 2% |

The rows with `setTimeout` (475 s) overlap the others: most are answers of the fake sites and the 300 ms of each opening.

Slowest tasks: `sei-listas-g1` 143 s, `contratos-ic-nota-site` 130 s, `sei-editor-3` 98 s, `sei-editor-1` 95 s, `sei-editor-2c` 94 s, `govbr-serproid` 94 s, `sei-editor-5` 83 s, T515 80 s, `sei-editor-4` 72 s, `site-da-nota` 71 s, T711 69 s, T634 63 s, `sei-documento-incluido` 60 s, T678 58 s, T680 54 s, T635 51 s, `sei-editor-2a` 48 s, T682 47 s, `sei-enviar-email` 47 s, T932 46 s.

Unstable tests: none failed in these two runs. T664 "F5" stays on the list of stage 5 (it failed once before).

Pauses of the extension (only those that end by time, without the time limits of loops):

| Pause | Times | Seconds | Tasks |
| --- | --- | --- | --- |
| 3000 ms `instrumento-cobranca-preencher.js:161` | 72 | 216 | 32 |
| 800 ms `editor-espacamento.js:112` | 187 | 150 | 21 |
| 5000 ms `salvamento-automatico.js:385` | 19 | 95 | 5 |
| 1500 ms `quadro-contratos.js:87`, `:74`, `:85` | 103 | 154 | 32 |
| 3000 ms `govbr/login.js:23` | 17 | 51 | 1 |
| 1500 ms `salvamento-automatico.js:163` | 25 | 38 | 4 |
| 1000 ms `sei-pedidos.js:357` | 26 | 26 | 17 |

Expected gain of each stage (estimate, seconds of the run):

| Stage | Gain |
| --- | --- |
| 6, sure sign at the opening | 10 |
| 7, pauses | 25 to 35 |
| 8, opening pages | 0 to 60 |
| 9, new tests | 10 |
| 9, fixed waits of 20 tests | 20 to 35 |

Sum: 65 to 150 s. The realistic number is **about 370 to 450 s**, not 300 s.

## Unstable tests (stage 5)

T664 "F5 com a criação em andamento": 24 repetitions, 12 at once, and 24 more with the run limited to 4 of the 12 processors (`taskset -c 0-3`). All 48 passed. The old failure was in a sample taken while another agent ran tests (load 49). The cause was not found and the test was not changed; the next failure keeps its windows and console in `web-ext-artifacts/falhas-navegador/`. No other test failed in the runs of stage 3.

## Pauses (stage 7)

First list (26/12/2026): Contratos.gov.br, SICAF, SEI editor and new tree of SEI. One complete run: 479 s and 9 failures, all in the editor (T115, T119, T151, T181, T228, T247, T479, T654) and in the tree (T473). The shorter pauses change the order of the steps of the extension in the editor (spacing, numbering, automatic saving). By R3 those went back to the real time, together with the two of the automatic saving, that must come after them. Kept: `instrumento-cobranca-preencher.js` 3000 to 300 ms, `quadro-contratos.js` 1500 to 300 ms, `sicaf/consulta.js` 1000 to 200 ms. They add up to about 390 s of waiting in a run, so about 28 s of the run (estimate).

## Opening pages (stage 8)

Process page `SEI - 23236.023830_2025-11.html`, 26/12/2026. Alone it opens in about 450 ms (`domcontentloaded` at 60 to 130 ms); with 12 at once, in 3.4 to 3.7 s. Each opening makes about 300 requests in 5 frames: 55 styles, 77 scripts, 160 images. The other three process pages tried are alike.

| Tried, 12 at once | Time to open |
| --- | --- |
| As it is | 3.5 to 3.7 s |
| Without images | 2.8 to 3.3 s |
| Without styles | 3.4 s |
| Scripts written inside the page instead of requested | 3.5 to 3.6 s |
| Chromium options: shared memory, one renderer, one raster thread, no GPU process | 3.6 to 3.8 s |
| Same page **without the extension** | **0.9 s** |

The requests and the test helpers are not the cause: the extension itself takes about 2.5 of the 3.5 s (its scripts in each frame). Changing it is out of this spec. Waiting for `domcontentloaded` only moves the wait to the next line. Without images the gain is at most 24 s of the run, but the size of what is on the screen changes, and tests measure it. Nothing was changed.

## Fixed waits and form filling (stage 9)

26/12/2026. The sign noted before (second console line "vigiando o quadro ifrVisualizacao") was wrong: with 12 at once it appeared in 1 of 12 openings. The right one, equal in 13 of 13: SEI loads the right side twice and ends in `arvore_processar_html`, about 50 ms before the `load` with 12 at once and up to 300 ms after it when the computer is idle. Helper: `abrirSeiPronto` (`testes/navegador/ajudantes.js`); it fails when the page does not get there.

| Where | Before | Now |
| --- | --- | --- |
| `contratos-ic-e2`, `ic-e4-comum`, `sei-arvore`, `sei-listas-2-comum`, `sei-documento-externo` (dragged files) | 2 to 3 s | `abrirSeiPronto` |
| `sei-duplicar-varios`, `sei-certidoes`, `sei-varios`, `sei-baixar-varios`, `sei-paginas-novas` (duplicate), `sites-f7` | 2 to 2.5 s | `abrirSeiPronto` |
| `sei-baixar-html`, `sei-listas-c3` | 2 to 2.5 s | kept: these pages end in another state |
| `sei-processo`, `sei-geral` (buttons that must not appear) | 3 to 4 s | kept (R5) |
| Second question before the form (`abrirCadastro`) | about 2 s each time | ends when the form opens or the question appears |

**Form of the Instrumento de Cobrança:** each filling took about 10 s; 6 s were the extension looking again for an option that is not in the list, and 1.5 s a loose pause. Stage 3 did not see them: it measured only `ajudas.esperar`, and the form uses `esperarOuParar` (`sites/contratos/ic-campos.js`). Both are in the list of `pausas.js` now.

**Unstable tests found and fixed:**

| Test | Cause | Fix |
| --- | --- | --- |
| T933, notice on the site page | the button closes its own tab before Playwright confirms the click | the error is accepted only if the tab is closed |
| T933, site that does not open; T394, T335, T384, T442 | the click on "Seguir sem conferir", "Pular" or "×" came before the extension knew the new tab, and it ignores that click | the test waits for the request of the site (`contratosPedido`) |
| T414 | the box was read before its content existed | reads only when it is ready |
| T804 | the new tab stayed blank for more than 15 s; probable cause: Playwright missed its first address (not proved) | every tab starts blank (`abasNascemEmBranco`, now in all tests) |

## Where to continue (stages 9 and 10)

- New tests: done. T930, T931, T932 and `portal-nfse` passed 24 repetitions; `site-da-nota` passed 12, the 24 are missing. T934 and the DANFSe one failed when the extension was broken on purpose, as they must.
- **Unstable test found (first thing to do):** `site-da-nota` with `--repetir=24`, stopped before the end (26/12/2026), failed at least twice on `Seguir sem conferir` (T933, notice on the page of the site): the click ends with "Target page, context or browser has been closed". Cause not checked. The two failures are in `web-ext-artifacts/falhas-navegador/` (`2026-12-26-003220` and `-003222`): do not erase before finding it.
- Fixed waits, nothing changed yet. Five groups chosen, all of them a wait after opening a process: `ic-e4-comum.js:192`, `contratos-ic-e2:49`, `sei-arvore:28`, `sei-listas-2-comum.js:95`, `sei-documento-externo:132`. Sign to wait for: the second console line "vigiando o quadro ifrVisualizacao" of that page (SEI changes the right frame once after opening). Expected gain: 5 to 8 s of the run. R3 before and after.
- Tests that look alike (stage 10), waiting for the user: T217 and T470 (same page, same three checks: T217 can go); T481 and the first half of T296 (another document); T480 and T143 (another document); T64 and T478 (another unit). Joining all of them gains about 3 s of the run.
- After that: three complete runs and one with `PAUSAS_REAIS=1` (none was made with the final list of pauses of stage 7), final numbers, manual card, spec to `feitas/`.
- The final reply must bring (user, 26/12/2026): the gains of this spec; other improvements worth making in the project (first one: the scripts of the extension take about 2.5 of the 3.5 s a process page needs with 12 at once); and which test rules are worth saving for `sistema-orcamento-ifto` or any other system.
