// v0.60.0 (spec certidoes-sicaf): botão e janela "Avisar a empresa" com certidão vencida no SICAF. Só lê os
// documentos do processo; o e-mail é sempre conferido e enviado pela pessoa.
(function () {
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { sicafCertidoes: regras, conferirDocumento, configuracoes, seiPedidos, janela, ajudas } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('avisar a empresa')

  const ESTILO = `
    .enderecos { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .enderecos .apoio { margin-left: 24px; font-size: 12px; }
  `

  const { linkDoEmailDoDocumento, faltaEmailDaUnidade, textoDoDocumento, outroProcesso, avisoDeOutroProcesso } = ExtensaoIFTO.emailEmpresa // v0.62.0: sites/sei/email-empresa.js

  // v0.60.11 (processo 23236.023830/2025-11): a árvore relida só traz a última pasta aberta. Se a inclusão criou uma
  // pasta nova, o Sicaf fica na anterior: abre as pastas a partir da que tinha os documentos antes de incluir.
  // atual: a árvore relida (null = não deu para ler).
  async function documentosNaArvore (ids, lida, atual) {
    let documentos = atual?.documentos || []
    const falta = lista => ids.some(id => !lista.some(doc => String(doc.id) === id))
    if (!falta(documentos)) return documentos
    const desde = Math.max(0, ...lida.documentos.map(doc => ExtensaoIFTO.sei.numeroDaPasta(doc.pasta)))
    if (atual && desde) {
      log('Sicaf fora da pasta aberta: abro as pastas a partir da', desde)
      try {
        documentos = (await ExtensaoIFTO.menuDocumento.arvoreCompleta(atual, null, { desde, html: atual.html })).documentos // carregado depois deste arquivo
      } catch (erro) {
        log.erro('não consegui abrir as pastas do processo:', erro.message)
      }
    }
    if (falta(documentos)) log.erro('Sicaf não encontrado na árvore:', ids.join(', '))
    return documentos
  }

  // Depois da inclusão: o que dizer e que botões pôr na janela. empresas: { cnpj, nome, emitidoEm, vencidas, item }.
  async function depoisDaInclusao ({ lida, itens, feitos, salvos, empresas }) {
    const linhas = []
    const prontas = []
    let atual = null
    try {
      atual = await seiPedidos.lerArvoreAtual(lida)
    } catch (erro) {
      log.erro('não consegui ler a árvore depois de incluir:', erro.message)
    }
    const idsDeAntes = lida.documentos.map(doc => doc.id)
    for (const empresa of empresas) {
      const posicao = itens.indexOf(empresa.item)
      const id = posicao < feitos ? regras.idDoSicafIncluido(empresa.item, salvos[posicao], idsDeAntes, atual?.documentos) : ''
      if (!id) {
        log('Sicaf não incluído ou não identificado: sem o botão', posicao < feitos ? '(documento não identificado)' : '(não incluído)')
        linhas.push('Inclua o Sicaf para avisar a empresa.')
        continue
      }
      prontas.push({ ...empresa, id })
    }
    // v0.60.13: o documento em branco que recebeu o Sicaf já tem o endereço (a pasta dele pode ter voltado fechada).
    for (const empresa of prontas) if (empresa.item.emBranco?.linkArvore) empresa.documento = empresa.item.emBranco
    const faltam = prontas.filter(empresa => !empresa.documento)
    if (faltam.length) {
      const naArvore = await documentosNaArvore(faltam.map(empresa => empresa.id), lida, atual)
      for (const empresa of faltam) empresa.documento = naArvore.find(doc => String(doc.id) === empresa.id)
    }
    if (prontas.length && await faltaEmailDaUnidade(prontas[0].documento)) {
      linhas.push('Esta unidade não tem e-mail cadastrado no SEI.')
      return { linhas, botoes: [] }
    }
    if (prontas.length) linhas.unshift('Certidão vencida no SICAF.')
    const botoes = prontas.map((empresa, i) => {
      const texto = prontas.length === 1 ? 'Avisar a empresa' : 'Avisar ' + empresa.nome
      return { texto, tipo: i ? '' : 'principal', aoClicar: j => abrir(empresa, lida, j.botoes.find(botao => botao.textContent === texto)) }
    })
    return { linhas: ajudas.semRepetir(linhas), botoes }
  }

  // CNPJ das notas fiscais e atestes do processo que citam o empenho.
  async function cnpjsNasNotas (numero, documentos) {
    const { sicaf, notasDoProcesso } = ExtensaoIFTO
    const cnpjs = []
    for (const doc of documentos) {
      const tipo = sicaf.tipoNaArvore(doc.rotulo)
      if (tipo === 'ateste' && doc.link) {
        cnpjs.push(...(await notasDoProcesso.lerAteste(doc)).filter(item => item.empenhos.includes(numero)).map(item => item.cnpj))
      } else if (tipo === 'nota' && (doc.link || doc.temArquivo)) {
        const texto = await textoDoDocumento(doc).catch(erro => { log.erro('não consegui ler', doc.rotulo, '-', erro.message); return '' })
        if (sicaf.empenhosDoTexto(texto).includes(numero)) cnpjs.push(sicaf.cnpjsDaNota(texto)[0])
      }
    }
    return cnpjs
  }

  // De quem é cada empenho do e-mail: o PDF do empenho (anexo, depois árvore); sem ele, a nota ou o ateste.
  async function empenhosDoEmail (email, anexos, empresa, documentos) {
    const { sicaf, notaEmpenho, notasDoProcesso, ajudas: { semRepetir } } = ExtensaoIFTO
    const { numeros: dosAnexos, dosPdfs } = await ExtensaoIFTO.emailEmpresa.empenhosDosAnexos(anexos, documentos)
    const numeros = [...regras.empenhosDoEmail(email), ...dosAnexos]
    const lista = []
    for (const numero of semRepetir(numeros)) {
      let cnpjs = dosPdfs.filter(nota => nota.numero === numero).map(nota => nota.cnpj)
      for (const doc of notaEmpenho.documentosDoEmpenho(documentos, numero)) {
        const nota = await notasDoProcesso.lerEmpenho(doc)
        if (nota) cnpjs.push(nota.cnpj)
      }
      if (!cnpjs.length) cnpjs = await cnpjsNasNotas(numero, documentos)
      lista.push({ numero, deQuem: regras.donoDoEmpenho(cnpjs, empresa) })
    }
    log('empenhos do e-mail:', lista.map(item => `${item.numero} (${item.deQuem || 'não sei de quem'})`).join(', ') || 'nenhum')
    return lista
  }

  // Lê um documento e devolve a origem { origem, enderecos }.
  async function enderecosDe (doc, empresa, documentos) {
    let origem = doc.rotulo
    let enderecos
    if (doc.feitoNoSei || doc.email) {
      const { html, texto } = await ExtensaoIFTO.emailEmpresa.paginaDoDocumento(doc)
      if (doc.email) {
        const email = regras.lerEmailEnviado(texto)
        const empenhos = regras.cnpjsDoEmail(email).length ? [] : await empenhosDoEmail(email, regras.anexosDoHtml(html), empresa, documentos)
        const achado = regras.enderecosDoEmail(email, empresa, empenhos)
        enderecos = achado.enderecos
        if (achado.empenho) origem += ` (empenho ${achado.empenho})`
      } else enderecos = regras.enderecosDoDocumento(texto, empresa)
    } else {
      enderecos = regras.enderecosDoDocumento(await textoDoDocumento(doc), empresa)
    }
    log(doc.rotulo, '·', enderecos.length, 'endereço(s),', enderecos.filter(item => item.marcado).length, 'desta empresa')
    return { origem, enderecos }
  }

  // Procura nos documentos do processo escolhidos nas configurações; devolve { origens, falhas }.
  async function procurarNoProcesso (empresa, lida, opcoes, continua, aoLer) {
    const completa = await ExtensaoIFTO.menuDocumento.arvoreCompletaOuMesma(lida) // carregado depois deste arquivo
    const escolhidos = completa.documentos.filter(doc => regras.ehDocumentoComEmail(doc, opcoes) && (doc.link || doc.temArquivo))
    log('documentos a abrir:', escolhidos.length, completa.documentos.length === lida.documentos.length && lida.linkAbrirPastas ? '(pastas fechadas não abertas não são procuradas)' : '')
    const origens = []
    const falhas = []
    for (const [i, doc] of escolhidos.entries()) {
      if (!continua()) break
      aoLer(i + 1, escolhidos.length)
      try {
        origens.push(await enderecosDe(doc, empresa, completa.documentos))
      } catch (erro) {
        log.erro('não consegui ler', doc.rotulo, '-', erro.message)
        falhas.push(`Não consegui ler ${doc.rotulo}: ${erro.message}.`)
      }
    }
    return { origens, falhas }
  }

  const { criar } = janela
  const navegador = globalThis.browser || globalThis.chrome

  // O e-mail no Nível I do SICAF (fundo/busca-email.js). A resposta chega num recado próprio.
  let esperandoSicaf = null // { id, resolver }
  navegador.runtime.onMessage.addListener((recado, remetente, responder) => {
    if (!recado || recado.tipo !== 'emailSicafPronto') return
    responder({ recebido: true })
    if (esperandoSicaf && esperandoSicaf.id === recado.id) esperandoSicaf.resolver(recado)
  })
  // Devolve { resposta: Promise<{ origens, falhas }>, cancelar(), pular() }. pular: segue sem o SICAF.
  function pedirEmailAoSicaf (cnpj) {
    const id = `${Date.now()}-${cnpj}`
    let terminou = false
    const chegada = new Promise(resolver => { esperandoSicaf = { id, resolver } })
    const semEmail = motivo => ({ origens: [], falhas: [`SICAF: ${motivo}`] })
    const perguntar = async () => {
      const inicio = await ExtensaoIFTO.recadoFundo.pedir({ tipo: 'emailSicaf', cnpj, id })
      if (!inicio || !inicio.ok) {
        if (inicio && inicio.ocupado) return semEmail('Há outra busca no SICAF em andamento.')
        return semEmail(inicio && inicio.semPermissao ? 'Falta a permissão de acesso. Abra as configurações da extensão.' : 'Não consegui abrir o SICAF.')
      }
      const { emails, erro } = await chegada
      if (erro) return semEmail(erro)
      log('SICAF ·', emails.length, 'endereço(s)')
      return { origens: [{ origem: regras.DO_SICAF, enderecos: regras.enderecosDoSicaf(emails) }], falhas: [] }
    }
    let seguir = null
    const resposta = new Promise((resolver, rejeitar) => {
      seguir = () => resolver({ origens: [], falhas: [] })
      perguntar().then(resolver, rejeitar)
    })
    const cancelar = () => { if (!terminou) ExtensaoIFTO.recadoFundo.avisar({ tipo: 'emailSicafCancelar', id }) }
    return {
      resposta: resposta.finally(() => { terminou = true }),
      cancelar,
      pular: () => { cancelar(); seguir() }
    }
  }

  async function abrir (empresa, lida, botao) {
    // Logo depois da inclusão a árvore pode estar recarregando: espera um pouco antes de julgar o processo aberto.
    if (botao) botao.disabled = true
    await seiPedidos.esperarArvore(null, { esperar: 5000 })
    if (botao) botao.disabled = false
    if (outroProcesso(lida)) { log('outro processo aberto: não abro a janela'); janela.mensagemRapida(avisoDeOutroProcesso(lida)); return }
    // O endereço da tela de e-mail é pedido já: no clique ela precisa abrir logo, senão o navegador a bloqueia.
    const linkDoEmail = linkDoEmailDoDocumento(empresa.documento).catch(erro => { log.erro('não achei a janela de e-mail do Sicaf:', erro.message); return '' })
    let sicaf = null
    const passo = criar('p', { textContent: 'Lendo os documentos do processo…', role: 'status' })
    const aberta = janela.abrir({ titulo: 'Avisar a empresa', estilo: ESTILO, conteudo: [passo], botoes: [], aoCancelar: () => { if (sicaf) sicaf.cancelar() } })
    const opcoes = await configuracoes.lerConfiguracoes()
    if (aberta.cancelada) return
    sicaf = pedirEmailAoSicaf(empresa.cnpj)
    aberta.trocarBotoes([{ texto: 'Pular o SICAF', aoClicar: j => { j.botoes[0].disabled = true; sicaf.pular() } }])
    const [doSicaf, doProcesso] = await Promise.all([sicaf.resposta, procurarNoProcesso(empresa, lida, opcoes, () => !aberta.cancelada, (n, total) => { passo.textContent = `Lendo os documentos do processo (${n} de ${total})…` }).then(achado => {
      passo.textContent = 'Consultando o SICAF…'
      return achado
    })])
    if (aberta.cancelada) return
    mostrar(aberta, empresa, lida, opcoes, linkDoEmail, regras.juntarEnderecos([...doSicaf.origens, ...doProcesso.origens]), [...doSicaf.falhas, ...doProcesso.falhas])
  }

  // escolhas (v0.60.20): endereço → marcado, o que a pessoa já tinha marcado quando a janela é montada de novo.
  function mostrar (aberta, empresa, lida, opcoes, linkDoEmail, doProcesso, falhas, escolhas = new Map()) {
    // v0.60.11: o SEI envia por um endereço que não recebe resposta: o texto diz o e-mail do setor, que também vai em cópia.
    const unidade = ExtensaoIFTO.sei.unidadeDaPagina()
    const emailDoSetor = config => regras.emailDoSetor(config.emailCertidaoResposta, conferirDocumento.acharUnidade(config.unidades, unidade))
    const doSetor = emailDoSetor(opcoes)
    const enderecos = regras.comCopiaParaOSetor(doProcesso, doSetor)
    if (!doSetor) {
      log('unidade', unidade || '(não lida)', 'sem e-mail em "Minhas unidades".')
      // Cadastrado com esta janela aberta: monta de novo, já com a resposta e a cópia.
      let feito = false
      configuracoes.quandoMudarem(novas => {
        if (feito || !aberta.corpo.isConnected || !emailDoSetor(novas)) return
        feito = true
        mostrar(aberta, empresa, lida, novas, linkDoEmail, doProcesso, falhas, new Map(enderecos.map((item, i) => [item.email, caixas[i].checked])))
      })
    }
    const { assunto, texto } = regras.montarEmail(opcoes.emailCertidaoModelo, {
      empresa: empresa.nome, cnpj: empresa.cnpj, data: empresa.emitidoEm, vencidas: empresa.vencidas,
      hora: new Date().getHours(), unidade,
      resposta: doSetor, assinatura: opcoes.emailCertidaoAssinatura
    })
    const caixas = enderecos.map(endereco => criar('input', { type: 'checkbox', checked: escolhas.get(endereco.email) ?? endereco.marcado }))
    const lista = enderecos.map((endereco, i) => criar('li', {}, [
      criar('label', { className: 'escolha' }, [caixas[i], endereco.email]),
      criar('p', { className: 'apoio', textContent: endereco.origens.join(', ') + (endereco.motivo ? ' – ' + endereco.motivo : '') })
    ]))
    const situacao = criar('p', { className: 'aviso vermelho', role: 'status', hidden: true })
    const dizer = texto => { situacao.textContent = texto; situacao.hidden = !texto }
    aberta.trocarConteudo([
      criar('p', { textContent: `${empresa.nome} (${ajudas.formatarCnpj(empresa.cnpj)})` }),
      ...falhas.map(falha => criar('p', { className: 'aviso amarelo', textContent: falha })),
      ...(doProcesso.length ? [] : [criar('p', { className: 'aviso amarelo', textContent: 'Não encontrei o e-mail da empresa. Digite na tela do SEI.' })]),
      ...(enderecos.length ? [criar('ul', { className: 'enderecos' }, lista)] : []),
      ...(doSetor ? [] : [ExtensaoIFTO.emailEmpresa.faltaOEmailDoSetor('Falta o e-mail do setor para a resposta. ')]),
      situacao
    ])
    let endereco = ''
    // v0.60.12: assunto, texto e outros e-mails são conferidos e mudados só na tela do SEI.
    const abrirNoSei = async () => {
      if (outroProcesso(lida)) { dizer(avisoDeOutroProcesso(lida)); return }
      const destinatarios = enderecos.filter((item, i) => caixas[i].checked).map(item => item.email)
      const semEmpresa = !destinatarios.some(email => email.toLowerCase() !== doSetor.toLowerCase())
      aberta.botoes[1].disabled = true
      const aberto = await ExtensaoIFTO.emailEmpresa.abrirTelaDoEmail(endereco, { documento: empresa.id, destinatarios, semEmpresa, assunto, texto })
      if (!aberto.janela) {
        dizer(aberto.falha)
        aberta.botoes[1].disabled = false
        return
      }
      log('tela de e-mail do SEI aberta ·', destinatarios.length, 'destinatário(s)')
      aberta.fechar()
    }
    aberta.trocarBotoes([
      { texto: 'Fechar', aoClicar: j => j.cancelar() },
      { texto: 'Abrir tela de e-mail do SEI', tipo: 'principal', aoClicar: abrirNoSei }
    ])
    aberta.botoes[1].disabled = true
    linkDoEmail.then(link => {
      endereco = link
      aberta.botoes[1].disabled = !link
      if (!link) dizer('Não encontrei a tela de e-mail do Sicaf no SEI.')
    })
  }

  ExtensaoIFTO.avisarEmpresa = { depoisDaInclusao, abrir }
})()
