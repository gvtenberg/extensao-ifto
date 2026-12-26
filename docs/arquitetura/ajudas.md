# Shared helpers (read before planning or coding)

Top rule in `AGENTS.md` (05/12/2026): before writing a step, find it here and use the helper. A new shared helper adds its line here and its "only here" check to `testes/padroes.test.js` in the same commit. Detail of each file: `comum.md`, `sei-paginas.md`, `geral.md` (same folder).

Three tables, read all: this one (general, background, windows), `ajudas-telas.md` (SEI, documents) and `ajudas-notas.md` (invoices, empenhos, SICAF, other sites).

| Step | Use | File |
| --- | --- | --- |
| Console line (`Extensão IFTO: …`), kept for "Copiar diagnóstico" | `ExtensaoIFTO.registro.criar('assunto')` → `log()`, `log.erro()` | `comum/registro.js` |
| Message from a page to the background | `recadoFundo.pedir`, `pedirOuNada` (failure = null), `pedirOuErro` (failure = error), `entregarPagina` (habilitação sites), `avisar` (no wait); editor: `caixaEditor.pedirAoFundo` | `comum/recado-fundo.js` |
| Keep the background awake (Firefox turns it off after 30 s): pages do nothing, `pedir` does it while it waits; in the background, a task that goes on after the answer, or a deadline instead of `setTimeout` (v0.60.16) | `recadoFundo.pedir`; `comFundoLigado(() => tarefa)`, `prazoNoFundo(funcao, ms)` | `comum/recado-fundo.js`; `fundo/base.js` |
| HTML to text, wait, escape, digits only, two digits, no accents, find the SEI editor | `ajudas.textoDoHtml`, `esperar`, `escapar`, `soDigitos`, `numeroComMilhar` (7679 → 7.679), `doisDigitos`, `semAcento`, `acharEditor` | `comum/ajudas.js` |
| No zeros on the left; empenho "2026NE18"; "A, B e C" | `ajudas.semZeros` (digits only), `tirarZeros` (any text), `empenhoCurto`, `listaEmTexto`, `nossoNumeroDoBoleto` ("109/69057787-1", do PDF ou do nome no SEI) | `comum/ajudas.js` |
| All e-mail addresses in a text (list with ";" or ",", "Name <email>"), no repeats | `ajudas.extrairEmails(texto)` | `comum/ajudas.js` |
| Move an item one position up or down in a list | `ajudas.moverNaLista(lista, item, passo)` | `comum/ajudas.js` |
| File or folder name valid on any system (option: invalid characters become a hyphen) | `ajudas.limparNome(texto, { trocarPor })` | `comum/ajudas.js` |
| Short date and time (pt-BR) | `ajudas.diaEHora(em)` | `comum/ajudas.js` |
| "dd/mm/aaaa" into `{ dia, mes, ano }` (null without a date) | `ajudas.partesDaData(data)` | `comum/ajudas.js` |
| Compare or add dates: "dd/mm/aaaa" as a day number (null without a date; second argument adds years), a day number back into the date, the last of a list | `ajudas.diaDoCalendario(data, anos)`, `dataDoDia(dia)`, `ultimaData(datas)` | `comum/ajudas.js` |
| Let the person choose several documents in the tree; option in the menu of the process icon | `ExtensaoIFTO.escolherNaArvore({ titulo, textoDoBotao, estado })`; `menuDocumento.registrar({ doProcesso, ordem })` | `sites/sei/escolher-na-arvore.js`, `menu-documento.js` |
| Save a file in a folder of the downloads, from a page | message `{ tipo: "salvarArquivo", base64, nome, tipoDoArquivo }` (answers `{ ok, motivo }`); in the background `gravarEmDownloads` | `fundo/fundo.js`, `fundo/copia-downloads.js` |
| File of an external document with its name and type | `seiPedidos.baixarArquivo(link)` + `arquivoBaixado.conferirExterno` | `sites/sei/sei-pedidos.js`, `comum/arquivo-baixado.js` |
| Use the Chrome offscreen page (only one exists) | `naPaginaEscondida(motivos, justificativa, usar)` inside `filaDoOcr` | `fundo/ocr-chrome.js` |
| Save a new SEI-made document from its form (refused = `erro.recusado`) | `documentoNovo.salvar(formulario, endereco, campos, tipo)` | `sites/sei/criar-documento.js` |
| Salvar of a new document with no answer, or an error or unknown page: look for it in the tree, never send twice (`erro.duvida` = unknown) | `documentoNovo.salvarOuProcurar(pedir, lida, antes, acao, tipo)`, with `idsNaArvore(lida)` before; `novoNaArvore`; `naoSei(acao)` | `sites/sei/criar-documento.js` |
| Do a job on several documents with "2 de 5" and "Parar" | `umPorVez(janela, documentos, verbo, fazer, parou)` | `sites/sei/escolher-na-arvore.js` |
| Save one file from a page (link with `download`, no permission) | `ajudas.salvarNoNavegador(conteudo, tipo, nome)` | `comum/ajudas.js` |
| The answer of the SEI is the login page (session ended) | `documentoHtml.sessaoTerminou(html, endereco)` | `comum/documento-html.js` |
| Text as windows-1252 bytes (what does not fit becomes `&#n;`) | `documentosPagamento.bytesWindows1252(texto)` | `comum/documentos-pagamento.js` |
| Keep a position inside a list of N items | `ajudas.limitarPosicao(posicao, total)` | `comum/ajudas.js` |
| Copy a text to the clipboard (true if copied) | `ajudas.copiarTexto(texto)` | `comum/ajudas.js` |
| Number as written in Brazil ("1.234,5000" → 1234.5) | `ajudas.numeroBr(texto)` | `comum/ajudas.js` |
| One task at a time (each waits for the previous one) | `const naFila = ajudas.emFila()`; `naFila(tarefa)` | `comum/ajudas.js` |
| List without repeats, by a key (first one stays); e-mails, ignoring case | `ajudas.semRepetir(lista, chave)`, `ajudas.semRepetirEmails(emails)` | `comum/ajudas.js` |
| Kept data with its date (`em`): only what is up to 24 h old | `ajudas.recentes(guardados, agora)` | `comum/ajudas.js` |
| Readings kept for some days (ateste, invoice, empenho, image key, official site): store, time limits, removal of the invoices already in a Folha | `leituras.ateste/nota/empenho(doc, ...)`, `leituras.guardado/gravar(chave)`, `leiturasRegras.validas/semAsNotas/idDaChave`, `leituras.botaoLerNovamente(documentos, depois)`; image-only reading in `ExtensaoIFTO.notasDoProcesso.lerNotaEmImagem(nota)` | `comum/leituras.js`, `sites/sei/leituras.js`, `sites/sei/sicaf-notas.js` |
| SEI tree: open closed folders, newest first, until a document (internal id) is found | `menuDocumento.arvoreAteDocumento(lida, id)` | `sites/sei/menu-documento.js` |
| Links of a SEI document (SEI number to internal id); number and issue date of an Instrumento de Cobrança PDF | `sicaf.linksDoSei(html)`; `instrumentoCobranca.lerPdfDoIc(texto)` | `comum/sicaf-ateste.js`, `comum/ic-contratos.js` |
| Run something again when the settings change | `configuracoes.quandoMudarem(opcoes => …)` | `comum/configuracoes.js` |
| Paragraphs of an HTML; is the extension's style block there | `ajudas.paragrafosDoHtml(html)`, `temMarca(html, marca)` | `comum/ajudas.js` |
| Create an element; write in a field of an Angular or React page | `ajudas.criarElemento(tag, props, filhos)`, `escreverNoCampo(campo, valor)` | `comum/ajudas.js` |
| Saved task of a search or editor (background) | `lerTarefaGuardada(chave)`, `gravarTarefaGuardada(chave, tarefa)` | `fundo/base.js` |
| Background: file lists for the pages (notice alone, Compras notice, SICAF rules, SICAF query, Contratos notice) | `ARQUIVOS_DO_AVISO`, `ARQUIVOS_AVISO_COMPRAS`, `ARQUIVOS_REGRAS_SICAF`, `ARQUIVOS_CONSULTA_SICAF`, `ARQUIVOS_AVISO_IC` | `fundo/base.js` |
| Background: close a tab, open a tab beside another, take a tab to an address | `fecharAba(id)`, `aoLadoDe(aba)`, `levarAba(id, url)` | `fundo/base.js` |
| Background: a message that opens a site tab, and one that stops it ("×", "Pular"), so a click made while the tab opens is not lost | `anotarAbertura(promessa)`, `depoisDeAbrir(parar)` | `fundo/base.js` |
| Background: hand a message to the first SEI tab that accepts it | `entregarAUmaAbaDoSei(recado, { url, recentesPrimeiro, sem })` | `fundo/base.js` |
| Background: forget a saved task when the browser starts; prepare a tab on each page that opens (and when the permission is given) | `apagarAoIniciar(chave)`, `aoAbrirPagina(nome, ehPagina, preparar, { origens, comMudancaDeUrl })` | `fundo/base.js` |
| Background: entry of a tracked Contratos.gov.br tab (Gov.br page or login) | `seguirEntradaDoContratos(idDaAba, url, tarefa, gravar, govBr)` | `fundo/busca-ic.js` |
| Background: run a function in a page by tab (`rodarNoEditor` is the one for the editor that sent the message) | `rodarNoAlvo(alvo)` | `fundo/editor.js` |
| Open the settings page at a group | `abrirConfiguracoes(grupo)` | `fundo/fundo.js` |
| Did the person revoke this site in the settings (true even when the browser still allows it)? In the background, access to Contratos.gov.br: `temAcessoContratos()` (`fundo/busca-ic.js`) | `impressao.acessoRevogado(navegador, nome)` | `comum/impressao.js` |
| Permission button of the settings page (asks on click; once allowed, the same button is "Revogar acesso"; returns the function that asks) | `ligarBotaoDePermissao({ pedido, botao, permitido, nome })` | `configuracoes/index.js` |
| Editor page code (world MAIN): find the editor and report a failure; watch changes; editable part; first paragraph; text of a paragraph; remove a block from all parts | `ajudas.noEditor(assunto, pegar, fazer, ausente)`, `falhaNoEditor`, `vigiarEditor`, `esperarEditorSei`, `raizEditavel`, `primeiroParagrafo`, `textoDoModelo`, `tirarDeTodas` | `comum/ajudas.js` |
| Request to another site with a time limit, headers and body (2 min unless said); past it, an error with `demorou: true` and "X não respondeu." (v0.66.2) | `ajudas.noLimite(quem, signal => …, ms)` | `comum/ajudas.js` |
| Text without invisible characters; class of a `<p>`; style block of the extension by its mark; a promise with a time limit (ms or `AbortSignal`) | `ajudas.semInvisiveis`, `classeDe(atributos)`, `blocoDaMarca`, `tirarBlocoDaMarca`, `comPrazo(promessa, ms)` | `comum/ajudas.js` |
| Background: load files in the editor tab, ask a module of the editor, save and read again, a part by name | `carregarNoEditor`, `acaoNoEditor`, `gravarELer`, `secaoPeloNome` | `fundo/editor.js` |
| Settings | `configuracoes.lerConfiguracoes`, `gravarConfiguracoes` | `comum/configuracoes.js` |
| Change the content or buttons of a window without losing the focus (Esc) (v0.60.20) | `quadro.trocar(fazer)`; `janela.trocarConteudo`, `trocarBotoes` and `q.mostrar` already use it | `comum/quadro.js` |
| Window on other sites | `quadro.criarQuadro(...)`; move and minimize: `janelaMovel.tornarMovel`, `botaoRecolher` | `comum/quadro.js`, `comum/janela-movel.js` |
| Notice on SICAF, Simples, Contratos.gov.br during a search | injected `comum/aviso-do-site.js` | `comum/aviso-do-site.js` |
| Background: inject scripts into a tab, hand a result to a tab, the frame that sent the message (`executeScript` target) | `injetar(aba, arquivos, dados, quadro)`, `entregar`, `trazerAbaParaFrente`, `abaQuePediu(remetente)` | `fundo/base.js` |
| PDF montado pela extensão a partir de dados lidos da página (endereço, data e hora no alto) | `pdfRelatorio.montarPdf`, `secoesDeTabela` | `comum/pdf-relatorio.js` |
| Salvar PDF em Downloads (com pasta e conflito); salvar e saber se já havia um arquivo igual na pasta; apagar a cópia que acabou de ser gravada | `salvarEmDownloads(base64, caminho, 'uniquify' \| 'overwrite')`; `gravarOlhandoODisco(base64, caminho, conflito)` (`nomeMudado`), `apagarCopia(id)` | `fundo/copia-downloads.js` |
| Wait until something is there (limit, step, stop test); money in cents and back; balance on the screen ("R$ 1.234,56" or "saldo não lido"); CNPJ valid / formatted; file as base64 and back; is it a PDF | `ajudas.esperarAte(teste, { limite, passo, continua })`, `centavos`, `valorDeCentavos`, `saldoEmTexto(centavos)`, `cnpjValido`, `formatarCnpj`, `paraBase64`, `deBase64`, `ehPdf(bytes, procurarAte)` | `comum/ajudas.js` |
| Button next to the selected CNPJ; SICAF report: PDF with new tries, CNPJ typed in the search | `quadro.botaoNaSelecao({ texto, titulo, retangulo, aoClicar })`; `sicafRelatorio.pegarPdfComNovasTentativas`, `pesquisarCnpj` | `comum/quadro.js`, `sites/sicaf/relatorio.js` |
| Id of the document in an address ("…&id_documento=3662458", '' if none); change an element's text (true if it changed); run something 150 ms after the page changes | `ajudas.idDoDocumentoNoEndereco(endereco)`, `trocarTexto(el, texto)`, `vigiarPagina(aplicar, aoPor)` | `comum/ajudas.js` |
| Tree name without the "(number)" at the end; without the SEI number (6+ digits, with or without parentheses); is it a Folha de Encaminhamento | `ajudas.semNumeroNoFim(rotulo)`, `ajudas.semNumeroSei(rotulo)`; `sicaf.ehFolha(doc)` | `comum/ajudas.js`, `comum/sicaf-arvore.js` |
| Company in the tree name of an invoice ("" when it has a digit, like "Outubro/2026") | `sicaf.empresaNoNome(rotulo)` | `comum/sicaf-arvore.js` |
| Button that shows or hides the list of a window ("▼ Mostrar a lista completa (N)" / "▲ Esconder a lista completa"), placed right above the list | `ajudas.botaoDaLista({ total, aberta, className, aoMudar })` | `comum/ajudas.js` |
| Outline on the button or option the person must click | `quadro.destacar(el, cor, grossura)` | `comum/quadro.js` |
| Notice of a site page (position, `aoParar`; optional: stop message, one button, "–", no focus) | `avisoDoSite.criarAviso({ nome, tipoParar, estilo, aoParar, botao, recolher, focar })` | `comum/aviso-do-site.js` |
| Main words of a company name (no accents, punctuation, LTDA, ME…) | `ajudas.palavrasDoNome(nome)`, `PALAVRAS_FRACAS` | `comum/ajudas.js` |
