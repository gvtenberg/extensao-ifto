# Automated browser tests: map of the manual tests

**Sections**: How it works · Commands · Totals · Pages to save · Cards not yet checked

Spec `docs/specs/testes-no-navegador.md`. Which manual tests (GitHub cards open and closed + `TESTES-PENDENTES.md`) have an automated browser test, which stay manual and why. Cards are never closed because of an automated test (user, 05/12/2026).

## How it works

- `testes/navegador/mapa-testes.json`: per test, the stage (3 tree and process, 4 editor, 5 lists, windows, settings and the SICAF/CNPJ window in SEI, 6 Contratos.gov.br/IC, 7 SICAF, Simples, Compras, TCU sites) and, when needed, `situacao`: `manual` (with the reason), `não programado` (feature not in the code today: no test, user 05/12/2026) or `pergunta`.
- **Right file for each test** (06/12/2026, `npm test` checks it, `testes/arquivos-dos-testes.test.js`): `arquivos` in the map lists the saved files the test declares in `faltam(...)`; refresh it with `node scripts/arquivos-dos-testes.js --gravar`. Every process number of the test's card (`TESTES-PENDENTES.md`) must be in the name of one of those files, or the test has `outroArquivo` (the reason why, in Portuguese). A file is called "missing" only after `node scripts/ler-arquivo.js procurar <number>` found none of the card's numbers (the documents are inside the frames `_files/controlador_*.html`, not in the file names).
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
| manual | 46 |
| automático | 442 |
| não programado | 13 |
| a automatizar | 16 |

Manual only: T01 (outra extensão (SEI++)) · T02 (outra extensão (SEI++)) · T06 (pesquisa sobre o SEI real) · T07 (pesquisa sobre o SEI real) · T11 (instalar pelo GitHub) · T12 (atualização pelo GitHub) · T16 (troca real de unidade no SEI) · T22 (atualização pelo GitHub) · T26 (senhas salvas do Firefox) · T27 (instalar no Chrome) · T38 (atualização pelo GitHub) · T43 (ícone na barra do navegador) · T46 (atualização pelo GitHub) · T50 (menu do leitor de PDF do navegador) · T66 (atualização pelo GitHub) · T72 (login real no Gov.br) · T83 (instalar pela página do GitHub) · T87 (senhas salvas do Firefox) · T100 (precisa do editor real aberto em janela do navegador; o ajudante não serve essa janela) · T104 (certificado SerproID real) · T105 (certificado SerproID real) · T106 (certificado SerproID real) · T107 (certificado SerproID real) · T108 (login real no Gov.br) · T253 (cartão desatualizado: a duplicação hoje cria o documento sozinha (já coberto por T254, T258 e T315); o resto depende do SEI real) · T275 (o SEI real recusar o salvamento) · T300 (dois monitores) · T311 (leitor de PDF do Firefox) · T312 (só se o T311 (Firefox) falhar) · T326 (depende do pedido de permissão do navegador) · T327 (depende do pedido de permissão do navegador) · T353 (o preenchimento depende do jQuery e do select2 do site real do Contratos.gov.br) · T357 (PDF gerado pelo site real) · T358 (o preenchimento depende do jQuery e do select2 do site real do Contratos.gov.br) · T360 (login real no Gov.br) · T361 (login real no Gov.br) · T381 (o site real oferece mais UASGs) · T454 (julgamento visual (margens e cantos)) · T459 (julgamento visual (textos maiores)) · T467 (a rolagem para o lado não acontece no Chromium) · T490 (gerar o PDF em retrato depende do site e da permissão do Compras) · T491 (Ctrl+Z do CKEditor do Compras depende do site real) · T493 (o botão só é injetado com a permissão do site do Compras, que o Chromium de teste não dá) · T501 (inclusão do Sicaf com PDFs buscados em sites externos e a Folha no editor) · T502 (clique em Parar no meio de uma inclusão real) · T505 (sair do processo no SEI real).
<!-- /inventario -->

## Pages to save

**06/12/2026:** the list of files still missing, the possible extension bugs, the tests that need a fix and the out-of-date cards are in `docs/testes-automaticos-pendencias.md`. Files saved by the user on 06/12/2026 (all used): `SEI - 23236.021491_2026-10.html`, `ateste-3400587.html`, `NOTA_1-SEI-3400582.pdf` (T431), `SEI_IFTO - 3412700 - Folha de Encaminhamento.html` (T392), `Nota-HM-3626.pdf`, `ateste-nota-HM-3384848.html` (T71, T404, T63). New test files of the round: `sei-editor-a*`, `sei-listas-b*`, `c*`, `g*`, `h*`, `contratos-ic-d*`, `e*`, `h*`, `sites-f*`, `sei-editor-h2` (letter = group of the agent).

Pages the automated tests need and that are not in `ferramentas-de-teste/` (the tests are skipped until they exist). Each stage adds its lines: site, click path, file name.

Save with Ctrl+S, "Página web completa", into `ferramentas-de-teste/paginas-sei/` (PDFs into `notas-fiscais/`). Stage 3 pages saved by the user on 05/12/2026 (all checked, usable): `documento-assinado-sem-extensao.html` (T132), `ateste-3403068.html` + `notas-fiscais/nota-965.pdf` (T369, process `SEI - 23236.010366_2024-12.html`), `incluir-documento-restrito.html` (T255), `processo-documento-outra-unidade.html` (T256), `depois-de-salvar-documento-externo.html` (T259, T316, T374, T375; the tree after saving; the SEI's POST reply is built by the test), `processo-folha-pendente.html` + `empenho-2026NE195.pdf` (T390, T393), `processo-sem-folha.html` (T395), `consultar-alterar-processo.html` (T218, T219, T224).

Also saved (05/12/2026): `enviar-processo-sei.html`, `janela-atribuir-processo.html`, `concluir-processo.html`, `pesquisar-dentro-do-processo.html` (search inside the current process), `pesquisa-sei.html`, `painel-de-controle.html`, `acessibilidade-sei.html`, `SEI - Lixeira.html`, `SEI - Marcadores.html`, `SEI - Textos Padrão da Unidade CGOC_GAC_DAP_PAL_REI_IFTO.html`.

Saved on 05/12/2026 (all checked with `scripts/ler-arquivo.js`; processes by full number). Nothing is left to save from the stage 3–7 list.

- T63, T94, T85: `SEI - 23236.010039_2022-91.html` (Sicaf 3400098, Consulta 3400099 and Anexo 3400100 after Folha 248) with `notas-fiscais/sicaf-3400098.pdf` and `consulta-3400099.pdf`; also `SEI - 23236.003685_2025-44.html` (Sicaf 3409574, Consulta 3409575).
- T95: `SEI - 23236.003379_2026-99.html` (Sicaf 3412490 without PDF, Consulta, Anexo, then Folha 299).
- T338: process 23236.017252/2025-76 with `ateste-nota-9852-empenho-2026NE103-empresa-incorporada-alteracao-cnpj.html` and `notas-fiscais/009852.pdf` (same value R$ 24.868,02; CNPJ 44.914.992/0027-77 on the note, 19.444.651/0001-07 on the ateste).
- T153, T154: `SEI-ateste-nota-servicos.html` (Ateste 3379672, "Palmas, 09 de setembro de 2026", signed on 09/11/2026: wrong month, but already signed, so it does not show the "Assinar" step).
- Trees with all folders open (T313, T368, T419…T430, T434, T463…T468): 23236.001586/2022-85, 23236.017252/2025-76, 23236.010366/2024-12, 23236.021489/2026-32, 23236.021490/2026-67, 23236.023830/2025-11 (with Ateste 3388446 open), 23236.003685/2025-44 (fatura 5971, T372), 23236.027495/2022-70.
- PDFs: T71 `nota-fiscal-hm-processo-23236.023830_2025-1.pdf`; T332 the Sicaf and Consulta above; T352/T353 `ateste-processo-23236.010039.2022-91.html`.
- Editor: T272 Despacho 3412516; T163 Ofício 3412517; T227 Notificação 3412518; T393 Folhas 3412521 and 3412522; T293 comments: Termo de Referência 3378468 (process 23236.005567/2026-51) and Minuta de Edital 3384558 (`recuperacao-3384558/`, 19 comments by another person).
- T367: `SEI - 23236.016496_2023-70-documento-externo-completo.html` and `-editor.html`.
- Contratos.gov.br (T334…T356, T414): `paginas-contratos-ic-2026-12/` and `pagina-adesao-ata/`.

Manual tests whose E: line no longer matches the extension (texts or buttons changed; fix the card, never the test): T03, T04, T18, T20, T31, T32, T45, T47, T52, T62, T70, T94, T113, T140, T164, T166, T171, T182, T199, T210, T221, T223, T331, T340, T390, T415, T449, T463. (Cards fixed on 05/12/2026: the pending ones; the rest are closed cards, whose text lives only on GitHub; T45, T182, T331, T340, T390, T415, T449 checked or not verifiable, left as they are.)

Pages that do not work as saved (the form is swallowed by a pasted iframe at the top): `SEI-Novo-doc-externo.html`, `SEI-pagina-assinar-documento.html`.

## Cards not yet checked

Card review of 05/12/2026 (user will come back to each one). Cards fixed that day (T60 T71 T75 T84 T85 T187 on the same day, second pass; T115 T141 T143 T296 third pass): T49 T50 T51 T53 T57 T61 T64 T78 T81 T88 T92 T114 T116 T150 T214 T282 T283 T284 T285 T289 T303 T347 T351 T402. **Not checked or not fixed:**

- **Pending, checked against the code on 05/12/2026 (fifth pass):** T164, T210 and T340 fixed; T45, T166, T182, T199, T331, T390, T415 and T449 checked, texts still right (a check only reads names and flows in the code, it does not run the test). T45: "Permitir no SEI" is in `janela/index.html` (the first checker did not read `janela/`).
- **Found by `npm run conferir-cartoes`, checked on 05/12/2026 (fourth pass: T14 T196 T295 T334 fixed; the rest are names the code builds on the fly, buttons of other sites or the browser's own prompt, so cards are right):** T89, T93, T105, T339, T377, T396, T406, T407, T408, T416, T435, T78, T92. Run the script again to see what is left.
- **Closed cards** from the old list (text lives only on GitHub, not touched): T03, T04, T18, T20, T31, T32, T47, T52, T62, T70, T94, T113, T140, T171, T221, T223, T463.
- The script only sees names after "clique em", "botão" or ">"; other outdated text (e.g. results in the E: line) is not caught.
