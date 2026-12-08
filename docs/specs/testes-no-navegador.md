# Browser tests (testes-no-navegador)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (the tests that wait for saved files are tracked in `docs/testes-automaticos-pendencias.md` and the spec `testes-fracos-corrigir`); move to `feitas/` after the user runs the command
- **Requested on:** 05/12/2026 · **Deadline or priority:** after the current round (user suspects new bugs slip in)
- **Planned version:** none (only `testes/`, `scripts/`, `package*.json` and docs: no version, see `AGENTS.md` "Version and git")

## 1. Goal (what for)

Catch broken features before the user tests by hand: one command opens the saved pages of `ferramentas-de-teste/` in a hidden Chromium with the extension, as if they were the real sites, and checks the extension buttons and windows. Every manual test (GitHub cards open and closed + `TESTES-PENDENTES.md`) runs automatically every time, except the few that truly need the real world. Saves tokens: Claude reads only the pass/fail lines.

## 2. Out of scope

- Only tests that truly cannot be automated stay manual, listed with the reason (user, 05/12/2026: as many cards as possible become automated): typing a password / choosing the certificate on a real login screen, Mozilla signing, installing or updating from GitHub, what the real SEI does after a save. Pages behind a login are tested from saved copies, so login is not a reason to skip.
- Firefox: Playwright does not load extensions in Firefox; only Chromium. Firefox-only behaviour stays manual.
- GitHub Actions: the saved pages never go into git, so the tests run only on the owner's computer.
- Writing anything on GitHub cards (no comments, labels or closing).

## 3. Decisions to confirm

None open. Answered on 05/12/2026:

- [x] D1 – Tests that cannot be automated? → listed as "manual only" with the reason; they stay as cards.
- [x] D2 – When the extension would save on SEI? → the test catches the request before it leaves (`page.route`), checks what would be sent and answers "saved" itself. Nothing reaches the internet.
- [x] D3 – Login data? → not needed: no feature reads the Google Spreadsheet today (checked in the code, 05/12/2026). Pages behind a login (SEI, Contratos.gov.br, SICAF…) are tested from saved copies.
- [x] D4 – Cards when an automated test passes? → nothing on GitHub; a docs list maps card → automated test; the user closes cards.
- [x] D5 – How to run? → own command `npm run testar-navegador`, run at every stage next to `npm test` (which stays fast). Browser hidden.
- [x] D6 – Order? → SEI first, then Contratos.gov.br/IC, SICAF, Simples Nacional, Compras, AGU.
- [x] D7 – Saved page missing? → test marked "falta página" and skipped; the stage ends listing the pages to save (site, click path, file name).

## 4. Decided rules

- Automated tests ONLY for features that exist in the extension's code today (user, 05/12/2026). A card or idea about something not yet coded gets no automated test; the inventory marks it "não programado".
- Every new test that touches the SEI goes through the automated browser tests first, when possible; the GitHub cards are for checking in the real world (user, 05/12/2026). So: new feature = automated browser test + manual card.
- No request ever leaves the browser: every site address is served from `ferramentas-de-teste/` or blocked; blocked addresses are printed.
- Output: one line per test (passed / failed + reason / skipped + reason) and a total; console lines `Extensão IFTO: …` of a failed test are printed with it.
- A test names the card/T number it covers.
- Never "Passou" on a card because of an automated test.

## 5. What changes

- Sites and pages: none in the extension; tests imitate `sei.ifto.edu.br` and the other sites with the saved pages.
- Data read or written: nothing real; writes are caught.
- Extension screens: none.
- Likely files: `package.json` (Playwright devDependency + script), `testes/navegador/*.navegador.js` (suffix not `.test.js`, so `npm test` does not pick them), `testes/navegador/ajudantes.js` (open Chromium with the extension, serve saved pages, catch writes), reuse `scripts/empacotar-chrome.js` for the Chrome manifest, `docs/testes-automaticos.md` (card → test map), `docs/testes.md`, `docs/comandos.md`, `AGENTS.md` (Tests/Commands lines).

## 6. Stages

- [x] Stage 1 – Base: install Playwright + Chromium (devDependency), `npm run testar-navegador`, helpers (extension loaded, `page.route` serving saved files for `sei.ifto.edu.br/...`, everything else blocked, writes caught and recorded), short output, skip when `ferramentas-de-teste/` is missing. One first test: the extension's buttons appear on a saved SEI process page. Test: the command passes, and fails when the button code is broken on purpose.
- [x] Stage 2 – Inventory: script reads `TESTES-PENDENTES.md` and the GitHub cards (read only, `gh`) and writes `docs/testes-automaticos.md`: each test → automatable (subject, saved page) / missing page / not coded yet (no test) / manual only (why: only what truly cannot be automated). Ends with the list of pages for the user to save. Stages 3+ are refined from this list.
- [x] Stage 3 – SEI tree and process (base-e-sei, include buttons, drag onto tree, external document). 05/12/2026.
- [x] Stages 4–7 (07/12/2026: 448 of 538 tests automated; the rest are manual by reason, not coded, or wait for saved files: `testes-automaticos-pendencias.md`) – editor, lists and windows, Contratos.gov.br/IC, other sites. 05/12/2026: most written by parallel agents (about 290 manual tests now automated); left: tests waiting for pages (`testes-automaticos.md`, "Still to save") and some not reached (`node scripts/inventario-testes.js lista a automatizar`).
- [x] Stage 8 (07/12/2026: `AGENTS.md` "Tests", `docs/testes.md`, `docs/fluxo-de-trabalho.md`, `/etapa`) – Rule in the flow: `docs/testes.md`, `docs/fluxo-de-trabalho.md`, `AGENTS.md` (new SEI feature = browser test first; `/etapa` runs `npm run testar-navegador`); move rules to `docs/regras/`.

Stages 3–7 may split if the inventory shows too many tests for one conversation.

## 7. Manual tests

One card at the end (Portuguese, `TESTES-PENDENTES.md`): the user runs `npm run testar-navegador` and sees the totals. Nothing else is manual: the goal is fewer manual checks.
