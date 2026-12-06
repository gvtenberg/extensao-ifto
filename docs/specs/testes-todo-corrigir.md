# Fix the 3 browser tests marked `todo` (T365, T391, T227)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code (no open decisions)
- **Requested on:** 06/12/2026 · **Deadline or priority:** normal
- **Planned version:** next free one (check master); one round, one branch, stages as separate commits folded before the pull request

## 1. Goal (what for)

Three browser tests were written with `todo` because they found a possible extension bug (`docs/testes-automaticos-pendencias.md`). Fix each cause (or the test, if the extension is right) and take `todo` off. Proof: `npm run testar-navegador` shows these tests as pass. The fourth `todo`, T432, has its own spec: `docs/specs/ic-total-danfe-sem-ponto.md` (same round).

## 2. Out of scope

- T392 (the only skipped test: missing saved page of the Folha copy in the editor). Decided 06/12/2026: left out for now.
- Other weak tests listed in `testes-automaticos-pendencias.md`.

## 3. Decisions to confirm

None.

## 4. Decided rules

- T227: if the extension is right and the fake SEI of the test is wrong, fix the test and the card, and say so in the reply (user, 06/12/2026).
- Fix only the failing path; keep tests of the case that already works (memory "Do not break what works").

## 5. What changes

- **T365** (`sites/sei/sicaf-ic.js` ~l.311-320, `aoMudar`): `texto` is an array of nodes, so `texto.textContent = …` does nothing. Fix: replace the paragraph's text nodes (keep field, button and error span) with the new line. Test: `contratos-ic-d2.navegador.js` T365 (take `todo` off; its "second half" gap is listed apart).
- **T391** (`fundo/folha.js` l.18-21): the extension finds the section with the table (`secao`) and writes only it; the line "Palmas, … de …" is in another editable section, so it keeps the old date. Fix: after `montarFolha`, also change the date line in the other editable sections (reuse `linhaDaData` from `comum/folha-encaminhamento.js`; keep `montarFolha`'s own replace for the same-section case). Test: `sei-editor-a5.navegador.js` T391.
- **T227** (`sites/sei/espacamento-documento.js` l.57-64; rules in `comum/espacamento-documento.js`: `mesmoEspacamento`, `planejarEspacamento`): on reopening, the saved block is not seen as equal to the new plan, so the box returns. Stage 1 finds out why with console lines (saved HTML after "Salvar" in the fake SEI vs the new plan). If it is a limit of the fake SEI: fix the test + card T227 (already listed as out of date). If it is real: fix `mesmoEspacamento`. Test: `sei-editor-a1.navegador.js` T227.
- Sites: only `sei.ifto.edu.br` pages (saved copies in tests). No data read or written outside the SEI editor/window; nothing new on screen.
- Console: keep the `Extensão IFTO: …` lines; add one when a new branch is taken (e.g. "data da Folha trocada em outra seção").
- Reuse: `linhaDaData` (`comum/folha-encaminhamento.js`), `rodarNoEditor`/`editorGravar` (`fundo/folha.js`), `criar` of `janela`; no new shared helper.

## 6. Stages

Each: unit test if there is pure logic, take `todo` off the browser test, `npm test`, run only that browser test, commit locally.

- [ ] Stage 1 – T365: fix the text change in `aoMudar`; browser test T365 passes.
- [ ] Stage 2 – T391: change the date in the other sections; add a unit test of the date function; browser test T391 passes.
- [ ] Stage 3 – T227: diagnose with console lines; fix the extension or the test + card; browser test T227 passes.
- [ ] Stage 4 – Run the whole `npm run testar-navegador` and `npm test` (with T432's stage); update the numbers in `docs/testes-automaticos-pendencias.md` and `docs/testes-automaticos.md`; version line in `docs/historico.md`.

## 7. Manual tests

None new: T365, T391 and T227 already exist (automated). If the card of T227 is wrong, fix its text in `TESTES-PENDENTES.md`.
