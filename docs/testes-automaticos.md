# Automated browser tests: map of the manual tests

**Sections**: How it works · Commands · Totals (pages to save and cards not yet checked: `testes-automaticos-paginas.md`)

Spec `docs/specs/feitas/testes-no-navegador.md`. Which manual tests (GitHub cards open and closed + `TESTES-PENDENTES.md`) have an automated browser test, which stay manual and why. Cards are never closed because of an automated test (user, 05/12/2026).

## How it works

- `testes/navegador/mapa-testes.json`: per test, the stage (3 tree and process, 4 editor, 5 lists, windows, settings and the SICAF/CNPJ window in SEI, 6 Contratos.gov.br/IC, 7 SICAF, Simples, Compras, TCU sites) and, when needed, `situacao`: `manual` (with the reason), `não programado` (feature not in the code today: no test, user 05/12/2026) or `pergunta`.
- **Right file for each test** (06/12/2026, `npm test` checks it, `testes/arquivos-dos-testes.test.js`): `arquivos` in the map lists the saved files the test declares in `faltam(...)`; refresh it with `node scripts/arquivos-dos-testes.js --gravar`. Every process number of the test's card (`TESTES-PENDENTES.md`) must be in the name of one of those files, or the test has `outroArquivo` (the reason why, in Portuguese). A file is called "missing" only after `node scripts/ler-arquivo.js procurar <number>` found none of the card's numbers (the documents are inside the frames `_files/controlador_*.html`, not in the file names).
- A test counts as automated when a `test('…')` name in `testes/navegador/*.navegador.js` cites its number (e.g. `'T30 – …'`). Cite a number only when the test checks what its "E:" line says.
- Stage split is by keywords in the title; a stage moves a test to the right stage or to `manual`/`não programado` when it reads the test.

- Helpers (`testes/navegador/ajudantes.js`): `abrirNavegador()` (waits for the default settings the extension writes at install, then `configurar(r, {…})` changes options), `abrirSei(r, file, { acao, arquivos: { 'name in tree': 'notas-fiscais/x.pdf' } })` (the PDF the SEI would return for that document), `botoesDaBarra(page)` (only visible buttons), `itensDaExtensao(page)` (every `data-extensao-ifto` element, text read through the shadow DOM). Saved pages keep the old extension's elements: they are removed before the extension runs.
- Speed (23/12/2026): `npm run testar-navegador` runs one process per test, up to 12 at once (with 14 on 12 processors, tests failed by timing) (fewer with little free RAM or few processors; `TESTES_PARALELOS=n` sets the number). Each process uses its own copy of the extension. A test that fails only in the full run: run it alone before changing code.
- Test files (stage 3): `sei-processo` (bar, T30/T225/T462), `sei-geral` (password, process data, Público), `sei-documento-externo` (external document, dragging files), `sei-documento-incluido` (included document opens on the right, notice colours), `sei-sicaf` (notes window, SICAF search, signature-list items), `sei-arvore` (copy menu, Direção-Geral list, duplicate).
- Shared pieces in `ajudantes.js` (05/12/2026; use them, never copy): `seiFalso(r, { processo })` (fake SEI for Incluir Documento, upload and Salvar: `r.salvos`, `r.enviados`, `r.demora`), `soltar` (drop files), `lerJanela` / `esperarJanela` / `naJanela` (last extension window), `documentoAberto`, `responderAcao` (answer one SEI `acao`), `abrirEndereco` (any SEI address, e.g. login.php), `fingirPermissao` (optional site permission), `copiado` (clipboard), `esperar` / `ate`, `lerSalvo` / `textoSalvo` / `respostaHtml`, `hoje`, `comConsola`.
- Saved processes: `SEI - 23236.005567_2026-51` is open in GAC/DAP/PAL/REI/IFTO (no feature on in "Automática"); `SEI - 23236.019425_2022-48` is closed in the unit.

## Commands

- `node scripts/inventario-testes.js`: totals (reads the cards with `gh`, read only).
- `node scripts/inventario-testes.js lista <situação|etapa>`: one line per test.
- `node scripts/inventario-testes.js md`: rewrites the totals below.
- `node scripts/inventario-testes.js texto T12 T30 …`: the F/E lines of several tests at once (file or card).
- `node scripts/sondar-pagina.js <page> [acao] [settings JSON] [wait ms]`: opens a saved SEI page with the extension and prints the bar buttons, extension items, console lines and SEI requests (grouped). Use it instead of writing a one-off probe (saves tokens, 05/12/2026).
- `npm run testar-navegador` prints only failures, todo, skipped and the totals (`testes/navegador/relatorio.js`); for one file with every test: `node --test --test-reporter=spec testes/navegador/<file>`.
- Text of one test: `grep -A3 "### T123 " TESTES-PENDENTES.md`; if it is no longer there: `gh issue list --state all --search "T123 in:title" --json number` and `gh issue view <n>`.

## Totals

<!-- inventario -->
| Situation | Tests |
|---|---|
| pergunta | 4 |
| manual | 46 |
| automático | 442 |
| não programado | 13 |
| a automatizar | 16 |

Manual only: T01 (outra extensão (SEI++)) · T02 (outra extensão (SEI++)) · T06 (pesquisa sobre o SEI real) · T07 (pesquisa sobre o SEI real) · T11 (instalar pelo GitHub) · T12 (atualização pelo GitHub) · T16 (troca real de unidade no SEI) · T22 (atualização pelo GitHub) · T26 (senhas salvas do Firefox) · T27 (instalar no Chrome) · T38 (atualização pelo GitHub) · T43 (ícone na barra do navegador) · T46 (atualização pelo GitHub) · T50 (menu do leitor de PDF do navegador) · T66 (atualização pelo GitHub) · T72 (login real no Gov.br) · T83 (instalar pela página do GitHub) · T87 (senhas salvas do Firefox) · T100 (precisa do editor real aberto em janela do navegador; o ajudante não serve essa janela) · T104 (certificado SerproID real) · T105 (certificado SerproID real) · T106 (certificado SerproID real) · T107 (certificado SerproID real) · T108 (login real no Gov.br) · T253 (cartão desatualizado: a duplicação hoje cria o documento sozinha (já coberto por T254, T258 e T315); o resto depende do SEI real) · T275 (o SEI real recusar o salvamento) · T300 (dois monitores) · T311 (leitor de PDF do Firefox) · T312 (só se o T311 (Firefox) falhar) · T326 (depende do pedido de permissão do navegador) · T327 (depende do pedido de permissão do navegador) · T353 (o preenchimento depende do jQuery e do select2 do site real do Contratos.gov.br) · T357 (PDF gerado pelo site real) · T358 (o preenchimento depende do jQuery e do select2 do site real do Contratos.gov.br) · T360 (login real no Gov.br) · T361 (login real no Gov.br) · T381 (o site real oferece mais UASGs) · T454 (julgamento visual (margens e cantos)) · T459 (julgamento visual (textos maiores)) · T467 (a rolagem para o lado não acontece no Chromium) · T490 (gerar o PDF em retrato depende do site e da permissão do Compras) · T491 (Ctrl+Z do CKEditor do Compras depende do site real) · T493 (o botão só é injetado com a permissão do site do Compras, que o Chromium de teste não dá) · T501 (inclusão do Sicaf com PDFs buscados em sites externos e a Folha no editor) · T502 (clique em Parar no meio de uma inclusão real) · T505 (sair do processo no SEI real).
<!-- /inventario -->
