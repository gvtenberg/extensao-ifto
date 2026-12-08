# Browser extension – IFTO Campus Palmas (UG 158336)

**Sections**: Top rules · Language · Economical reading · Documentation · How we work · Who the user is · Reply after changing code · Tests · Version and git · Commands · How it works · Conventions

Rules for any AI or person who works here (`CLAUDE.md` only imports this file). Programming, on the owner's computer: read `~/.claude/regras/programacao.md` once at the start of the session (general rules: pull requests, review, engineering, security; colleagues follow `CONTRIBUTING.md`). Where they differ, this file wins.

Extension for **Firefox** and Chrome (free package, v0.5.0) that goes with the campus Budget Management System: it improves the IFTO SEI and, with login, reads the system data from the Google Spreadsheet to fill documents and capture data on other sites (SEI, SUAP, SIAFI, SICAF, Simples Nacional, Comprasnet). Version in `manifest.json`. The main system lives in `../sistema-orcamento-ifto` (another repository): business rules and the spreadsheet are there; **do not copy**, read only the needed part.

## Top rules (never forget)

- **Never state a fact you did not check now** (user, 07/12/2026, furious: I said "frame only" and "image only" about files without reading them; the search term took `|` as plain text and a re-saved file had a new name, `Nota-2195.pdf`): before saying "not found", "missing" or "only a frame", read the real content, `ls` the folder (names differ by capital letters) and try a second way. Rule in `~/.claude/CLAUDE.md`.
- **Code patterns are checked by `npm test`, not by memory** (user, 05/12/2026, after 10+ refactors): before planning or coding, read `docs/arquitetura/ajudas.md` (list of shared helpers) and use them; a new shared helper adds its line there and its "only here" check to `testes/padroes.test.js` in the same commit; `npm test` fails on a code file over 800 lines (only listed exceptions, each with its split spec).
- **Every extension window or box over a page (the IFTO bar too) must be movable and have "–" (minimize) and "×" (close)** (user, 02/12 and 05/12/2026): `tornarMovel`, `botaoRecolher` in `comum/janela-movel.js`, from the first version. Detail: `docs/padrao-visual-janelas.md`.
- **Every extension window must look alike, in a clean style** (user, 02/12/2026): plain checkboxes and lists; frame and colours only from `criarQuadro` in `comum/quadro.js` (`npm test` checks the colours).
- **Never one extension window over another; all open on the right** (user, 04/12/2026): `evitarSobreposicao` in `comum/quadro.js`; a window with "Cancelar"/"Fechar" also has the × at the top.
- **Closing a window stops its flow** (user, 03/12/2026): ×, Esc, "Fechar" and "Cancelar" stop what the window started and erase what it saved (`aoCancelar` in `janela.abrir`).

- **Texts KISS, always** (user, 05/12/2026, angry, asked many times): shortest text with only what matters (e.g. "CNPJ válido."); never how the extension works inside. Review every new text before committing.
- **The person always decides** (user, 04/12/2026): an item the extension thinks wrong or repeated is shown unchecked with the reason, never hidden; the person can still choose it.

## Language (12/11/2026)

- **Chat replies and all `.md` docs in English** (saves tokens; plain, simple English: the user is not from IT). Choice-window questions too.
- **Stay in Portuguese:** everything the extension shows (texts for its users), `TESTES-PENDENTES.md` (source of the GitHub test cards for the user and colleagues), `README.md` and `docs/manual/`, code comments and identifiers.

## Economical reading

- First command of each new session, only on the owner's computers (`git config user.name` is `gvtenberg`): `timeout 10 git -C ~/regras-claude pull -q --ff-only`; if it fails, say so in one line and go on.
- At the start do not read `docs/` or `TESTES-PENDENTES.md`; read only the needed part, never twice in a session. Files with several sections: "**Sections**" index on line 3 (read 5 lines, then search the title). `TESTES-PENDENTES.md`: search `### T12`; `docs/historico.md`: search the version; to resume work: "Status" in `docs/melhorias-futuras.md`.
- **Saved pages and PDFs (`ferramentas-de-teste/`): ALWAYS read with `node scripts/ler-arquivo.js`** (user, 03/12/2026): modes `texto` (with a search term), `arvore`, `tabela`, `campos`. Read a file directly only if the script fails, and then fix the script. Detail: `docs/comandos.md`.
- Where things are: `docs/README.md` (index); file map: `grep -rn "name" docs/arquitetura/`; rules: `docs/regras/LEIA-ME.md`.

## Documentation (so another person or machine can continue)

- **Always keep the `.md` files organized** (user, 03/12/2026, asked many times): one subject per file, small (up to ~1,500 words; `AGENTS.md`, sent in every message, as short as possible: details go to `docs/` with a pointer), "**Sections**" index on line 3 when there are several `##` sections, `##` titles that work as search terms, nothing repeated (point to the other file). Check it whenever a `.md` is changed; split or move at once when it grows.
- All `.md` files go into git (except `ferramentas-de-teste/`); a code or rule change updates the right `.md` in the same commit. Done: `docs/historico.md`, `docs/specs/feitas/`. Pending: "Status" in `docs/melhorias-futuras.md`, `docs/specs/`, `TESTES-PENDENTES.md`. **When the user asks what is pending** (user, 06/12/2026): list "Status" and also `docs/ideias.md` and `docs/ideias-gerais.md`, the ideas in their own group.

## How we work (small specs)

- New improvement: `/planejar <improvement>` creates `docs/specs/<name>.md` from `_modelo.md` with small stages; `/etapa <spec> <n>` codes one stage. Never code with a `[ ]` decision that affects the stage, never decide alone; every doubt is asked in the chat at once (choice window, up to 4 questions, suggestion first). Small fixes need no spec.
- Model per phase (user, 01/12/2026): plan and review with Opus, program with Sonnet, medium effort; each command checks the model first and stops on the wrong one (no subagent).
- Several specs at once: one chat and one worktree each, no background agents. **Every agent leaves everything committed when it finishes** (user, 03/12/2026): no loose edits in any folder, so the next agent or the user never finds changes that nobody owns; in a worktree, merge into the round branch and remove the worktree. Manual tests: `/testes`.
- Detail: `docs/fluxo-de-trabalho.md`.

## Who the user is

- Head of CGOC, **not from IT**: plain language, exact commands and click paths. Ask when in doubt, with suggestions; often sends several requests in one message.
- Big, hard-to-undo change or writing to an official system (SEI, spreadsheet): proposal + confirmation first.
- New permanent instruction: propose adding it here. New ideas: one line in `docs/ideias.md` (general SEI ideas: `ideias-gerais.md`); new rules: `docs/regras/`. `README.md` + `docs/manual/` = user manual (Portuguese: short README, details by subject in `docs/manual/`), updated when a feature, setting or install step changes.
- When the user leaves: do what is decided, plan the rest, questions in blocks at the end.

## Reply after changing code

- **What changed** (short) · **What I tested** (one line) · **Tests**: number and title only ("T11 – Instalar pelo GitHub"); a **critical** test in full.
- End with how to test locally: the exact `cd`, `npm run rodar-sei` (VS Code **Terminal > New Terminal**; already open: F5) and a link to the first new `### Tnnn` line in `TESTES-PENDENTES.md`.
- Do not list changed files. Pull request link only when one exists (never opened without the user asking). End with suggestions; long conversation: everything committed, recommend `/clear`.

## Tests

- Manual tests: `TESTES-PENDENTES.md` (Portuguese), source of the GitHub cards; format, cards and early closing in `docs/testes.md` (read before writing or reading tests). New number at the end, never reused; never delete a test without "Passou" on the card.
- **A test that reads `ferramentas-de-teste/` skips when it does not exist** (user, 07/12/2026; not in git, so GitHub Actions never has it): `{ skip: !fs.existsSync(…) && 'sem ferramentas-de-teste/' }`.
- **Browser test = the card's file** (user, 06/12/2026): a test uses the saved file of its card's `F:` line, listed in `arquivos` of `testes/navegador/mapa-testes.json` (else `outroArquivo` with the reason); "missing file" only after `node scripts/ler-arquivo.js procurar <number>` found nothing (`docs/testes-automaticos.md`). **Never ask for a file before reading "Files still missing" in `docs/testes-automaticos-pendencias.md` and running `procurar`** (user, 07/12/2026, angry: saved files were asked again); update that list when files are saved.
- **New SEI feature = browser test first** (user, 05/12/2026): write the test in `testes/navegador/` (saved pages, `npm run testar-navegador`), then the manual card; `/etapa` runs it. Detail: `docs/testes.md`.
- Automated tests at every stage: `npm test` and `npm run conferir`. The user tests the whole improvement at the end; stop earlier only for a **critical** test ("(Crítico)"). **Never test with screenshots** without the user's request.

## Version and git

- Not the owner (`git config user.name` is not `gvtenberg`): read `CONTRIBUTING.md` first.
- Version `0.MIDDLE.LAST`, only in `manifest.json` plus a line in `docs/historico.md`: greater than **master's**, usually the next one (skipping numbers is allowed since 04/12/2026; the pull request check only refuses a version not greater than master's) (`git fetch origin` + `git show origin/master:manifest.json` before the first commit of a round; a merged number is never reused). Middle +1 at the first stage of a new improvement, otherwise last +1. Docs, `.github/`, `testes/`, `package*.json` get no version.
- **Never commit on or push to `master`.** **No push and no pull request unless the user asks** (03/12/2026, user; wins over `programacao.md` and the commands), after testing locally with `npm run rodar-sei`. Merge only when the user says so; say it makes Mozilla sign and update everybody's extension.
- One round = one branch `rodada/vX.Y.Z` = one version = one signing. Few commits: fixes to an unpushed commit go into it (`--amend`). Format "vX.Y.Z: type: short summary"; nothing from `ferramentas-de-teste/`, keys or `.xpi`.
- Detail (forks, renumbering, before a pull request): `docs/versao-e-git.md`.

## Commands

- `npm test` · `npm run conferir` · `npm run conferir-md` (size and index of the `.md` files) · `npm run rodar-sei` (the user's way to test before the merge) · `npm run testar-navegador` (saved pages in Chromium, every stage) · `npm run empacotar` · `npm run empacotar-chrome` · `npm run rodar`. Details, GitHub signing and Dependabot: `docs/comandos.md`.
- `ferramentas-de-teste/` (local test and reference files) and keys/passwords (`.env.local`, GitHub secrets) **never go into git**. Never remove lines from `.gitignore` without permission.

## How it works (decided)

- **With login** (Google account @ifto.edu.br) the extension reads the system's Google Spreadsheet. **Without login**, only the SEI improvements. **No costs:** no paid services.
- **IFTO SEI:** every feature must work on the version used at IFTO (currently SEI 5.0.4; see `docs/regras/sei.md`). The extension acts only on `sei.ifto.edu.br`.
- **Installation:** Firefox signed by Mozilla "unlisted" (free), automatic update; Chrome: free package in developer mode, no automatic update.

## Conventions

- Plain JavaScript, no build step, Manifest V3. Pure rules in `comum/` (browser and Node); page code in `sites/<site>/`. Short comments in Portuguese on **why**, with the version for new rules (`// v0.2.0: ...`).
- **Reuse code, ALWAYS** (user, 02/12/2026): grep how the extension already does the same step and use it (or move it to `comum/`, `fundo/base.js`); the reply says in one line what was reused. Simplest change (KISS, YAGNI, DRY).
- **Console messages, ALWAYS** (user, 03/12/2026): every feature added or changed writes `Extensão IFTO: …` lines (step, data used without passwords or personal data, the site's answer) and, above all, why it failed. Never guess a cause without these lines.
- Extension texts in plain, **correct** Portuguese for the people who use it ("Não encontrei", never "Não achei"; no technical terms): `docs/padrao-visual.md`. Values like the system ("R$ 1.234,56"); budget types never added together.
- Never write to an official system (SEI, spreadsheet, SIAFI…) without the user seeing and confirming; exceptions: "Assinar e próximo" (`docs/regras/lista-assinaturas.md`) process assignment in the director's list (`docs/regras/lista-direcao.md`) and the "Título vertical" button in the Compras editor (`docs/regras/compras-editor.md`).
- Detail: `docs/convencoes.md`.
