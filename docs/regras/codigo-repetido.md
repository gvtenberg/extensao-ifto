# Repeated code: how it is blocked

**Sections**: How it is blocked · Before writing

## How it is blocked

Decided on 21/12/2026 (spec `specs/feitas/limpeza-codigo-repetido.md`, D10), working since v0.58.0. The rule for whoever codes is in `AGENTS.md`, "No repeated code".

| Check | When | What it sees |
| --- | --- | --- |
| `testes/funcoes-repetidas.test.js` | `npm test` | A whole function with the same code as another (other names count as the same), or with the name of a shared helper |
| `testes/blocos-repetidos.test.js` | `npm test` | 5 code lines in a row that are the same in 2 files, inside any function; names, spaces and comments do not matter, texts and properties do |
| `testes/padroes.test.js` (`SO_AQUI`) | `npm test` | A step that has a shared helper, written outside the helper's file |
| `npm run revisar-reuso` | end of each stage, only what the stage changed (`-- --desde <commit before the stage>`); once per round, before `publicar-tudo`, everything | New or changed functions since `origin/master`, with the existing ones that have 60% of the code or 2 words of the name in common |

- **Known lists only shrink:** `funcoes-repetidas-conhecidas.json` (empty) and `blocos-repetidos-conhecidos.json` (file pair: repeated lines). When a repeat is joined, lower the number or delete the line; the test fails until it is done. Adding or raising a line needs the user's OK.
- **Why 5 lines:** measured on the code before the cleanup (24ead82) and after it. 6 lines: 4 and 1 pairs. 5 lines: 9 and 5. 4 lines: 41 and 34, almost all the standard ending of the `comum/` files.
- **What the tests do not see:** steps that do the same with different code. The 4 searches of the cleanup found 98 near-repeats, most of this kind. That is why someone reads the list of `revisar-reuso`.
- **Review mark:** `npm run revisar-reuso -- --feita` saves a mark of the round's code in the `.git` folder of the computer. A later code change asks for a new review; docs, tests and joining master do not. Another computer: run it again.
- Shared reading of the code (pieces, functions): `scripts/ler-codigo.js`.

## Before writing

Full rule (short version in `AGENTS.md`, "Top rules"):

- **No repeated code: prove it BEFORE writing** (15/12/2026). Before creating any function, constant, listener or step:
  1. Read the tables in `docs/arquitetura/ajudas*.md` and run at least 2 `grep` searches in `comum/ fundo/ sites/`: one by the **name** it would have, one by **what it does** (the API, selector or message it uses). Search the other screens that do the same thing too.
  2. Found the same or almost the same: use it or extend it. Two screens that need the same data call the **same** function; never a second version "for this screen".
  3. Nothing found: only then create it, in the shared place if a second screen may need it.
  - `npm test` fails on a function with the same code or the name of an existing one and on 5 equal lines in 2 files (`docs/regras/codigo-repetido.md`). Fix: use the existing one; **never** add or raise a line in the known lists (`testes/*-conhecid*s.json`, they only shrink) without the user's OK.
  - Before publishing: `npm run revisar-reuso`, read each function listed, join what is repeated, then `-- --feita`; `publicar-tudo` stops without it.
  - The reply has the line **"Reuse"**: the searches run, what was reused, what is new and why nothing existing served. Never say "nothing is repeated" without searches run **after** the last edit over every new name in `git diff`; without them, say "I have not checked".
  - A repetition found later: remove it in the same work and add its pattern to `SO_AQUI` in `testes/padroes.test.js`, so `npm test` blocks it.
