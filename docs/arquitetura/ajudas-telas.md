# Shared helpers: SEI, documents, invoices and other sites

Second part of `ajudas.md` (general, background and windows are there); same rules.

| Step | Use | File |
| --- | --- | --- |
| Why the SEI did not save an external document (console lines and the message for the window) | `recusaDoSei` | `sites/sei/sei-pedidos.js` |
| List of red and yellow notices of a check | `ajudas.criarAvisos()` → `{ avisos, vermelho, amarelo }` | `comum/ajudas.js` |
| Contract header on a Contratos.gov.br screen | `instrumentoCobranca.cabecalhoDaPagina(document)` | `comum/ic-contratos.js` |
| Key of the signing list shortcut (Alt+→ next, Alt+← previous) | `listaAssinaturas.acaoDaTecla(evento)` | `comum/lista-assinaturas.js` |
| Before signing: read a SEI document (20 s) and list what is divergent; ask about the divergent documents of a group | `janelaAssinar.lerParaAssinar(link, opcoes, unidade)`, `perguntarDivergencias(doGrupo, linhas)` | `sites/sei/janela-assinar.js` |
| Turn the extension on or off for the open SEI version | `sei.trocarEscolhaNoSei(ligada)` | `comum/sei.js` |
| Feature on in this unit | `sei.funcaoLigada(opcoes, nome, unidade)` | `comum/sei.js` |
| Open a process in the SEI (quick search) | `sei.pesquisaRapida(numero)`, `sei.temPesquisaRapida()` | `comum/sei.js` |
| Open unit, process open on the page, Controle de Processos, tree name (50 letters) | `sei.unidadeAberta`, `processoAbertoNaPagina`, `ehControleDeProcessos`, `nomeNaArvore` | `comum/sei.js` |
| Editor page: listen to the part that runs in the editor and prepare it again when it remounts; "Confira e salve" texts; list review panel (digitados, AGU) | `caixaEditor.ouvirEditor(marca, aoReceber, preparar)`, `TEXTO_SALVAR`, `TEXTO_DESFAZER`; `painelRevisao.revisarNoEditor({...})` | `sites/sei/caixa-editor.js`, `sites/sei/painel-revisao.js` |
| Same comments in two saved versions | `salvamentoAutomatico.mesmosComentarios(a, b)` | `comum/salvamento-automatico.js` |
| Window on the SEI page | `janela.abrir({ titulo, conteudo, botoes, aoCancelar })`, `janela.criar(tag, props, filhos)`, `mensagemRapida` | `sites/sei/sicaf-janela.js` |
| Button in the IFTO bar | `barra.botao(id, { texto, titulo, ordem, aoClicar })`, `barra.mostrar(id, visivel)` | `sites/sei/barra-extensao.js` |
| Tree of the open process; wait for it; watch tree and right area reloads | `seiPedidos.arvoreAberta`, `arvoreDoProcesso`, `esperarArvore`, `vigiarQuadros`, `lerArvoreAtual`, `recarregarArvore` | `sites/sei/sei-pedidos.js` |
| Tree with closed folders opened | `menuDocumento.arvoreCompleta(lida)` | `sites/sei/menu-documento.js` |
| SEI page or file without a screen; send a form; Incluir Documento with all types (not only the ones used in the unit) | `seiPedidos.todosOsTiposDoIncluir`, `pedirAoSei`, `baixar`, `baixarPdf`, `enviar`, `lerHtml` | `sites/sei/sei-pedidos.js` |
| Add external documents (new or blank), with progress window | `seiPedidos.incluirExternos`, `anexarAoExterno`, `incluirNaJanela`; then `abrirIncluido`, `abrirDepoisDeAnexar` | `sites/sei/sei-pedidos.js` |
| Reopen or conclude a process | `seiPedidos.alterarSituacao(lida, 'procedimento_reabrir' \| 'procedimento_concluir')`, `linkReabrirNaBarra` | `sites/sei/sei-pedidos.js` |
| OB PDF dragged onto the tree or a blank document (reading, blank of the same NF, line for the list) | `arrastarOrdemBancaria.ler`, `avisoDoVazio`; rules `ordemBancaria.linhaArrastada`, `avisoDoVazio` | `sites/sei/arrastar-ordem-bancaria.js`, `comum/ordem-bancaria.js` |
| Empenho PDF (SIAFI) of a note: read, latest version, compare with note and ateste; find it in the tree, notice and SEI number field | `notaEmpenho.lerNotaEmpenho`, `maisRecente`, `conferirComEmpenho`; `notaEmpenhoArvore.procurar`, `bloco` | `comum/nota-empenho.js`, `sites/sei/nota-empenho-arvore.js` |
| PDF text | `pdfTexto.textoDoPdf(bytes)`, `lerPdf` | `sites/sei/pdf-texto.js` |
| Editor notice box (change its text while on screen: `caixa.trocarExplicacao`), things to redo when the editor remounts, failed background reply as `{ ok: false, erro }` | `caixaEditor.criarCaixa`, `quandoRemontar`, `plural`, `falha(resposta)` | `sites/sei/caixa-editor.js` |
| Editor notice for something the extension already did, with grey "Desfazer" and then "Refazer" (v0.56.4) | `caixaEditor.avisoDeDesfazer` | `sites/sei/caixa-editor.js` |
| One-click "Corrigir…" notice: after the click "✓ …" with "Desfazer" and "Refazer"; it reads the editor parts before and after and undoes only what it changed (v0.56.4) | `caixaEditor.corrigirComDesfazer` | `sites/sei/caixa-editor.js` |
| Tree keeps its sideways position when the extension opens a document | `lerRolagemLateral`, `manterRolagemLateral` (inside `abrirNaArvoreNova`) | `sites/sei/sei-pedidos.js` |
| **Any external document the extension adds**: find the empty document of the process that should receive it. Every new kind of document passes `tipo`, `especies`, `empresas` in the item; never write another search | `sicaf.vazioDoItem(documentos, item, usados)` (called by `aproveitarEmBranco`) | `comum/sicaf-inclusao.js` |
| "Criar documento novo" choice (skip the empty document); invoice line in the CNPJ window | `marcarNovos`, `notasSemVazio`, `destinosNoProcesso(…, novos)`, `textoDaNotaNoCnpj` | `comum/sicaf-inclusao.js` |
| Access key of an invoice (check digit, find it in a text, number/CNPJ/month from it); key of an image-only invoice from its barcode or QR | `chaveNota.chaveNoTexto`, `chaveValida`, `camposDaChave`; `chaveImagem.lerChave(bytes)` | `comum/chave-nota.js`, `sites/sei/chave-imagem.js` |
| Consulta de habilitação: regras (verificações, pasta e nomes dos arquivos, CPFs, conflitos), janela do SEI e do Compras | `habilitacao.*` (`pastaDaEmpresa`, `nomeDoArquivo`, `cpfsDoNivel1`, `conflitos`…), `habilitacaoJanela.abrirConsulta({ abrir, criar, pedir, … })` | `comum/habilitacao.js`, `comum/habilitacao-janela.js` |
| PDF de um relatório do SICAF (segura o envio do formulário e pede o PDF) | `sicafRelatorio.pegarPdf(elemento)` | `sites/sicaf/relatorio.js` |
| Instrumento de Cobrança: names of the first empenho line fields; saldo covers the note | `instrumentoCobranca.NOME_EMPENHO`, `NOME_SUBELEMENTO`, `cobreANota(saldo, valorDaNota)` | `comum/ic-preencher.js` |
| Saldo de um empenho do campus no Contratos.gov.br (consulta direta pelo id da lista do site), leitura estrita, lista em ordem | `saldoEmpenho.enderecoDoSaldo`, `lerSaldo`, `doCampusDosAnos`, `ordenarEmpenhos`; na página `icPagina.listarEmpenhos`, `trocarEmpenho` | `comum/saldo-empenho.js`, `sites/contratos/ic-pagina.js` |
| Unit shown at the top of the SEI page ('' if none; `window.top` for the page above); text of a `fetch` answer (ISO-8859-1); SEI number at the end of a tree name | `sei.unidadeDaPagina(janela)`, `htmlDaResposta(resposta)`, `numeroSeiDoRotulo(rotulo)` | `comum/sei.js` |
| SEI: id of the document shown on the right, click a document in the tree, value of a form field, choose the type of a new external document, ateste lines, PDF of a tree document (opens the closed folder if needed) | `seiPedidos.documentoADireita`, `abrirNaArvore(id)`, `valorDoCampo(formulario, seletor)`, `lerAtesteDoSei(doc)`, `leituraDoDocumento(doc)`, `comEndereco(doc)` | `sites/sei/sei-pedidos.js` |
| Open a PDF in pdf.js and close it at the end; OB PDF dropped (bytes, text, data) and the empty documents with the unit that made each | `pdfTexto.comPdf(bytes, usar)`; `arrastarOrdemBancaria.lerPdf`, `vaziosDaUnidade(documentos, continua)` | `sites/sei/pdf-texto.js`, `sites/sei/arrastar-ordem-bancaria.js` |
| Window message that ends a flow (red by default, or 'verde', plus extra lines) with the Fechar button | `aberta.mostrarAviso(texto, cor, depois)` (from `janela.abrir`) | `sites/sei/sicaf-janela.js` |
| Position of the last Folha de Encaminhamento; IC from the background reply with bytes; UASG of the open site page | `regrasSicafArvore.ultimaFolha(documentos)`; `icContratos.icComBytes(ic)`; `trocarUasg.uasgDaPagina(document)` | `comum/sicaf-arvore.js`, `comum/ic-contratos.js`, `comum/trocar-uasg.js` |
| Contratos.gov.br list (`#crudTable`): rows, titles, column by title, "Processando", list open | `quadroContratos.linhasDaTabela`, `titulosDaTabela`, `colunaPorTitulo(titulo, padrao, { contem })`, `processando`, `listaCarregada` | `sites/contratos/quadro-contratos.js` |
| Start of the habilitação pages (CGU, Receita, Portal): run once, ask the background which search it is | `habilitacaoPagina.comecarPagina(nome, marca, precisaDeDocumento)` | `sites/habilitacao/comecar.js` |
| Invoice check pages (Portal da NF-e, NFS-e, meudanfe): read result or failure, write the key, notice | `portalNfePagina.rodarNaPagina({...})` | `sites/portal-nfe/pagina.js` |
| SEI tree: open the closed folders when the open one has no Folha de Encaminhamento; Sicaf "Automática" in the CGOC | `menuDocumento.arvoreComFolha(lida, ehFolha, abrir)`; `sicaf.sicafAutomatico(opcoes, unidade)` | `sites/sei/menu-documento.js`, `comum/sicaf-cnpj.js` |
| Contratos.gov.br: button "Trocar UG/UASG" and the switch (window of the list or of "Minutas de empenho") | `trocarUasgJanela({ q, botaoDeNovo, uasgAtual, depoisDaTroca })` → `{ botaoTrocar, trocarPelaPagina }` | `sites/contratos/trocar-uasg-janela.js` |
| Number of an invoice (whole and without the year); is it an "Ordem Bancária"; numbers and company in an OB tree name | `ordemBancaria.numeroDaNf`, `mesmoNumeroDeNf`, `ehOrdem`, `numerosDaOb`, `empresaDaOb` | `comum/ordem-bancaria.js` |
| Item of an ateste that cites an invoice (SEI number, then number, then company) | `sicaf.itemDoAteste(itens, { sei, numeros, fornecedor })` | `comum/sicaf-arvore.js` |
| Attested invoices without "Ordem Bancária" (pairing by name, ateste of each one) | `ordensPendentesRegras.acharPendentes`, `comOrdemNaArvore`, `numerosDaNota` | `comum/ordens-pendentes.js` |
| Folder number of a long process; open the folders from N to the end (strict, with progress and stop); list the folder numbers | `sei.numeroDaPasta`; `menuDocumento.arvoreCompleta(lida, null, { desde, aoAbrir, continua })`, `numerosDasPastas` | `comum/sei.js`, `sites/sei/menu-documento.js` |
| Instrumento de Cobrança: which empenho (or split), balance confirmed by the subelementos, one row per subelemento; which empenho was named for the invoice; position of an invoice in the ateste | `saldoEmpenho.escolherEmpenhos`, `saldoConfirmado`, `linhasPorSubelemento`; `notaEmpenho.empenhoCitado`; `sicaf.posicaoNoAteste` | `comum/saldo-empenho.js`, `comum/nota-empenho.js`, `comum/sicaf-ateste.js` |
