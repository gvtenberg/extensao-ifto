// v0.66.0 (spec enviar-empenhos-fornecedores, etapa 9): o que "Enviar empenhos" lê para saber se a entrega atrasou
// (notas fiscais, respostas da empresa e notificações incluídas depois do primeiro envio) e as datas que a pessoa
// digitou. Só leitura no SEI. As regras estão em comum/atraso-empenho.js.
(function () {
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { atrasoEmpenho: atraso, sicaf, sicafCertidoes, seiPedidos, emailEmpresa, janela, ajudas } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('enviar empenhos: entrega')
  const navegador = globalThis.browser || globalThis.chrome
  const GUARDADOS = 'empenhoNovosPrazos' // só a data e os ids das respostas, por processo e empenho

  const hoje = () => ajudas.diaEHora(Date.now()).slice(0, 10)
  const numeroNoNome = doc => sicaf.lerRotuloDaNota(doc.rotulo).numero || ''
  // Valor, CNPJ e número de uma nota fiscal; o que não foi lido fica vazio (nunca vira zero).
  async function lerNotaFiscal (doc) {
    const { notasDoProcesso, instrumentoCobranca } = ExtensaoIFTO
    const leitura = await notasDoProcesso.leituraDaNota(doc)
    const dados = instrumentoCobranca.lerNotaParaIc(leitura.texto, leitura.itens, leitura.chaveDaImagem)
    return {
      leitura,
      modelo: dados.modelo,
      numero: dados.numero || numeroNoNome(doc),
      cnpj: sicaf.cnpjsDaNota(leitura.texto)[0] || dados.cnpjDaChave || '',
      valorCentavos: dados.valor ? ajudas.centavos(dados.valor) : null
    }
  }

  // O empenho de cada nota: pelo comprovante de entrada do SUAP, pelo ateste e pelo texto da nota, nesta ordem.
  async function empenhosDasNotas (documentos, notas) {
    const { conferenciasDaNota, notaDocumentos, leituras, notaEmpenho } = ExtensaoIFTO
    let porSuap = {}
    try {
      porSuap = await conferenciasDaNota.relatoriosDoSuap(documentos, notas)
    } catch (erro) { log.erro('não li os comprovantes do SUAP:', erro.message) }
    const atestes = {}
    const dosAtestes = ajudas.semRepetir(notas.flatMap(nota => notaDocumentos.atestesDoIntervalo(documentos, nota)), doc => doc.id)
    for (const doc of dosAtestes) {
      try { atestes[doc.id] = await leituras.ateste(doc) } catch (erro) { log.erro('não li', doc.rotulo, '-', erro.message) }
    }
    for (const nota of notas) {
      const doSuap = porSuap[nota.id]?.leitura?.empenho || ''
      const ateste = notaDocumentos.atesteDaNota(documentos, nota, atestes)?.item || null
      nota.empenho = doSuap || notaEmpenho.empenhoCitado({ texto: nota.leitura?.texto || '', ateste, nota }).numero
      log('nota', nota.numero || '(sem número)', '· empenho', nota.empenho || 'não identificado', doSuap ? '(SUAP)' : '', '· valor', nota.valorCentavos === null ? 'não lido' : 'lido')
    }
  }

  // empenhos: com "envios" nos já enviados (envioEmpenho.marcarEnviados, e-mails com a posição na árvore). lerUm: a
  // leitura de um documento uma vez por janela. Sem empenho enviado, nada é lido.
  async function ler ({ lida, empenhos, lerUm }) {
    const nada = { notas: [], respostas: [], notificacoes: [] }
    const envios = empenhos.flatMap(empenho => empenho.envios || [])
    if (!envios.length) return nada
    const depoisDe = Math.min(...envios.map(email => email.ordem))
    // Antes do último dia de todos, notas e notificações não mudam nada: não são lidas.
    const venceu = empenhos.some(empenho => empenho.tipo === 'material' && empenho.envios && atraso.prazoVencido(empenho.envios, hoje()))
    const depois = lida.documentos.map((doc, ordem) => ({ doc, ordem })).filter(({ doc, ordem }) => ordem > depoisDe && (doc.link || doc.temArquivo))

    const notas = []
    for (const { doc, ordem } of depois.filter(({ doc }) => venceu && atraso.ehNotaDeEntrega(doc))) {
      const nome = sicaf.empresaNoNome(doc.rotulo)
      const lido = await lerUm(doc, lerNotaFiscal, 'entrega')
      // "boleto" só se vê no arquivo quando o nome não diz: não prova a entrega.
      if (lido && lido.modelo === 'boleto') continue
      notas.push({ id: doc.id, ordem, nome, fornecedor: nome, material: true, sei: sicaf.numeroSei(doc.rotulo), rotulo: doc.rotulo, ...(lido || { leitura: null, numero: numeroNoNome(doc), cnpj: '', valorCentavos: null }) })
    }
    await empenhosDasNotas(lida.documentos, notas)

    const comTexto = async (filtro, montar) => {
      const lista = []
      for (const { doc, ordem } of depois.filter(({ doc }) => filtro(doc))) {
        const lido = await lerUm(doc, async doc => ({ texto: await emailEmpresa.textoDoDocumento(doc) }), 'entrega')
        lista.push({ id: doc.id, ordem, rotulo: doc.rotulo, sei: sicaf.numeroSei(doc.rotulo) || '', doc, naoLido: !lido, ...montar(lido ? lido.texto : '') })
      }
      return lista
    }
    const respostas = await comTexto(atraso.ehResposta, texto => ({ texto }))
    const notificacoes = await comTexto(doc => venceu && atraso.ehNotificacao(doc), texto => ({ numeros: sicaf.empenhosDoTexto(texto) }))
    log('notas depois do envio', notas.length, '· respostas', respostas.length, '· notificações', notificacoes.length)
    return { notas, respostas, notificacoes }
  }

  // O aviso quando não dá para saber se chegou: pasta desde o empenho sem pesquisar ou sem abrir, ou e-mail não lido.
  function semConferir (dados, empenho) {
    const desde = empenho.pastaInicial || 0
    const falta = dados.pastas.todas.filter(numero => numero >= desde && !dados.pastas.pesquisadas.includes(numero))
    if (falta.some(numero => dados.pastas.falharam.includes(numero)) || dados.emailsSemLer) return atraso.NAO_CONFERIDA
    return falta.length ? 'Pesquise em todo o processo para conferir a entrega.' : ''
  }

  // ---------- Datas digitadas ----------
  const chaveDoPrazo = (processo, numero) => `${processo}|${numero}`
  async function lerPrazos () {
    try {
      return atraso.prazosValidos((await navegador.storage.local.get(GUARDADOS))[GUARDADOS])
    } catch (erro) {
      log.erro('não li as datas guardadas:', erro.message)
      return {}
    }
  }
  const naFila = ajudas.emFila()
  // registro: { data, respostas: [ids] } ou null (apaga).
  const gravarPrazo = (chave, registro) => naFila(async () => {
    const prazos = await lerPrazos()
    if (registro) prazos[chave] = { ...registro, em: new Date().toISOString() }
    else delete prazos[chave]
    try { await navegador.storage.local.set({ [GUARDADOS]: prazos }) } catch (erro) { log.erro('não guardei a data:', erro.message) }
  })

  // ---------- Na janela ----------
  // A situação dos empenhos já enviados de uma empresa: { linhas: [{ nota, chave, situacao, marcada }], respostas
  // (as da empresa), marcadas (as que vão na cobrança) }. enderecos: os do fornecedor achados no processo, com escolhido.
  function cobrancaDaEmpresa (tela, empresa, enderecos) {
    const { dados } = tela
    const enviados = empresa.empenhos.filter(nota => nota.tipo === 'material' && nota.envios)
    const deFora = [...enderecos.map(endereco => endereco.email), ...enviados.flatMap(nota => nota.envios).flatMap(email => ajudas.extrairEmails(email.para))].filter(email => !sicafCertidoes.doIfto(email))
    const respostas = dados.entrega.respostas.filter(resposta => atraso.respostaDaEmpresa(resposta.texto, empresa, deFora))
    const { opcoes } = tela.contexto()
    const linhas = enviados.map(nota => {
      const chave = chaveDoPrazo(tela.lida.numero, nota.numero)
      const situacao = atraso.situacaoDoEmpenho(nota, nota.envios, {
        hoje: hoje(),
        modelo: opcoes.empenhoAtrasoModelo,
        modeloDoEmpenho: opcoes.empenhoEmailModelo,
        notas: dados.entrega.notas,
        respostas,
        notificacoes: dados.entrega.notificacoes,
        naoLidos: [...dados.entrega.respostas, ...dados.entrega.notificacoes].filter(documento => documento.naoLido),
        unico: enviados.length === 1,
        prazoDigitado: tela.prazos[chave],
        semConferir: semConferir(dados, nota)
      })
      // Chegou tudo: a data digitada não serve mais.
      if (situacao.entregue && tela.prazos[chave]) { delete tela.prazos[chave]; gravarPrazo(chave, null) }
      const marcada = situacao.emAtraso && (tela.escolhas.get(`atraso:${empresa.cnpj}:${nota.numero}`) ?? !situacao.motivos.length)
      return { nota, chave, situacao, marcada }
    })
    const marcadas = linhas.filter(linha => linha.marcada)
    // A cobrança vai também para os endereços de fora do primeiro envio, menos os já marcados na lista da empresa e os
    // que a pessoa desmarcou nela.
    const naLista = new Set(enderecos.filter(({ email, escolhido }) => escolhido || tela.escolhas.has(`endereco:${empresa.cnpj}:${email}`)).map(({ email }) => email.toLowerCase()))
    const antigos = ajudas.semRepetirEmails(marcadas.flatMap(linha => ajudas.extrairEmails(atraso.primeiroEnvio(linha.nota.envios).para)).filter(email => !sicafCertidoes.doIfto(email) && !naLista.has(email.toLowerCase())))
      .map(email => ({ email, escolhido: tela.escolhas.get(`cobrado:${empresa.cnpj}:${email}`) ?? true }))
    return { linhas, respostas, marcadas, antigos }
  }

  // Embaixo dos endereços do fornecedor: os do primeiro envio e a situação da cobrança aberta.
  function nosDaCobranca (tela, { empresa, cobranca }, ui) {
    const situacao = tela.situacoes.get(`cobranca:${empresa.cnpj}`)
    return [
      ...(cobranca.antigos.length ? [ui.paragrafo('A cobrança vai também para:', 'apoio')] : []),
      ...cobranca.antigos.flatMap(({ email }) => ui.caixa(tela, `cobrado:${empresa.cnpj}:${email}`, true, email)),
      situacao ? ui.paragrafo(`Cobrança: ${situacao}`, 'apoio') : null
    ]
  }

  const linkDe = documento => janela.criar('a', { href: '#', textContent: documento.rotulo, title: 'Abrir o documento', onclick: evento => { evento.preventDefault(); seiPedidos.abrirNaArvore(documento.id) } })

  // O que aparece embaixo de um empenho já enviado. ui: { caixa, campoDeTexto, paragrafo, mostrar } da janela.
  function nosDaLinha (tela, cobranca, numero, ui) {
    const linha = cobranca.linhas.find(item => item.nota.numero === numero)
    if (!linha) return []
    const { nota, chave, situacao } = linha
    const nos = situacao.aviso ? [ui.paragrafo(situacao.aviso, 'motivo')] : []
    if (!situacao.emAtraso) return nos
    nos.push(...ui.caixa(tela, `atraso:${nota.cnpj}:${nota.numero}`, !situacao.motivos.length, 'Cobrar atraso', { classe: 'recuo' }))
    for (const { texto, documentos } of situacao.motivos) {
      nos.push(ui.paragrafo(texto, 'motivo'))
      if (documentos) nos.push(janela.criar('ul', { className: 'lista motivo' }, documentos.map(documento => janela.criar('li', {}, [linkDe(documento)]))))
    }
    nos.push(ui.campoDeTexto(tela, `novoPrazo:${nota.cnpj}:${nota.numero}`, tela.prazos[chave]?.data || '', 'Novo prazo de entrega (dd/mm/aaaa)', { aoMudar: texto => mudarPrazo(tela, cobranca, linha, texto, ui.mostrar) }))
    return nos
  }

  // A data digitada vale com as respostas que já estavam no processo: só uma nova volta a desmarcar.
  function mudarPrazo (tela, cobranca, { nota, chave }, texto, mostrar) {
    const data = texto.trim()
    if (data && ajudas.dataDoDia(ajudas.diaDoCalendario(data) ?? 0) !== data) return tela.dizer('Digite a data como 31/12/2026.')
    const registro = data ? { data, respostas: cobranca.respostas.map(resposta => String(resposta.id)) } : null
    if (registro) tela.prazos[chave] = registro
    else delete tela.prazos[chave]
    gravarPrazo(chave, registro)
    tela.escolhas.delete(`atraso:${nota.cnpj}:${nota.numero}`)
    tela.recado = ''
    mostrar(tela)
  }

  // As respostas que não são de nenhuma empresa da janela, uma vez, no alto.
  function semEmpresa (tela) {
    const soltas = tela.dados.entrega.respostas.filter(resposta => !tela.blocos.some(bloco => bloco.cobranca.respostas.includes(resposta)))
    if (!soltas.length) return null
    return janela.criar('div', { className: 'aviso amarelo' }, ['E-mails sem empresa identificada:', janela.criar('ul', { className: 'lista' }, soltas.map(documento => janela.criar('li', {}, [linkDe(documento)])))])
  }

  ExtensaoIFTO.enviarEmpenhosEntrega = { ler, lerPrazos, cobrancaDaEmpresa, nosDaLinha, nosDaCobranca, semEmpresa }
})()
