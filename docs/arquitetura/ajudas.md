# Shared helpers (read before planning or coding)

Top rule in `AGENTS.md` (05/12/2026): before writing a step, find it here and use the helper. A new shared helper adds its line here and its "only here" check to `testes/padroes.test.js` in the same commit. Detail of each file: `comum.md`, `sei-paginas.md`, `geral.md` (same folder).

| Step | Use | File |
| --- | --- | --- |
| Console line (`Extensão IFTO: …`), kept for "Copiar diagnóstico" | `ExtensaoIFTO.registro.criar('assunto')` → `log()`, `log.erro()` | `comum/registro.js` |
| Message from a page to the background | `recadoFundo.pedir`, `pedirOuNada` (failure = null), `pedirOuErro` (failure = error), `entregarPagina` (habilitação sites), `avisar` (no wait); editor: `caixaEditor.pedirAoFundo` | `comum/recado-fundo.js` |
| HTML to text, wait, escape, digits only, two digits, no accents, find the SEI editor | `ajudas.textoDoHtml`, `esperar`, `escapar`, `soDigitos`, `numeroComMilhar` (7679 → 7.679), `doisDigitos`, `semAcento`, `acharEditor` | `comum/ajudas.js` |
| No zeros on the left; empenho "2026NE18"; "A, B e C" | `ajudas.semZeros` (digits only), `tirarZeros` (any text), `empenhoCurto`, `listaEmTexto`, `nossoNumeroDoBoleto` ("109/69057787-1", do PDF ou do nome no SEI) | `comum/ajudas.js` |
| All e-mail addresses in a text (list with ";" or ",", "Name <email>"), no repeats | `ajudas.extrairEmails(texto)` | `comum/ajudas.js` |
| Move an item one position up or down in a list | `ajudas.moverNaLista(lista, item, passo)` | `comum/ajudas.js` |
| Copy a text to the clipboard (true if copied) | `ajudas.copiarTexto(texto)` | `comum/ajudas.js` |
| One task at a time (each waits for the previous one) | `const naFila = ajudas.emFila()`; `naFila(tarefa)` | `comum/ajudas.js` |
| List without repeats, by a key (first one stays) | `ajudas.semRepetir(lista, chave)` | `comum/ajudas.js` |
| Run something again when the settings change | `configuracoes.quandoMudarem(opcoes => …)` | `comum/configuracoes.js` |
| Why the SEI did not save an external document (console lines and the message for the window) | `recusaDoSei` | `sites/sei/sei-pedidos.js` |
| Paragraphs of an HTML; is the extension's style block there | `ajudas.paragrafosDoHtml(html)`, `temMarca(html, marca)` | `comum/ajudas.js` |
| Create an element; write in a field of an Angular or React page | `ajudas.criarElemento(tag, props, filhos)`, `escreverNoCampo(campo, valor)` | `comum/ajudas.js` |
| List of red and yellow notices of a check | `criarAvisos()` → `{ avisos, vermelho, amarelo }` | `comum/sicaf-ateste.js` |
| Contract header on a Contratos.gov.br screen | `instrumentoCobranca.cabecalhoDaPagina(document)` | `comum/ic-contratos.js` |
| Saved task of a search or editor (background) | `lerTarefaGuardada(chave)`, `gravarTarefaGuardada(chave, tarefa)` | `fundo/base.js` |
| Background: file lists for the pages (notice alone, Compras notice, SICAF rules, SICAF query, Contratos notice) | `ARQUIVOS_DO_AVISO`, `ARQUIVOS_AVISO_COMPRAS`, `ARQUIVOS_REGRAS_SICAF`, `ARQUIVOS_CONSULTA_SICAF`, `ARQUIVOS_AVISO_IC` | `fundo/base.js` |
| Background: close a tab, open a tab beside another, take a tab to an address | `fecharAba(id)`, `aoLadoDe(aba)`, `levarAba(id, url)` | `fundo/base.js` |
| Background: hand a message to the first SEI tab that accepts it | `entregarAUmaAbaDoSei(recado, { url, recentesPrimeiro, sem })` | `fundo/base.js` |
| Background: forget a saved task when the browser starts; prepare a tab on each page that opens (and when the permission is given) | `apagarAoIniciar(chave)`, `aoAbrirPagina(nome, ehPagina, preparar, { origens, comMudancaDeUrl })` | `fundo/base.js` |
| Background: entry of a tracked Contratos.gov.br tab (Gov.br page or login) | `seguirEntradaDoContratos(idDaAba, url, tarefa, gravar, govBr)` | `fundo/busca-ic.js` |
| Background: run a function in a page by tab (`rodarNoEditor` is the one for the editor that sent the message) | `rodarNoAlvo(alvo)` | `fundo/editor.js` |
| Open the settings page at a group | `abrirConfiguracoes(grupo)` | `fundo/fundo.js` |
| Key of the signing list shortcut (Alt+→ next, Alt+← previous) | `listaAssinaturas.acaoDaTecla(evento)` | `comum/lista-assinaturas.js` |
| Before signing: read a SEI document (20 s) and list what is divergent; ask about the divergent documents of a group | `janelaAssinar.lerParaAssinar(link, opcoes, unidade)`, `perguntarDivergencias(doGrupo, linhas)` | `sites/sei/janela-assinar.js` |
| Turn the extension on or off for the open SEI version | `sei.trocarEscolhaNoSei(ligada)` | `comum/sei.js` |
| Permission button of the settings page (shows "allowed" or the button, asks on click) | `ligarBotaoDePermissao({ pedido, botao, permitido, tem, aoPermitir, remover })` | `configuracoes/index.js` |
| Feature on in this unit | `sei.funcaoLigada(opcoes, nome, unidade)` | `comum/sei.js` |
| Open a process in the SEI (quick search) | `sei.pesquisaRapida(numero)`, `sei.temPesquisaRapida()` | `comum/sei.js` |
| Open unit, process open on the page, Controle de Processos, tree name (50 letters) | `sei.unidadeAberta`, `processoAbertoNaPagina`, `ehControleDeProcessos`, `nomeNaArvore` | `comum/sei.js` |
| Editor page code (world MAIN): find the editor and report a failure; watch changes; editable part; first paragraph; text of a paragraph; remove a block from all parts | `ajudas.noEditor(assunto, pegar, fazer, ausente)`, `falhaNoEditor`, `vigiarEditor`, `esperarEditorSei`, `raizEditavel`, `primeiroParagrafo`, `textoDoModelo`, `tirarDeTodas` | `comum/ajudas.js` |
| Text without invisible characters; class of a `<p>`; style block of the extension by its mark; a promise with a time limit | `ajudas.semInvisiveis`, `classeDe(atributos)`, `blocoDaMarca`, `tirarBlocoDaMarca`, `comPrazo(promessa, ms)` | `comum/ajudas.js` |
| Background: load files in the editor tab, ask a module of the editor, save and read again, a part by name | `carregarNoEditor`, `acaoNoEditor`, `gravarELer`, `secaoPeloNome` | `fundo/editor.js` |
| Editor page: listen to the part that runs in the editor and prepare it again when it remounts; "Confira e salve" texts; list review panel (digitados, AGU) | `caixaEditor.ouvirEditor(marca, aoReceber, preparar)`, `TEXTO_SALVAR`, `TEXTO_DESFAZER`; `painelRevisao.revisarNoEditor({...})` | `sites/sei/caixa-editor.js`, `sites/sei/painel-revisao.js` |
| Same comments in two saved versions | `salvamentoAutomatico.mesmosComentarios(a, b)` | `comum/salvamento-automatico.js` |
| Settings | `configuracoes.lerConfiguracoes`, `gravarConfiguracoes` | `comum/configuracoes.js` |
| Window on the SEI page | `janela.abrir({ titulo, conteudo, botoes, aoCancelar })`, `janela.criar(tag, props, filhos)`, `mensagemRapida` | `sites/sei/sicaf-janela.js` |
| Window on other sites | `quadro.criarQuadro(...)`; move and minimize: `janelaMovel.tornarMovel`, `botaoRecolher` | `comum/quadro.js`, `comum/janela-movel.js` |
| Notice on SICAF, Simples, Contratos.gov.br during a search | injected `comum/aviso-do-site.js` | `comum/aviso-do-site.js` |
| Button in the IFTO bar | `barra.botao(id, { texto, titulo, ordem, aoClicar })`, `barra.mostrar(id, visivel)` | `sites/sei/barra-extensao.js` |
| Tree of the open process; wait for it; watch tree and right area reloads | `seiPedidos.arvoreAberta`, `arvoreDoProcesso`, `esperarArvore`, `vigiarQuadros`, `lerArvoreAtual`, `recarregarArvore` | `sites/sei/sei-pedidos.js` |
| Tree with closed folders opened | `menuDocumento.arvoreCompleta(lida)` | `sites/sei/menu-documento.js` |
| SEI page or file without a screen; send a form; Incluir Documento with all types (not only the ones used in the unit) | `seiPedidos.todosOsTiposDoIncluir`, `pedirAoSei`, `baixar`, `baixarPdf`, `enviar`, `lerHtml` | `sites/sei/sei-pedidos.js` |
| Add external documents (new or blank), with progress window | `seiPedidos.incluirExternos`, `anexarAoExterno`, `incluirNaJanela`; then `abrirIncluido`, `abrirDepoisDeAnexar` | `sites/sei/sei-pedidos.js` |
| Reopen or conclude a process | `seiPedidos.alterarSituacao(lida, 'procedimento_reabrir' \| 'procedimento_concluir')`, `linkReabrirNaBarra` | `sites/sei/sei-pedidos.js` |
| OB PDF dragged onto the tree or a blank document (reading, blank of the same NF, line for the list) | `arrastarOrdemBancaria.ler`, `avisoDoVazio`; rules `ordemBancaria.linhaArrastada`, `avisoDoVazio` | `sites/sei/arrastar-ordem-bancaria.js`, `comum/ordem-bancaria.js` |
| Empenho PDF (SIAFI) of a note: read, latest version, compare with note and ateste; find it in the tree, notice and SEI number field | `notaEmpenho.lerNotaEmpenho`, `maisRecente`, `conferirComEmpenho`; `notaEmpenhoArvore.procurar`, `bloco` | `comum/nota-empenho.js`, `sites/sei/nota-empenho-arvore.js` |
| PDF text | `pdfTexto.textoDoPdf(bytes)`, `lerPdf` | `sites/sei/pdf-texto.js` |
| Background: inject scripts into a tab, hand a result to a tab, the frame that sent the message (`executeScript` target) | `injetar(aba, arquivos, dados)`, `entregar`, `trazerAbaParaFrente`, `abaQuePediu(remetente)` | `fundo/base.js` |
| Editor notice box (change its text while on screen: `caixa.trocarExplicacao`), things to redo when the editor remounts, failed background reply as `{ ok: false, erro }` | `caixaEditor.criarCaixa`, `quandoRemontar`, `plural`, `falha(resposta)` | `sites/sei/caixa-editor.js` |
| Editor notice for something the extension already did, with grey "Desfazer" and then "Refazer" (v0.56.4) | `caixaEditor.avisoDeDesfazer` | `sites/sei/caixa-editor.js` |
| One-click "Corrigir…" notice: after the click "✓ …" with "Desfazer" and "Refazer"; it reads the editor parts before and after and undoes only what it changed (v0.56.4) | `caixaEditor.corrigirComDesfazer` | `sites/sei/caixa-editor.js` |
| Tree keeps its sideways position when the extension opens a document | `lerRolagemLateral`, `manterRolagemLateral` (inside `abrirNaArvoreNova`) | `sites/sei/sei-pedidos.js` |
| **Any external document the extension adds**: find the empty document of the process that should receive it. Every new kind of document passes `tipo`, `especies`, `empresas` in the item; never write another search | `sicaf.vazioDoItem(documentos, item, usados)` (called by `aproveitarEmBranco`) | `comum/sicaf-inclusao.js` |
| "Criar documento novo" choice (skip the empty document); invoice line in the CNPJ window | `marcarNovos`, `notasSemVazio`, `destinosNoProcesso(…, novos)`, `textoDaNotaNoCnpj` | `comum/sicaf-inclusao.js` |
| Access key of an invoice (check digit, find it in a text, number/CNPJ/month from it); key of an image-only invoice from its barcode or QR | `chaveNota.chaveNoTexto`, `chaveValida`, `camposDaChave`; `chaveImagem.lerChave(bytes)` | `comum/chave-nota.js`, `sites/sei/chave-imagem.js` |
| Consulta de habilitação: regras (verificações, pasta e nomes dos arquivos, CPFs, conflitos), janela do SEI e do Compras | `habilitacao.*` (`pastaDaEmpresa`, `nomeDoArquivo`, `cpfsDoNivel1`, `conflitos`…), `habilitacaoJanela.abrirConsulta({ abrir, criar, pedir, … })` | `comum/habilitacao.js`, `comum/habilitacao-janela.js` |
| PDF montado pela extensão a partir de dados lidos da página (endereço, data e hora no alto) | `pdfRelatorio.montarPdf`, `secoesDeTabela` | `comum/pdf-relatorio.js` |
| PDF de um relatório do SICAF (segura o envio do formulário e pede o PDF) | `sicafRelatorio.pegarPdf(elemento)` | `sites/sicaf/relatorio.js` |
| Salvar PDF em Downloads (com pasta e conflito) e olhar o que já foi salvo | `salvarEmDownloads(base64, caminho, 'uniquify' \| 'overwrite')`, `arquivosJaSalvos(pasta)` | `fundo/copia-downloads.js` |
| Instrumento de Cobrança: names of the first empenho line fields; saldo covers the note | `instrumentoCobranca.NOME_EMPENHO`, `NOME_SUBELEMENTO`, `cobreANota(saldo, valorDaNota)` | `comum/ic-preencher.js` |
| Saldo de um empenho do campus no Contratos.gov.br (consulta direta pelo id da lista do site), leitura estrita, lista em ordem | `saldoEmpenho.enderecoDoSaldo`, `lerSaldo`, `doCampusDosAnos`, `ordenarEmpenhos`; na página `icPagina.listarEmpenhos`, `trocarEmpenho` | `comum/saldo-empenho.js`, `sites/contratos/ic-pagina.js` |
| Unit shown at the top of the SEI page ('' if none; `window.top` for the page above); text of a `fetch` answer (ISO-8859-1); SEI number at the end of a tree name | `sei.unidadeDaPagina(janela)`, `htmlDaResposta(resposta)`, `numeroSeiDoRotulo(rotulo)` | `comum/sei.js` |
| Wait until something is there (limit, step, stop test); money in cents and back; CNPJ valid / formatted; file as base64 and back; is it a PDF | `ajudas.esperarAte(teste, { limite, passo, continua })`, `centavos`, `valorDeCentavos`, `cnpjValido`, `formatarCnpj`, `paraBase64`, `deBase64`, `ehPdf(bytes, procurarAte)` | `comum/ajudas.js` |
| SEI: id of the document shown on the right, click a document in the tree, value of a form field, choose the type of a new external document, ateste lines, PDF of a tree document (opens the closed folder if needed) | `seiPedidos.documentoADireita`, `abrirNaArvore(id)`, `valorDoCampo(formulario, seletor)`, `lerAtesteDoSei(doc)`, `leituraDoDocumento(doc)`, `comEndereco(doc)` | `sites/sei/sei-pedidos.js` |
| Open a PDF in pdf.js and close it at the end; OB PDF dropped (bytes, text, data) and the empty documents with the unit that made each | `pdfTexto.comPdf(bytes, usar)`; `arrastarOrdemBancaria.lerPdf`, `vaziosDaUnidade(documentos, continua)` | `sites/sei/pdf-texto.js`, `sites/sei/arrastar-ordem-bancaria.js` |
| Window message that ends a flow (red by default, or 'verde', plus extra lines) with the Fechar button | `aberta.mostrarAviso(texto, cor, depois)` (from `janela.abrir`) | `sites/sei/sicaf-janela.js` |
| Button next to the selected CNPJ; SICAF report: PDF with new tries, CNPJ typed in the search | `quadro.botaoNaSelecao({ texto, titulo, retangulo, aoClicar })`; `sicafRelatorio.pegarPdfComNovasTentativas`, `pesquisarCnpj` | `comum/quadro.js`, `sites/sicaf/relatorio.js` |
| Position of the last Folha de Encaminhamento; IC from the background reply with bytes; UASG of the open site page | `regrasSicafArvore.ultimaFolha(documentos)`; `icContratos.icComBytes(ic)`; `trocarUasg.uasgDaPagina(document)` | `comum/sicaf-arvore.js`, `comum/ic-contratos.js`, `comum/trocar-uasg.js` |
| Id of the document in an address ("…&id_documento=3662458", '' if none); change an element's text (true if it changed); run something 150 ms after the page changes | `ajudas.idDoDocumentoNoEndereco(endereco)`, `trocarTexto(el, texto)`, `vigiarPagina(aplicar, aoPor)` | `comum/ajudas.js` |
| Contratos.gov.br list (`#crudTable`): rows, titles, column by title, "Processando", list open | `quadroContratos.linhasDaTabela`, `titulosDaTabela`, `colunaPorTitulo(titulo, padrao, { contem })`, `processando`, `listaCarregada` | `sites/contratos/quadro-contratos.js` |
| Tree name without the "(number)" at the end; without the SEI number (6+ digits, with or without parentheses); is it a Folha de Encaminhamento | `ajudas.semNumeroNoFim(rotulo)`, `ajudas.semNumeroSei(rotulo)`; `sicaf.ehFolha(doc)` | `comum/ajudas.js`, `comum/sicaf-arvore.js` |
| Outline on the button or option the person must click | `quadro.destacar(el, cor, grossura)` | `comum/quadro.js` |
| Start of the habilitação pages (CGU, Receita, Portal): run once, ask the background which search it is | `habilitacaoPagina.comecarPagina(nome, marca, precisaDeDocumento)` | `sites/habilitacao/comecar.js` |
| Invoice check pages (Portal da NF-e, NFS-e, meudanfe): read result or failure, write the key, notice | `portalNfePagina.rodarNaPagina({...})` | `sites/portal-nfe/pagina.js` |
| Notice of a site page (position and `aoParar` options) | `avisoDoSite.criarAviso({ nome, tipoParar, estilo, aoParar })` | `comum/aviso-do-site.js` |
| SEI tree: open the closed folders when the open one has no Folha de Encaminhamento; Sicaf "Automática" in the CGOC | `menuDocumento.arvoreComFolha(lida, ehFolha, abrir)`; `sicaf.sicafAutomatico(opcoes, unidade)` | `sites/sei/menu-documento.js`, `comum/sicaf-cnpj.js` |
| Contratos.gov.br: button "Trocar UG/UASG" and the switch (window of the list or of "Minutas de empenho") | `trocarUasgJanela({ q, botaoDeNovo, uasgAtual, depoisDaTroca })` → `{ botaoTrocar, trocarPelaPagina }` | `sites/contratos/trocar-uasg-janela.js` |
| Main words of a company name (no accents, punctuation, LTDA, ME…) | `ajudas.palavrasDoNome(nome)`, `PALAVRAS_FRACAS` | `comum/ajudas.js` |
