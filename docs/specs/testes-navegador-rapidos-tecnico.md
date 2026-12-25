# Faster browser tests: technical details

**Sections**: Cleaning and failures · Tools · Pauses

Part of `testes-navegador-rapidos.md` (rules R3, R6, R10 and R11). Read only the section the stage names.

## Cleaning and failures

- **Run folder:** `/tmp/extensao-ifto-testes-<process of the command>`, set as `TMPDIR` for the tests: profiles, OCR folders, Playwright and Chromium files go there (checked on 25/12/2026: both follow it). Short on purpose: Chromium's socket path has a limit of about 107 characters. A test started without the command puts its process number in the profile name.
- **Old folders and copies:** at the start, the command erases the run folders in `/tmp` and the `web-ext-artifacts/teste-navegador/extensao-<process>` of ended processes. In use = `/proc/<process>` exists, or a `/proc/*/cmdline` names the folder. In doubt, keep. Never by a general name in `/tmp`.
- **Interrupted (Ctrl+C or kill):** empty the queue; keep the failures already known; send SIGKILL to the group of each child (`detached: true`, `process.kill(-pid, 'SIGKILL')`); wait for `close`, at most 5 s each; then erase the run folder, the extension copies of the ended processes and the files in their lists of edited copies (the lists come in stage 2). Not SIGTERM: it closes the browser and leaves the Node process running (seen in the review). Chromium is in another group, but closes when the test process dies. `abrirNavegador` erases its folders also when opening fails, `fechar` also when closing fails.
- **Failures:** one folder per failed task, `web-ext-artifacts/falhas-navegador/<date-time>-<file>[-<test>]/`; a new one never replaces an old one. `r.fechar()` runs before the command knows the result, so it always writes to the run folder, in `1/`, `2/`… in order: text of the extension windows (they are in the shadow DOM) and all console lines of pages and background (today only the "Extensão IFTO" lines of pages). At most 3 s for reading; past it, write what was read and close. The command adds the whole output and moves the folder if the task failed; else erases it. The HTML of the frames only if this proves too little to find a cause.
  - In a file that runs whole, the texts show the end of the file, not the moment of the failure; the output says which test failed.
  - The 6 files without `abrirNavegador` keep only the output. A test started without the command writes nothing: the result is on the screen.
- **When a failure is erased:** the command never erases it, only lists the ones kept with their age. An agent erases one after the cause is fixed and the test passes R3. One pass proves nothing for an unstable test. Older than 7 days: ask the user.
- **Edited copies in `ferramentas-de-teste/`:** every write goes through one helper that puts the process number in the name and notes the absolute path in `web-ext-artifacts/copias-dos-testes/<process>.txt`, also without the command. Note the path **before** creating the file and append to the list, never overwrite it (a process number can be reused). The next run erases what the lists of ended processes name, and nothing else: real saved files also have numbers in the name.
  - Where: `copiarProcesso`, `ic-e4-comum`, `sei-enviar-email`, `sei-envio-email`, `folha-material`, `folha-pendencias`, `ic-sites-folha`, `sei-listas-b3`, `sei-listas-c1`, `sei-listas-c3`, `sei-listas-g1`, `sites-f2`, `sites-f4`, `sei-sicaf`. Search `writeFileSync`, `copyFileSync`, `cpSync` and `mkdirSync` for others.
- **Never erased:** `*-aberto.html` (`processoAberto`), shared by all tests.
- Leftovers already there (`ateste-e4-*`, `_email-sem-sicaf-*`, `*-e4-<process>`): show the list to the user and erase after a yes. Until the helper exists, never run the same test twice at the same time.

## Tools

- `--repetir=N`: runs the chosen tests N times, together, up to the number at once, and prints passed, failed and skipped per test. Free memory can lower that number: it is printed, and under 12 the run does not count as "under load". Few tests per call (R2).
- `QUEBRAR='file::exact text::new text'`: `abrirNavegador` changes the test copy after `montarPasta` (which erases and copies again at every opening, so an edit by hand is lost) and after its wrappers (`liberarPermissoesOpcionais`, `encurtarLimiteDosSites`). Text not found, or a chosen task that never applied it: error. Never committed.
- Files without `abrirNavegador` (they load the scripts straight from the project): `chave-imagem`, `compras-titulo-vertical`, `ocr-nota`, `portal-nfe`, `portal-nfse`, `sei-editor-a6`.
- Times: each test process writes its times in the run folder; the command joins them in `web-ext-artifacts/tempos-navegador.json`. Without that file, today's order.
  - `waitForTimeout`, `setTimeout` of the helpers and `goto` are wrapped, noting file:line of the caller. The same line called again within 1 s after its last wait = loop; else = fixed wait. Check the result by hand in 5 tests.
  - Pauses of the extension: only in the test copy, `ajudas.esperar` also writes a console line with the milliseconds and the caller, without changing the time. Table: pause, times run, total seconds, tests.
  - Expected gain of a stage: seconds of that cause × share that can go ÷ number at once, marked as an estimate.

## Pauses

- List in one file of `testes/navegador/`: file, exact text, how many times it appears, new value, what the pause waits for. Applied with the function of `QUEBRAR`. Another number of occurrences is an error, and a test in `npm test` checks the list (`esperar(1500)` appears three times in `quadro-contratos.js`).
- Never change the time of `ajudas.esperar` itself, nor a pause inside a counted loop: they are also time limits (SICAF 60 × 500 ms, Instrumento de Cobrança 360 × 250 ms).
- Never shorten a pause followed by a check that a message or error appeared or not (`sites/govbr/login.js`, `sites/sei/editor-preencher.js`).
- Candidates: the pauses with most seconds in the table of stage 3 that pass the rules above. The SICAF ones are used by few tests (5 files).
- Real pauses: `abrirNavegador({ pausasReais: true })` in one test, `PAUSAS_REAIS=1` in the whole run. Needed by every test that clicks ×, "Parar" or "Cancelar" during a pause or checks a time limit (T661, T664 "três leituras", T711, T89, T91, T93; search the others).
