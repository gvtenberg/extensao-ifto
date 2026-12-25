# Four serious SEI editor bugs (found by the browser tests)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (v0.43.3, 05/12/2026)
- **Requested on:** 05/12/2026 · **Deadline or priority:** high (bugs)
- **Planned version:** 0.43.3 (new round `rodada/v0.43.3`, made from `rodada/v0.43.2`; last +1 at each later stage only if the round was already merged)

## 1. Goal (what for)

Fix the 4 bugs the browser tests marked as `todo` (`specs/feitas/testes-no-navegador.md`). Done when each `todo` test passes and its `todo:` mark is removed.

## 2. Out of scope

- The Compras IFTO test (T96/T97 `todo`) and the other next steps of `testes-no-navegador.md`.
- Any new feature or text change beyond the ones below.

## 3. Decisions to confirm

- [x] D1 – Edital number warning after "Corrigir": comes back whenever there are broken items again (new "10.10." items typed, or Ctrl+Z undid the fix).
- [x] D2 – "Desfazer remoção de linhas em branco no cabeçalho" with automatic spacing on: undo anyway, keeping the spacing change; refuse only if the person edited the header by hand.
- [x] D3 – Extension reloaded with the editor open: one line next to Salvar, no click: "⚠ Feche e abra o editor de novo."
- [x] D4 – Delivery: new round v0.43.3 (v0.43.2 stays as it is); one stage per bug. v0.43.2 is not on master yet (master is 0.43.1), so the v0.43.3 pull request also carries v0.43.2.

## 4. Decided rules

- Edital number warning: after a successful "Corrigir", the box shows the "corrigidos" message and keeps it (the fix itself triggers a new check with 0 broken items: that check must not remove the box); the next check that finds broken items shows a new warning box with its button (D1). Same after an error.
- Header Desfazer: a change made only by the automatic spacing (its marked `<style>` block) does not count as "header changed afterwards"; any other block (numbering, MINUTA) or text change does (D2). The undo puts back the blank lines and keeps the current spacing block.
- Extension reloaded/updated while the editor is open: any call to the background that fails at once (synchronous error, "Extension context invalidated") is treated like a failed answer; the indicator shows "⚠ Feche e abra o editor de novo." with no English text and nothing to click (D3); other autosave errors keep "(clique para ver)". Console line `Extensão IFTO: …` with the error.
- ★ styles: paragraphs whose text has accents or dashes (SEI sends `&aacute;`, `&#x2013;`, named and hex entities) keep their ★ style when the editor opens again.

- Review 05/12/2026 (Opus): stages 2–4 were written before commit c137dfa (v0.43.2) fixed T188, T411 and the T212 error; never rewrite that code, only check it (stages above). T124 has no browser test yet (stage 1 adds it).

## 5. What changes

- Sites and pages: SEI editor only (`sei.ifto.edu.br`).
- Data read or written: nothing new; nothing saved without the person clicking Salvar.
- Extension screens: only the indicator text next to Salvar (D3).
- Likely code files:
  - T124: `sites/sei/numeracao-edital.js:20-34`: `corrigindo` never goes back to false; also (a) the fix writes to the editor, so `change:data` (`editor-numeracao.js:56`) sends 0 broken items 1.5 s later and `mostrar(0)` would remove the "corrigidos" message; (b) `caixa.mostrar` (`caixa-editor.js:220`) replaces the box body, so a reused box has no button. Fix: after any click result, set `caixa = null` and remember the "ok" box; `mostrar(0)` keeps it; `mostrar(n>0)` makes a new box with `criarCaixa` (replaces the old one by name).
  - T212: `sites/sei/caixa-editor.js:277` `pedirAoFundo`: `enviar = () => Promise.resolve().then(() => navegador.runtime.sendMessage(…))`; for "context invalidated" skip the 1.5 s retry and return a flag `semExtensao: true` (not a new error text: other windows put `erro` inside their own sentence). `sites/sei/salvamento-automatico.js:52` `indicar` adds the click when there is a short text, so lines 102 and 279 call `indicar('⚠ Feche e abra o editor de novo.', 'erro')` without a short text when `lido.semExtensao`. The ~12 other `sendMessage(…).catch` calls in `sites/sei/` (e.g. `numeracao-edital.js:43`) only log a console error: out of scope.
  - T181/T188: `comum/todos-os-estilos.js:101` `textoSimples`: no shared decoder in `comum/` (4 copies: `compras-ifto.js:96`, `data-documento.js:47`, `conferir-documento.js:60`, `sicaf.js:134`); this file also runs inside the editor page and in Node, so copy the `sicaf.js:134-141` pattern (accents, ndash, mdash, ordm, sect, hex), `&amp;` last. Also used by `comum/salvamento-automatico.js:9`: its Node tests must still pass.
  - T411: `fundo/editor.js:243` `desfazerVaziasDoCabecalho`; `editorGravar` (`editor-minuta.js:43`) compares the exact HTML, and putting back `recado.antes` as it is would bring back the old spacing block. Fix: read the header first; if `tirarEspacamento(atual) !== tirarEspacamento(recado.depois)` refuse; otherwise write `tirarEspacamento(antes)` + the current spacing block with `esperado = atual` (keeps the safety check). Reuse `tirarEspacamento` (`comum/espacamento-documento.js:32`); strip only the spacing's marked block.

## 6. Stages

Each stage: remove the `todo:` of its browser test, `npm test`, `npm run conferir`, `npm run testar-navegador`, update the manual test card, `docs/historico.md`, amend into the round commit.

- [x] Stage 1 – T124: warning comes back after "Corrigir". Browser test, two cases: (1) after Corrigir the "corrigidos" message stays; break an item again: the warning comes back with its button; (2) Ctrl+Z after Corrigir: the warning comes back with its button.
- [x] Stage 2 – T181/T188: **already fixed in v0.43.2 (commit c137dfa)**: only check that `textoSimples` decodes the entities (`comum/todos-os-estilos.js`) and the browser tests (sei-editor-2) pass; add the Node test only if missing.
- [x] Stage 3 – T411: **already fixed in v0.43.2 (c137dfa, `fundo/editor.js`)**: only check the browser tests (sei-editor-3) pass, spacing on and off; add the Node test only if missing.
- [x] Stage 4 – T212: the synchronous error is already handled (v0.43.2, `caixa-editor.js`); this stage only changes the indicator text to "⚠ Feche e abra o editor de novo." with nothing to click (D3), starting from today's code; browser test T212 updated; other autosave errors still show "(clique para ver)".

## 7. Manual tests

Update the E: lines of T124, T212 and T411 in `TESTES-PENDENTES.md` (T124 and T181/T188 may need a new number if their cards were closed; new numbers at the end). T124 → T482 (stage 1).
