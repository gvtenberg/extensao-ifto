# One way to send messages to the background (pedirAoFundo)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code, after the stages of `specs/dividir-sicaf-sei.md` and stage 1 of `specs/mensagens-console.md` (`comum/registro.js`)
- **Requested on:** 05/12/2026 · **Deadline or priority:** code cleanup (item 2 of the duplication review in `docs/melhorias-futuras.md`)
- **Planned version:** 0.44.0 (`rodada/v0.44.0`, see the order in `specs/dividir-sicaf-sei.md`); if that round was already merged, last +1

## 1. Goal (what for)

Every page script sends its messages to the extension's background the same way, so none freezes or fails silently when the background is slow or the extension was updated with the page open. Today `pedirAoFundo` in `sites/sei/caixa-editor.js` (waits, retries, clear message) and `sites/sei/sicaf.js` (only notifies) share only the name, and ~30 other places call `runtime.sendMessage` each in its own way (only the editor handles the T212 Chrome error).

## 2. Out of scope

- The background side (`fundo/`): what each message does stays the same.
- What each page does with the answer (only how it is sent and how a failure arrives).
- World MAIN scripts (`editor-*.js`): they cannot send messages.

## 3. Decisions to confirm

None open.

- [x] D1 – Scope. Answer (05/12/2026): all messages from page scripts (SEI, Contratos.gov.br, SICAF, Simples Nacional, Compras IFTO, `comum/aviso-do-site.js`).
- [x] D2 – When. Answer: round v0.44.0, own spec, after the split of `sites/sei/sicaf.js`.
- [x] D3 – Text when the extension was updated with the page open: "A extensão foi atualizada. Aperte F5." (all sites, editor too).
- [x] D4 – Waiting limit. Answer: 45 s for every message that waits for an answer. Stage 1 lists the messages whose answer comes only at the end of a long task (searches, PDF reading); if one can take longer, it is asked in the chat before coding (never decided alone).
- [x] D5 – Manual test. Answer: none; automated only (`npm test`, `npm run conferir`, `npm run testar-navegador`).

## 4. Decided rules

- New file `comum/recado-fundo.js` (`ExtensaoIFTO.recadoFundo`), no dependencies, loaded before its users in every list (`manifest.json` groups and the `injetar`/`executeScript` lists in `fundo/`):
  - `pedir(recado)`: sends and waits up to 45 s; "no connection" (`establish connection`, `Receiving end`, `context invalidated`, or the error thrown at once in Chrome, T212) = one new try after 1.5 s; failure = `{ ok: false, erro }` with D3's text or "demorou demais para responder" (KISS).
  - `avisar(recado)`: sends without waiting; never throws (failure only in the console).
- Every failure writes `Extensão IFTO: …` in the console (message type, cause) through `comum/registro.js` (`specs/mensagens-console.md`, stage 1 comes before this spec).
- Each caller keeps what it does with the answer; where it expected `null` or `{ erro }` on failure, the stage adapts that line only.
- `caixaEditor.pedirAoFundo(tipo, extras)` stays as a one-line wrapper of `pedir` (57 uses in 10 files, no change there).

## 5. What changes

- Sites and pages: SEI (editor and process pages), Contratos.gov.br, SICAF, Simples Nacional, Compras IFTO: same behaviour; only the failure text and the 45 s limit are new outside the editor.
- Data read or written: none.
- Extension screens: none (only the failure text).
- Likely code files: new `comum/recado-fundo.js` + `testes/recado-fundo.test.js`; `sites/sei/caixa-editor.js` and the ~20 files with `runtime.sendMessage` (`grep -rn "runtime.sendMessage" sites comum`); `manifest.json`; `fundo/busca-sicaf.js`, `fundo/busca-ic.js`, `fundo/preencher-ic.js`, `fundo/compras-ifto.js` and other injection lists.

## 6. Stages

- [ ] Stage 1 – Create `comum/recado-fundo.js` and its tests (fake `runtime`: answer, slow answer, no connection then answer, error thrown at once); switch `caixa-editor.js` and the other SEI editor-page files (`tabelas`, `digitacao`, `numeracao-edital`, `todos-os-estilos`, `documento-visualizar`); list in the chat the long-task messages (D4). Test: `npm test`, `npm run conferir`, `npm run testar-navegador` (editor and T212 tests).
- [ ] Stage 2 – Other SEI pages: the pieces of the split `sicaf.js`, `compras-ifto`, `cnpj-selecionado`, `instrumento-cobranca`, `sei-pedidos`, `pdf-texto`. Test: same commands.
- [ ] Stage 3 – Other sites: `sites/contratos/`, `sites/sicaf/consulta.js`, `sites/simples-nacional/consulta.js`, `sites/compras-ifto/ponte.js`, `sites/compras/aviso.js`, `comum/aviso-do-site.js`, with their injection lists. Test: same commands; `grep -rn "runtime.sendMessage" sites comum` finds only `comum/recado-fundo.js`.

## 7. Manual tests

None (D5).
