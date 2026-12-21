# Items found for stages 4-7 (limpeza-codigo-repetido)

**Sections**: Stage 4 · Stage 5 · Stage 6 · Stage 7

Report-only search, 21/12/2026, over commit 31bc9a8. H = high (join without asking, D4), M = medium (ask; stage 4 already answered: all, D11). Line numbers may drift: grep before editing. Delete this file at stage 8.

## Stage 4

1. H `noEditor(assunto, acharEditor, fn)` + `falhaNoEditor(assunto, msg)` in `sites/sei/editor-numeracao.js`: the try / acharEditor / "editor não encontrado" / catch block in ~30 functions of `editor-agu`, `-caixas`, `-digitacao`, `-espacamento`, `-estilos`, `-numeracao`, `-tabelas`.
2. H `vigiarEditor(ed, marca, contar)` (editor-numeracao.js): flag + `change:data` + 1500 ms + postMessage in editor-agu:142, editor-caixas:131, editor-numeracao:38.
3. H `caixaEditor.ouvirEditor(marca, aoReceber, preparar)`: message listener + preparar + quandoRemontar in numeracao-caixas:108, numeracao-edital:49, formatacao-agu:115.
4. H `carregarNoEditor(alvo, arquivos, { comNumeracao, comCaixas })` in fundo/editor.js: the "editorNumeracao exists?" check at :38, :60, :80, :91, :115 (estilos loads ajudas twice).
5. H `acaoNoEditor(remetente, modulo, acoes, acao, dado)` in fundo/editor.js: :43-50 and :67-74.
6. H `ajudas.tirarBlocoDaMarca(html, marca)` / `blocoDaMarca`: espacamento-documento:33, todos-os-estilos:77; M fundo/editor.js:256 (Desfazer, retest T411).
7. H export `ajudas.semInvisiveis` (INVISIVEIS): conferir-documento:144, 208, 269; data-documento:48; editor-espacamento:28 (not :11).
8. M `ajudas.raizEditavel(editor, nome)`: editor-caixas:21, editor-minuta:17, editor-preencher:38, editor-espacamento:95, editor-estilos:143, editor-numeracao:82.
9. M `ajudas.esperarEditorSei()` → `{ ck5, ck4 }`: editor-minuta:10-31, editor-preencher:15-26; root names fallback also editor-espacamento:88.
10. H `salvamentoAutomatico.mesmosComentarios(a, b)`: comum/salvamento-automatico:32, sites/sei/salvamento-automatico:134, 287.
11. H use `lerEditor()` in sites/sei/salvamento-automatico:344, 374, 380, 410, 428.
12. H local `caixaDaCopia()`: salvamento-automatico:412 and 424.
13. H formatacao-agu:50 uses `aviso.trocarExplicacao(texto)`.
14. M `caixaEditor.pedirAoFundo` in numeracao-edital:53, tabelas:12.
15. M `caixaEditor.TEXTO_DESFAZER` / `TEXTO_SALVAR`: numeracao-caixas:14, formatacao-agu:14, conferir-documento:238, espacamento-documento:90.
16. M `painelRevisao.revisarNoEditor({...})`: numeracao-caixas:62-98, formatacao-agu:64-101.
17. M `textoDoModelo(paragrafo, troca)` in editor-numeracao.js: editor-caixas:61, editor-estilos:27, editor-agu:21.
18. M `primeiroParagrafo(editor, { raizes, principalPrimeiro, aceitar })`: editor-numeracao:80, editor-estilos:139, editor-espacamento:137.
19. H `tirarDeTodas(editor, tem, tirar)`: editor-espacamento:209, editor-estilos:132.
20. M `gravarEConferir` + `secaoPeloNome` in fundo/editor.js: :123, :181, :223, :288; find by name at 189, 195, 202, 237, 253, 297.
21. H local `cssDoBloco(texto)`: espacamento-documento:238 and 244.
22. M `ajudas.classeDe(atributos)` (both quotes): conferir-documento:147, todos-os-estilos:110.
23. M conferir-documento:255 `escaparHtml` → `ajudas.escapar` (test the header lines).
24. H existing helpers: conferir-documento:406 `doisDigitos`; editor-caixas:195 `esperar`; sites/sei/conferir-documento:31 `esperar(10000).then(() => null)`; conferir-documento:237 and caixa-editor:128 `plural`.
25. M caixa-editor:69-73, 161-192 drag → extend `tornarMovel` with `{ alca, aoMover, limiar: 5 }`.

## Stage 5

0. Fixed in 31bc9a8: arrastar-ordem-bancaria:70 used the old name `numeroSei`. Also `sei-pedidos.js:485 regrasPagamento` is unused.
1. H sei-pedidos `abrirExternoNovo` (:120) built on `abrirIncluir` (:130) + `formularioDoTipo(..., '-1')` (:146).
2. M `escolherTipoDoExterno(lida, idSerie)`: sei-pedidos:176 and :476.
3. H `arrastarOrdemBancaria.lerPdf` → `{ texto, bytes, dados }` used by ordem-bancaria:111-126.
4. H `arrastarOrdemBancaria.vaziosDaUnidade(completa, dados, opcoes)`: arrastar-ordem-bancaria:46-66, ordem-bancaria:303-319.
5. H `aberta.mostrarErro(texto)` in `janela.abrir` (sicaf-janela.js): duplicar-documento:46, 105; folha-encaminhamento:60; arrastar-arquivos:390; sei-pedidos:575; sicaf-cnpj:294; compras-ifto:267.
6. H same regex in ordem-bancaria:121 and documento-externo:265 → one helper; M move to `sicaf.numeroSei`.
7. H `sei.unidadeDaPagina(doc)` (comum/sei.js, '' if missing): 11 files read `lnkInfraUnidade` (also stage 7 item 19; cnpj-selecionado already has `unidadeDaPagina`, reuse it).
8. H `pdfTexto.comPdf(bytes, fn)`: pdf-texto:46, chave-imagem:57, 93.
9. H `seiPedidos.documentoADireita()`: sei-pedidos:363, 507; arrastar-arquivos:110; lista-assinaturas:388.
10. H use `menuDocumento.arvoreCompletaOuMesma`: arrastar-ordem-bancaria:47, ordem-bancaria:304, instrumento-cobranca:239.
11. M move sicaf.js `comEndereco` / `leituraDoDocumento` (:159-173) to sei-pedidos; Folha uses them (folha-encaminhamento:100, 144).
12. H duplicar-documento:34 `semRepetidos` → `ajudas.semRepetir`.
13. H duplicar-documento:248, 253 → `ajudas.esperar(300)`.
14. H duplicar-documento:131 → `documentoExterno.ehDocumentoInternoNovo`.
15. M `sei.htmlDaResposta(resposta)` (charset): dados-processo:16-27, sei-pedidos:13-40.
16. H pass the link to `pedirAoSei` without `new URL(...)`: sei-pedidos:122, 132, 465; duplicar-documento:56; compras-ifto:236, 311.
17. M one cents parser: nota-empenho:16, ic-contratos:11, ic-nota:67 (see stage 6 item 7).
18. M `ajudas.esperarAte(teste, opcoes)`: sei-pedidos:350, 437, 497, 592; duplicar-documento:236; documento-externo:96; ajudas.acharEditor:46.
19. M one wait for `selHipoteseLegal`: documento-externo:93, duplicar-documento:235.
20. M `seiPedidos.valorDoCampo(formulario, seletor)`: sei-pedidos:219, 241; duplicar-documento:59.
21. M `alterarSituacao` (sei-pedidos:642) uses `mensagemDoSei` (documentos-pagamento:65) extended to `.infraErro`.
22. M folha-encaminhamento:13 `umaLinha` → `ajudas.textoDoHtml`.
23. M folha `mesmaEmpresa` (:57) uses `sicaf.nomesParecidos` (sicaf-ateste:89).
24. H drop re-exports: sei.js:320 (`esperar`, `escapar`, `doisDigitos`), documentos-pagamento:85, caixa-editor:384 `unidadeAberta`; callers use ajudas/sei directly.
25. M `seiPedidos.abrirNaArvore(id)` (sei-pedidos:364) used by ordem-bancaria:275, 395.

## Stage 6

1. M `botaoNaSelecao({...})` in comum/quadro.js: cnpj-selecionado:17-101, compras/habilitacao:13-66.
2. M `sicafRelatorio.pesquisarCnpj`: sicaf/consulta:118, sicaf/nivel1:50.
3. H `pegarPdfComNovasTentativas(elemento, 3)` in sicaf/relatorio.js: consulta:66, 91; M nivel1:39.
4. H `ajudas.soDigitos`: compras-ifto:108; sicaf-ic:291; lista-contratos:187; cgu/certidao:14, 39, 64; also busca-habilitacao:37, bloco-assinatura:53.
5. H move `formatarCnpj` and `cnpjValido` to ajudas (re-export in sicaf-cnpj): ic-contratos:334, lista-contratos:16, documento-externo:162.
6. H `ajudas.paraBase64` / `deBase64` / `ehPdf`: sicaf-inclusao:104 (original), portal-nfse/leitura:15, ic-pagina:296; M cgu/captura-pdf:13 (no ajudas there).
7. M `ajudas.centavos` / `valorDeCentavos`: sicaf-ateste:174, 272; ic-nota:318; nota-empenho:16.
8. H one IC object from the background reply: instrumento-cobranca:228, sicaf-ic:110.
9. H instrumento-cobranca:239 → `arvoreCompletaOuMesma`.
10. M `menuDocumento.arvoreComFolha(lida)`: sicaf:185, folha-encaminhamento:79.
11. M `seiPedidos.lerAtesteDoSei(doc)`: sicaf:154, folha-encaminhamento:90.
12. H `ultimaFolha(documentos)` in sicaf-arvore: sicaf-arvore:67, sicaf-inclusao:180, sicaf-selecao:173; M `trechoEntreFolhas`: sicaf-arvore:173, sicaf-selecao:162.
13. M `#crudTable` helpers into quadro-contratos: busca-ic:13, 85, 140; quadro-contratos:46, 61; lista-contratos:38.
14. M `quadroContratos.colunaPorTitulo`: lista-contratos:38, minutas-empenho:36, busca-ic:118.
15. H `trocarUasg.uasgDaPagina(document)`: lista-contratos:82, mudar-ug:15.
16. H `ajudas.trocarTexto` + `ajudas.vigiarPagina`: apropriacao-janela:18, 96; apropriacao-situacoes:38, 68.
17. H compras-ifto:246 → `esperar`; ic-pagina:110 → `ate()` + one `opcoesValidas()` (:88, :114).
18. M `ajudas.escreverNoCampo`: portal-nfe/leitura:26, portal-nfse/leitura:41, meudanfe/leitura:11, simples-nacional/consulta:67.
19. M `portalNfe.rodarNaPagina({...})`: the 3 NF-e/NFS-e reading pages.
20. M `habilitacao.comecarPagina(nome)`: receita/comprovante:6, portal/sancoes:5, cgu/certidao:6.
21. M `quadro.destacar(el, cor)`: compras/aviso:70, 94; contratos/aviso-ic:27; quadro-contratos:79.
22. M compras/aviso:25 → `avisoDoSite.criarAviso` with a position option.
23. M `sicaf.sicafAutomatico(opcoes, unidade)`: instrumento-cobranca:21, sicaf:138, sicaf-cnpj:22.
24. M instrumento-cobranca:174 → `regrasIc.nomeParaEscolha` (changes a text); sicaf-ateste:65 → `ajudas.empenhoCurto`.
25. M `sei.idDoDocumentoNoEndereco`: compras-ifto:174, salvamento-automatico:16, conferir-documento:390.

## Stage 7

1. Same as stage 4 item 4.
2. H file lists as constants in fundo/base.js (`ARQUIVOS_AVISO_COMPRAS`, `_REGRAS_SICAF`, `_CONSULTA_SICAF`, `_AVISO_IC`): base:70; busca-sicaf:149, 176, 192, 198, 216, 218; busca-ic:142, 153, 169; busca-habilitacao:164.
3. M `janelaAssinar.conferirEPerguntar(documentos, opcoes)`: bloco-assinatura:20-32, 78; lista-assinaturas:166.
4. H `ajudas.comPrazo(promessa, ms)`: bloco-assinatura:20, lista-assinaturas:168, sicaf-busca:28, conferir-documento:34.
5. M `ligarBotaoDePermissao({...})` in configuracoes/index.js: 6 copies at :113-174.
6. M `injetarAoAbrir({...})` in fundo/base.js: compras-ifto:7, titulo-vertical:128; busca-habilitacao:415, impressao:111.
7. M `entregarAUmaAbaDoSei(recado, opcoes)`: fundo.js:248, busca-ic:51, 256.
8. H `aoLadoDe(aba)`: busca-sicaf:48, busca-ic:18, 201, busca-habilitacao:233.
9. H `fecharAba(id)`: busca-habilitacao:226, 234, 401; busca-ic:111; busca-nota:22; busca-sicaf:120; busca-tcu:10, 118; preencher-ic:74.
10. M use `lerTarefaGuardada` / `gravarTarefaGuardada`: fundo/compras-ifto:57, 72, 90, 101; busca-ic:207-233; folha:156, 158, 175.
11. H one `onStartup` with `CHAVES_APAGAR_AO_INICIAR`: busca-ic:6, 28, 197; busca-sicaf:9; compras-ifto:95.
12. Same as stage 4 item 5.
13. M fundo/compras-ifto:76 uses `rodarNoEditor`; `rodarNaPagina` base for `naPaginaIc`.
14. M `seguirEntradaDoContratos(...)`: busca-ic:158, 215.
15. H one `abrirConfiguracoes(grupo)`: fundo.js:138, 196.
16. M lista-direcao:15 uses `listaAssinaturas.numeroDoRotulo` with `(?:^|\s)`.
17. H `listaAssinaturas.acaoDaTecla(evento)`: lista-assinaturas:456, lista-assinaturas-teclas:78 (check manifest).
18. M signing list panel to `janela.abrir` or `criarQuadro`: lista-assinaturas:37-579; barra-extensao:13-55.
19. Same as stage 5 item 7.
20. H `sei.trocarEscolhaNoSei(ligada)`: janela/index:30, configuracoes/index:33.
21. Same as stage 6 item 4.
22. H `ajudas.semRepetir`: busca-sicaf:22, busca-tcu:91, lista-assinaturas:92.
23. H use `SEI` constant: busca-ic:51, 256.
