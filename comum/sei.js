// Regras de leitura das páginas do SEI, sem depender da página (testáveis no computador).
// Base: SEI++ (https://github.com/jonatasrs/sei, GPL-3.0), getSeiVersion.js.
(function (raiz) {
  // Versão do SEI a partir do endereço do script "js/sei.js?<versão>"; sempre com 4 números.
  function versaoDoSei (enderecoDoScript) {
    const achado = /\?([^=-]+)/.exec(enderecoDoScript || '')
    if (!achado) return null
    const numeros = achado[1].split('.').slice(0, 4)
    while (numeros.length < 4) numeros.push('0')
    return numeros.join('.')
  }

  // v0.17.6: versão do SEI em que a extensão foi testada (só os três primeiros números contam).
  const VERSAO_SEI_TESTADA = '5.0.4'
  function seiTestado (versao) {
    return (versao || '').split('.').slice(0, 3).join('.') === VERSAO_SEI_TESTADA
  }

  // v0.28.0 (spec aviso-versao-sei): SEI numa versão não testada. A pessoa escolhe continuar ou desativar a
  // extensão no SEI; a escolha vale só para aquela versão (D3). Versão testada: sempre ligada, sem aviso.
  // Devolve 'testado', 'perguntar', 'ligada' ou 'desligada'.
  const tresNumeros = versao => String(versao || '').split('.').slice(0, 3).join('.')
  function estadoNoSei (versao, escolha) {
    if (!versao || seiTestado(versao)) return 'testado'
    if (!escolha || tresNumeros(escolha.versao) !== tresNumeros(versao)) return 'perguntar'
    return escolha.ligada ? 'ligada' : 'desligada'
  }

  // Leitura e gravação da escolha no navegador (só dentro da extensão). A versão vem da própria página
  // (script "js/sei.js?...") ou, nas páginas sem ele (janelas, quadros), da última vista (seiVisto).
  const navegador = () => raiz.browser || raiz.chrome
  async function estadoAtualNoSei () {
    const { seiVisto, seiEscolha } = await navegador().storage.local.get(['seiVisto', 'seiEscolha'])
    const script = raiz.document && raiz.document.querySelector('script[src^="js/sei.js?"]')
    const versao = (script && versaoDoSei(script.getAttribute('src'))) || (seiVisto && seiVisto.versao) || null
    return { versao, estado: estadoNoSei(versao, seiEscolha) }
  }
  // D2: desativada, nenhuma função da extensão age no SEI. Cada script do SEI espera esta resposta antes de agir.
  async function ligadaNoSei () {
    try { return (await estadoAtualNoSei()).estado !== 'desligada' } catch (erro) { return true }
  }
  async function gravarEscolhaNoSei (versao, ligada) {
    await navegador().storage.local.set({ seiEscolha: { versao: tresNumeros(versao), ligada: Boolean(ligada), em: new Date().toISOString() } })
  }
  // v0.57.2: liga ou desliga a extensão na versão do SEI que está aberta (os botões "Ativar de novo" e "Desativar").
  async function trocarEscolhaNoSei (ligada) {
    await gravarEscolhaNoSei((await estadoAtualNoSei()).versao, ligada)
  }

  // v0.1.1: o SEI 5 troca o campo de senha por um campo de texto que mostra "●" (MaskedPassword) e guarda
  // a senha num campo escondido; assim o navegador não reconhece a senha. A extensão volta a pôr um campo
  // de senha de verdade, com os mesmos atributos do campo visível (tabindex, onkeypress, maxlength...).
  const ATRIBUTOS_DESCARTADOS = ['type', 'name', 'value', 'autocomplete', 'autocorrect', 'autocapitalize', 'spellcheck']
  function atributosDoCampoDeSenha (atributos, nome) {
    const resultado = []
    for (const { name, value } of atributos || []) {
      const chave = name.toLowerCase()
      if (ATRIBUTOS_DESCARTADOS.includes(chave) || chave.startsWith('_')) continue
      if (chave === 'class') {
        const classes = value.split(/\s+/).filter(c => c && c !== 'masked').join(' ')
        if (classes) resultado.push(['class', classes])
        continue
      }
      resultado.push([name, value])
    }
    resultado.push(['type', 'password'], ['name', nome || 'pwdSenha'], ['autocomplete', 'current-password'])
    return resultado
  }

  // v0.8.0 (em comum/sei.js desde v0.9.2, usada também pela lista de assinaturas): lê a árvore do processo a partir do script do quadro da árvore (Nos[n] = new infraArvoreNo(...)).
  // Externo com arquivo: tem o link de baixar (documento_download_anexo) ou o ícone de PDF; feito no SEI:
  // ícone documento_interno. Em branco: ícone documento_sem_conteudo (visto no SEI 5.0.4) ou externo sem
  // nenhum dos sinais acima.
  function lerArgumentos (texto) {
    const valores = []
    const padrao = /"((?:[^"\\]|\\.)*)"|(null|true|false|-?\d+)/g
    let achado
    while ((achado = padrao.exec(texto))) {
      const [, entreAspas, solto] = achado
      if (entreAspas !== undefined) valores.push(entreAspas.replace(/\\(.)/g, '$1'))
      else valores.push(solto === 'null' ? null : solto)
    }
    return valores
  }
  // v0.36.1: link da árvore do processo já com um documento escolhido (o SEI o devolve depois de salvar).
  function linkDaArvoreComDocumento (html) {
    const achado = /controlador\.php\?acao=procedimento_visualizar[^"'\s<>\\]*?[?&](?:amp;)?id_documento=(\d+)[^"'\s<>\\]*/.exec(html || '')
    return achado ? { id: achado[1], link: achado[0].replace(/&amp;/g, '&') } : null
  }
  // v0.60.13 (processo 23236.023830/2025-11): ids da árvore nova que são de documentos novos. Não basta faltar na árvore de
  // antes: o antigo de uma pasta que estava fechada também falta. O novo tem número interno maior que todos os de antes.
  function novosNaArvore (antes, depois) {
    const maior = Math.max(0, ...(antes || []).map(id => Number(id) || 0))
    return (depois || []).map(String).filter(id => Number(id) > maior)
  }
  // Qual documento abrir depois de incluir vários: o primeiro da árvore (número interno menor, o mais antigo).
  // salvos: [{ id, link }]; sem nenhum, o primeiro da árvore nova que não existia antes (antes e depois: ids).
  function primeiroIncluido (salvos, antes, depois) {
    const numero = id => Number(id) || 0
    const comId = (salvos || []).filter(salvo => salvo && numero(salvo.id))
    if (comId.length) return comId.reduce((a, b) => numero(b.id) < numero(a.id) ? b : a)
    const [novo] = novosNaArvore(antes, depois)
    return novo ? { id: novo } : null
  }

  // v0.46.0 (spec conferir-incluidos): documentos que entraram numa inclusão, na ordem da árvore nova, para a janela de
  // conferência. salvos: resultados guardados (podem ser null ou sem link); antes: ids da árvore antes; depois: ids da
  // árvore nova, na ordem dela. Entram: os salvos com id que são novos, os existentes que receberam arquivo (alterado ou
  // sem link) e, para cada salvo sem id certo, um novo da árvore, do mais novo para o mais antigo (v0.60.13). Fora: link de documento antigo que não foi alterado (o SEI devolve o que estava aberto).
  function documentosIncluidos (salvos, antes, depois) {
    const jaTinha = new Set((antes || []).map(String))
    const noSei = (depois || []).map(String)
    const entram = new Set()
    const guardados = []
    for (const salvo of salvos || []) {
      if (!salvo || !Number(salvo.id)) continue
      const id = String(salvo.id)
      if (!jaTinha.has(id) || salvo.alterado || !salvo.link) { entram.add(id); guardados.push(id) }
    }
    const semId = (salvos || []).length - entram.size
    const outros = novosNaArvore(antes, depois).filter(id => !entram.has(id)).sort((a, b) => b - a)
    for (const id of outros.slice(0, semId)) entram.add(id)
    const naArvore = noSei.filter(id => entram.has(id))
    // O que o SEI não mostra ainda (pasta fechada) vai no fim, na ordem em que foi salvo; o mais antigo que o 1º que
    // aparece (documento vazio de uma pasta anterior) vai no começo (v0.60.13).
    const escondidos = guardados.filter((id, i, todos) => !naArvore.includes(id) && todos.indexOf(id) === i)
    const antesDoPrimeiro = id => naArvore.length > 0 && Number(id) < Number(naArvore[0])
    return [...escondidos.filter(antesDoPrimeiro).sort((a, b) => a - b), ...naArvore, ...escondidos.filter(id => !antesDoPrimeiro(id))]
  }

  function lerArvore (textoDoScript) {
    const texto = textoDoScript || ''
    const nos = {}
    const padraoNo = /Nos\[(\d+)\]\s*=\s*new infraArvoreNo\((.*?)\);?\s*\n/g
    let achado
    while ((achado = padraoNo.exec(texto))) {
      const [tipo, id, pai, linkArvore, , rotulo, dica, icone] = lerArgumentos(achado[2])
      nos[achado[1]] = { tipo, id, pai, linkArvore: linkArvore || '', rotulo: rotulo || '', dica: dica || '', icone: icone || '', src: '' }
    }
    const padraoSrc = /Nos\[(\d+)\]\.src\s*=\s*'([^']*)'/g
    while ((achado = padraoSrc.exec(texto))) if (nos[achado[1]]) nos[achado[1]].src = achado[2]
    // v0.16.0: ícones de ação do documento (link "Consultar/Alterar Documento Externo").
    const padraoAcoes = /Nos\[(\d+)\]\.acoes\s*=\s*'((?:[^'\\]|\\.)*)'/g
    while ((achado = padraoAcoes.exec(texto))) if (nos[achado[1]]) nos[achado[1]].acoes = achado[2]
    // v0.35.0: quem já assinou cada documento ("Assinado por:\nNome\nCargo\nUnidade"), linha por linha.
    const assinaturas = {}
    const padraoAssinatura = /new infraArvoreAcao\("ASSINATURA",\s*"[^"]*",\s*"(\d+)",((?:"(?:[^"\\]|\\.)*"|[^"\n])*?)\);/g
    while ((achado = padraoAssinatura.exec(texto))) {
      const textoDaDica = lerArgumentos(achado[2].replace(/\\r?\\n|\\n/g, '\u2028')).find(valor => /^\s*(Assinado|Autenticado)/.test(valor || '')) || ''
      assinaturas[achado[1]] = textoDaDica.split('\u2028').map(linha => linha.trim()).filter(Boolean)
    }
    const lista = Object.values(nos)
    const processo = lista.find(no => no.tipo === 'PROCESSO')
    const todos = lista.filter(no => no.tipo === 'DOCUMENTO').map(no => ({
      id: no.id,
      cancelado: /documento_cancelado/.test(no.icone),
      // v0.41.0: pasta do processo longo ("PASTA49"), para abrir só as pastas de antes da que já veio aberta.
      pasta: no.pai && /^PASTA\d+$/.test(no.pai) ? no.pai : '',
      rotulo: no.rotulo,
      feitoNoSei: /documento_interno/.test(no.icone),
      // v0.60.0: e-mail enviado pelo SEI (um arquivo externo pode se chamar "E-mail …").
      email: /documento_email/.test(no.icone),
      semConteudo: /documento_sem_conteudo/.test(no.icone),
      temArquivo: /documento_download_anexo/.test(no.src) || /documento_pdf/.test(no.icone),
      // v0.10.0: endereço do documento (ver o texto ou baixar o arquivo), para o SICAF automático.
      link: no.src.replace(/&amp;/g, '&'),
      // v0.20.0: página do documento na árvore (com os botões dele, como "Editar Conteúdo"), para o Compras IFTO.
      linkArvore: no.linkArvore.replace(/&amp;/g, '&'),
      // v0.35.0: lista para a direção: só documentos que esta unidade pode assinar (feitos nela ou recebidos em bloco).
      podeAssinar: /title="Assinar Documento"/.test(no.acoes || ''),
      assinaturas: assinaturas[no.id] || [],
      // v0.36.0: "Consultar/Alterar Documento" do documento feito no SEI (duplicar documento, só leitura).
      linkCadastro: ((/href="(controlador\.php\?acao=documento_alterar&[^"]*)"/.exec(no.acoes || '') || [])[1] || '').replace(/&amp;/g, '&'),
      // v0.16.0: alterar o documento externo (preencher Sicaf e Anexo em branco).
      linkAlterar: ((/href="(controlador\.php\?acao=documento_alterar_recebido[^"]*)"/.exec(no.acoes || '') || [])[1] || '').replace(/&amp;/g, '&')
    }))
    // v0.55.7: o cancelado não tem arquivo, mas não é documento vazio: fica à parte (nada entra nele).
    const documentos = todos.filter(doc => !doc.cancelado)
    const cancelados = todos.filter(doc => doc.cancelado)
    const link = padrao => ((padrao.exec(texto) || [])[1] || '').replace(/&amp;/g, '&')
    const acoesDoProcesso = (processo && processo.acoes) || ''
    const acaoDoProcesso = acao => ((new RegExp(`href="(controlador\\.php\\?acao=${acao}(?:&[^"]*)?)"`).exec(acoesDoProcesso) || [])[1] || '').replace(/&amp;/g, '&')
    const linkIncluir = acaoDoProcesso('documento_escolher_tipo')
    return {
      idProcesso: processo ? processo.id : null,
      numero: processo ? processo.rotulo : null,
      // v0.43.2: tipo do processo, na dica do nó dele ("Gestão de Contrato: Processo de Pagamento").
      tipoProcesso: processo ? processo.dica : '',
      documentos,
      cancelados,
      // v0.35.0: "Atribuir Processo" (só com o processo aberto na unidade) e "Abrir todas as Pastas".
      // v0.43.0: processo aberto nesta unidade = o nó do processo tem "Incluir Documento" (fechado: só "Consultar Processo").
      processoAberto: Boolean(linkIncluir) || /title="Incluir Documento"/.test(acoesDoProcesso),
      linkIncluir,
      linkReabrir: acaoDoProcesso('procedimento_reabrir'),
      linkConcluir: acaoDoProcesso('procedimento_concluir'),
      // v0.63.0 (spec enviar-financeiro): "Enviar Processo" (só com o processo aberto na unidade).
      linkEnviar: acaoDoProcesso('procedimento_enviar'),
      linkAtribuir: ((/href="(controlador\.php\?acao=procedimento_atribuicao_cadastrar[^"]*)"/.exec(acoesDoProcesso) || [])[1] || '').replace(/&amp;/g, '&'),
      linkAbrirPastas: link(/infraArvoreAcao\("ABRIR_PASTAS",\s*"[^"]*",\s*"[^"]*",\s*"([^"]*)"/)
    }
  }

  // v0.41.0 (usuário, 02/12/2026): processo longo vem em pastas; o script da árvore tem o endereço de cada uma
  // (Pastas[n]['link'] e Pastas[n]['protocolos']), que o SEI usa ao abrir uma pasta só.
  // Número da pasta do processo longo ('PASTA49' → 49); 0 sem pasta.
  const numeroDaPasta = pasta => Number(String(pasta || '').replace('PASTA', '')) || 0
  function lerPastas (texto) {
    const pastas = {}
    const padrao = /Pastas\[(\d+)\]\['(link|protocolos)'\]\s*=\s*'([^']*)'/g
    let achado
    while ((achado = padrao.exec(texto || ''))) {
      pastas[achado[1]] = pastas[achado[1]] || { link: '', protocolos: '' }
      pastas[achado[1]][achado[2]] = achado[2] === 'link' ? achado[3].replace(/&amp;/g, '&') : achado[3]
    }
    return pastas
  }
  const lerPastasDoDocumento = documento => lerPastas([...documento.scripts].map(script => script.textContent).join('\n'))
  // Abrir todas as pastas demorava nos processos grandes: abre só as fechadas logo antes da primeira pasta que já veio
  // com documentos (até `quantas`), da mais nova para a mais antiga. numeros: pastas do processo; comDocumentos:
  // a pasta de cada documento já lido ("PASTA50"). Sem pastas, nada a abrir.
  function pastasParaAbrir (numeros, comDocumentos, quantas = 2) {
    const abertas = (comDocumentos || []).map(numeroDaPasta).filter(Boolean)
    if (!abertas.length) return []
    const primeira = Math.min(...abertas)
    return (numeros || []).map(Number).filter(numero => numero && numero < primeira).sort((a, b) => b - a).slice(0, quantas)
  }

  // v0.9.2: opção de uma função nas configurações: "automatica" (só na unidade dela), "sempre" ou
  // "desligada". A mesma regra serve à lista de assinaturas e aos documentos do pagamento.
  function ligadaNaUnidade (opcao, unidadeAberta, unidadeDaFuncao) {
    if (opcao === 'sempre') return true
    if (opcao === 'desligada') return false
    return String(unidadeAberta || '').trim().toUpperCase() === unidadeDaFuncao
  }

  // v0.43.2 (usuário, 04/12/2026): as funções que incluem documentos só aparecem com o processo aberto nesta unidade
  // (fechado, o SEI não deixa incluir nem alterar documentos). pagina: o documento da página principal do SEI, com a
  // árvore no quadro ifrArvore; sem árvore (Controle de Processos, Pesquisa…) ou sem acesso = false.
  function processoAbertoNaPagina (pagina) {
    try {
      const lida = lerDocumentoDaArvore(pagina && pagina.getElementById('ifrArvore') && pagina.getElementById('ifrArvore').contentDocument)
      return Boolean(lida && lida.processoAberto)
    } catch (erro) {
      return false
    }
  }
  // Árvore lida do documento do quadro da árvore (veio de sites/sei/sei-pedidos.js na v0.43.2, para servir aos dois).
  function lerDocumentoDaArvore (documentoDaArvore, enderecoArvore) {
    if (!documentoDaArvore) return null
    const texto = [...documentoDaArvore.scripts].map(script => script.textContent).join('\n')
    const lida = lerArvore(texto)
    lida.linkIncluir ||= (/<a href="(controlador\.php\?acao=documento_escolher_tipo[^"]*)"/.exec(texto) || [])[1] || null
    lida.enderecoArvore = enderecoArvore
    return lida.idProcesso ? lida : null
  }
  // v0.43.2: tela inicial do SEI (Controle de Processos).
  const ehControleDeProcessos = endereco => /[?&]acao=procedimento_controlar\b/.test(String(endereco || ''))

  // v0.14.0 (v0.17.0: em comum/sei.js, vale para todo documento externo): "Nome na Árvore" do SEI tem no
  // máximo 50 letras (maxlength="50"): corta na última palavra inteira e tira ponto ou vírgula do fim.
  function nomeNaArvore (texto, maximo = 50) {
    const limpo = String(texto || '').replace(/\s+/g, ' ').trim()
    if (limpo.length <= maximo) return limpo
    const cortado = limpo.slice(0, maximo + 1)
    const espaco = cortado.lastIndexOf(' ')
    return (espaco > 0 ? cortado.slice(0, espaco) : limpo.slice(0, maximo)).replace(/[\s.,;:-]+$/, '')
  }

  // O endereço pode ter só o número da unidade (nome gravado pelas páginas do SEI); senão, vem da página do SEI em
  // volta ou da janela que abriu o editor (v0.22.0; v0.35.2: veio de caixa-editor.js, para a conferência ao assinar).
  async function unidadeAberta () {
    const numero = numeroDaUnidade(location.href)
    const { unidadesSei = {} } = await navegador().storage.local.get('unidadesSei')
    if (numero && unidadesSei[numero]) return unidadesSei[numero]
    for (const janela of [window.opener, window.top]) {
      const nome = janela && unidadeDaPagina(janela.top)
      if (nome) return nome
    }
    return ''
  }

  // v0.57.2: o texto da resposta do SEI (fetch). O SEI responde em ISO-8859-1: lê os bytes e decodifica
  // (o .text() leria como UTF-8). Antes, o mesmo código em sei-pedidos.js e dados-processo.js.
  async function htmlDaResposta (resposta) {
    const conjunto = (/charset=([^;]+)/i.exec(resposta.headers.get('content-type') || '') || [])[1]
    return new TextDecoder(/utf-?8/i.test(conjunto || '') ? 'utf-8' : 'windows-1252').decode(await resposta.arrayBuffer())
  }

  // v0.57.2: número SEI entre parênteses no fim do nome do documento na árvore ("Anexo (3375105)"); '' se não houver.
  const numeroSeiDoRotulo = rotulo => (/\((\d+)\)\s*$/.exec(rotulo || '') || [])[1] || ''

  // v0.57.2 (spec limpeza-codigo-repetido): nome da unidade que o SEI mostra no alto da página da janela dada
  // (a atual, ou a de cima: window.top); '' se não houver ou se a janela for de outro site ou já estiver fechada.
  function unidadeDaPagina (janela = window) {
    try {
      const campo = janela.document.getElementById('lnkInfraUnidade')
      return campo ? campo.textContent.trim() : ''
    } catch (erro) {
      return ''
    }
  }

  // v0.22.0: unidade do SEI pelo número dela (infra_unidade_atual), lido no endereço ou no link da unidade.
  function numeroDaUnidade (texto) {
    const achado = /[?&;]infra_unidade_atual=(\d+)/.exec(String(texto || ''))
    return achado ? achado[1] : ''
  }

  // v0.43.0 (saiu de sites/sei/lista-assinaturas.js para servir às Ordens Bancárias): abre um processo ou documento
  // pela pesquisa rápida do SEI (a página recarrega). false se a página não tem a caixa de pesquisa.
  // v0.44.0: a página tem a caixa de pesquisa do SEI? (a lista da direção só pergunta "Abrir agora?" com ela)
  const temPesquisaRapida = () => Boolean(document.getElementById('frmProtocoloPesquisaRapida') && document.getElementById('txtPesquisaRapida'))
  // v0.48.0: com novaAba, o processo abre em outra aba e a página atual (e a janela da extensão) fica como está.
  function pesquisaRapida (texto, novaAba) {
    if (!temPesquisaRapida()) return false
    const formulario = document.getElementById('frmProtocoloPesquisaRapida')
    const campo = document.getElementById('txtPesquisaRapida')
    campo.value = texto
    const alvoAntigo = formulario.target
    if (novaAba) formulario.target = '_blank'
    formulario.submit()
    if (novaAba) formulario.target = alvoAntigo
    return true
  }

  // v0.43.0 (spec ordens-bancarias, D2): Coordenação de Execução Financeira.
  const UNIDADE_CEF = 'CEF/DAP/PAL/REI/IFTO'

  // v0.22.0: Direção-geral (Gabinete) em um lugar só: lista de assinaturas e marca MINUTA dos editais.
  const UNIDADE_DIRECAO_GERAL = 'PAL/REI/IFTO'
  // v0.37.0: equipe de licitação (CCL): "Remover Formatação da AGU" (o Compras IFTO tem a mesma sigla em comum/compras-ifto.js).
  const UNIDADE_CCL = 'CCL/GAC/DAP/PAL/REI/IFTO'
  // v0.43.3 (spec juntar-funcao-ligada): CGOC (SICAF, documentos do pagamento, Folha, IC) em um lugar só.
  const UNIDADE_CGOC = 'CGOC/GAC/DAP/PAL/REI/IFTO'
  // v0.62.0 (spec enviar-empenhos-fornecedores, D6): almoxarifado.
  const UNIDADE_ALMOXARIFADO = 'SAL/CMM/GISE/DAP/PAL/REI/IFTO'
  // Unidade de cada função com "Automática" (nome = opção em comum/configuracoes.js).
  const UNIDADE_DA_FUNCAO = Object.freeze({
    listaAssinaturas: UNIDADE_DIRECAO_GERAL,
    minutaEdital: UNIDADE_DIRECAO_GERAL,
    formatacaoAgu: UNIDADE_CCL,
    comprasIfto: UNIDADE_CCL,
    consultarHabilitacao: UNIDADE_CCL, // v0.55.0
    ordensBancarias: UNIDADE_CEF,
    conferirNotaSite: UNIDADE_CGOC,
    lerNotaImagem: UNIDADE_CGOC,
    conferirNotaAteste: UNIDADE_CGOC,
    enviarEmpenhos: UNIDADE_ALMOXARIFADO
  })
  // "sempre", "desligada" ou "automatica" (só na unidade da função).
  const funcaoLigada = (opcoes, nome, unidade) => ligadaNaUnidade((opcoes || {})[nome], unidade, UNIDADE_DA_FUNCAO[nome])

  // v0.23.0: tipo do documento pelo título da janela do editor ("SEI/IFTO - 3163788 - Ofício"): a parte
  // depois do número. Usado pela marca MINUTA (Edital) e pela data de hoje (Ofício, Portaria).
  function tipoDoDocumento (titulo) {
    const partes = String(titulo || '').split(/\s+[-–]\s+/).slice(1)
    return (partes.find(parte => !/^\d+$/.test(parte.trim())) || '').trim()
  }

  const api = { linkDaArvoreComDocumento, novosNaArvore, primeiroIncluido, documentosIncluidos, tipoDoDocumento, versaoDoSei, VERSAO_SEI_TESTADA, seiTestado, estadoNoSei, estadoAtualNoSei, ligadaNoSei, gravarEscolhaNoSei, trocarEscolhaNoSei, atributosDoCampoDeSenha, lerArvore, numeroDaPasta, lerPastas, lerPastasDoDocumento, pastasParaAbrir, ligadaNaUnidade, funcaoLigada, processoAbertoNaPagina, lerDocumentoDaArvore, ehControleDeProcessos, nomeNaArvore, numeroDaUnidade, numeroSeiDoRotulo, htmlDaResposta, unidadeDaPagina, UNIDADE_DIRECAO_GERAL, UNIDADE_CGOC, unidadeAberta, pesquisaRapida, temPesquisaRapida }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { sei: api })
})(globalThis)
