# Automated browser tests: map of the manual tests

**Sections**: How it works · Commands · Totals · Pages to save

Spec `docs/specs/testes-no-navegador.md`. Which manual tests (GitHub cards open and closed + `TESTES-PENDENTES.md`) have an automated browser test, which stay manual and why. Cards are never closed because of an automated test (user, 05/12/2026).

## How it works

- `testes/navegador/mapa-testes.json`: per test, the stage (3 tree and process, 4 editor, 5 lists, windows, settings and the SICAF/CNPJ window in SEI, 6 Contratos.gov.br/IC, 7 SICAF, Simples, Compras, TCU sites) and, when needed, `situacao`: `manual` (with the reason), `não programado` (feature not in the code today: no test, user 05/12/2026) or `pergunta`.
- A test counts as automated when a `test('…')` name in `testes/navegador/*.navegador.js` cites its number (e.g. `'T30 – …'`). Cite a number only when the test checks what its "E:" line says.
- Stage split is by keywords in the title; a stage moves a test to the right stage or to `manual`/`não programado` when it reads the test.

- Helpers (`testes/navegador/ajudantes.js`): `abrirNavegador()` (waits for the default settings the extension writes at install, then `configurar(r, {…})` changes options), `abrirSei(r, file, { acao, arquivos: { 'name in tree': 'notas-fiscais/x.pdf' } })` (the PDF the SEI would return for that document), `botoesDaBarra(page)` (only visible buttons), `itensDaExtensao(page)` (every `data-extensao-ifto` element, text read through the shadow DOM). Saved pages keep the old extension's elements: they are removed before the extension runs.
- Saved processes: `SEI - 23236.005567_2026-51` is open in GAC/DAP/PAL/REI/IFTO (no feature on in "Automática"); `SEI - 23236.019425_2022-48` is closed in the unit.

## Commands

- `node scripts/inventario-testes.js`: totals (reads the cards with `gh`, read only).
- `node scripts/inventario-testes.js lista <situação|etapa>`: one line per test.
- `node scripts/inventario-testes.js md`: rewrites the totals below.
- Text of one test: `grep -A3 "### T123 " TESTES-PENDENTES.md`; if it is no longer there: `gh issue list --state all --search "T123 in:title" --json number` and `gh issue view <n>`.

## Totals

<!-- inventario -->
| Situation | Tests |
|---|---|
| pergunta | 4 |
| manual | 21 |
| a automatizar | 437 |
| automático | 3 |

Manual only: T01 (outra extensão (SEI++)) · T02 (outra extensão (SEI++)) · T11 (instalar pelo GitHub) · T12 (atualização pelo GitHub) · T22 (atualização pelo GitHub) · T27 (instalar no Chrome) · T38 (atualização pelo GitHub) · T43 (ícone na barra do navegador) · T46 (atualização pelo GitHub) · T66 (atualização pelo GitHub) · T72 (login real no Gov.br) · T104 (certificado SerproID real) · T105 (certificado SerproID real) · T106 (certificado SerproID real) · T107 (certificado SerproID real) · T108 (login real no Gov.br) · T300 (dois monitores) · T311 (leitor de PDF do Firefox) · T357 (PDF gerado pelo site real) · T360 (login real no Gov.br) · T361 (login real no Gov.br).
<!-- /inventario -->

## Pages to save

Pages the automated tests need and that are not in `ferramentas-de-teste/` (the tests are skipped until they exist). Each stage adds its lines: site, click path, file name.

- SEI, process `processo-duas-faturas-extensao-2-sicafs` (23236 with Fatura nº 2094 and 2126): open "Ateste Fatura Serviços 3388648" in the tree and save the right side as `paginas-sei/ateste-3388648-duas-faturas.html` (for T306, T309).
