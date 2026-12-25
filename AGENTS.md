# Browser extension – IFTO Campus Palmas (UG 158336)

**Sections**: Top rules · Language · Economical reading · Documentation · How we work · Reply after changing code · Tests · Version and git · Commands · How it works · Conventions

Rules for any AI or person who works here (`CLAUDE.md` only imports this file). Programming, on the owner's computer: read `~/.claude/regras/programacao.md` once at the start of the session (general rules: pull requests, review, engineering, security; colleagues follow `CONTRIBUTING.md`). Where they differ, this file wins.

Extension for **Firefox** and Chrome (free package, v0.5.0) that goes with the campus Budget Management System: it improves the IFTO SEI and, with login, reads the system data from the Google Spreadsheet to fill documents and capture data on other sites (SEI, SUAP, SIAFI, SICAF, Simples Nacional, Comprasnet). Version in `manifest.json`. The main system lives in `../sistema-orcamento-ifto` (another repository): business rules and the spreadsheet are there; **do not copy**, read only the needed part.

## Top rules (never forget)

- **Never state a fact you did not check now** (07/12/2026): before "not found", "missing" or "only a frame", read the real content, `ls` the folder (capital letters, new copies) and try a second way. A search with the wrong syntax proves nothing. Rule in `~/.claude/CLAUDE.md`.
- **No repeated code: prove it BEFORE writing** (15/12/2026). Before creating any function, constant, listener or step:
  1. Read the tables in `docs/arquitetura/ajudas*.md` and run at least 2 `grep` searches in `comum/ fundo/ sites/`: one by the **name** it would have, one by **what it does** (the API, selector or message it uses). Search the other screens that do the same thing too.
  2. Found the same or almost the same: use it or extend it. Two screens that need the same data call the **same** function; never a second version "for this screen".
  3. Nothing found: only then create it, in the shared place if a second screen may need it.
  - `npm test` fails on a function with the same code or the name of an existing one and on 5 equal lines in 2 files (`docs/regras/codigo-repetido.md`). Fix: use the existing one; **never** add or raise a line in the known lists (`testes/*-conhecid*s.json`, they only shrink) without the user's OK.
  - Before publishing: `npm run revisar-reuso`, read each function listed, join what is repeated, then `-- --feita`; `publicar-tudo` stops without it.
  - The reply has the line **"Reuse"**: the searches run, what was reused, what is new and why nothing existing served. Never say "nothing is repeated" without searches run **after** the last edit over every new name in `git diff`; without them, say "I have not checked".
  - A repetition found later: remove it in the same work and add its pattern to `SO_AQUI` in `testes/padroes.test.js`, so `npm test` blocks it.
- **Code patterns are checked by `npm test`** (05/12/2026): before coding read `docs/arquitetura/ajudas.md` (shared helpers) and use them; a new helper adds its line there and its "only here" check to `testes/padroes.test.js` in the same commit; a code file over 800 lines fails (only listed exceptions).
- **Every extension window or box (the IFTO bar too) is movable, with "–" (minimize) and "×" (close)** (02/12 and 05/12/2026): `tornarMovel`, `botaoRecolher` in `comum/janela-movel.js`, from the first version. Detail: `docs/padrao-visual-janelas.md`.
- **All windows look alike, in a clean style** (02/12/2026): plain checkboxes and lists; frame and colours only from `criarQuadro` in `comum/quadro.js` (`npm test` checks the colours).
- **Only one extension window on the screen, on the right** (23/12/2026): the last one opened; the others wait hidden (`janelaDaFrente` in `comum/quadro.js`); a window with "Cancelar"/"Fechar" also has the ×.
- **Closing a window stops its flow** (03/12/2026): ×, Esc, "Fechar" and "Cancelar" stop what the window started and erase what it saved (`aoCancelar` in `janela.abrir`).
- **Texts KISS, always** (05/12/2026): the shortest text with only what matters (e.g. "CNPJ válido."); never how the extension works inside. Review every new text before committing.
- **The person always decides** (04/12/2026): an item the extension thinks wrong or repeated is shown unchecked with the reason, never hidden.

## Language (12/11/2026)

- **Chat replies and questions in Portuguese** (25/12/2026), plain words; all `.md` docs in English.
- **Portuguese:** everything the extension shows, `TESTES-PENDENTES.md` (source of the GitHub test cards), `README.md`, `docs/manual/`, code comments and identifiers.

## Economical reading

- First command of each session, only on the owner's computers (the ones that have the folder `~/regras-claude`): `timeout 10 git -C ~/regras-claude pull -q --ff-only`; if it fails, say so in one line and go on.
- Do not read `docs/` or `TESTES-PENDENTES.md` at the start; read only the needed part, once. Files with several sections: "**Sections**" index on line 3 (read 5 lines, then search the title). `TESTES-PENDENTES.md`: search `### T12`; `docs/historico.md`: the version; to resume work: "Status" in `docs/melhorias-futuras.md`.
- **Saved pages and PDFs (`ferramentas-de-teste/`): ALWAYS read with `node scripts/ler-arquivo.js`** (03/12/2026): modes `texto` (plain term, no `|`), `arvore`, `tabela`, `campos`, `procurar`, `pdf-info`. Read a file directly only if the script fails, and then fix the script. Detail: `docs/comandos.md`.
- Where things are: `docs/README.md`; `grep -rn "name" docs/arquitetura/`; rules: `docs/regras/LEIA-ME.md`. **Contratos.gov.br** (routes, ids, UG, source code): always read `docs/referencias/contratos-gov-br.md` first and add there what you learn.

## Documentation

- **Keep the `.md` files organized** (03/12/2026): one subject per file, nothing repeated. Files always read whole (`AGENTS.md`, `ajudas*.md`): up to ~1,500 words. The others: `##` sections of up to ~600 words with titles that work as search terms and the "**Sections**" index on line 3, no total limit; read only the section needed. Check with `npm run conferir-md -- --mudados` whenever a `.md` changes; split or move at once when it grows.
- All `.md` files go into git (except `ferramentas-de-teste/`); a code or rule change updates the right `.md` in the same commit. Done: `docs/historico.md`, `docs/specs/feitas/`; pending: "Status" in `docs/melhorias-futuras.md`, `docs/specs/`. **When the user asks what is pending** (06/12/2026): list "Status" and also `docs/ideias.md` and `docs/ideias-gerais.md`, the ideas in their own group.

## How we work (small specs)

- Plain language, exact commands and click paths; ask when in doubt, with suggestions. Big, hard-to-undo change or writing to an official system: proposal + confirmation first. When the owner is away: do what is decided, plan the rest, questions in blocks at the end.
- New permanent instruction: propose adding it here. New ideas: one line in `docs/ideias.md` (general SEI: `ideias-gerais.md`); new rules: `docs/regras/`. `README.md` + `docs/manual/` = user manual, updated when a feature, setting or install step changes.
- New improvement: `/planejar <name>` creates `docs/specs/<name>.md` with small stages; `/etapa <spec> <n>` codes one stage. Never code with a `[ ]` decision that affects the stage; every doubt is asked at once (choice window, up to 4 questions, suggestion first). Small fixes need no spec.
- Plan and review with Opus, program with Sonnet, medium effort (each command checks the model; no subagent). Several specs at once: one chat and one worktree each; **every agent leaves everything committed** (03/12/2026) and merges its worktree into the round branch. Manual tests: `/testes`. Detail: `docs/fluxo-de-trabalho.md`.

## Reply after changing code

- **What changed** (short) · **What I tested** (one line) · **Tests**: number and title only; a **critical** test in full.
- End with how to test locally: the exact `cd`, `npm run rodar-sei` (VS Code **Terminal > New Terminal**; already open: F5) and a link to the first new `### Tnnn` in `TESTES-PENDENTES.md`. Do not list changed files. Pull request link only when one exists. End with suggestions; long conversation: everything committed, recommend `/clear`.

## Tests

- Manual tests: `TESTES-PENDENTES.md` (Portuguese), source of the GitHub cards; format and cards in `docs/testes.md` (read before writing or reading tests). New number at the end, never reused; never change the title of a test already in master (`npm test` checks); never delete a test without "Passou" on the card.
- **Browser test = the card's file** (06/12/2026): uses the saved file of its card's `F:` line (`arquivos` in `testes/navegador/mapa-testes.json`, else `outroArquivo`). **Never ask for a file before reading "Files still missing" in `docs/testes-automaticos-pendencias.md` and running `procurar`** (07/12/2026); when asking, say the exact name, format and SEI number.
- A test that reads `ferramentas-de-teste/` skips when it does not exist (not in git): `{ skip: !fs.existsSync(…) && 'sem ferramentas-de-teste/' }`.
- **New SEI feature = browser test first** (05/12/2026): write it in `testes/navegador/`, then the manual card. Run browser tests with `npm run testar-navegador` (also for a few files: `-- name`), up to 12 at once; never one at a time. At every stage run `npm test` and `npm run conferir`; stop earlier only for a **critical** test. **Never test with screenshots** without the user's request. Full rules: `docs/testes.md`.

## Version and git

- Not the owner: read `CONTRIBUTING.md` first. Version `0.MIDDLE.LAST` only in `manifest.json` plus a line in `docs/historico.md` (new feature: MIDDLE +1; change to what exists: LAST +1; one number per spec or request, the same in all its stages and fixes), greater than **master's** (`git fetch origin` + `git show origin/master:manifest.json` before the first commit); docs, `.github/`, `testes/`, `package*.json` get no version.
- **Publishing = one command** (15/12/2026): on "publicar tudo", run `npm run publicar-tudo` (`docs/comandos.md`): joins the `docs/*` branches, tests, pushes and opens ONE pull request. Only that branch goes to GitHub; work branches stay local.
- **Never commit on or push to `master`. No push and no pull request unless the user asks** (03/12/2026). Merge only when the user says so; say it makes Mozilla sign and update everybody's extension.
- **Round branch in the folder open in the editor** (18/12/2026): `docs/versao-e-git.md`.
- One round = one branch `rodada/vX.Y.Z` = one pull request = one signing, with the number of its last request. Few commits ("vX.Y.Z: type: summary", X.Y.Z = `manifest.json` at that commit, never the branch name; `npm run conferir-commits`); nothing from `ferramentas-de-teste/`, keys or `.xpi`. Detail: `docs/versao-e-git.md`.

## Commands

- `npm test` · `npm run conferir` · `npm run conferir-md` · `npm run rodar-sei` (the user's way to test before the merge) · `npm run testar-navegador` · `npm run empacotar` · `npm run empacotar-chrome` · `npm run rodar`. Details: `docs/comandos.md`.
- `ferramentas-de-teste/` and keys/passwords (`.env.local`, GitHub secrets) **never go into git**. Never remove lines from `.gitignore` without permission.

## How it works (decided)

- **With login** (Google @ifto.edu.br) the extension reads the system's spreadsheet; **without login**, only the SEI improvements. **No paid services.**
- **IFTO SEI:** every feature must work on the version used at IFTO (SEI 5.0.4; `docs/regras/sei.md`); the extension acts only on `sei.ifto.edu.br`.
- **Installation:** Firefox signed by Mozilla "unlisted" (free), automatic update; Chrome: free package in developer mode.

## Conventions

- Plain JavaScript, no build step, Manifest V3. Pure rules in `comum/`; page code in `sites/<site>/`. Short Portuguese comments on **why**, with the version for new rules (`// v0.2.0: ...`).
- **Console messages, ALWAYS** (03/12/2026): every feature writes `Extensão IFTO: …` lines (step, data used without passwords or personal data, the site's answer) and, above all, why it failed. Never guess a cause without them. The console shows them only with the setting "debug" on (v0.55.6): ask for it before asking for a console.
- Extension texts in plain, **correct** Portuguese ("Não encontrei", never "Não achei"; no technical terms): `docs/padrao-visual.md`. Values like the system ("R$ 1.234,56"); budget types never added together.
- Never write to an official system (SEI, spreadsheet, SIAFI…) without the user seeing and confirming; exceptions: "Assinar e próximo", process assignment in the director's list, the "Título vertical" button, "Duplicar documento" (the menu choice is the confirmation), the one repair after "Criar contrato do tipo Empenho" and Ordens Bancárias with "incluir sem pedir confirmação" turned on. Detail: `docs/convencoes.md`.
