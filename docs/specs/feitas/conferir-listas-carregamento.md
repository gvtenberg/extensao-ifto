# Check the load lists (comum/ files loaded before their users)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.43.3, 05/12/2026); was planned right after `specs/feitas/bugs-editor-v0-43-3.md` (before `specs/feitas/juntar-texto-do-html.md` and `specs/feitas/juntar-ajudas.md`, which add `comum/ajudas.js` to many lists)
- **Requested on:** 05/12/2026 · **Deadline or priority:** protects the v0.43.3 cleanups
- **Planned version:** 0.43.3 (`rodada/v0.43.3`); test-only change (`testes/`), no version of its own

## 1. Goal (what for)

`npm test` fails when a script uses a `comum/` file that its load list does not load before it, so a missing entry never breaks a page for the people who use the extension.

## 2. Out of scope

- Fixing the order of lists by hand beyond what the check finds (problems found are fixed in the same stage, after asking in the chat).
- Checking `sites/` files used by other `sites/` files.

## 3. Decisions to confirm

None open.

- [x] D1 – Scope. Answer (05/12/2026): every `comum/` file, not only `comum/ajudas.js`.
- [x] D2 – Where. Answer: in `npm test` (a test in `testes/`, like the colour check); runs at every stage and on GitHub.

## 4. Decided rules

- Name → file: each `comum/*.js` that does `ExtensaoIFTO = Object.assign(…, { <nome>: api })` gives `<nome>`.
- A script "uses" `<nome>` when it has `ExtensaoIFTO.<nome>` (or `.ExtensaoIFTO.<nome>`).
- Lists read: the `js` lists of `content_scripts` and `background.scripts` in `manifest.json`, `importScripts(…)` in `fundo/fundo.js`, and the file lists of `executeScript`/`injetar` in `fundo/*.js` (including those built with `unshift`/`push`).
- Rule: every used `comum/` file appears **earlier in the same list**. Exceptions (e.g. a file loaded in the same page by an earlier injection, or an optional `typeof` use) stay in a short list inside the test, one line each with the reason.
- Failure message: `<lista>: <arquivo> usa ExtensaoIFTO.<nome>, mas comum/<arquivo>.js não vem antes.`

- Review 05/12/2026 (Opus): also read the `<script src>` lists of the extension pages `configuracoes/index.html` and `janela/index.html` (they load `comum/` files with `<script src>`); they count as load lists.
- Review 05/12/2026 (Opus): the files sent with `func:` (e.g. `sites/sei/editor-minuta.js`, `editor-preencher.js`) run alone and may use no other file: the test does not treat them as lists.

## 5. What changes

- Sites and pages: none for the user.
- Data read or written: none.
- Extension screens: none.
- Likely code files: new `testes/listas-carregamento.test.js`; `manifest.json` or `fundo/*.js` only if a real missing entry is found; `docs/comandos.md` or `docs/testes.md` (one line on the check).

## 6. Stages

- [x] Stage 1 – Write the test; run it and list in the chat what it finds (real gaps vs exceptions) before fixing or adding exceptions; then fix and commit. Test: `npm test` passes; removing `comum/sei.js` from one list by hand makes it fail with the message above.

- Found 05/12/2026 (stage 1): `comum/janela-movel.js` missing in 4 SEI lists with `all_frames` (cnpj-selecionado, dados-processo, documento-visualizar, documento-externo): windows in frames were not movable; added (T483). The rest are exceptions listed in the test: quadro ↔ janela-movel (optional use, same list is enough) and 5 uses by functions the page never calls.

## 7. Manual tests

None (automated check only).
