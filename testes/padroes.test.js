// v0.44.0 (regra do usuário, 05/12/2026): os padrões do código são conferidos aqui, não pela memória de quem programa.
// 1) Passos que já têm ajuda comum só podem aparecer no arquivo dela (lista em docs/arquitetura/ajudas.md).
// 2) Nenhum arquivo de código passa de 800 linhas (exceções só com a spec que o divide).
// Ajuda comum nova: uma linha em docs/arquitetura/ajudas.md e, aqui, a linha "padrão → só neste arquivo".
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.join(__dirname, '..')
const PASTAS = ['comum', 'sites', 'fundo', 'configuracoes', 'janela']
function arquivos (pasta) {
  return fs.readdirSync(path.join(RAIZ, pasta), { withFileTypes: true }).flatMap(item => {
    const rel = pasta + '/' + item.name
    if (item.isDirectory()) return arquivos(rel)
    return item.name.endsWith('.js') ? [rel] : []
  })
}
const CODIGO = PASTAS.flatMap(arquivos)
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8')

const SO_AQUI = [
  // v0.66.2: limite de tempo de um pedido. Os da lista são anteriores e já dizem o próprio motivo.
  { padrao: /AbortSignal\.timeout\(/, onde: ['comum/ajudas.js', 'fundo/busca-cnj.js', 'fundo/saldo-empenho.js', 'sites/contratos/saldo-empenho-menu.js', 'sites/sei/esconder-email.js', 'sites/sei/sei-pedidos.js'], use: 'ajudas.noLimite(quem, pedido, ms) (comum/ajudas.js)' },
  // v0.66.0: "dd/mm/aaaa" como número, para comparar datas.
  { padrao: /split\('\/'\)\.map\(Number\)/, onde: [], use: 'ajudas.diaDoCalendario (comum/ajudas.js)' },
  // v0.65.0 (spec folha-encaminhamento-material): o que vai na coluna do comprovante do SUAP.
  { padrao: /Boolean\(consumoImediato && !permanente\)/, onde: ['comum/folha-regras.js'], use: 'folhaRegras.comprovanteDaNota (comum/folha-regras.js)' },
  // v0.63.0: lista escrita num campo de vários itens do SEI; abrir endereço num quadro e esperar; cache das pastas.
  { padrao: /listaDoCampo\(itens\)/, onde: ['sites/sei/sei-pedidos.js'], use: 'seiPedidos.porLista' },
  { padrao: /\.contentWindow\.location\.href = endereco/, onde: ['sites/sei/sei-pedidos.js'], use: 'seiPedidos.abrirNoQuadro' },
  { padrao: /let ultimaCompleta/, onde: ['sites/sei/menu-documento.js'], use: 'menuDocumento.arvoreComFolhaUmaVez' },
  // v0.65.2: as pastas sem documento na árvore lida.
  { padrao: /numerosDasPastas\(\)\.filter/, onde: ['sites/sei/menu-documento.js'], use: 'menuDocumento.pastasFechadas (sites/sei/menu-documento.js)' },
  // v0.62.0: "é endereço do IFTO" e "outro processo aberto".
  { padrao: /ifto\\\.edu\\\.br\$\/i/, onde: ['comum/sicaf-certidoes.js'], use: 'sicafCertidoes.doIfto' },
  { padrao: /Abra novamente o processo \$\{/, onde: ['sites/sei/email-empresa.js'], use: 'emailEmpresa.outroProcesso e avisoDeOutroProcesso' },
  // v0.64.0 (spec dados-da-nota, D13): a conferência no site oficial é pedida num lugar só (onde abrir é escolha da pessoa).
  { padrao: /tipo: 'portalConferir'/, onde: ['sites/sei/site-da-nota.js'], use: 'siteDaNota.conferir (sites/sei/site-da-nota.js)' },
  // v0.62.0: "a sessão do SEI terminou".
  { padrao: /pwdSenha\|login/, onde: ['sites/sei/sei-pedidos.js'], use: 'documentoHtml.sessaoTerminou (comum/documento-html.js)' },
  // v0.61.0: salvar arquivo por link "download" criado na hora.
  { padrao: /\.download = |download: nome\b/, onde: ['comum/ajudas.js'], use: 'ajudas.salvarNoNavegador (comum/ajudas.js)' },
  // v0.64.1: o botão SerproID do login do Gov.br (espera da verificação e clique).
  { padrao: /login-external-authentication-neoid|data-hcaptcha-widget-id/, onde: ['sites/govbr/login.js'], use: 'ExtensaoIFTO.serproId (sites/govbr/login.js)' },
  // v0.60.21: posição dentro de uma lista.
  { padrao: /Math\.min\(Math\.max\([^\n]*posicao/i, onde: ['comum/ajudas.js'], use: 'ajudas.limitarPosicao (comum/ajudas.js)' },
  // v0.60.16: espera longa solta no fundo se perde quando o Firefox o desliga (30 s). Os da lista correm dentro de um pedido da página ou da consulta de habilitação, que já o mantêm ligado.
  { padrao: /setTimeout\(/, so: /^fundo\//, onde: ['fundo/base.js', 'fundo/busca-habilitacao.js', 'fundo/busca-nota.js', 'fundo/busca-sicaf.js', 'fundo/busca-tcu.js', 'fundo/copia-downloads.js', 'fundo/habilitacao-sicaf.js', 'fundo/habilitacao-frente.js'], use: 'prazoNoFundo ou comFundoLigado (fundo/base.js)' },
  { padrao: /manterAcordado|getPlatformInfo/, onde: ['comum/recado-fundo.js', 'fundo/base.js', 'fundo/fundo.js'], use: 'recadoFundo.pedir (páginas) ou comFundoLigado (fundo)' },
  // v0.60.4: saldo na tela, com o "não lido".
  { padrao: /'saldo não lido'/, onde: ['comum/ajudas.js'], use: 'ajudas.saldoEmTexto (comum/ajudas.js)' },
  // v0.60.3: o botão que mostra e esconde a lista de uma janela.
  { padrao: /(Mostrar|Esconder) a lista completa/, onde: ['comum/ajudas.js'], use: 'ajudas.botaoDaLista (comum/ajudas.js)' },
  // v0.60.0 (spec certidoes-sicaf): endereço da janela de e-mail do SEI e de quem é cada e-mail de um documento.
  { padrao: /acao=(procedimento|documento)_enviar_email&|documento_enviar_email&\[/, onde: ['comum/enviar-email.js'], use: 'enviarEmail.linkDoEmail (comum/enviar-email.js)' },
  { padrao: /documento_email\//, onde: ['comum/sei.js'], use: 'doc.email da árvore (sei.lerArvore, comum/sei.js)' },
  // v0.60.0 (spec certidoes-sicaf): as certidões do PDF do SICAF são lidas num lugar só.
  { padrao: /Receita Federal e PGFN|Qualificação Econômico-Financeira/, onde: ['comum/sicaf-certidoes.js'], use: 'sicafCertidoes.lerCertidoes (comum/sicaf-certidoes.js)' },
  // v0.62.0 (spec enviar-empenhos-fornecedores): o modelo de e-mail, as assinaturas e os nomes da árvore têm um lugar só.
  { padrao: /replace\(\/\\\{\(\\w\+\)\\\}\/g/, onde: ['comum/enviar-email.js'], use: 'enviarEmail.preencherModelo (comum/enviar-email.js)' },
  { padrao: /eletronicamente\[\\s\\S\]\{0,\d+\}/, onde: ['comum/sicaf-ateste.js'], use: 'sicaf.datasDasAssinaturas (comum/sicaf-ateste.js)' },
  { padrao: /ata \(de \)\?registro|ata de registro de precos\|/, onde: ['comum/sicaf-certidoes.js'], use: 'sicafCertidoes.NOMES_NA_ARVORE (comum/sicaf-certidoes.js)' },
  // v0.59.1 (spec empenho-mais-antigo-com-saldo): qual empenho vai no cadastro e a divisão da nota.
  { padrao: /Nota dividida:|é mais antigo e tem saldo/, onde: ['comum/saldo-empenho.js'], use: 'saldoEmpenho.escolherEmpenhos (comum/saldo-empenho.js)' },
  // v0.59.0: número da pasta do processo longo ('PASTA49' → 49).
  { padrao: /replace\('PASTA', ''\)/, onde: ['comum/sei.js'], use: 'sei.numeroDaPasta (comum/sei.js)' },
  // v0.59.0 (spec ordens-bancarias-pendentes): qual item do ateste cita a nota.
  { padrao: /seis\.includes\(/, onde: ['comum/sicaf-arvore.js'], use: 'sicaf.itemDoAteste (comum/sicaf-arvore.js)' },
  // v0.58.0: palavras principais de um nome de empresa (sem "LTDA", "ME"…).
  { padrao: /'LTDA', 'ME', 'EPP'/, onde: ['comum/ajudas.js'], use: 'ajudas.palavrasDoNome ou PALAVRAS_FRACAS (comum/ajudas.js)' },
  // v0.58.0 (spec minutas-empenho-antes-de-trocar-ug): a troca de UG/UASG do Contratos.gov.br tem um lugar só.
  { padrao: /lerTokenMudarUg\(|enderecoTrocaUg\(/, onde: ['comum/trocar-uasg.js', 'sites/contratos/trocar-uasg-janela.js'], use: 'trocarUasgJanela (sites/contratos/trocar-uasg-janela.js)' },
  // v0.57.2 (etapa 8): número no fim do nome da árvore e "é Folha de Encaminhamento".
  { padrao: /replace\(\/\\s\*\\\(\??\\d(\+|\{6,\})\\\)\??\\s\*\$\//, onde: ['comum/ajudas.js'], use: 'ajudas.semNumeroNoFim ou semNumeroSei (comum/ajudas.js)' },
  { padrao: /tipoNaArvore\([^)]*\) === 'folha'/, onde: ['comum/sicaf-arvore.js'], use: 'sicaf.ehFolha (comum/sicaf-arvore.js)' },
  // v0.57.2 (etapa 8): limite de tempo de uma promessa escrito à mão.
  { padrao: /Promise\.race\(/, onde: ['comum/ajudas.js', 'comum/recado-fundo.js' /* apaga o relógio e responde com o motivo */], use: 'ajudas.comPrazo(promessa, ms) (comum/ajudas.js)' },
  // v0.57.2 (spec limpeza-codigo-repetido, etapa 7): passos do fundo, da lista de assinaturas e das configurações.
  { padrao: /runtime\.onStartup\.addListener\(\(\) => navegador\.storage/, onde: ['fundo/base.js'], use: 'apagarAoIniciar(chave) (fundo/base.js)' },
  { padrao: /navegador\.tabs\.remove\(/, onde: ['fundo/base.js'], use: 'fecharAba(idDaAba) (fundo/base.js)' },
  { padrao: /windowId: \w+\.windowId, index: \w+\.index \+ 1/, onde: ['fundo/base.js'], use: 'aoLadoDe(aba) (fundo/base.js)' },
  { padrao: /tabs\.query\(\{ url: 'https:\/\/sei\.ifto/, onde: ['fundo/base.js'], use: 'entregarAUmaAbaDoSei (fundo/base.js)' },
  { padrao: /configuracoes\/index\.html#/, onde: ['fundo/fundo.js'], use: 'abrirConfiguracoes(grupo) (fundo/fundo.js)' },
  { padrao: /\{ ArrowRight: 'proximo', ArrowLeft: 'anterior' \}/, onde: ['comum/lista-assinaturas.js'], use: 'listaAssinaturas.acaoDaTecla (comum/lista-assinaturas.js)' },
  { padrao: /possíveis divergências\. Assinar mesmo assim\?'/, onde: ['sites/sei/janela-assinar.js'], use: 'janelaAssinar.perguntarDivergencias (sites/sei/janela-assinar.js)' },
  { padrao: /gravarEscolhaNoSei\(\(await/, onde: ['comum/sei.js'], use: 'sei.trocarEscolhaNoSei (comum/sei.js)' },
  // v0.57.2 (spec limpeza-codigo-repetido, etapa 4): passos do editor do SEI que estavam copiados em 5 a 30 funções.
  { padrao: /console\.warn\(`Extensão IFTO: editor, \$\{/, onde: ['comum/ajudas.js'], use: 'ajudas.noEditor / falhaNoEditor / vigiarEditor (comum/ajudas.js)' },
  { padrao: /getAttribute\('contenteditable'\) === 'true'/, onde: ['comum/ajudas.js'], use: 'ajudas.raizEditavel (comum/ajudas.js)' },
  { padrao: /setPointerCapture/, onde: ['comum/janela-movel.js'], use: 'janelaMovel.tornarMovel (comum/janela-movel.js), com as opções limiar, comBotoes e aoMover' },
  { padrao: /comentariosNormais\(/, onde: ['comum/salvamento-automatico.js'], use: 'salvamentoAutomatico.mesmosComentarios (comum/salvamento-automatico.js)' },
  { padrao: /Sem Salvar, nada muda no documento|Para desfazer, use Ctrl\+Z ou feche o editor sem salvar\.'/, onde: ['sites/sei/caixa-editor.js', 'sites/sei/folha-editor.js'], use: 'caixaEditor.TEXTO_SALVAR ou TEXTO_DESFAZER (sites/sei/caixa-editor.js)' },
  // v0.56.4: o par "Desfazer" cinza / "Refazer" verde dos avisos do editor é um só.
  { padrao: /editorDesfazerSecoes/, onde: ['sites/sei/caixa-editor.js', 'fundo/fundo.js'], use: 'caixaEditor.corrigirComDesfazer (sites/sei/caixa-editor.js)' },
  { padrao: /Refazendo…/, onde: ['sites/sei/caixa-editor.js'], use: 'caixaEditor.avisoDeDesfazer (sites/sei/caixa-editor.js)' },
  { padrao: /NE\\s\*0\*\(\\d\+\)\\b/, onde: ['comum/sicaf-ateste.js'], use: 'empenhosDoTexto (comum/sicaf-ateste.js)' },
  // v0.55.7: a Folha tinha uma segunda busca do documento do empenho pelo nome na árvore.
  { padrao: /empenhoCurto\(\w+\.rotulo\)/, onde: ['comum/nota-empenho.js'], use: 'notaEmpenho.documentosDoEmpenho ou empenhosDaArvore (comum/nota-empenho.js), pela busca notaEmpenhoArvore.procurar' },
  { padrao: /lerNotaEmpenho\(/, onde: ['comum/nota-empenho.js', 'sites/sei/nota-empenho-arvore.js'], use: 'notaEmpenhoArvore.procurar (sites/sei/nota-empenho-arvore.js) ou notaEmpenho.lerNotaEmpenho (comum/nota-empenho.js)' },
  { padrao: /runtime\.sendMessage\(/, onde: ['comum/recado-fundo.js', 'comum/registro.js', 'fundo/ocr-chrome.js'] /* v0.54.5: fundo -> página escondida do OCR (não é página -> fundo) */, use: 'ExtensaoIFTO.recadoFundo.pedir, pedirOuNada ou avisar (comum/recado-fundo.js)' },
  { padrao: /\.scrollLeft\s*=[^=]/, onde: ['sites/sei/sei-pedidos.js'], use: 'seiPedidos.manterRolagemLateral (sites/sei/sei-pedidos.js)' },
  { padrao: /anexoSemPdf: null/, onde: ['comum/sicaf-inclusao.js'], use: 'sicafInclusao.notasSemVazio (comum/sicaf-inclusao.js)' },
  { padrao: /frmProtocoloPesquisaRapida|txtPesquisaRapida/, onde: ['comum/sei.js'], use: 'sei.pesquisaRapida ou sei.temPesquisaRapida (comum/sei.js)' },
  { padrao: /frmPesquisaProtocolo|txtProtocoloPesquisa/, onde: ['comum/pesquisa-protocolo.js', 'sites/sei/pesquisa-protocolo.js'], use: 'pesquisaProtocolo.processosDosLinks (sites/sei/pesquisa-protocolo.js)' },
  { padrao: /ordemBancaria\.(linhaArrastada|avisoDoVazio)\(|regras\.linhaArrastada\(/, onde: ['sites/sei/arrastar-ordem-bancaria.js'], use: 'arrastarOrdemBancaria.ler ou avisoDoVazio (sites/sei/arrastar-ordem-bancaria.js)' },
  // v0.54.0 (spec nota-imagem): a chave de acesso (dígito verificador, campos) e o ZXing têm um lugar só.
  { padrao: /digitoVerificador\(/, onde: ['comum/chave-nota.js'], use: 'chaveNota.chaveValida, chaveNoTexto ou camposDaChave (comum/chave-nota.js)' },
  { padrao: /globalThis\.ZXing|new Z\.|ZXing\./, onde: ['sites/sei/chave-imagem.js'], use: 'chaveImagem.lerChave (sites/sei/chave-imagem.js)' },
  // sites/compras/titulo-vertical.js roda no mundo MAIN da página (v0.45.0): lá não existe ExtensaoIFTO.registro.
  { padrao: /const log = \(/, onde: ['comum/registro.js', 'sites/compras/titulo-vertical.js'], use: 'ExtensaoIFTO.registro.criar(\'assunto\') (comum/registro.js)' },
  // v0.55.0 (spec consulta-habilitacao-licitacao): PDF montado pela extensão (pdf-lib) e captura do PDF do SICAF têm um lugar só.
  { padrao: /PDFDocument\.(create|load)|PDFLib\./, onde: ['comum/pdf-relatorio.js'], use: 'pdfRelatorio.montarPdf (comum/pdf-relatorio.js)' },
  { padrao: /abrirRelatorio\$/, onde: ['sites/sicaf/relatorio.js'], use: 'sicafRelatorio.pegarPdf (sites/sicaf/relatorio.js)' },
  // v0.55.3: espera simples. v0.57.2: as esperas que param junto com o fluxo chamam-se esperarOuParar.
  { padrao: /(const|function) esperar\b/, onde: ['comum/ajudas.js'], use: 'ajudas.esperar (comum/ajudas.js)' },
  // v0.55.4: funções que estavam iguais em vários arquivos.
  { padrao: /\\d\{6,10\}-\\d\{1,2\}/, onde: ['comum/ajudas.js'], use: 'ajudas.nossoNumeroDoBoleto (comum/ajudas.js)' },
  { padrao: /replace\(\/\^0\+\(\?=/, onde: ['comum/ajudas.js'], use: 'ajudas.semZeros ou tirarZeros (comum/ajudas.js)' },
  { padrao: /' e ' \+ \w+\[\w+\.length - 1\]/, onde: ['comum/ajudas.js'], use: 'ajudas.listaEmTexto (comum/ajudas.js)' },
  { padrao: /matchAll\(\/<p\\b\(/, onde: ['comum/ajudas.js'], use: 'ajudas.paragrafosDoHtml (comum/ajudas.js)' },
  { padrao: /includes\(MARCA\)/, onde: ['comum/ajudas.js'], use: 'ajudas.temMarca (comum/ajudas.js)' },
  { padrao: /Object\.assign\(document\.createElement\((tag|etiqueta)\)/, onde: ['comum/ajudas.js'], use: 'ajudas.criarElemento (comum/ajudas.js)' },
  { padrao: /(const|function) moverNaLista\b/, onde: ['comum/ajudas.js'], use: 'ajudas.moverNaLista (comum/ajudas.js)' },
  { padrao: /getOwnPropertyDescriptor\(HTMLInputElement/, onde: ['comum/ajudas.js'], use: 'ajudas.escreverNoCampo (comum/ajudas.js)' },
  { padrao: /recadoFalhou\) throw/, onde: ['comum/recado-fundo.js'], use: 'recadoFundo.pedirOuErro (comum/recado-fundo.js)' },
  { padrao: /tipo: 'habilitacaoPaginaPronta'/, onde: ['comum/recado-fundo.js'], use: 'recadoFundo.entregarPagina (comum/recado-fundo.js)' },
  { padrao: /aberturas\.(add|size)/, onde: ['fundo/base.js'], use: 'anotarAbertura, depoisDeAbrir (fundo/base.js)' },
  { padrao: /ultimoPasso: Date\.now\(\)/, onde: ['fundo/base.js'], use: 'gravarTarefaGuardada (fundo/base.js)' },
  { padrao: /bp-field-name="\$\{\w+\}"\] span/, onde: ['comum/ic-contratos.js'], use: 'icContratos.cabecalhoDaPagina (comum/ic-contratos.js)' },
  // v0.57.0 (spec consulta-direta-saldo-empenho): a rota do saldo do empenho e a leitura estrita da resposta.
  { padrao: /consultasaldocontabilempenho/, onde: ['comum/saldo-empenho.js'], use: 'saldoEmpenho.enderecoDoSaldo e lerSaldo (comum/saldo-empenho.js)' },
  // v0.60.1 (spec consulta-direta-saldo-empenho, etapa 4): manter o fundo ligado numa tarefa longa.
  // v0.57.2 (spec limpeza-codigo-repetido, etapa 1): passos que estavam escritos em vários arquivos.
  { padrao: /execCommand\('copy'\)|clipboard\.writeText\(/, onde: ['comum/ajudas.js'], use: 'ajudas.copiarTexto (comum/ajudas.js)' },
  // v0.57.2 (etapa 5): unidade do SEI, texto da resposta, PDF no pdf.js, só os números.
  { padrao: /getElementById\('lnkInfraUnidade'\)/, onde: ['comum/sei.js', 'sites/sei/barra-extensao.js', 'sites/sei/todas-as-paginas.js'], use: 'sei.unidadeDaPagina (comum/sei.js)' },
  { padrao: /charset=\(\[\^;\]\+\)/, onde: ['comum/sei.js'], use: 'sei.htmlDaResposta (comum/sei.js)' },
  { padrao: /getDocument\(\{ data:/, onde: ['sites/sei/pdf-texto.js'], use: 'pdfTexto.comPdf (sites/sei/pdf-texto.js)' },
  { padrao: /replace\(\/\\D\/g, ''\)/, onde: ['comum/ajudas.js'], use: 'ajudas.soDigitos (comum/ajudas.js)' },
  // comum/registro.js carrega antes de comum/ajudas.js e não depende de nada.
  { padrao: /= Promise\.resolve\(\)\s*$/m, onde: ['comum/ajudas.js', 'comum/registro.js', 'sites/sei/espacamento-documento.js' /* guarda a promessa do espaçamento, não é fila */], use: 'ajudas.emFila (comum/ajudas.js)' },
  // sei-pedidos.js: quadros já visitados numa busca, não uma lista filtrada.
  { padrao: /vistos\.has\(/, onde: ['comum/ajudas.js', 'sites/sei/sei-pedidos.js'], use: 'ajudas.semRepetir (comum/ajudas.js)' },
  { padrao: /semRepetir\(.*email => email\.toLowerCase\(\)/, onde: ['comum/ajudas.js'], use: 'ajudas.semRepetirEmails (comum/ajudas.js)' },
  // Exceções: ouvintes que também olham outras chaves (listas, peças), o "debug" do registro e a página de configurações.
  { padrao: /(mudou|mudancas)\.configuracoes/, onde: ['comum/configuracoes.js', 'comum/registro.js', 'sites/sei/sicaf-ic.js', 'sites/sei/salvamento-automatico.js', 'sites/sei/lista-direcao.js', 'sites/sei/compras-ifto.js', 'sites/sei/lista-assinaturas.js', 'configuracoes/index.js'], use: 'configuracoes.quandoMudarem (comum/configuracoes.js)' },
  { padrao: /querySelector\('p:not\(\.estado\)'\)/, onde: ['sites/sei/caixa-editor.js'], use: 'caixa.trocarExplicacao (criarCaixa, sites/sei/caixa-editor.js)' },
  { padrao: /erro: \((\w+) && \1\.erro\) \|\| '' \}/, onde: ['sites/sei/caixa-editor.js'], use: 'caixaEditor.falha (sites/sei/caixa-editor.js)' },
  { padrao: /frameIds: \[remetente\.frameId/, onde: ['fundo/base.js'], use: 'abaQuePediu (fundo/base.js)' },
  { padrao: /saldo >= \(|'contratofaturasempenhos\[0\]\[(empenho|subelemento)\]'/, onde: ['comum/ic-preencher.js'], use: 'instrumentoCobranca.cobreANota, NOME_EMPENHO, NOME_SUBELEMENTO (comum/ic-preencher.js)' },
  // Exceções: esconder-email.js roda no quadro da árvore, sem sei-pedidos.js (usuário, 21/12/2026); busca-tcu.js pede ao site do TCU.
  { padrao: /credentials: 'same-origin'/, onde: ['sites/sei/sei-pedidos.js', 'sites/sei/esconder-email.js', 'fundo/busca-tcu.js'], use: 'seiPedidos.pedirAoSei (sites/sei/sei-pedidos.js)' },
  // comum/janela-movel.js também é posto em páginas sem comum/ajudas.js.
  { padrao: /document\.createElement\('button'\)/, onde: ['comum/janela-movel.js'], use: 'ajudas.criarElemento (comum/ajudas.js)' },
  // v0.57.2 (etapa 6): leitura da tabela do Contratos.gov.br, destaque, id do documento no endereço, começo das páginas da consulta.
  { padrao: /crudTable_processing/, onde: ['sites/contratos/quadro-contratos.js'], use: 'quadroContratos.processando, listaCarregada (sites/contratos/quadro-contratos.js)' },
  { padrao: /style\.outline = '\d+px solid #(1E5E33|7A4B00)'/, onde: [], use: 'quadro.destacar (comum/quadro.js)' },
  { padrao: /id_documento=\(\\d\+\)/, onde: ['comum/ajudas.js', 'comum/sei.js' /* acha o link inteiro no HTML */], use: 'ajudas.idDoDocumentoNoEndereco (comum/ajudas.js)' },
  { padrao: /habilitacaoQualPagina/, onde: ['sites/habilitacao/comecar.js', 'fundo/fundo.js', 'fundo/busca-habilitacao.js'], use: 'habilitacaoPagina.comecarPagina (sites/habilitacao/comecar.js)' },
  { padrao: /incluirSicaf === 'automatica'/, onde: ['comum/sicaf-cnpj.js'], use: 'sicaf.sicafAutomatico (comum/sicaf-cnpj.js)' },
  { padrao: /new MutationObserver\(agendar\)/, onde: ['comum/ajudas.js'], use: 'ajudas.vigiarPagina (comum/ajudas.js)' },
  // Janelas: o quadro único; as exceções são as de docs/padrao-visual-janelas.md (barra, caixa do editor, painel da
  // lista de assinaturas, botão do CNPJ selecionado) e a própria janela do SEI.
  { padrao: /attachShadow\(/, onde: ['comum/quadro.js', 'sites/sei/sicaf-janela.js', 'comum/barra-extensao.js', 'sites/sei/caixa-editor.js', 'sites/sei/cnpj-selecionado.js', 'sites/compras/habilitacao.js', 'sites/sei/lista-assinaturas.js'], use: 'janela.abrir (SEI, sites/sei/sicaf-janela.js) ou criarQuadro (comum/quadro.js)' }
]

test('padrões: cada passo com ajuda comum só aparece no arquivo dela (docs/arquitetura/ajudas.md)', () => {
  const fora = []
  for (const { padrao, onde, use, so = /./ } of SO_AQUI) {
    for (const rel of CODIGO) if (so.test(rel) && !onde.includes(rel) && padrao.test(ler(rel))) fora.push(`${rel}: use ${use}`)
  }
  assert.deepEqual(fora, [])
})

// v0.60.12: no Firefox, window.open logo depois de um storage.set sem await perde os dados guardados.
test('padrões: storage.local.set antes de window.open tem await', () => {
  const semAwait = /^(?!.*await).*storage\.local\.set\(.*\n(?:.*\n){0,3}?.*window\.open\(/m
  assert.deepEqual(CODIGO.filter(rel => semAwait.test(ler(rel))), [])
})

const LIMITE = 800
// v0.51.0: sem exceções (sicaf.js e instrumento-cobranca.js foram divididos).
const GRANDES = {}
test(`padrões: nenhum arquivo de código passa de ${LIMITE} linhas (exceção só com a spec que o divide)`, () => {
  const grandes = CODIGO.filter(rel => ler(rel).split('\n').length > LIMITE)
  const semSpec = grandes.filter(rel => !GRANDES[rel] || !fs.existsSync(path.join(RAIZ, GRANDES[rel])))
  assert.deepEqual(semSpec, [], 'divida o arquivo (ou planeje a divisão numa spec e ponha aqui)')
})
