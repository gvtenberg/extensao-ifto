# Faster browser tests: technical details

**Sections**: Cleaning and failures · Tools · Pauses · New tests

Part of `testes-navegador-rapidos.md` (rules R3, R6, R10 and R11, stage 9). Read only the section the stage names.

## Cleaning and failures

- **Run folder:** `/tmp/extensao-ifto-testes-<process of the command>`, set as `TMPDIR` for the tests: profiles, OCR folders, Playwright and Chromium files go there (checked on 25/12/2026: both follow it). Short on purpose: Chromium's socket path has a limit of about 107 characters. A test started without the command puts its process number in the profile name.
- **Old folders and copies:** at the start, the command erases the run folders in `/tmp` and the `web-ext-artifacts/teste-navegador/extensao-<process>` of ended processes. In use = `/proc/<process>` exists, or a `/proc/*/cmdline` names the folder. In doubt, keep. Never by a general name in `/tmp`.
- **Interrupted (Ctrl+C or kill):** empty the queue; keep the failures already known; send SIGKILL to the group of each child (`detached: true`, `process.kill(-pid, 'SIGKILL')`); wait for `close`, at most 5 s each; then erase the run folder, the extension copies of the ended processes and the files in their lists of edited copies (the lists come in stage 2). Not SIGTERM: it closes the browser and leaves the Node process running (seen in the review). Chromium is in another group, but closes when the test process dies. `abrirNavegador` erases its folders also when opening fails, `fechar` also when closing fails.
- **Failures:** one folder per failed task, `web-ext-artifacts/falhas-navegador/<date-time>-<file>[-<test>]/`; a new one never replaces an old one. `r.fechar()` runs before the command knows the result, so it always writes to the run folder, in `1/`, `2/`… in order: text of the extension windows (they are in the shadow DOM) and all console lines of pages and background (today only the "Extensão IFTO" lines of pages). At most 3 s for reading; past it, write what was read and close. The command adds the whole output and moves the folder if the task failed; else erases it. The HTML of the frames only if this proves too little to find a cause.
  - In a file that runs whole, the texts show the end of the file, not the moment of the failure; the output says which test failed.
  - The 6 files without `abrirNavegador` keep only the output. A test started without the command writes nothing: the result is on the screen.
- **When a failure is erased:** the command never erases it, only lists the ones kept with their age. An agent erases one after the cause is fixed and the test passes R3. One pass proves nothing for an unstable test. Older than 7 days: ask the user.
- **Edited copies in `ferramentas-de-teste/`:** every write goes through one helper that puts the process number in the name and notes the absolute path in `web-ext-artifacts/copias-dos-testes/<process>.txt`, also without the command. Note the path **before** creating the file and append to the list, never overwrite it (a process number can be reused). The next run erases what the lists of ended processes name, and nothing else: real saved files also have numbers in the name.
  - Where: `copiarProcesso`, `ic-e4-comum`, `sei-enviar-email`, `sei-envio-email`, `sei-envio-empenhos` (`teste-envio-*.html`, fixed names), `folha-material`, `folha-pendencias`, `ic-sites-folha`, `sei-listas-b3`, `sei-listas-c1`, `sei-listas-c3`, `sei-listas-g1`, `sites-f2`, `sites-f4`, `sei-sicaf`. These already have the process number in the name and also move to the helper: `certidoes-comum`, `contratos-ic-e1`, `contratos-ic-e2`, `contratos-ic-h1`, `envio-comum`, `sei-baixar-html`, `sei-baixar-links`, `sei-baixar-varios`, `sei-envio-atraso`, `sei-ordens-pendentes`. Search `writeFileSync`, `copyFileSync`, `cpSync` and `mkdirSync` for others.
- **Never erased:** `*-aberto.html` (`processoAberto`), shared by all tests.
- Leftovers already there (`ateste-e4-*`, `_email-sem-sicaf-*`, `*-e4-<process>`): show the list to the user and erase after a yes. Until the helper exists, never run the same test twice at the same time.

## Tools

- `--repetir=N`: runs the chosen tests N times, together, up to the number at once, and prints passed, failed and skipped per test. Free memory can lower that number: it is printed, and under 12 the run does not count as "under load". Few tests per call (R2).
- **Shared text change:** one function in `ajudantes.js` receives a text, the old part, the new part and the expected number of occurrences (1 if not given), and returns the new text or fails. A small wrapper applies it to a file of the test copy. `portal-nfse` uses the function directly; `QUEBRAR`, the list of "Pauses" and `encurtarLimiteDosSites` use it; the last keeps its name and its callers (T930, T931). `liberarPermissoesOpcionais` changes JSON and stays as it is.
- `QUEBRAR='file::exact text::new text'`: `abrirNavegador` changes the test copy after `montarPasta` (which erases and copies again at every opening, so an edit by hand is lost) and after its wrappers (`liberarPermissoesOpcionais`, `encurtarLimiteDosSites`). Text not found, found more than once, or a chosen task that never applied it: error. Each process notes in the run folder that it applied it; a skipped test is reported as skipped, not as an error. Order: copy, wrappers, pauses, `QUEBRAR`. Never committed.
- Files without `abrirNavegador` (they load the scripts straight from the project): `chave-imagem`, `compras-titulo-vertical`, `ocr-nota`, `portal-nfe`, `portal-nfse`, `sei-editor-a6`.
- Times: each test process writes its times in the run folder; the command joins them in `web-ext-artifacts/tempos-navegador.json`. Without that file, today's order. Measure each task from the start to `close`, not only the test, and list the tasks that stay open more than 3 s after their last test (timer left behind).
  - `waitForTimeout`, `setTimeout` of the helpers and `goto` are wrapped, noting file:line of the caller. The same line called again within 1 s after its last wait = loop; else = fixed wait. Check the result by hand in 5 tests.
  - Pauses of the extension: only in the test copy, `ajudas.esperar` also writes a console line with the milliseconds and the caller, without changing the time. Table: pause, times run, total seconds, tests.
  - Expected gain of a stage: seconds of that cause × share that can go ÷ number at once, marked as an estimate.

## Pauses

- List in one file of `testes/navegador/`: file, exact text, how many times it appears, new value, what the pause waits for. Applied with the shared text change ("Tools"). Another number of occurrences is an error, and a test in `npm test` checks the list (`esperar(1500)` appears three times in `quadro-contratos.js`).
- Never change the time of `ajudas.esperar` itself, nor a pause inside a counted loop: they are also time limits (SICAF 60 × 500 ms, Instrumento de Cobrança 360 × 250 ms).
- Never shorten a pause followed by a check that a message or error appeared or not (`sites/govbr/login.js`, `sites/sei/editor-preencher.js`).
- Candidates: the pauses with most seconds in the table of stage 3 that pass the rules above. The SICAF ones are used by few tests (5 files).
- Real pauses: `abrirNavegador({ pausasReais: true })` in one test, `PAUSAS_REAIS=1` in the whole run. Needed by every test that clicks ×, "Parar" or "Cancelar" during a pause or checks a time limit (T661, T664 "três leituras", T711, T89, T91, T93; search the others).

## New tests

Found on 25/12/2026 with v0.66.5 (times in the measurements file). Small gain, a few seconds of the run. Rules R1 to R7 apply; the numbers of `assert` and of tests do not go down.

- **Timers left behind (T930, T931, T932):** the fake site keeps a timer of 20 or 40 s after the test ends, the process stays alive and holds a place in the queue. Use `.unref()` on those timers (`contratos-ic-2`, `contratos-ic`, `demoraTcu` in `sites-externos`). Stage 3 shows if other tests do the same.
- **T932 (`sites-externos`):** the loop waits for a request with `certidoes` in the path, but `demoraTcu` also delays the first page `/`, so the loop always uses its 15 s and nothing checks it. Wait for any request with `site === 'tcu'` and assert it. Do not change `demoraTcu`: "Pular" with the site not open yet stays covered.
- **T934 (`site-da-nota`, two tests):** the test sets `LIMITE_PORTAL_MS` to 15 s and waits 17 s. Shorten the limit; first wait for the console line "desafio na tela: sem limite de tempo" and assert it, then wait the limit + 2 s. The limit must leave time for the site to open with 12 tests at once: measure from the opening of the site to that line, and use at least three times the longest one. Proof (R6): `QUEBRAR` takes out `clearTimeout(conferenciaDoPortal.relogio)` in `fundo/busca-nota.js`, keeping the console line, and both tests fail in the check of `via`.
- **DANFSe that does not arrive (`portal-nfse`):** the wait of 21.5 s goes through a variable (`espera`), so the count of fixed waits did not see it. The file loads the scripts from the project: shorten `}, 20000)` of `sites/portal-nfse/leitura.js` only in the text the test loads, with the shared text change (exactly once, which also checks the real value). Proof: without the shortening, the test fails with the short wait.
- **T946 (`habilitacao`):** opens the saved process four times. Open it once and click the button again after closing the window. If the window keeps something from the check before, keep the four openings and note the reason. The opening code is shared with T949.
