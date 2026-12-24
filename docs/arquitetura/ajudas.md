# Shared helpers (read before planning or coding)

Top rule in `AGENTS.md` (05/12/2026): before writing a step, find it here and use the helper. A new shared helper adds its line here and its "only here" check to `testes/padroes.test.js` in the same commit. Detail of each file: `comum.md`, `sei-paginas.md`, `geral.md` (same folder).

Two tables, read both: this one (general, background, windows) and `ajudas-telas.md` (SEI, documents, invoices, other sites).

| Step | Use | File |
| --- | --- | --- |
| Console line (`Extensão IFTO: …`), kept for "Copiar diagnóstico" | `ExtensaoIFTO.registro.criar('assunto')` → `log()`, `log.erro()` | `comum/registro.js` |
| Message from a page to the background | `recadoFundo.pedir`, `pedirOuNada` (failure = null), `pedirOuErro` (failure = error), `entregarPagina` (habilitação sites), `avisar` (no wait); editor: `caixaEditor.pedirAoFundo` | `comum/recado-fundo.js` |
| Keep the background awake (Firefox turns it off after 30 s): pages do nothing, `pedir` does it while it waits; in the background, a task that goes on after the answer, or a deadline instead of `setTimeout` (v0.60.16) | `recadoFundo.pedir`; `comFundoLigado(() => tarefa)`, `prazoNoFundo(funcao, ms)` | `comum/recado-fundo.js`; `fundo/base.js` |
| HTML to text, wait, escape, digits only, two digits, no accents, find the SEI editor | `ajudas.textoDoHtml`, `esperar`, `escapar`, `soDigitos`, `numeroComMilhar` (7679 → 7.679), `doisDigitos`, `semAcento`, `acharEditor` | `comum/ajudas.js` |
| No zeros on the left; empenho "2026NE18"; "A, B e C" | `ajudas.semZeros` (digits only), `tirarZeros` (any text), `empenhoCurto`, `listaEmTexto`, `nossoNumeroDoBoleto` ("109/69057787-1", do PDF ou do nome no SEI) | `comum/ajudas.js` |
| All e-mail addresses in a text (list with ";" or ",", "Name <email>"), no repeats | `ajudas.extrairEmails(texto)` | `comum/ajudas.js` |
| Move an item one position up or down in a list | `ajudas.moverNaLista(lista, item, passo)` | `comum/ajudas.js` |
| Copy a text to the clipboard (true if copied) | `ajudas.copiarTexto(texto)` | `comum/ajudas.js` |
| One task at a time (each waits for the previous one) | `const naFila = ajudas.emFila()`; `naFila(tarefa)` | `comum/ajudas.js` |
| List without repeats, by a key (first one stays) | `ajudas.semRepetir(lista, chave)` | `comum/ajudas.js` |
| Kept data with its date (`em`): only what is up to 24 h old | `ajudas.recentes(guardados, agora)` | `comum/ajudas.js` |
| What was read from an image-only invoice (key, official site): storage key and removal of the invoices already in a Folha; reading itself in the SEI page | `chaveNota.CHAVE_LIDAS`, `chaveNota.semAsNotas(lidas, numeros)`; `ExtensaoIFTO.notasDoProcesso.lerNotaEmImagem(nota)` | `comum/chave-nota.js`, `sites/sei/sicaf-notas.js` |
| SEI tree: open closed folders, newest first, until a document (internal id) is found | `menuDocumento.arvoreAteDocumento(lida, id)` | `sites/sei/menu-documento.js` |
| Links of a SEI document (SEI number to internal id); number and issue date of an Instrumento de Cobrança PDF | `sicaf.linksDoSei(html)`; `instrumentoCobranca.lerPdfDoIc(texto)` | `comum/sicaf-ateste.js`, `comum/ic-contratos.js` |
| Run something again when the settings change | `configuracoes.quandoMudarem(opcoes => …)` | `comum/configuracoes.js` |
| Paragraphs of an HTML; is the extension's style block there | `ajudas.paragrafosDoHtml(html)`, `temMarca(html, marca)` | `comum/ajudas.js` |
| Create an element; write in a field of an Angular or React page | `ajudas.criarElemento(tag, props, filhos)`, `escreverNoCampo(campo, valor)` | `comum/ajudas.js` |
| Saved task of a search or editor (background) | `lerTarefaGuardada(chave)`, `gravarTarefaGuardada(chave, tarefa)` | `fundo/base.js` |
| Background: file lists for the pages (notice alone, Compras notice, SICAF rules, SICAF query, Contratos notice) | `ARQUIVOS_DO_AVISO`, `ARQUIVOS_AVISO_COMPRAS`, `ARQUIVOS_REGRAS_SICAF`, `ARQUIVOS_CONSULTA_SICAF`, `ARQUIVOS_AVISO_IC` | `fundo/base.js` |
| Background: close a tab, open a tab beside another, take a tab to an address | `fecharAba(id)`, `aoLadoDe(aba)`, `levarAba(id, url)` | `fundo/base.js` |
| Background: hand a message to the first SEI tab that accepts it | `entregarAUmaAbaDoSei(recado, { url, recentesPrimeiro, sem })` | `fundo/base.js` |
| Background: forget a saved task when the browser starts; prepare a tab on each page that opens (and when the permission is given) | `apagarAoIniciar(chave)`, `aoAbrirPagina(nome, ehPagina, preparar, { origens, comMudancaDeUrl })` | `fundo/base.js` |
| Background: entry of a tracked Contratos.gov.br tab (Gov.br page or login) | `seguirEntradaDoContratos(idDaAba, url, tarefa, gravar, govBr)` | `fundo/busca-ic.js` |
| Background: run a function in a page by tab (`rodarNoEditor` is the one for the editor that sent the message) | `rodarNoAlvo(alvo)` | `fundo/editor.js` |
| Open the settings page at a group | `abrirConfiguracoes(grupo)` | `fundo/fundo.js` |
| Did the person revoke this site in the settings (true even when the browser still allows it)? In the background, access to Contratos.gov.br: `temAcessoContratos()` (`fundo/busca-ic.js`) | `impressao.acessoRevogado(navegador, nome)` | `comum/impressao.js` |
| Permission button of the settings page (asks on click; once allowed, the same button is "Revogar acesso"; returns the function that asks) | `ligarBotaoDePermissao({ pedido, botao, permitido, nome })` | `configuracoes/index.js` |
| Editor page code (world MAIN): find the editor and report a failure; watch changes; editable part; first paragraph; text of a paragraph; remove a block from all parts | `ajudas.noEditor(assunto, pegar, fazer, ausente)`, `falhaNoEditor`, `vigiarEditor`, `esperarEditorSei`, `raizEditavel`, `primeiroParagrafo`, `textoDoModelo`, `tirarDeTodas` | `comum/ajudas.js` |
| Text without invisible characters; class of a `<p>`; style block of the extension by its mark; a promise with a time limit | `ajudas.semInvisiveis`, `classeDe(atributos)`, `blocoDaMarca`, `tirarBlocoDaMarca`, `comPrazo(promessa, ms)` | `comum/ajudas.js` |
| Background: load files in the editor tab, ask a module of the editor, save and read again, a part by name | `carregarNoEditor`, `acaoNoEditor`, `gravarELer`, `secaoPeloNome` | `fundo/editor.js` |
| Settings | `configuracoes.lerConfiguracoes`, `gravarConfiguracoes` | `comum/configuracoes.js` |
| Window on other sites | `quadro.criarQuadro(...)`; move and minimize: `janelaMovel.tornarMovel`, `botaoRecolher` | `comum/quadro.js`, `comum/janela-movel.js` |
| Notice on SICAF, Simples, Contratos.gov.br during a search | injected `comum/aviso-do-site.js` | `comum/aviso-do-site.js` |
| Background: inject scripts into a tab, hand a result to a tab, the frame that sent the message (`executeScript` target) | `injetar(aba, arquivos, dados)`, `entregar`, `trazerAbaParaFrente`, `abaQuePediu(remetente)` | `fundo/base.js` |
| PDF montado pela extensão a partir de dados lidos da página (endereço, data e hora no alto) | `pdfRelatorio.montarPdf`, `secoesDeTabela` | `comum/pdf-relatorio.js` |
| Salvar PDF em Downloads (com pasta e conflito) e olhar o que já foi salvo | `salvarEmDownloads(base64, caminho, 'uniquify' \| 'overwrite')`, `arquivosJaSalvos(pasta)` | `fundo/copia-downloads.js` |
| Wait until something is there (limit, step, stop test); money in cents and back; balance on the screen ("R$ 1.234,56" or "saldo não lido"); CNPJ valid / formatted; file as base64 and back; is it a PDF | `ajudas.esperarAte(teste, { limite, passo, continua })`, `centavos`, `valorDeCentavos`, `saldoEmTexto(centavos)`, `cnpjValido`, `formatarCnpj`, `paraBase64`, `deBase64`, `ehPdf(bytes, procurarAte)` | `comum/ajudas.js` |
| Button next to the selected CNPJ; SICAF report: PDF with new tries, CNPJ typed in the search | `quadro.botaoNaSelecao({ texto, titulo, retangulo, aoClicar })`; `sicafRelatorio.pegarPdfComNovasTentativas`, `pesquisarCnpj` | `comum/quadro.js`, `sites/sicaf/relatorio.js` |
| Id of the document in an address ("…&id_documento=3662458", '' if none); change an element's text (true if it changed); run something 150 ms after the page changes | `ajudas.idDoDocumentoNoEndereco(endereco)`, `trocarTexto(el, texto)`, `vigiarPagina(aplicar, aoPor)` | `comum/ajudas.js` |
| Tree name without the "(number)" at the end; without the SEI number (6+ digits, with or without parentheses); is it a Folha de Encaminhamento | `ajudas.semNumeroNoFim(rotulo)`, `ajudas.semNumeroSei(rotulo)`; `sicaf.ehFolha(doc)` | `comum/ajudas.js`, `comum/sicaf-arvore.js` |
| Button that shows or hides the list of a window ("▼ Mostrar a lista completa (N)" / "▲ Esconder a lista completa"), placed right above the list | `ajudas.botaoDaLista({ total, aberta, className, aoMudar })` | `comum/ajudas.js` |
| Outline on the button or option the person must click | `quadro.destacar(el, cor, grossura)` | `comum/quadro.js` |
| Notice of a site page (position and `aoParar` options) | `avisoDoSite.criarAviso({ nome, tipoParar, estilo, aoParar })` | `comum/aviso-do-site.js` |
| Main words of a company name (no accents, punctuation, LTDA, ME…) | `ajudas.palavrasDoNome(nome)`, `PALAVRAS_FRACAS` | `comum/ajudas.js` |
