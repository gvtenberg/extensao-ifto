# Four serious SEI editor bugs (found by the browser tests)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code
- **Requested on:** 05/12/2026 · **Deadline or priority:** high (bugs)
- **Planned version:** 0.43.3 (new round `rodada/v0.43.3`, made from `rodada/v0.43.2`; last +1 at each later stage only if the round was already merged)

## 1. Goal (what for)

Fix the 4 bugs the browser tests marked as `todo` (`specs/testes-no-navegador.md`). Done when each `todo` test passes and its `todo:` mark is removed.

## 2. Out of scope

- The Compras IFTO test (T96/T97 `todo`) and the other next steps of `testes-no-navegador.md`.
- Any new feature or text change beyond the ones below.

## 3. Decisions to confirm

- [x] D1 – Edital number warning after "Corrigir": comes back whenever there are broken items again (new "10.10." items typed, or Ctrl+Z undid the fix).
- [x] D2 – "Desfazer remoção de linhas em branco no cabeçalho" with automatic spacing on: undo anyway, keeping the spacing change; refuse only if the person edited the header by hand.
- [x] D3 – Extension reloaded with the editor open: one line next to Salvar, no click: "⚠ Feche e abra o editor de novo."
- [x] D4 – Delivery: new round v0.43.3 (v0.43.2 stays as it is); one stage per bug.

## 4. Decided rules

- Edital number warning: after a successful "Corrigir", the box shows the "corrigidos" message; the next check that finds broken items shows the warning again (D1).
- Header Desfazer: a change made only by the automatic spacing (its `<style>` block) does not count as "header changed afterwards" (D2).
- Extension reloaded/updated while the editor is open: any call to the background that fails at once (synchronous error, "Extension context invalidated") is treated like a failed answer; the indicator shows "⚠ Feche e abra o editor de novo." with no English text (D3). Console line `Extensão IFTO: …` with the error.
- ★ styles: paragraphs whose text has accents or dashes (SEI sends `&aacute;`, `&#x2013;`, named and hex entities) keep their ★ style when the editor opens again.

## 5. What changes

- Sites and pages: SEI editor only (`sei.ifto.edu.br`).
- Data read or written: nothing new; nothing saved without the person clicking Salvar.
- Extension screens: only the indicator text next to Salvar (D3).
- Likely code files:
  - T124: `sites/sei/numeracao-edital.js` (`corrigindo` never goes back to false after success).
  - T212: `sites/sei/caixa-editor.js` `pedirAoFundo` (try/catch around `sendMessage`); `sites/sei/salvamento-automatico.js` (indicator text).
  - T181/T188: `comum/todos-os-estilos.js` `textoSimples` (decode named and hex entities; reuse an existing decoder if `comum/` has one).
  - T411: `fundo/editor.js` `desfazerVaziasDoCabecalho` (ignore the spacing's `<style>` when comparing the header).

## 6. Stages

Each stage: remove the `todo:` of its browser test, `npm test`, `npm run conferir`, `npm run testar-navegador`, update the manual test card, `docs/historico.md`, amend into the round commit.

- [ ] Stage 1 – T124: warning comes back after "Corrigir" (new items or Ctrl+Z). Browser test: after Corrigir, break an item again and wait for the warning.
- [ ] Stage 2 – T181/T188: ★ style kept on paragraphs with accents and dashes. Node test for `textoSimples` with `&aacute;`, `&#x2013;`, `&#225;`; browser test "estilo ★ num parágrafo com acentos".
- [ ] Stage 3 – T411: Desfazer works with the automatic spacing on. Browser test "Desfazer com o espaçamento automático ligado"; the test with spacing off still passes.
- [ ] Stage 4 – T212: reload with the editor open shows "⚠ Feche e abra o editor de novo.". Browser test T212 updated to the new text (no click, no dialog).

## 7. Manual tests

Update the E: lines of T124, T212 and T411 in `TESTES-PENDENTES.md` (T124 and T181/T188 may need a new number if their cards were closed; new numbers at the end).
