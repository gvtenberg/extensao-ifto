// v0.44.0 (spec folha-encaminhamento, etapas 2 e 3): botão "Folha de Encaminhamento" na barra da extensão (só na
// CGOC, com um processo aberto). Lê o que veio depois da última Folha (nota, ateste, Sicaf, Consulta, empenho),
// mostra numa janela o que será preenchido e os avisos e, no clique em "Criar Folha de Encaminhamento", guarda
// a tarefa e duplica a última Folha (mesmo código de "Duplicar documento"). O editor que o SEI abre depois recebe
// os valores sem salvar (fundo/folha.js). Nada é escrito no SEI antes do clique; a pessoa confere e salva.
(async function () {
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { folhaEncaminhamento: regras, sicaf, instrumentoCobranca: regrasIc, seiPedidos, janela, barra, menuDocumento, ajudas } = ExtensaoIFTO
  const unidade = ExtensaoIFTO.sei.unidadeDaPagina()
  if (!regras || !sicaf || !barra || !janela || !seiPedidos || !unidade || !document.getElementById('ifrArvore')) return
  if (!sicaf.ehCgoc(unidade)) return
  const navegador = globalThis.browser || globalThis.chrome
  const { criar } = janela
  const TITULO = 'Folha de Encaminhamento'
  const LOG = 'Extensão IFTO: Folha de Encaminhamento:'
  const log = ExtensaoIFTO.registro.criar('Folha de Encaminhamento: nota de empenho')

  barra.botao('folha-encaminhamento', { texto: TITULO, titulo: 'Preparar a próxima Folha de Encaminhamento com os dados da nota, do ateste, do Sicaf, da Consulta e do empenho', ordem: 17, aoClicar: () => abrir() })
  // v0.43.2 (teste no navegador T390): o botão nasce escondido (barra-extensao.js) e nada o mostrava; aparece com o
  // processo aberto nesta unidade, como o do Instrumento de Cobrança, e é revisto a cada recarga da árvore.
  function mostrarBotao () {
    const lida = seiPedidos.arvoreAberta()
    barra.mostrar('folha-encaminhamento', Boolean(lida && lida.processoAberto))
  }
  document.getElementById('ifrArvore').addEventListener('load', () => setTimeout(mostrarBotao, 300))
  mostrarBotao()

  // v0.44.0 (etapa 4): último passo do fluxo Sicaf + Consulta (+ Anexo): a janela de inclusão (sei-pedidos.js) oferece
  // "Criar Folha de Encaminhamento" quando incluiu o Sicaf e a Consulta (só aparece na CGOC, onde este código roda).
  ExtensaoIFTO.folhaEncaminhamentoPasso = {
    // v0.55.2: também depois de incluir o PDF do Instrumento de Cobrança (item "Anexo"), se o Sicaf e a Consulta já estão
    // no processo depois da última Folha (lida = a árvore de antes da inclusão).
    quer: (itens, lida) => {
      // v0.55.4: vale o que entrou agora mais o que já estava; a Consulta pode ser a do TCU (a Folha aceita as duas).
      const tem = tipo => (itens || []).some(item => item.tipo === tipo)
      if (!tem('Sicaf') && !tem('Consulta') && !tem('Anexo')) return false
      const trecho = lida ? sicaf.trechoPendente(lida.documentos) : []
      const comPdf = (...tipos) => trecho.some(doc => doc.temArquivo && tipos.includes(sicaf.tipoNaArvore(doc.rotulo)))
      return (tem('Sicaf') || comPdf('sicaf')) && (tem('Consulta') || comPdf('consulta', 'tcu'))
    },
    abrir: () => abrir()
  }

  const apagarTarefa = () => navegador.storage.local.remove(regras.CHAVE_TAREFA)
  let janelaAberta = null

  // v0.65.0 (S1): tudo = as notas mais antigas também (abre todas as pastas do processo).
  async function abrir ({ tudo = false } = {}) {
    if (janelaAberta && janelaAberta.corpo && janelaAberta.corpo.isConnected) janelaAberta.fechar()
    const aberta = janela.abrir({ titulo: TITULO, conteudo: [criar('p', { textContent: 'Lendo os documentos do processo…' })], botoes: [{ texto: 'Cancelar', aoClicar: j => j.cancelar() }], aoCancelar: () => {
      // v0.65.0 (F13): fechar a janela para também a consulta aberta no site oficial.
      ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalCancelar' })
      console.log(LOG, 'janela fechada pela pessoa; nada foi feito.')
    } })
    janelaAberta = aberta
    try {
      const preparo = await preparar(aberta, { tudo })
      if (aberta.cancelada) return
      mostrar(aberta, preparo)
    } catch (erro) {
      if (aberta.cancelada) return
      if (erro.cancelado) { log('a pessoa fechou a consulta da nota: a Folha não segue'); aberta.cancelar(); return }
      console.warn(LOG, 'não consegui preparar:', erro)
      aberta.mostrarAviso(erro.message)
    }
  }

  // ---------- Ler o processo (só leitura) ----------
  const refSei = doc => doc ? { id: doc.id, numero: sicaf.numeroSei(doc.rotulo) } : null
  const emTexto = ref => ref ? ref.numero : 'não encontrei'

  // S1: abre todas as pastas, com o andamento e "Parar"; parado, volta a janela de antes.
  async function procurarAntigas (aberta, anterior) {
    let parar = false
    const passo = criar('p', { textContent: 'Abrindo as pastas do processo…', role: 'status' })
    aberta.trocarConteudo([passo])
    aberta.trocarBotoes([{ texto: 'Parar', aoClicar: () => { parar = true; passo.textContent = 'Parando…' } }])
    try {
      const preparo = await preparar(aberta, { tudo: true, continua: () => !parar, aoAbrir: (vez, total) => { passo.textContent = `Abrindo as pastas do processo (${vez} de ${total})…` } })
      if (aberta.cancelada) return
      mostrar(aberta, preparo && !parar ? preparo : anterior)
    } catch (erro) {
      if (aberta.cancelada) return
      console.warn(LOG, 'não consegui procurar as notas mais antigas:', erro && erro.message)
      mostrar(aberta, { ...anterior, falha: erro.message })
    }
  }

  async function preparar (aberta, { tudo = false, continua = () => true, aoAbrir } = {}) {
    ExtensaoIFTO.notaImagem.novoFluxo()
    let lida = await seiPedidos.esperarArvore(null, { continua: () => !aberta.cancelada })
    if (aberta.cancelada) return null
    if (!lida) throw new Error('Não consegui ler a árvore do processo. Abra um processo e espere a árvore aparecer.')
    // v0.44.0 (etapa 4): logo depois de incluir Sicaf e Consulta a árvore da tela pode ser a de antes; lê de novo no SEI.
    const endereco = document.getElementById('ifrArvore').getAttribute('src')
    if (endereco) {
      const pagina = await seiPedidos.pedirAoSei(endereco).catch(erro => { console.warn(LOG, 'não li a árvore de novo; uso a da tela:', erro && erro.message); return null })
      const nova = pagina && ExtensaoIFTO.sei.lerArvore(pagina.html)
      if (nova && nova.idProcesso === lida.idProcesso) lida = { ...lida, documentos: nova.documentos }
      if (tudo && menuDocumento) {
        lida = await menuDocumento.arvoreCompleta(lida, null, { desde: 1, html: pagina ? pagina.html : '', aoAbrir, continua: () => continua() && !aberta.cancelada })
        if (!lida) return null
      }
    }
    let documentos = lida.documentos
    const { ehFolha } = sicaf
    // Processo longo: sem Folha na pasta aberta, abre as pastas de antes (como o Sicaf faz).
    if (menuDocumento) {
      lida = await menuDocumento.arvoreComFolha(lida, ehFolha)
      documentos = lida.documentos
    }
    if (aberta.cancelada) return null
    const folhas = documentos.filter(ehFolha)
    const ultima = folhas[folhas.length - 1] || null
    const atestes = {}
    for (const doc of sicaf.trechoPendente(documentos).filter(doc => sicaf.tipoNaArvore(doc.rotulo) === 'ateste')) {
      atestes[doc.id] = await ExtensaoIFTO.leituras.ateste(doc).catch(erro => { console.warn(LOG, 'não li o ateste', doc.rotulo, erro && erro.message); return [] })
    }
    if (aberta.cancelada) return null
    const situacao = sicaf.situacaoDoProcesso(documentos, { atestes })
    const { folhaPendencias } = ExtensaoIFTO
    const antigas = await folhaPendencias.notasForaDaFolha(documentos)
    if (aberta.cancelada) return null
    const semNota = 'Não encontrei nota fiscal com PDF depois da última Folha de Encaminhamento.'
    const podeProcurar = !tudo && Boolean(menuDocumento && lida.linkAbrirPastas && ultima)
    const paraLer = [...antigas, ...situacao.notas]
    if (!paraLer.length) {
      if (!podeProcurar) throw new Error(semNota)
      return { lida, ultima, notas: [], semNota, podeProcurar }
    }
    const notas = []
    // v0.49.0 (spec ateste-nao-confiavel, etapa 4): a nota de empenho (PDF) no processo, achada pelo nome na árvore.
    let completaDoProcesso = null // as pastas abrem uma vez para todas as notas
    const criarProcurador = comPastasAnteriores => ExtensaoIFTO.notaEmpenhoArvore.criar({
      notaEmpenho: ExtensaoIFTO.notaEmpenho,
      textoDoDocumento: async doc => (await seiPedidos.leituraDoDocumento(doc)).texto,
      arvoreDoTrecho: async () => lida,
      comPastasAnteriores,
      criar
    })
    const procurador = criarProcurador(lidaAtual => (completaDoProcesso = completaDoProcesso || menuDocumento.arvoreCompletaOuMesma(lidaAtual))) // v0.55.2: o mesmo que o Sicaf (o empenho pode estar numa pasta fechada)
    const soOAberto = criarProcurador(async lidaAtual => lidaAtual) // v0.65.0 (S1): a nota que ficou fora não abre pasta
    // v0.65.0: as mesmas leituras e conferências das janelas das notas (site oficial, empenho, ateste e SUAP).
    const conferidor = ExtensaoIFTO.notasDoProcesso
    // F13: o site oficial é consultado antes da janela, mesmo com "conferirNotaSite" desligada (nota sem chave não consulta).
    // S1: a nota que ficou fora não abre pasta nem o site sozinha; só quando a pessoa a marca.
    const lerUma = async (nota, { novo = false, comSite = !nota.ficouFora } = {}) => {
      // S2: o ateste mais novo que cita a nota, antes ou depois dela.
      const doAteste = ExtensaoIFTO.notaDocumentos.atesteDaNota(documentos, { ...nota, numero: nota.numeroIc || nota.numero }, atestes)
      if (doAteste) Object.assign(nota, { cnpj: doAteste.item.cnpj, ateste: { ...doAteste.item, idAteste: doAteste.doc.id, material: sicaf.atesteDeMaterial(doAteste.doc.rotulo) } })
      const conferida = await conferidor.conferir(nota, { sempre: true, antesDoIc: true, novo, semSite: !comSite, empenho: nota.ficouFora ? soOAberto : procurador })
      const daNota = await dadosDaNota(conferida, documentos)
      // v0.55.2 (teste no processo 23236.021488/2026-98): a nota com "Cancelamento" na árvore vem desmarcada, com o motivo.
      daNota.cancelamento = refSei(sicaf.cancelamentoDaNota(documentos, nota))
      daNota.original = nota
      daNota.semSite = !comSite
      conferirComPdf(daNota)
      return daNota
    }
    for (const nota of paraLer) {
      if (aberta.cancelada || !continua()) return null
      notas.push(await lerUma(nota))
    }
    // S11: SICAF vencido na data dele e sem e-mail à empresa: as notas dele começam desmarcadas.
    const sicafs = await folhaPendencias.sicafsVencidos(notas, documentos)
    for (const item of sicafs.filter(item => item.vencido)) for (const nota of item.notas) nota.sicafVencido = true
    const opcoes = await ExtensaoIFTO.configuracoes.lerConfiguracoes()
    const preparo = { lida, documentos, ultima: null, notas, opcoes, sicafs, podeProcurar, tudo, lerUma }
    if (aberta.cancelada) return null
    await conferirTudo(preparo)
    let modeloHtml = ''
    let folhaLida = null
    if (ultima) {
      modeloHtml = (await seiPedidos.pedirAoSei(ultima.link)).html
      folhaLida = regras.lerFolha(modeloHtml)
      if (!folhaLida) throw new Error(`Não encontrei a tabela da Folha ${sicaf.numeroSei(ultima.rotulo) || ''} para usar de modelo. Abra essa Folha e confira a tabela.`)
    }
    // A prévia (avisos da montagem) é refeita na janela quando a pessoa escolhe entre o PDF do empenho e o ateste (D9).
    const marcadas = notas.filter(nota => nota.marcada)
    const previa = marcadas.length ? prever({ modeloHtml, notas: marcadas, tipoConsulta: tipoDasNotas(marcadas) }) : { avisos: [] }
    if (previa.erro) throw new Error(previa.erro)
    console.log(LOG, 'dados lidos (sem senhas):', { notas: notas.map(n => ({ numero: n.numero, marcada: n.marcada, cancelada: emTexto(n.cancelamento), nota: emTexto(n.seiNota), empresa: n.empresa, emissao: n.emissao, empenho: n.empenho, ateste: emTexto(n.ateste), sicaf: emTexto(n.sicaf), consulta: emTexto(n.consulta), material: n.material, suap: emTexto(n.suap), entrada: n.entrada })), modelo: ultima ? ultima.rotulo : 'nenhuma Folha no processo', avisos: notas.flatMap(n => n.avisos) })
    return Object.assign(preparo, { ultima, folhaLida, modeloHtml })
  }

  // ---------- Conferir as notas juntas (F5, F9, F11) ----------
  const rotuloDa = nota => `${nota.conferida.numeroIc || nota.conferida.numero || '?'}`
  // O aviso sem o número da nota ganha "Nota N:"; o do ateste inteiro aparece uma vez só.
  const comNota = (nota, aviso) => /^(Notas? |Ateste |O ateste|Empenho \d)/.test(aviso.texto) ? aviso : { ...aviso, texto: `Nota ${rotuloDa(nota)}: ${aviso.texto}` }

  // Empenho, ateste, SUAP e as notas entre si; a data de envio; o que vem marcado. A caixa que a pessoa mudou fica.
  async function conferirTudo (preparo) {
    const { notas, documentos, opcoes } = preparo
    const saida = {}
    const porNota = await ExtensaoIFTO.conferenciasDaNota.conferir(notas.map(nota => ({ ...nota.conferida, suapEscolhido: nota.suapEscolhido })), documentos, saida)
    preparo.somaDas = saida.somaDas
    preparo.somaDeTodas = saida.somaDas(new Set(notas.map(nota => nota.id)))
    for (const nota of notas) {
      const { material, permanente, consumoImediato, relatorio } = saida.porNota[nota.id]
      Object.assign(nota, { material, permanente, consumoImediato, relatorio, suap: material ? refSei(relatorio.coluna) : null, entrada: (relatorio.leitura && relatorio.leitura.entrada) || '' })
      const envio = ExtensaoIFTO.folhaRegras.avisoDeEnvio({ ...nota, numero: rotuloDa(nota) }, new Date(), { datasConsumo: opcoes.conferirDatasConsumo, datasPermanente: opcoes.conferirDatasPermanente })
      // Na Folha o aviso vermelho de ateste que falta vem das conferências novas (e desmarca).
      const deHoje = nota.conferida.avisos.filter(aviso => !/Não encontrei o ateste desta nota/.test(aviso.texto) && !(nota.diferencas.empresa && /Empresa do ateste diferente/.test(aviso.texto)))
      const juntos = ExtensaoIFTO.conferenciaNota.umPorProblema(deHoje, porNota[nota.id])
      nota.avisos = [...nota.proprios, ...juntos.map(aviso => comNota(nota, aviso)), ...(envio ? [envio] : [])]
      nota.desmarca = [...nota.conferida.avisos, ...porNota[nota.id], envio].some(aviso => aviso && aviso.desmarca)
      // S1: a nota que ficou fora nunca se marca sozinha.
      if (!nota.tocada) nota.marcada = !nota.cancelamento && !nota.desmarca && !nota.ficouFora && !nota.sicafVencido
    }
  }

  // D7: a coluna segue a Consulta feita; notas com Consultas diferentes: vale a primeira.
  const tiposDasNotas = notas => [...new Set(notas.map(nota => nota.tipoConsulta).filter(Boolean))]
  const tipoDasNotas = notas => tiposDasNotas(notas)[0] || 'simples'
  const prever = ({ modeloHtml, notas, tipoConsulta }) => modeloHtml ? regras.montarFolha(modeloHtml, { notas, tipoConsulta, hoje: new Date() }) : { avisos: [] }

  // v0.60.19: o PDF do Instrumento de Cobrança desta nota, no Anexo do processo; null = não há, não abriu ou é de outra nota.
  async function lerIcDoProcesso (nota, documentos, docNota) {
    const { anexoComPdf } = sicaf.anexosDaNota(documentos, nota.numeroIc, nota.fornecedor, docNota)
    if (!anexoComPdf) return null
    try {
      const ic = regrasIc.lerPdfDoIc((await seiPedidos.leituraDoDocumento(anexoComPdf)).texto)
      const serve = ic && ic.numero === ajudas.semZeros(nota.numeroIc)
      log('nota', nota.numeroIc, serve ? '- data do Instrumento de Cobrança:' : '- o Anexo não serve:', anexoComPdf.rotulo, ic ? `(número ${ic.numero}, emissão ${ic.emissao})` : '(não reconheci o PDF)')
      return serve ? ic : null
    } catch (erro) { log.erro('não li o Instrumento de Cobrança', anexoComPdf.rotulo, erro && erro.message); return null }
  }
  // Tudo o que a linha da Folha precisa de uma nota. O que não for achado fica vazio e vira aviso amarelo.
  async function dadosDaNota (nota, documentos) {
    const avisos = [] // desta nota (amarelos); os das conferências vêm em conferirTudo
    const rotulo = `${nota.numeroIc || nota.numero || '?'}`
    const docNota = documentos.find(doc => doc.id === nota.id)
    let texto = ''
    let lido = null
    let doIc = null
    try {
      if (!docNota || !docNota.link) throw new Error('o documento da nota está sem o endereço do arquivo na árvore')
      const leitura = await ExtensaoIFTO.leituras.nota(docNota, () => seiPedidos.leituraDoDocumento(docNota))
      texto = leitura.texto
      lido = regrasIc.lerNotaParaIc(texto, leitura.itens)
      // v0.60.19: nota em imagem: a data está no PDF do Instrumento de Cobrança do processo (v0.65.0: também conferido).
      const semTexto = !String(texto || '').trim()
      if (semTexto) doIc = await lerIcDoProcesso(nota, documentos, docNota)
      // v0.60.18: sem ele, a mesma leitura do Instrumento de Cobrança (guardada, site oficial ou OCR).
      // S1: a nota que ficou fora não abre o site oficial sozinha.
      if (semTexto && !doIc && !nota.ficouFora) lido = await ExtensaoIFTO.notasDoProcesso.lerNotaEmImagem(nota) || lido
      if (lido && lido.doOcr && lido.emissao) avisos.push(`Nota ${rotulo}: data lida da imagem. Confira.`)
    } catch (erro) {
      if (erro && erro.cancelado) throw erro
      console.warn(LOG, 'não li o PDF da nota', rotulo, '-', erro && erro.message)
      avisos.push(`Nota ${rotulo}: não li o PDF; confira a data de emissão e o número na Folha.`)
    }
    const nota2 = lido && lido.modelo ? lido : null
    // v0.65.0: o site oficial vale mais que o PDF (número e data).
    const portal = nota.portal || {}
    // Nota em imagem: o PDF do IC vem antes do site; nota com texto: o site vem antes do PDF.
    const emissao = (doIc && doIc.emissao) || portal.emissao || (nota2 ? nota2.emissao : '')
    if (!emissao && !avisos.length) avisos.push(`Nota ${rotulo}: não li a data de emissão.`)
    const empresa = String((nota.ateste && nota.ateste.empresa) || nota.fornecedor || '').toUpperCase()
    // D9: o PDF da nota de empenho vale mais que o ateste; o que diferir é escolhido pela pessoa na janela (valor do PDF marcado).
    const empenhoPdf = nota.empenhoDados
    // v0.55.4: o nome pode estar só no ateste, só na nota ou só no empenho; o Sicaf e a Consulta são procurados por todos.
    const doEmpenho = (empenhoPdf && empenhoPdf.escolhido && empenhoPdf.escolhido.empresa) || ''
    const nomes = [...new Set([empresa, nota.fornecedor, doEmpenho].filter(Boolean))]
    if (!nomes.length) avisos.push(`Nota ${rotulo}: não encontrei o nome da empresa.`)
    const atesteDoc = nota.ateste ? documentos.find(doc => doc.id === nota.ateste.idAteste) : null
    // O documento com PDF vale antes do vazio (Consulta do Simples vazia e TCU com PDF: vai o TCU).
    // S1: o Sicaf e a Consulta da nota que ficou fora são os de depois da última Folha, como os das outras.
    const buscas = [true, false].flatMap(soComPdf => nomes.map(nome => sicaf.jaTemNoTrecho(documentos, { nome, doc: nota.ficouFora ? null : docNota, tipo: 'nota' }, { soComPdf, maisNovo: true })))
    const sicafDoc = buscas.map(busca => busca.sicaf).find(Boolean) || null
    if (!sicafDoc) avisos.push(`Nota ${rotulo}: não encontrei o Sicaf de ${nomes[0] || 'a empresa'}.`)
    const comConsulta = buscas.find(busca => busca.simples || busca.tcu)
    const consultaDoc = comConsulta ? comConsulta.simples || comConsulta.tcu : null
    if (!consultaDoc) avisos.push(`Nota ${rotulo}: não encontrei a Consulta (Simples Nacional ou TCU).`)
    const empenho = sicaf.empenhoDaNota(nota.ateste, nota) || sicaf.empenhosDoTexto(texto)[0] || ''
    // v0.55.7: o documento do empenho vem só da busca comum (a mesma das janelas do Sicaf e das notas); a Folha não procura de novo.
    const empenhoDoc = documentoDoEmpenho(empenhoPdf, empenho)
    const deAteste = { empresa, empenho, empenhoSei: refSei(empenhoDoc) }
    return {
      id: nota.id,
      conferida: nota,
      assinatura: (nota.ateste && nota.ateste.data) || '',
      ficouFora: nota.ficouFora || '',
      cnpj: nota.cnpj || '',
      proprios: avisos.map(texto => ({ nivel: 'amarelo', texto })),
      avisos: [],
      deAteste,
      empenhoPdf,
      empresa,
      emissao,
      numero: regras.numeroParaFolha({ chaveNfse: nota2 ? nota2.chaveNfse : '', rotulo: nota.rotulo, numero: portal.numero || (nota2 && nota2.numero) || nota.numeroIc || nota.numero || '' }),
      seiNota: refSei(docNota),
      ateste: refSei(atesteDoc),
      sicaf: refSei(sicafDoc),
      consulta: refSei(consultaDoc),
      tipoConsulta: comConsulta ? (comConsulta.simples ? 'simples' : 'tcu') : '',
      empenho,
      empenhoSei: refSei(empenhoDoc)
    }
  }

  // D9: o documento do empenho do ateste entre os PDFs que a busca comum leu; null = a busca não o achou.
  function documentoDoEmpenho (empenhoPdf, empenho) {
    const alvo = regras.empenhoCurto(empenho)
    const achado = alvo && empenhoPdf && empenhoPdf.achados.find(item => regras.empenhoCurto(item.empenho.numero) === alvo)
    return achado ? achado.empenho.doc : null
  }

  // ---------- Nota de empenho (D9) ----------
  // O PDF do empenho vale mais que o ateste (D2): em cada campo que os dois dizem diferente (empresa, número do empenho),
  // o valor do PDF vem escolhido e a pessoa pode trocar na janela. Nada é escrito antes do clique em "Criar Folha".
  function aplicarEscolha (nota) {
    const pdf = nota.empenhoPdf && nota.empenhoPdf.escolhido
    const ateste = nota.deAteste
    const pdfEmpresa = pdf && pdf.empresa && (!ateste.empresa || (nota.diferencas.empresa && nota.escolha.empresa === 'pdf'))
    const pdfNumero = pdf && (!ateste.empenho || (nota.diferencas.numero && nota.escolha.numero === 'pdf'))
    nota.empresa = pdfEmpresa ? pdf.empresa : ateste.empresa
    nota.empenho = pdfNumero ? pdf.numero : ateste.empenho
    nota.empenhoSei = pdfNumero ? refSei(pdf.doc) : ateste.empenhoSei
    // v0.55.6: empenho de outro processo, digitado pela pessoa: vai para a coluna como ela informou.
    nota.empenhoDigitado = (nota.empenhoPdf && nota.empenhoPdf.foraDoProcesso) || null
    // v0.55.2: vários empenhos marcados na janela: a coluna do empenho leva todos, cada um com o seu documento.
    nota.empenhosVarios = pdfNumero && pdf.partes ? pdf.partes.map(parte => ({ numero: parte.numero, sei: refSei(parte.doc) })) : null
  }
  function conferirComPdf (nota) {
    const pdf = nota.empenhoPdf && nota.empenhoPdf.escolhido
    nota.diferencas = ExtensaoIFTO.notaEmpenho.diferencasComEmpenho(pdf, { empresa: nota.deAteste.empresa, numero: nota.deAteste.empenho })
    nota.escolha = { empresa: 'pdf', numero: 'pdf' }
    aplicarEscolha(nota)
    const rotulo = nota.numeroIc || nota.numero || '?'
    if (!pdf) log('nota', rotulo, '- sem PDF da nota de empenho: valem o ateste e a nota')
    else log('nota', rotulo, '- nota de empenho', pdf.numero, 'empresa', nota.diferencas.empresa ? 'diferente do ateste' : 'igual', ', número', nota.diferencas.numero ? 'diferente do ateste (' + nota.deAteste.empenho + ')' : 'igual', '- escolhido o do PDF')
  }
  // Bloco da janela de uma nota: aviso e campo do número SEI do empenho (se não achou), escolha entre dois empenhos, em cada
  // campo diferente "nota de empenho" ou "ateste", e o comprovante do SUAP que falta (F7) ou está em dobro (S5).
  function blocoDaNota (nota, preparo, aoMudar) {
    const raiz = criar('div', {})
    const doEmpenho = criar('div', {})
    let empenhoNaTela = null
    const escolhas = criar('div', {})
    const doSuap = criar('div', {})
    const doSite = criar('div', {})
    const prefixo = `Nota ${regras.numeroNaFolha(nota.numero) || '?'}: `
    const escolha = (grupo, marcada, texto, aoMarcar) => {
      const marca = criar('input', { type: 'radio', name: `${grupo}-${nota.id}`, checked: marcada })
      marca.addEventListener('change', () => { if (marca.checked) aoMarcar() })
      return criar('label', { className: 'escolha' }, [marca, ` ${texto}`])
    }
    function desenhar () {
      // A nota consultada novamente traz outra leitura do empenho: o bloco tem de mexer nela.
      if (nota.empenhoPdf && nota.empenhoPdf !== empenhoNaTela) {
        empenhoNaTela = nota.empenhoPdf
        doEmpenho.replaceChildren(ExtensaoIFTO.notasDoProcesso.blocoDoEmpenho(empenhoNaTela, () => depoisDoEmpenho().catch(erro => log.erro('não conferi de novo:', erro && erro.message))))
      }
      const pdf = nota.empenhoPdf && nota.empenhoPdf.escolhido
      const linhas = []
      for (const [campo, nome, doPdf, doAteste] of [['empresa', 'Empresa', pdf && pdf.empresa, nota.deAteste.empresa], ['numero', 'Empenho', pdf && pdf.numero, nota.deAteste.empenho]]) {
        if (!nota.diferencas[campo]) continue
        linhas.push(criar('p', { className: 'aviso amarelo', textContent: `${prefixo}${nome.toLowerCase()} diferente entre a nota de empenho e o ateste. Escolha:` }))
        for (const [origem, valor, texto] of [['pdf', doPdf, 'nota de empenho'], ['ateste', doAteste, 'ateste']]) {
          linhas.push(escolha(campo, nota.escolha[campo] === origem, `${valor} (${texto})`, () => { nota.escolha[campo] = origem; aplicarEscolha(nota); log('nota', nota.numero || '?', '- a pessoa escolheu', nome.toLowerCase(), 'do', texto); aoMudar() }))
        }
      }
      escolhas.replaceChildren(...linhas)
      desenharSuap()
      // D16: site fora do ar, sem permissão ou só o meudanfe: perguntar novamente.
      doSite.replaceChildren(...(nota.conferida.siteFalhou ? [criar('p', {}, [ExtensaoIFTO.folhaPendencias.botao(`Conferir novamente a NF ${rotuloDa(nota)}`, botao => { botao.disabled = true; preparo.consultar(nota, true) })])] : []))
    }
    function desenharSuap () {
      const relatorio = nota.relatorio || {}
      const partes = []
      if (nota.material && relatorio.doisDoMesmoTipo) {
        partes.push(criar('p', { className: 'aviso amarelo', textContent: `${prefixo}qual comprovante do SUAP vai na Folha?` }))
        for (const doc of relatorio.documentos) partes.push(escolha('suap', relatorio.coluna.id === doc.id, sicaf.numeroSei(doc.rotulo) || doc.rotulo, () => { log('nota', nota.numero || '?', '- a pessoa escolheu o comprovante', doc.rotulo); trocarComprovante(doc) }))
      } else if (nota.material && !relatorio.coluna && !nota.consumoImediato) {
        const resposta = criar('p', { className: 'aviso amarelo', hidden: true })
        const { campo, usar } = janela.campoNumeroSei({
          placeholder: 'Número SEI do comprovante',
          aoUsar: async digitado => {
            const recusa = await usarComprovante(digitado).catch(erro => { log.erro('não li o comprovante digitado -', erro && erro.message); return 'Não consegui ler o documento. Tente de novo.' })
            resposta.textContent = recusa; resposta.hidden = !recusa
          }
        })
        partes.push(criar('div', { className: 'linha' }, [criar('label', {}, [`Nº SEI do comprovante do SUAP da NF ${rotuloDa(nota)} `, campo]), usar]), resposta)
      }
      doSuap.replaceChildren(...partes)
    }
    async function trocarComprovante (doc) {
      nota.suapEscolhido = doc
      await conferirTudo(preparo)
      aoMudar()
    }
    // F7: o documento digitado é lido e conferido como os outros. Devolve o motivo da recusa ou ''.
    async function usarComprovante (digitado) {
      const { notaEmpenho, conferenciasDaNota } = ExtensaoIFTO
      const numero = notaEmpenho.refDoSeiDigitado(digitado).numero
      let doc = notaEmpenho.documentoPeloNumeroSei(preparo.documentos, numero)
      if (!doc && menuDocumento) doc = notaEmpenho.documentoPeloNumeroSei((await menuDocumento.arvoreCompletaOuMesma(preparo.lida)).documentos, numero)
      if (!doc) return 'Não encontrei este documento no processo.'
      if (!doc.temArquivo) return 'Este documento não tem arquivo.'
      // Erro = não deu para ler (só imagem): vale o que a pessoa digitou, com o aviso amarelo.
      if (await conferenciasDaNota.lerSuap(doc).catch(() => undefined) === null) return 'Este documento não é um comprovante do SUAP.'
      await trocarComprovante(doc)
      return ''
    }
    const depoisDoEmpenho = async () => {
      await ExtensaoIFTO.notasDoProcesso.reconferir(nota.conferida)
      conferirComPdf(nota)
      await conferirTudo(preparo)
      desenhar()
      aoMudar()
    }
    desenhar()
    raiz.append(doEmpenho, escolhas, doSuap, doSite)
    return { raiz, desenhar }
  }

  // ---------- Janela ----------
  // O que aparece da coluna "Comprovante SUAP" na linha da nota.
  function comprovanteEmTexto (nota) {
    if (!nota.material) return ''
    const { ref, consumoImediato } = ExtensaoIFTO.folhaRegras.comprovanteDaNota(nota)
    return ` · comprovante do SUAP ${ref ? ref.numero : consumoImediato ? 'não vai (consumo imediato)' : 'não encontrei'}`
  }
  // v0.65.0: só os dados da linha vão para a tarefa guardada (nunca o texto da nota).
  const DA_TAREFA = ['empresa', 'emissao', 'numero', 'seiNota', 'ateste', 'sicaf', 'consulta', 'tipoConsulta', 'empenho', 'empenhoSei', 'empenhoDigitado', 'empenhosVarios', 'material', 'permanente', 'consumoImediato', 'suap', 'entrada', 'assinatura', 'ficouFora', 'cnpj']
  const paraATarefa = nota => Object.fromEntries(DA_TAREFA.map(campo => [campo, nota[campo]]))

  function mostrar (aberta, preparo) {
    const { lida, ultima, folhaLida, notas, modeloHtml, sicafs, podeProcurar, semNota, tudo, falha } = preparo
    const daFalha = falha ? [criar('p', { className: 'aviso vermelho', textContent: falha })] : []
    const botaoAntigas = podeProcurar ? [criar('p', {}, [ExtensaoIFTO.folhaPendencias.botao('Procurar notas mais antigas', () => procurarAntigas(aberta, preparo))])] : []
    if (semNota) {
      aberta.trocarConteudo([...daFalha, criar('p', { textContent: semNota }), ...botaoAntigas])
      aberta.trocarBotoes([{ texto: 'Cancelar', aoClicar: j => j.cancelar() }])
      return
    }
    const conteudo = [...daFalha, criar('p', { textContent: ultima ? `A extensão copia a última Folha (${sicaf.numeroSei(ultima.rotulo) || ultima.rotulo}) e escreve estes dados no editor, sem salvar:` : 'Não há Folha de Encaminhamento neste processo. Digite o número SEI de uma Folha de outro processo, para servir de modelo:' })]
    let campoModelo = null
    if (!ultima) {
      campoModelo = criar('input', { type: 'text', placeholder: 'Número SEI da Folha modelo (ex.: 3376780)', size: 30 })
      conteudo.push(criar('p', {}, [campoModelo]))
    }
    const lista = criar('ul')
    const zonaDosAvisos = criar('div', {})
    // Lista das notas e avisos: refeitos quando a pessoa marca uma nota, escolhe ou informa um documento.
    const blocos = []
    const desenhar = () => {
      const marcadas = notas.filter(nota => nota.marcada)
      const tipoConsulta = tipoDasNotas(marcadas)
      lista.replaceChildren(...notas.map(nota => {
        const caixa = criar('input', { type: 'checkbox', checked: nota.marcada })
        caixa.addEventListener('change', () => { nota.marcada = caixa.checked; nota.tocada = true; log('nota', nota.numero || '?', nota.marcada ? '- marcada pela pessoa' : '- desmarcada pela pessoa'); desenhar(); if (nota.marcada && nota.semSite) preparo.consultar(nota) })
        const motivo = nota.cancelamento ? ` · cancelada (documento ${emTexto(nota.cancelamento)})` : ''
        return criar('li', {}, [criar('label', { className: 'escolha' }, [caixa, ` Nota ${regras.numeroNaFolha(nota.numero) || '?'} (SEI ${emTexto(nota.seiNota)}) – ${nota.empresa || 'empresa não lida'} – emitida em ${nota.emissao || '?'} · ateste ${emTexto(nota.ateste)} · Sicaf ${emTexto(nota.sicaf)} · ${regras.cabecalhoDaConsulta(nota.tipoConsulta || tipoConsulta).toLowerCase()} ${emTexto(nota.consulta)} · empenho ${nota.empenhoDigitado ? nota.empenhoDigitado.numero + ' (outro processo)' : nota.empenho ? regras.empenhoCurto(nota.empenho) : 'não encontrei'}${comprovanteEmTexto(nota)}${motivo}`])])
      }))
      // F9: o motivo aparece também na nota desmarcada. D11: com caixa mudada, nota que ficou fora ou Sicaf vencido, a soma é só das marcadas.
      // S1: da nota que ficou fora e não está marcada aparece só o motivo (o bloco das pendências).
      let avisos = notas.filter(nota => nota.marcada || !nota.ficouFora).flatMap(nota => nota.avisos)
      if (notas.some(nota => nota.tocada || nota.ficouFora || nota.sicafVencido)) {
        const soma = preparo.somaDas(new Set(marcadas.map(nota => nota.id)))
        const deTodas = new Set(Object.values(preparo.somaDeTodas).flat().map(aviso => aviso.texto))
        avisos = [...avisos.filter(aviso => !deTodas.has(aviso.texto)), ...Object.values(soma).flat()]
      }
      if (tiposDasNotas(marcadas).length > 1) avisos.push({ nivel: 'amarelo', texto: 'As notas têm Consultas diferentes (Simples Nacional e TCU): o cabeçalho da coluna segue a da primeira nota.' })
      const previa = marcadas.length ? prever({ modeloHtml, notas: marcadas, tipoConsulta }) : { avisos: ['Marque ao menos uma nota.'] }
      avisos.push(...(previa.avisos || []).map(texto => ({ nivel: 'amarelo', texto })))
      zonaDosAvisos.replaceChildren(...ajudas.semRepetir(avisos, aviso => aviso.texto).map(aviso => criar('p', { className: 'aviso ' + aviso.nivel, textContent: aviso.texto })))
    }
    const redesenhar = () => { for (const bloco of blocos) bloco.desenhar(); desenhar() }
    // F13: consulta (ou consulta novamente) uma nota com a janela aberta. Fechar a consulta para tudo.
    preparo.consultar = async (nota, novo = false) => {
      try {
        Object.assign(nota, await preparo.lerUma(nota.original, { novo, comSite: true }))
        await conferirTudo(preparo)
        // Cancelada, diferente do site ou sem resposta: desmarca, e a pessoa decide se marca de novo.
        if (nota.conferida.avisosPortal.some(aviso => aviso.desmarca)) nota.marcada = false
        redesenhar()
      } catch (erro) {
        if (aberta.cancelada) return
        if (erro && erro.cancelado) { log('a pessoa fechou a consulta da nota: a Folha não segue'); aberta.cancelar(); return }
        log.erro('não consultei a nota no site oficial:', erro && erro.message)
      }
    }
    for (const nota of notas) blocos.push(blocoDaNota(nota, preparo, redesenhar))
    desenhar()
    conteudo.push(lista)
    conteudo.push(ExtensaoIFTO.leituras.botaoLerNovamente(lida.documentos, () => { aberta.fechar(); abrir() }))
    conteudo.push(...blocos.map(bloco => bloco.raiz))
    conteudo.push(ExtensaoIFTO.folhaPendencias.bloco({ notas, sicafs, lida, aoConferir: () => { aberta.fechar(); abrir({ tudo }) } }), ...botaoAntigas)
    conteudo.push(criar('p', { className: 'apoio', textContent: 'Até você clicar em Salvar no editor, a nova Folha continua com os valores da antiga. A extensão nunca salva nem assina.' }), zonaDosAvisos)
    aberta.trocarConteudo(conteudo)
    aberta.trocarBotoes([
      { texto: 'Cancelar', aoClicar: j => j.cancelar() },
      {
        texto: 'Criar Folha de Encaminhamento',
        tipo: 'principal',
        aoClicar: j => {
          let modelo = ultima
          if (!ultima) {
            const numero = ajudas.soDigitos(campoModelo.value)
            if (numero.length < 6) { campoModelo.focus(); return }
            // Folha de outro processo (D6/D10): só o número SEI; o SEI copia o texto dela para o documento novo.
            modelo = { id: null, rotulo: `Folha de Encaminhamento (${numero})`, feitoNoSei: true, semConteudo: false, linkCadastro: '' }
          }
          const escolhidas = notas.filter(nota => nota.marcada)
          if (!escolhidas.length) return
          criarFolha(j, lida, modelo, ultima ? folhaLida : null, escolhidas.map(paraATarefa), tipoDasNotas(escolhidas))
        }
      }
    ])
  }

  // ---------- Criar (escreve no SEI: confirmado pelo clique) ----------
  async function criarFolha (aberta, lida, modelo, folhaLida, notas, tipoConsulta) {
    const fluxo = ExtensaoIFTO.duplicarDocumentoFluxo
    if (!fluxo) { console.warn(LOG, 'o código de duplicar documento não está carregado.'); aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Não consegui duplicar a Folha: recarregue a página do SEI (F5) e tente de novo.' })]); return }
    const primeira = folhaLida && folhaLida.linhas[0]
    const tarefa = regras.criarTarefa({ idProcesso: lida.idProcesso, modelo: primeira ? { nota: primeira.nota, competencia: primeira.competencia } : null, notas, tipoConsulta, processoNovo: !folhaLida })
    if (!tarefa) { aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Faltam dados para criar a Folha.' })]); return }
    try {
      await navegador.storage.local.set({ [regras.CHAVE_TAREFA]: tarefa })
    } catch (erro) {
      console.warn(LOG, 'não consegui guardar a tarefa:', erro && erro.message)
      aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Não consegui criar a Folha. Atualize a página (F5) e tente de novo.' })])
      return
    }
    console.log(LOG, 'tarefa guardada (vale 10 minutos); duplicando', modelo.rotulo)
    aberta.fechar()
    // × ou Cancelar na janela da duplicação (ou erro nela) apaga a tarefa: a extensão não escreve depois.
    fluxo.duplicar(lida, modelo, apagarTarefa, { nivel: 'publico' })
  }
})()
