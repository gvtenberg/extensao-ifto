# Automated browser tests: map of the manual tests

**Sections**: How it works · Commands · Totals · Pages to save

Spec `docs/specs/testes-no-navegador.md`. Which manual tests (GitHub cards open and closed + `TESTES-PENDENTES.md`) have an automated browser test, which stay manual and why. Cards are never closed because of an automated test (user, 05/12/2026).

## How it works

- `testes/navegador/mapa-testes.json`: per test, the stage (3 tree and process, 4 editor, 5 lists, windows, settings and the SICAF/CNPJ window in SEI, 6 Contratos.gov.br/IC, 7 SICAF, Simples, Compras, TCU sites) and, when needed, `situacao`: `manual` (with the reason), `não programado` (feature not in the code today: no test, user 05/12/2026) or `pergunta`.
- A test counts as automated when a `test('…')` name in `testes/navegador/*.navegador.js` cites its number (e.g. `'T30 – …'`). Cite a number only when the test checks what its "E:" line says.
- Stage split is by keywords in the title; a stage moves a test to the right stage or to `manual`/`não programado` when it reads the test.

- Helpers (`testes/navegador/ajudantes.js`): `abrirNavegador()` (waits for the default settings the extension writes at install, then `configurar(r, {…})` changes options), `abrirSei(r, file, { acao, arquivos: { 'name in tree': 'notas-fiscais/x.pdf' } })` (the PDF the SEI would return for that document), `botoesDaBarra(page)` (only visible buttons), `itensDaExtensao(page)` (every `data-extensao-ifto` element, text read through the shadow DOM). Saved pages keep the old extension's elements: they are removed before the extension runs.
- Speed: 4 files run at once (`--test-concurrency=4` in `package.json`; 12-core, 16 GB computer: 79 s; 6 at once is no faster, the longest file sets the time). Each process uses its own copy of the extension.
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
| manual | 27 |
| a automatizar | 380 |
| não programado | 6 |
| automático | 53 |

Manual only: T01 (outra extensão (SEI++)) · T02 (outra extensão (SEI++)) · T06 (pesquisa sobre o SEI real) · T07 (pesquisa sobre o SEI real) · T11 (instalar pelo GitHub) · T12 (atualização pelo GitHub) · T16 (troca real de unidade no SEI) · T22 (atualização pelo GitHub) · T26 (senhas salvas do Firefox) · T27 (instalar no Chrome) · T38 (atualização pelo GitHub) · T43 (ícone na barra do navegador) · T46 (atualização pelo GitHub) · T66 (atualização pelo GitHub) · T72 (login real no Gov.br) · T83 (instalar pela página do GitHub) · T104 (certificado SerproID real) · T105 (certificado SerproID real) · T106 (certificado SerproID real) · T107 (certificado SerproID real) · T108 (login real no Gov.br) · T300 (dois monitores) · T311 (leitor de PDF do Firefox) · T357 (PDF gerado pelo site real) · T360 (login real no Gov.br) · T361 (login real no Gov.br) · T467 (a rolagem para o lado não acontece no Chromium).
<!-- /inventario -->

## Pages to save

Pages the automated tests need and that are not in `ferramentas-de-teste/` (the tests are skipped until they exist). Each stage adds its lines: site, click path, file name.

Save with Ctrl+S, "Página web completa", into `ferramentas-de-teste/paginas-sei/` (PDFs into `notas-fiscais/`). Stage 3 pages saved by the user on 05/12/2026 (all checked, usable): `documento-assinado-sem-extensao.html` (T132), `ateste-3403068.html` + `notas-fiscais/nota-965.pdf` (T369, process `SEI - 23236.010366_2024-12.html`), `incluir-documento-restrito.html` (T255), `processo-documento-outra-unidade.html` (T256), `depois-de-salvar-documento-externo.html` (T259, T316, T374, T375; the tree after saving; the SEI's POST reply is built by the test), `processo-folha-pendente.html` + `empenho-2026NE195.pdf` (T390, T393), `processo-sem-folha.html` (T395), `consultar-alterar-processo.html` (T218, T219, T224).

Also saved (05/12/2026): `enviar-processo-sei.html`, `janela-atribuir-processo.html`, `concluir-processo.html`, `pesquisar-dentro-do-processo.html` (search inside the current process), `pesquisa-sei.html`, `painel-de-controle.html`, `acessibilidade-sei.html`, `SEI - Lixeira.html`, `SEI - Marcadores.html`, `SEI - Textos Padrão da Unidade CGOC_GAC_DAP_PAL_REI_IFTO.html`.

Pages that do not work as saved (the form is swallowed by a pasted iframe at the top): `SEI-Novo-doc-externo.html`, `SEI-pagina-assinar-documento.html`.
