# Consultar habilitação

**Sections**: Checks at the same time · CNJ · Files already in the folder · SICAF that does not open

Other rules of the check: D1–D20 in `../specs/consulta-habilitacao-licitacao-regras.md`. Detail of the CNJ: `../specs/consulta-habilitacao-licitacao-cnj.md` (v0.65.1).

## Checks at the same time

v0.66.5, spec `../specs/feitas/consultas-em-paralelo.md`.

- Each line of work catches its own errors; the files are saved only after all have ended, always in the order of the list.
- "Pular" shows only on a running line, and never touches another line: the message carries the check and the line. Any SICAF line, or a CPF line while the SICAF reads the CPF, skips the whole SICAF; on the SICAF lines the button says "Pular o SICAF".
- While a site waits for the person, a notice above the lines says which tab and what to do (`avisoDaVez` in `comum/habilitacao.js`), the SICAF login included.
- A PDF that was not saved gets "Salvar novamente": only the saving is done again, never the checks (and their captchas).
- The folder shown never includes the computer's user name (`pastaDoItem`): the page where the window is open can read the text.
- A skipped line says "Você pulou esta consulta."; files that came stay. A skipped CNJ is not "site down".
- No time limit closes a tab while the person may be typing the login or solving a captcha. The limit counts only the work of the page, and stops when the page tells the background it needs the person.
- Tabs open behind and one at a time comes to the front, only when it needs the person. The SICAF opens in front, because it may ask for the login, and goes behind when the login is over (its first search); the captcha sites start there. The screen goes back to the SEI only if the site's tab was on the screen.
- The SICAF asks for the login again: its tab stops, waits for the captcha on the screen and comes before the next one; the person logs in a second time. Lost in the reports, they start again; lost in the Nível I, the reports stay. Lost once more, the SICAF ends with what came.

## CNJ

- A negative certificate is asked only when the count of records answers exactly empty; a number above zero asks the positive one; anything else is "Não feito", with no certificate.
- The CNJ is asked by the CPF of each legal representative (a line of its own) and by CNPJ only when the TCU could not ask the CNJ (inside the TCU line).
- The CNJ site is often down: 20 s for the count and 30 s for the certificate; once down, nothing else is asked from it in that check; "Tentar novamente" asks only what is missing. Nothing else of the check depends on it.
- A record shows a warning with the link; the person decides.
- The full CPF never goes to the console; neither does the address of the request.

## Files already in the folder

v0.66.4, spec `../specs/feitas/salvar-habilitacao.md`.

- The disk answers, not the download history (it keeps files already deleted and forgets the ones on the disk when cleared): save with `uniquify`; the browser changed the name = the file was already there.
- The new copy is deleted before the question, so closing the window leaves nothing. Only a copy made in this check, with the name changed by the browser, may be deleted: never an old file.
- "Substituir" applies only to the files listed in the question. "Cancelar" keeps the old file: line "Não salvo", new PDF unticked in "Incluir no processo".
- The folder of the first saved file stays until the window is closed.

## SICAF that does not open

- The messages never state the cause (site down or page changed): "O SICAF não abriu a consulta." in the SICAF lines (down before the login: no limit, the person clicks "Pular"); "Não consultado: o CPF vem do SICAF." in the lines that need the CPF, when the Nível I gave no answer. The technical reason goes to the console.
- A more exact reason stays: no permission, SICAF busy, time over, CNPJ not found, one report that failed alone, no CPF shown.
