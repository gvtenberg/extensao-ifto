# Fix the possible extension bugs found by browser tests (T365, T391, T227, T71/T404, T439, T525, T461, T515)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done in v0.53.1 (all stages; T391, T227, T71/T404, T461, T515: the test was wrong, T365: extension fixed)
- **Requested on:** 06/12/2026 · **Deadline or priority:** normal
- **Planned version:** next free one (check master); one round, one branch, stages as separate commits folded before the pull request

## 1. Goal (what for)

Three browser tests were written with `todo` because they found a possible extension bug (`docs/testes-automaticos-pendencias.md`). Fix each cause (or the test, if the extension is right) and take `todo` off. Five more tests found something that may be an extension bug ("To check" in `testes-automaticos-pendencias.md`): find out which side is wrong and fix it. Proof: `npm run testar-navegador` shows all these tests as pass. The fourth `todo`, T432, has its own spec: `docs/specs/feitas/ic-total-danfe-sem-ponto.md` (same round).

## 2. Out of scope

- T392 (the only skipped test: missing saved page of the Folha copy in the editor). Decided 06/12/2026: left out for now.
- Weak tests and wrong files: `docs/specs/testes-fracos-corrigir.md`. Old cards: `docs/specs/feitas/cartoes-desatualizados.md`.

## 3. Decisions to confirm

None.

## 4. Decided rules

- T227: if the extension is right and the fake SEI of the test is wrong, fix the test and the card, and say so in the reply (user, 06/12/2026).
- Fix only the failing path; keep tests of the case that already works (memory "Do not break what works").
- T71/T404, T439, T525, T461, T515: diagnose first with console lines and the saved real file (never guess). If the test is wrong, fix the test (and the card if it is out of date) and say so in the reply. If the extension is wrong, fix it in the same stage.

## 5. What changes

- **T365** (`sites/sei/sicaf-ic.js` ~l.311-320, `aoMudar`): `texto` is an array of nodes, so `texto.textContent = …` does nothing. Fix: replace the paragraph's text nodes (keep field, button and error span) with the new line. Test: `contratos-ic-d2.navegador.js` T365 (take `todo` off; its "second half" gap is listed apart).
- **T391** (`fundo/folha.js` l.18-21): the extension finds the section with the table (`secao`) and writes only it; the line "Palmas, … de …" is in another editable section, so it keeps the old date. Fix: after `montarFolha`, also change the date line in the other editable sections (reuse `linhaDaData` from `comum/folha-encaminhamento.js`; keep `montarFolha`'s own replace for the same-section case). Test: `sei-editor-a5.navegador.js` T391.
- **T227** (`sites/sei/espacamento-documento.js` l.57-64; rules in `comum/espacamento-documento.js`: `mesmoEspacamento`, `planejarEspacamento`): on reopening, the saved block is not seen as equal to the new plan, so the box returns. Stage 1 finds out why with console lines (saved HTML after "Salvar" in the fake SEI vs the new plan). If it is a limit of the fake SEI: fix the test + card T227 (already listed as out of date). If it is real: fix `mesmoEspacamento`. Test: `sei-editor-a1.navegador.js` T227.
- **T71/T404**: "Não encontrei o ateste desta nota" for note 3626 even with ateste 3384848 served. Check whether the test serves the ateste where the extension looks for it (tree node, frame) or whether the ateste search (`grep -rn "Não encontrei o ateste" sites/ comum/`) misses it.
- **T439**: after including an OB, "Próximo" and "Ver o resumo" do not answer. The OB 3400572 is simulated: first check the simulation, then the buttons.
- **T525**: "salvamento automático" writes no diagnostic line. Check whether the feature should write one (rule "Console messages, ALWAYS"); if yes, add the line.
- **T461**: at 520 px of height the window may start above the bottom of the IFTO bar. Check `evitarSobreposicao` (`comum/quadro.js`) with a short screen.
- **T515**: the Produtos note also shows the yellow warning, but the card says only Serviços. Read the rule in `docs/regras/` first; then fix the extension or the card.
- Sites: only `sei.ifto.edu.br` pages (saved copies in tests). No data read or written outside the SEI editor/window; nothing new on screen.
- Console: keep the `Extensão IFTO: …` lines; add one when a new branch is taken (e.g. "data da Folha trocada em outra seção").
- Reuse: `linhaDaData` (`comum/folha-encaminhamento.js`), `rodarNoEditor`/`editorGravar` (`fundo/folha.js`), `criar` of `janela`; no new shared helper.

## 6. Stages

Each: unit test if there is pure logic, take `todo` off the browser test, `npm test`, run only that browser test, commit locally.

- [x] Stage 1 – T365: fix the text change in `aoMudar`; browser test T365 passes.
- [x] Stage 2 – T391: change the date in the other sections; add a unit test of the date function; browser test T391 passes.
- [x] Stage 3 – T227: diagnose with console lines; fix the extension or the test + card; browser test T227 passes.
- [x] Stage 4 – T71/T404: diagnose and fix (extension or test).
- [x] Stage 5 – T439: diagnose and fix.
- [x] Stage 6 – T525 and T461: diagnose and fix (small, one commit each).
- [x] Stage 7 – T515: diagnose against the rule; fix the extension or the card.
- [x] Stage 8 – Run the whole `npm run testar-navegador` and `npm test` (with T432's stage); update the numbers in `docs/testes-automaticos-pendencias.md` and `docs/testes-automaticos.md`; version line in `docs/historico.md`.

## 7. Manual tests

None new: all these tests already exist (automated). If a card is wrong, fix its text in `TESTES-PENDENTES.md`.
