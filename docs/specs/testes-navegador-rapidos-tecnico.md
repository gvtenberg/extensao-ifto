# Faster browser tests: technical details

**Sections**: Cleaning and failures · Tools · Pauses

Part of `testes-navegador-rapidos.md` (rules R3, R6, R10 and R11). Read only the section the stage names.

## Cleaning and failures

- **Run folder:** `/tmp/extensao-ifto-testes-<process of the command>`, set as `TMPDIR` for the tests: profiles, OCR folders, Playwright and Chromium files go there. Short on purpose: Chromium's socket path has a limit of about 107 characters. Check first that Playwright and Chromium follow it. A test started without the command puts its process number in the profile name.
- **Old folders and copies:** at the start, the command erases the run folders in `/tmp` and the `web-ext-artifacts/teste-navegador/extensao-<process>` of ended processes. In use = `/proc/<process>` exists, or a `/proc/*/cmdline` names the folder. In doubt, keep. Never by a general name in `/tmp`.
- **Interrupted (Ctrl+C or kill):** empty the queue, stop each child with its own children (`detached: true`, then the whole group), wait for them, then erase. `abrirNavegador` erases its folders also when opening fails, `fechar` also when closing fails.
- **Failures:** each failed test keeps its own folder, `web-ext-artifacts/falhas-navegador/<date-time>-<file>-<test>/`; a new one never replaces an old one. `r.fechar()` runs before the command knows the result, so it always writes to the run folder: HTML of every frame of each open page, text of the extension windows (they are in the shadow DOM, outside the HTML), all console lines of pages and background (today only the "Extensão IFTO" lines of pages). The command adds the whole output and moves the folder if the test failed; else erases it.
- **When a failure is erased:** the command never erases it, only lists the ones kept with their age. An agent erases one after the cause is fixed and the test passes R3. One pass proves nothing for an unstable test. Older than 7 days: ask the user.
- **Edited copies in `ferramentas-de-teste/`:** every write goes through one helper (`copiarProcesso`, `ic-e4-comum`, `sei-enviar-email`, `folha-material`, `folha-pendencias`, `ic-sites-folha`, `sei-listas-c3`; search the others) that puts the process number in the name and notes the absolute path in `web-ext-artifacts/copias-dos-testes/<process>.txt`, also without the command. The next run erases what the lists of ended processes name, and nothing else: real saved files also have numbers in the name.
- **Never erased:** `*-aberto.html` (`processoAberto`), shared by all tests.
- Leftovers already there (`ateste-e4-*`, `_email-sem-sicaf-*`, `*-e4-<process>`): show the list to the user and erase after a yes. Until the helper exists, never run the same test twice at the same time.

## Tools

- `--repetir=N`: runs the chosen tests N times, together, up to the number at once, and prints passed, failed and skipped per test. Free memory can lower that number: it is printed, and under 12 the run does not count as "under load".
- `QUEBRAR='file::exact text::new text'`: changes the test copy after `montarPasta` (which erases and copies again at every opening, so an edit by hand is lost). Text not found: error. Never committed.
- Times: `web-ext-artifacts/tempos-navegador.json`, seconds of each task and, inside it, of fixed waits (`setTimeout` too), loops and page opening. Without the file, today's order. Expected gain of a stage: seconds of that cause × share that can go ÷ number at once, marked as an estimate.

## Pauses

- List in one file of `testes/navegador/`: file, exact text, how many times it appears, new value, what the pause waits for. Applied with the function of `QUEBRAR`. Another number of occurrences is an error, and a test in `npm test` checks the list (`esperar(1500)` appears three times in `quadro-contratos.js`).
- Never change `ajudas.esperar` itself, nor a pause inside a counted loop: they are also time limits (SICAF 60 × 500 ms, Instrumento de Cobrança 360 × 250 ms).
- Never shorten a pause followed by a check that a message or error appeared or not (`sites/govbr/login.js`, `sites/sei/editor-preencher.js`).
- First candidates, to confirm in the code: `sites/sicaf/consulta.js` and `sites/sicaf/nivel1.js` (1 s between steps).
- Real pauses: `abrirNavegador({ pausasReais: true })` in one test, `PAUSAS_REAIS=1` in the whole run. Needed by every test that clicks ×, "Parar" or "Cancelar" during a pause or checks a time limit (T661, T664 "três leituras", T711, T89, T91, T93; search the others).
