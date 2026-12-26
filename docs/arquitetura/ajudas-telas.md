# Shared helpers: SEI and documents

Second part of `ajudas.md` (general, background and windows are there); same rules. Invoices, empenhos, SICAF and other sites: `ajudas-notas.md`.

| Step | Use | File |
| --- | --- | --- |
| The SEI answered with the login page or an error page (reason as an Error, `pararTudo` = session ended; null = neither) | `seiPedidos.erroNaResposta(pagina)` | `sites/sei/sei-pedidos.js` |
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
| Window on the SEI page | `janela.abrir({ titulo, conteudo, botoes, aoCancelar, soSozinha })` (one window at a time; `soSozinha: true` = support window, shown only when alone), `janela.criar(tag, props, filhos)`, `mensagemRapida` | `sites/sei/sicaf-janela.js` |
| Button in the IFTO bar | `barra.botao(id, { texto, titulo, ordem, aoClicar })`, `barra.mostrar(id, visivel)`, `barra.esconder(sim)`; the bar on another site: `criarBarra({ lugar, inicio, aoMudar })` | `comum/barra-extensao.js` (place on the SEI: `sites/sei/barra-extensao.js`) |
| Tree of the open process; wait for it; watch tree and right area reloads | `seiPedidos.arvoreAberta`, `arvoreDoProcesso`, `esperarArvore`, `vigiarQuadros`, `lerArvoreAtual`, `recarregarArvore` | `sites/sei/sei-pedidos.js` |
| Tree with closed folders opened | `menuDocumento.arvoreCompleta(lida)` | `sites/sei/menu-documento.js` |
| SEI page or file without a screen; send a form; Incluir Documento with all types (not only the ones used in the unit) | `seiPedidos.todosOsTiposDoIncluir`, `pedirAoSei`, `baixar`, `baixarPdf`, `enviar`, `lerHtml` | `sites/sei/sei-pedidos.js` |
| Add external documents (new or blank), with progress window | `seiPedidos.incluirExternos`, `anexarAoExterno`, `incluirNaJanela`; then `abrirIncluido`, `abrirDepoisDeAnexar` | `sites/sei/sei-pedidos.js` |
| Document frame on the right; open an address in it and wait (time limit, cancel); write a list in a SEI multi-item field | `seiPedidos.quadroDoDocumento`, `abrirNoQuadro`, `porLista` | `sites/sei/sei-pedidos.js` |
| Reopen or conclude a process | `seiPedidos.alterarSituacao(lida, 'procedimento_reabrir' \| 'procedimento_concluir')`, `linkReabrirNaBarra` | `sites/sei/sei-pedidos.js` |
| OB PDF dragged onto the tree or a blank document (reading, blank of the same NF, line for the list) | `arrastarOrdemBancaria.ler`, `avisoDoVazio`; rules `ordemBancaria.linhaArrastada`, `avisoDoVazio` | `sites/sei/arrastar-ordem-bancaria.js`, `comum/ordem-bancaria.js` |
| PDF text | `pdfTexto.textoDoPdf(bytes)`, `lerPdf` | `sites/sei/pdf-texto.js` |
| Editor notice box (change its text while on screen: `caixa.trocarExplicacao`), things to redo when the editor remounts, failed background reply as `{ ok: false, erro }` | `caixaEditor.criarCaixa`, `quandoRemontar`, `plural`, `falha(resposta)` | `sites/sei/caixa-editor.js` |
| Editor notice for something the extension already did, with grey "Desfazer" and then "Refazer" (v0.56.4) | `caixaEditor.avisoDeDesfazer` | `sites/sei/caixa-editor.js` |
| One-click "Corrigir…" notice: after the click "✓ …" with "Desfazer" and "Refazer"; it reads the editor parts before and after and undoes only what it changed (v0.56.4) | `caixaEditor.corrigirComDesfazer` | `sites/sei/caixa-editor.js` |
| Tree keeps its sideways position when the extension opens a document | `lerRolagemLateral`, `manterRolagemLateral` (inside `abrirNaArvoreNova`) | `sites/sei/sei-pedidos.js` |
| Unit shown at the top of the SEI page ('' if none; `window.top` for the page above); text of a `fetch` answer (ISO-8859-1); SEI number at the end of a tree name | `sei.unidadeDaPagina(janela)`, `htmlDaResposta(resposta)`, `numeroSeiDoRotulo(rotulo)` | `comum/sei.js` |
| SEI: id of the document shown on the right, click a document in the tree, value of a form field, choose the type of a new external document, ateste lines, PDF of a tree document (opens the closed folder if needed) | `seiPedidos.documentoADireita`, `abrirNaArvore(id)`, `valorDoCampo(formulario, seletor)`, `lerAtesteDoSei(doc)`, `leituraDoDocumento(doc)`, `comEndereco(doc)` | `sites/sei/sei-pedidos.js` |
| Open a PDF in pdf.js and close it at the end; OB PDF dropped (bytes, text, data) and the empty documents with the unit that made each | `pdfTexto.comPdf(bytes, usar)`; `arrastarOrdemBancaria.lerPdf`, `vaziosDaUnidade(documentos, continua)` | `sites/sei/pdf-texto.js`, `sites/sei/arrastar-ordem-bancaria.js` |
| Field for a SEI number with the button "Usar" (click or Enter) | `janela.campoNumeroSei({ placeholder, aoUsar })` → `{ campo, usar }` | `sites/sei/sicaf-janela.js` |
| Window message that ends a flow (red by default, or 'verde', plus extra lines) with the Fechar button | `aberta.mostrarAviso(texto, cor, depois)` (from `janela.abrir`) | `sites/sei/sicaf-janela.js` |
| Position of the last Folha de Encaminhamento; IC from the background reply with bytes; UASG of the open site page | `regrasSicafArvore.ultimaFolha(documentos)`; `icContratos.icComBytes(ic)`; `trocarUasg.uasgDaPagina(document)` | `comum/sicaf-arvore.js`, `comum/ic-contratos.js`, `comum/trocar-uasg.js` |
| Folders of a process from the tree page (v0.60.20) | `sei.lerPastasDoDocumento(documento)` | `comum/sei.js` |
| Folder number of a long process; open the folders from N to the end (strict, with progress and stop); list the folder numbers | `sei.numeroDaPasta`; `menuDocumento.arvoreCompleta(lida, null, { desde, aoAbrir, continua })`, `numerosDasPastas` | `comum/sei.js`, `sites/sei/menu-documento.js` |
| Endereço da janela de e-mail (documento ou processo) e se a unidade não tem e-mail | `enviarEmail.linkDoEmail(html, acao)`, `perguntarSemEmail(link, pedir)`, `entregaVale` | `comum/enviar-email.js` |
| Process of a SEI document that is not in the loaded tree, by the SEI "Pesquisa" (read only, never opens the process) (v0.61.0) | `pesquisaProtocolo.processosDosLinks(lida, pagina)`; rules `ehNumeroDeProcesso`, `ehNumeroSei`, `processoNoResultado` | `sites/sei/pesquisa-protocolo.js`, `comum/pesquisa-protocolo.js` |
| Botão "Avisar a empresa" depois da inclusão e a janela dele | `avisarEmpresa.depoisDaInclusao`, `avisarEmpresa.abrir` | `sites/sei/avisar-empresa.js` |
| Open one folder of the tree and know whether it opened (null if not) | `menuDocumento.abrirPasta(lida, numero)` | `sites/sei/menu-documento.js` |
| Text of a tree document (SEI page or PDF, all pages with `paginas`) and page of a SEI document with the session check | `emailEmpresa.textoDoDocumento`, `paginaDoDocumento`, `empenhosDosAnexos` | `sites/sei/email-empresa.js` |
| SEI e-mail window of a document: its address, unit without e-mail, notice "Cadastrar", save the data and open | `emailEmpresa.linkDoEmailDoDocumento`, `faltaEmailDaUnidade`, `faltaOEmailDoSetor`, `abrirTelaDoEmail` | `sites/sei/email-empresa.js` |
| Is it an IFTO address; another process on the screen since the window opened, and its notice | `sicafCertidoes.doIfto`; `emailEmpresa.outroProcesso`, `avisoDeOutroProcesso` | `comum/sicaf-certidoes.js`, `sites/sei/email-empresa.js` |
| Folders of the process with no document in the tree read (closed) | `menuDocumento.pastasFechadas(lida.documentos)` | `sites/sei/menu-documento.js` |
