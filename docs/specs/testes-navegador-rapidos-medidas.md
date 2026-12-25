# Faster browser tests: measurements

**Sections**: What was measured · Counted again with v0.66.2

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

The two new waits of 17 s (T934) check a time limit and stay (R5).
