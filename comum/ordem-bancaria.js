// v0.43.0: Ordens Bancárias (OB) do SIAFI nos processos do SEI (Execução Financeira, CEF). Regras puras: ler o PDF
// da OB (texto como o pdf.js entrega), nome na árvore, OB repetida, documento em branco de mesma NF e quando
// concluir o processo. Spec: docs/specs/feitas/ordens-bancarias.md (D3 a D15).
(function (raiz) {
  // v0.43.3 (spec juntar-ajudas): ajudas pequenas em comum/ajudas.js.
  const noNode = typeof module !== 'undefined' && module.exports
  const { semAcento, semZeros, semNumeroNoFim, nossoNumeroDoBoleto } = noNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { nomesParecidos } = noNode ? require('./sicaf-ateste.js') : raiz.ExtensaoIFTO.regrasSicafAteste
  const sei = noNode ? require('./sei.js') : raiz.ExtensaoIFTO.sei

  const TIPO = 'Ordem Bancária'

  // O pdf.js separa as palavras com vários espaços; uma linha por linha do PDF.
  const linhas = texto => String(texto || '').split('\n').map(linha => linha.replace(/\s+/g, ' ').trim())
  const textoLimpo = texto => linhas(texto).join('\n')
  // O PDF repete o cabeçalho da tela do SIAFI: vale o primeiro valor.
  const primeiro = (texto, padrao) => ((padrao.exec(texto) || [])[1] || '').trim()

  function ehOrdemBancaria (texto) {
    const limpo = textoLimpo(texto)
    // v0.56.2: o CONOB e o CONDOC geram o mesmo PDF; o CONDOC serve para qualquer documento, então o número "AAAAOB000000" decide.
    return /CONSULTA ORDEM BANCARIA|CONSULTA-CONOB|CONSULTA-CONDOC/.test(limpo) && /NUMERO ?: ?\d{4}OB\d{6}/.test(limpo)
  }

  // D3: campos da OB. null se o texto não for de uma OB do SIAFI.
  function lerOrdemBancaria (texto) {
    if (!ehOrdemBancaria(texto)) return null
    const limpo = textoLimpo(texto)
    const favorecido = primeiro(limpo, /FAVORECIDO ?: ?([^\n]+)/)
    const documento = /^([\d./-]+)\s*-\s*(.*)$/.exec(favorecido)
    // A observação pode quebrar a linha no meio da palavra: junta as linhas para achar NF e parcela.
    const corrido = limpo.replace(/\n/g, ' ')
    const parcela = /PAGAMENTO DA (\d+) ?[ªºA°]? ?(?:\([^)]*\) ?)?PARCELA/i.exec(corrido)
    const valor = primeiro(limpo, /VALOR ?: ?([\d.]+,\d{2})/)
    return {
      ob: primeiro(limpo, /NUMERO ?: ?(\d{4}OB\d{6})/),
      processo: primeiro(limpo, /PROCESSO ?: ?(\d{5}\.\d{6}\/\d{4}-\d{2})/),
      cnpj: documento ? documento[1] : '',
      favorecido: documento ? documento[2].trim() : favorecido,
      // Revisão: "NF Nº 1299" também; NF sem nenhum número ("S/N") fica vazia, para nunca casar com todo documento.
      nf: (primeiro(corrido, /PAGAMENTO DA NF ?(?:N ?[º°O.] ?)?:? ?([^,\s]+)/i).replace(/[.;:]+$/, '').match(/^.*\d.*$/) || [''])[0],
      parcela: parcela ? parcela[1] : '',
      valor: valor ? 'R$ ' + valor : ''
    }
  }

  // D4: nome da empresa sem LTDA, S/A, ME... e sem a letra solta que o SIAFI corta ("EMPRESARIAL L"), quantas vezes houver.
  const FINAIS = /^(LTDA\.?|S\/A|S\.?A\.?|ME|EPP|EIRELI|[A-Z])$/i
  function nomeDoFavorecido (favorecido) {
    const palavras = String(favorecido || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
    while (palavras.length > 1 && FINAIS.test(palavras[palavras.length - 1])) palavras.pop()
    return palavras.join(' ').replace(/[\s.,;-]+$/, '')
  }

  // OB curta para as mensagens: 2026OB000670 -> 670.
  const obCurta = ob => String(Number(String(ob || '').slice(-6)) || ob || '')

  // D5: "C M S MATOS - NF 1299"; sem NF: "REF PAGAMENTO 11ª PARCELA" ou "<nome> - OB 2026OB000673"; até 50 letras.
  function nomeDaOrdemNaArvore (dados) {
    // Revisão: só o nome da empresa é encurtado; a NF ou a OB do fim nunca é cortada (é por ela que a OB é achada depois).
    const comFim = fim => sei.nomeNaArvore(nomeDoFavorecido(dados && dados.favorecido), 50 - fim.length) + fim
    if (dados && dados.nf) return comFim(` - NF ${dados.nf}`)
    if (dados && dados.parcela) return sei.nomeNaArvore(`REF PAGAMENTO ${dados.parcela}ª PARCELA`)
    return comFim(` - OB ${(dados && dados.ob) || ''}`)
  }

  // D6: mesma OB em dois arquivos ("… LTDA.pdf" e "… LTDA (2).pdf").
  // v0.43.1: a cópia não some mais: fica na lista desmarcada (fora: true), com a nota; a pessoa pode marcar e
  // enviar mesmo assim (a leitura pode errar). Quem já foi avaliada (repetida) não é desmarcada de novo.
  function semRepetidas (lidas) {
    const vistas = new Map()
    return (lidas || []).map(lida => {
      const chave = lida && lida.dados && lida.dados.ob
      if (!chave) return lida
      if (!vistas.has(chave)) { vistas.set(chave, lida); return lida }
      if (lida.repetida) return lida
      return Object.assign({}, lida, { repetida: true, fora: true, nota: `Mesma OB do arquivo "${vistas.get(chave).arquivo}". Marque se quiser enviar mesmo assim.` })
    })
  }

  // D8: NF comparada só pelos números, sem zeros à esquerda ("008.724.752" = "8724752").
  const nfDoRotulo = rotulo => semZeros((/\bNF\s*(?:n?[º°o.]\s*)?:?\s*([\d][\d./-]*)/i.exec(rotulo || '') || [])[1])
  const parcelaDoRotulo = rotulo => {
    const achado = /(\d+)\s*[ªºa°]?\s*PARCELA|PARCELA\s*(\d+)/i.exec(rotulo || '')
    return achado ? String(Number(achado[1] || achado[2])) : ''
  }
  // v0.59.0: também "Ordem Ordem Bancária_…" (tipo repetido no nome); "Anexo Ordem Bancária" não é.
  const ehOrdem = doc => /^\s*(ORDEM[\s_]+)+BANCARIA/.test(semAcento((doc && doc.rotulo)).toUpperCase())

  // v0.59.0 (spec ordens-bancarias-pendentes): o número de uma nota, inteiro e sem o ano ("2026-331" = 2026331 e 331).
  const COM_ANO = /^(20(?:1[5-9]|[23]\d))(?:[\s\-/]+|(?=0))(\d{1,9})$/
  function numeroDaNf (bruto) {
    const texto = String(bruto || '').trim()
    const doBoleto = nossoNumeroDoBoleto(texto)
    if (doBoleto) return { inteiro: semZeros(doBoleto), curto: semZeros(doBoleto) }
    const inteiro = semZeros(texto)
    const comAno = COM_ANO.exec(texto)
    return { inteiro, curto: comAno ? semZeros(comAno[2]) : inteiro }
  }
  const mesmoNumeroDeNf = (a, b) => [a.inteiro, a.curto].some(numero => numero !== '' && (numero === b.inteiro || numero === b.curto))

  // Nome da OB sem o tipo, o número do SEI, "_" e o número "2026OB000673".
  const semTipoDaOrdem = rotulo => semNumeroNoFim(rotulo).replace(/\.pdf\b/ig, '').replace(/_/g, ' ').replace(/\d{4}OB\d+/ig, ' ')
    .replace(/^\s*(?:(?:ordem|banc[aá]ria)[\s-]*)+/i, '').trim()
  const NUMERO = '(\\d{2,3}/\\d{6,10}-\\d{1,2}|20\\d\\d[\\s\\-/]+\\d{1,9}(?![\\-/\\d])|\\d[\\d.]*)'
  const MARCA = '(?:\\bNF(?:S-?E)?|\\bFATURA|\\bBOLETO|\\bNOTA FISCAL(?:\\s+ELETR[OÔ]NICA)?|\\bN[º°]|\\bn\\.)'
  // Números de uma OB pelo nome na árvore; nunca os de "REF SET/2024" ou de uma data.
  function numerosDaOb (rotulo) {
    const texto = semTipoDaOrdem(rotulo)
    if (/^\d[\d.]*$/.test(texto)) return [numeroDaNf(texto)]
    const achados = texto.matchAll(new RegExp(`${MARCA}\\s*[/:.]?\\s*(?:n[º°o]?\\.?\\s*)?${NUMERO}`, 'gi'))
    return [...achados].map(achado => numeroDaNf(achado[1])).filter(numero => numero.inteiro)
  }
  // Empresa no nome da OB: o primeiro pedaço com letras antes do número ('' se o nome não traz).
  const MES = /^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*[\s/.]*$/i
  function empresaDaOb (rotulo) {
    for (const pedaco of semTipoDaOrdem(rotulo).split(/\s*[-–]\s+|\s+[-–]\s*/)) {
      const nome = pedaco.split(new RegExp(`${MARCA}|\\d`, 'i'))[0].replace(/[\s.,;:/-]+$/, '').trim()
      if (nome.length > 1 && !/^REF\b/i.test(nome) && !MES.test(nome)) return nome
    }
    return ''
  }

  // D8: o documento é da mesma OB? Pela NF; sem NF, pela parcela, senão pelo número da OB.
  function mesmaOrdem (doc, dados) {
    if (!ehOrdem(doc) || !dados) return false
    const nf = semZeros(dados.nf)
    if (nf) {
      if (nfDoRotulo(doc.rotulo) === nf) return true
      // v0.59.0: os outros formatos ("FATURA", "_NF", só o número, ano + número) valem com o nome parecido; sem
      // empresa no nome do documento, só o número inteiro (o PDF nunca vai para o documento de outra empresa).
      const alvo = numeroDaNf(dados.nf)
      const numeros = numerosDaOb(doc.rotulo)
      const empresa = empresaDaOb(doc.rotulo)
      if (!empresa) return numeros.some(numero => numero.inteiro === alvo.inteiro)
      return nomesParecidos(empresa, dados.favorecido) && numeros.some(numero => mesmoNumeroDeNf(numero, alvo))
    }
    if (dados.parcela && parcelaDoRotulo(doc.rotulo) === String(Number(dados.parcela))) return true
    const ob = String(dados.ob || '')
    return Boolean(ob) && (doc.rotulo.includes(ob) || new RegExp(`\\bOB\\s*0*${obCurta(ob)}\\b`, 'i').test(doc.rotulo))
  }

  // D7, D8, D11: o que a árvore diz (documentos de comum/sei.js lerArvore, pastas fechadas já abertas).
  // vazios: em branco da mesma OB que esta unidade pode alterar (falta conferir a unidade que o criou);
  // comArquivo: Ordem Bancária da mesma OB já com arquivo.
  function candidatos (arvore, dados) {
    const documentos = (arvore && arvore.documentos) || []
    const mesmas = documentos.filter(doc => mesmaOrdem(doc, dados))
    return {
      aberto: Boolean(arvore && arvore.processoAberto),
      vazios: mesmas.filter(doc => doc.semConteudo && !doc.temArquivo && doc.linkAlterar),
      comArquivo: mesmas.filter(doc => doc.temArquivo)
    }
  }

  // D8: unidade que criou o documento (página Alterar, hdnIdUnidadeGeradoraProtocolo) = unidade atual?
  // true / false; null se a página não tiver os dois números.
  function criadoPorEstaUnidade (htmlAlterar, enderecoOuUnidade) {
    const geradora = (/id="hdnIdUnidadeGeradoraProtocolo"[^>]*value="(\d+)"|value="(\d+)"[^>]*id="hdnIdUnidadeGeradoraProtocolo"/.exec(htmlAlterar || '') || []).slice(1).find(Boolean)
    const dado = String(enderecoOuUnidade || '')
    const atual = /^\d+$/.test(dado) ? dado : (sei.numeroDaUnidade(dado) || sei.numeroDaUnidade(htmlAlterar))
    if (!geradora || !atual) return null
    return geradora === atual
  }

  const numeroSeiDoDoc = doc => sei.numeroSeiDoRotulo(doc && doc.rotulo)

  // D7 a D11: decisão para uma OB. vazios: [{ doc, daUnidade }] na ordem da árvore (daUnidade de criadoPorEstaUnidade;
  // null = não deu para conferir: não é usado, para nunca pôr o PDF num documento de outra unidade).
  // acao: 'naoEnviar' | 'anexar' (doc em branco) | 'criar'.
  // v0.44.0 (spec ordens-bancarias-conclusao, D6): OB já no processo (com arquivo, mesma NF) = jaNoProcesso (número
  // SEI) e docJaNoProcesso; a pessoa vê o documento e decide ("Incluir mesmo assim"). Antes: uma pergunta.
  function decidir ({ aberto, vazios = [], comArquivo = [] }, dados) {
    if (!aberto) return { acao: 'naoEnviar', motivo: 'O processo não está aberto nesta unidade.', avisos: [] }
    const avisos = []
    const daUnidade = vazios.filter(item => item.daUnidade === true)
    for (const item of vazios.filter(item => item.daUnidade === false)) {
      avisos.push(`O documento vazio ${numeroSeiDoDoc(item.doc)} foi criado por outra unidade${daUnidade.length ? '' : '; vou criar um novo'}. Peça à unidade que o criou para excluí-lo.`)
    }
    for (const item of vazios.filter(item => item.daUnidade !== true && item.daUnidade !== false)) {
      avisos.push(`Não consegui conferir qual unidade criou o documento vazio ${numeroSeiDoDoc(item.doc)}; por segurança, ele não será usado.`)
    }
    if (daUnidade.length > 1) avisos.push(`Há ${daUnidade.length} documentos vazios desta OB; usei o primeiro (${numeroSeiDoDoc(daUnidade[0].doc)}).`)
    // v0.55.1: porNf = achada só pela NF (o nome na árvore não tem o número da OB: pode ser outra OB).
    const ja = comArquivo.length ? { jaNoProcesso: numeroSeiDoDoc(comArquivo[0]) || '?', docJaNoProcesso: comArquivo[0], porNf: Boolean(dados && dados.nf) } : { jaNoProcesso: '' }
    if (daUnidade.length) return { acao: 'anexar', doc: daUnidade[0].doc, avisos, ...ja }
    return { acao: 'criar', doc: null, avisos, ...ja }
  }

  // v0.48.0 (spec ordens-bancarias-arrastar, A3 a A7): a OB do SIAFI arrastada para a árvore do processo aberto.
  // processo: número do processo aberto; vazios e comArquivo: como em decidir; repetida: nota de semRepetidas ('' = não).
  // Devolve a linha da lista: tipo, nome na árvore, acao ('anexar' no documento vazio | 'criar'), fora (desmarcada) e a nota.
  const referenciaDaOb = dados => dados.nf ? `NF ${dados.nf}` : `OB ${obCurta(dados.ob)}`
  function linhaArrastada ({ dados, processo = '', vazios = [], comArquivo = [], repetida = '' }) {
    const notas = []
    if (repetida) notas.push(repetida)
    const outro = Boolean(dados.processo) && Boolean(processo) && !String(processo).includes(dados.processo)
    if (outro) notas.push(`Esta OB é do processo ${dados.processo}.`)
    // OB de outro processo: o documento vazio deste processo não é dela; vai como documento novo (se a pessoa marcar).
    const decisao = outro ? { acao: 'criar', doc: null, avisos: [], jaNoProcesso: '' } : decidir({ aberto: true, vazios, comArquivo }, dados)
    if (decisao.jaNoProcesso) notas.push(`Já existe a Ordem Bancária da ${referenciaDaOb(dados)} com arquivo neste processo.`)
    return {
      tipo: TIPO,
      nomeArvore: nomeDaOrdemNaArvore(dados),
      acao: decisao.acao,
      doc: decisao.doc,
      vaiPara: decisao.acao === 'anexar' ? `Vai para o documento vazio ${numeroSeiDoDoc(decisao.doc)}.` : '',
      avisos: decisao.avisos,
      fora: notas.length > 0,
      nota: notas.join(' '),
      processoOutro: outro ? dados.processo : ''
    }
  }

  // v0.48.0 (A8): PDF de OB solto num documento em branco aberto: avisa se o processo ou a NF não combina. '' = nada a avisar.
  function avisoDoVazio ({ dados, processo = '', rotulo = '' }) {
    if (!dados) return ''
    if (dados.processo && processo && !String(processo).includes(dados.processo)) return `Esta OB é do processo ${dados.processo}, não deste.`
    if (!ehOrdem({ rotulo })) return 'Este PDF é uma Ordem Bancária, mas o documento em branco não é desse tipo.'
    if (!mesmaOrdem({ rotulo }, dados)) return `Esta OB é da ${referenciaDaOb(dados)}, que não combina com o nome do documento em branco.`
    return ''
  }

  // v0.44.0 (spec ordens-bancarias-conclusao, D2): OB pulada ou com erro não impede concluir; vira uma nota (a pessoa
  // decide). Basta uma OB do processo incluída ou já no processo (D6); sem nenhuma, não conclui (D10).
  // paradas: [{ processo, ob, estado: 'pendente' | 'incluida' | 'jaNoProcesso' | 'erro' | 'pulada' | 'naoEnviada' }].
  const FEITA = ['incluida', 'jaNoProcesso']
  function podeConcluir (paradas, processo) {
    const doProcesso = (paradas || []).filter(parada => parada.processo === processo)
    const faltam = doProcesso.filter(parada => !FEITA.includes(parada.estado))
    return { pode: doProcesso.some(parada => FEITA.includes(parada.estado)), faltam: faltam.map(parada => obCurta(parada.ob)) }
  }
  // v0.55.1: o "Incluir todas" só conclui sozinho sem OB em dúvida (mesma NF já no processo).
  function podeConcluirSozinho (paradas, processo) {
    const doProcesso = (paradas || []).filter(parada => parada.processo === processo || (parada.dados && parada.dados.processo === processo))
    return doProcesso.some(parada => parada.estado === 'incluida') && !doProcesso.some(parada => parada.estado === 'jaNoProcesso' && parada.conferirNf)
  }
  // D2: "A OB 627 deste processo não foi incluída."
  function textoNaoIncluidas (faltam) {
    if (!faltam || !faltam.length) return ''
    if (faltam.length === 1) return `A OB ${faltam[0]} deste processo não foi incluída.`
    return `As OBs ${faltam.slice(0, -1).join(', ')} e ${faltam[faltam.length - 1]} deste processo não foram incluídas.`
  }

  // D2: as OBs do mesmo processo ficam juntas, no lugar do primeiro arquivo do processo; o resto fica onde está.
  function agruparPorProcesso (itens) {
    const ordem = []
    const grupos = new Map()
    for (const item of itens || []) {
      const chave = item.dados && item.dados.processo ? item.dados.processo : Symbol('sem processo')
      if (!grupos.has(chave)) { grupos.set(chave, []); ordem.push(chave) }
      grupos.get(chave).push(item)
    }
    return ordem.flatMap(chave => grupos.get(chave))
  }
  // D2: só a última parada de cada processo oferece "Concluir".
  const ultimaDoProcesso = (itens, posicao) => !(itens || []).some((outro, i) => i > posicao && ehParada(outro) && outro.dados.processo === itens[posicao].dados.processo)

  // D1 a D6: botões do meio e da direita de uma parada (a esquerda é sempre "Anterior").
  // situacao: 'conferindo' | 'naoAbriu' | 'fechado' | 'incluir' | 'incluida' | 'jaNoProcesso'.
  function botoesDaParada ({ situacao, ultimaDoProcesso, ultimaDaLista, concluido }) {
    const direita = { texto: ultimaDaLista ? 'Ver o resumo' : 'Próximo', acao: 'seguir' }
    let meio = null
    if (situacao === 'fechado') meio = { texto: 'Reabrir e incluir', acao: 'reabrir' }
    else if (situacao === 'incluir') meio = { texto: 'Incluir', acao: 'incluir' }
    else if (FEITA.includes(situacao) && ultimaDoProcesso && !concluido) meio = { texto: ultimaDaLista ? 'Concluir e ver o resumo' : 'Concluir e próximo', acao: 'concluir' }
    return { meio, direita }
  }

  // D13: paradas = OBs lidas com processo. Próxima (passo 1) ou anterior (-1) a partir de posicao; -1 se não houver.
  // v0.43.1: OB desmarcada na lista (fora) não é parada.
  const ehParada = item => Boolean(item && item.dados && item.dados.processo && !item.erro && !item.fora)
  function outraParada (itens, posicao, passo) {
    for (let i = posicao + passo; i >= 0 && i < (itens || []).length; i += passo) if (ehParada(itens[i])) return i
    return -1
  }
  const primeiraParada = itens => outraParada(itens, -1, 1)

  // D16: uma linha por PDF no resumo.
  function detalheDoResumo (item) {
    const quem = item.dados && item.dados.ob ? `OB ${obCurta(item.dados.ob)}` : item.arquivo
    if (item.erro) return { quem, situacao: 'Não enviada', nota: item.erro }
    if (item.fora) return { quem, situacao: 'Não enviada', nota: 'Desmarcada na lista' }
    const textos = { incluida: item.resultado || 'Incluída', jaNoProcesso: 'Já estava no processo', erro: 'Não enviada', naoEnviada: 'Não enviada', pulada: 'Pulada', pendente: 'Ainda não conferida' }
    const motivo = ['erro', 'naoEnviada', 'jaNoProcesso'].includes(item.estado) ? item.resultado : ''
    return { quem, situacao: textos[item.estado] || textos.pendente, nota: [motivo, item.nota].filter(Boolean).join(' · ') }
  }
  const api = { TIPO, ehOrdem, numeroDaNf, mesmoNumeroDeNf, numerosDaOb, empresaDaOb, numeroSeiDoDoc, ehParada, outraParada, primeiraParada, detalheDoResumo, lerOrdemBancaria, nomeDoFavorecido, nomeDaOrdemNaArvore, semRepetidas, obCurta, mesmaOrdem, candidatos, criadoPorEstaUnidade, decidir, linhaArrastada, avisoDoVazio, podeConcluir, podeConcluirSozinho, textoNaoIncluidas, agruparPorProcesso, ultimaDoProcesso, botoesDaParada }
  if (noNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { ordemBancaria: api })
})(globalThis)
