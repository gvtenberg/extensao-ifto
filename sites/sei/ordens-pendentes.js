// v0.59.0 (spec ordens-bancarias-pendentes): "Ver notas sem Ordem Bancária", dentro da janela "Ordens Bancárias".
// A pessoa escolhe quanto ler do processo, a extensão lê pastas e atestes e lista as notas atestadas sem OB; com o
// clique, cria os documentos vazios. Regras: comum/ordens-pendentes.js.
(function () {
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { ordensPendentesRegras: regras, ordemBancaria, folhaEncaminhamento, janela, seiPedidos, menuDocumento, sei, sicaf, ajudas } = ExtensaoIFTO
  const { criar } = janela
  const log = ExtensaoIFTO.registro.criar('Ordens Bancárias')
  // Cada leitura tem um número: outra leitura, "Voltar" ou fechar a janela param a anterior.
  let rodada = 0

  const textoDeApoio = texto => criar('p', { className: 'apoio', textContent: texto })
  const aviso = (texto, cor = 'amarelo') => criar('p', { className: 'aviso ' + cor, textContent: texto })
  const nomeDaFolha = doc => ajudas.semNumeroSei(doc.rotulo)

  // ---------- Escolha ----------
  function abrir ({ aberta, voltar }) {
    rodada++
    const lida = seiPedidos.arvoreAberta()
    if (!lida) return aberta.mostrarAviso('Não consegui ler a árvore do processo. Espere o processo abrir e tente novamente.')
    const tela = { aberta, voltar, lida, modo: 'todo', ultimas: 3, folhas: new Set() }
    desenharEscolha(tela)
  }
  const voltarParaLista = tela => { rodada++; tela.voltar() }

  function desenharEscolha (tela) {
    // v0.60.20: a escolha só refaz a lista das Folhas; as opções ficam (antes, o foco se perdia e o Esc parava).
    const lista = criar('div')
    const escolher = modo => {
      tela.modo = modo
      lista.replaceChildren(...(modo === 'folhas' ? listaDeFolhas(tela) : []))
      ajustarProcurar(tela)
    }
    const opcao = (modo, texto, extra) => {
      const radio = criar('input', { type: 'radio', name: 'extensao-ifto-ler', checked: tela.modo === modo })
      radio.addEventListener('change', () => escolher(modo))
      return { radio, elemento: criar('label', { className: 'escolha' }, [radio, texto, extra]) }
    }
    const quantas = criar('input', { type: 'number', min: '1', value: String(tela.ultimas), style: 'width: 8ch', ariaLabel: 'Quantas pastas' })
    const porPastas = opcao('ultimas', 'Últimas pastas', quantas)
    quantas.addEventListener('input', () => {
      tela.ultimas = Math.max(1, Number(quantas.value) || 1)
      // v0.60.20: quem escreve o número quer esta opção (antes ele era ignorado e a extensão lia o processo todo).
      porPastas.radio.checked = true
      escolher('ultimas')
    })
    tela.aberta.trocarConteudo([
      textoDeApoio('Quanto do processo ler?'),
      opcao('todo', 'Processo todo').elemento,
      ...(menuDocumento.numerosDasPastas().length > 1 ? [porPastas.elemento] : []),
      opcao('folhas', 'Folhas de Encaminhamento').elemento,
      lista
    ])
    tela.aberta.trocarBotoes([
      { texto: 'Voltar', aoClicar: () => voltarParaLista(tela) },
      { texto: 'Procurar', tipo: 'principal', aoClicar: () => procurar(tela) }
    ])
    escolher(tela.modo)
  }
  const ajustarProcurar = tela => { tela.aberta.botoes[1].disabled = tela.modo === 'folhas' && !tela.folhas.size }
  function listaDeFolhas (tela) {
    const linhas = tela.lida.documentos.filter(sicaf.ehFolha).reverse().map(folha => {
      const caixa = criar('input', { type: 'checkbox', checked: tela.folhas.has(folha.id) })
      caixa.addEventListener('change', () => { if (caixa.checked) tela.folhas.add(folha.id); else tela.folhas.delete(folha.id); ajustarProcurar(tela) })
      return criar('label', { className: 'escolha' }, [caixa, nomeDaFolha(folha)])
    })
    if (!linhas.length) linhas.push(textoDeApoio('Nenhuma Folha de Encaminhamento nas pastas lidas.'))
    if (menuDocumento.pastasFechadas(tela.lida.documentos).length) linhas.push(criar('p', {}, [criar('button', { type: 'button', className: 'pequeno', textContent: 'Mostrar mais antigas', onclick: () => mostrarMaisAntigas(tela) })]))
    return linhas
  }
  // ---------- Leitura, com andamento e "Parar" ----------
  // fazer({ continua, andamento }) devolve a tela seguinte (função) ou null (parado). v0.60.20: textos e volta da vez.
  const AO_LER = { parada: 'Leitura parada. Nada foi listado.', falhou: motivo => `Não consegui ler o processo: ${motivo}.`, voltar: desenharEscolha }
  async function ler (tela, fazer, { parada, falhou, voltar } = AO_LER) {
    const minha = ++rodada
    const texto = criar('p', { textContent: 'Lendo…', role: 'status' })
    let parado = false
    tela.aberta.trocarConteudo([texto])
    tela.aberta.trocarBotoes([{ texto: 'Parar', aoClicar: () => { parado = true; texto.textContent = 'Parando…' } }])
    const continua = () => !parado && minha === rodada && !tela.aberta.cancelada
    const andamento = frase => { if (continua()) texto.textContent = frase }
    let seguir = null
    let erro = null
    try { seguir = await fazer({ continua, andamento }) } catch (falha) { erro = falha }
    if (minha !== rodada || tela.aberta.cancelada) return
    if (!erro && seguir) return seguir()
    if (erro) log.erro('notas sem Ordem Bancária: leitura parada:', erro.message)
    else log('notas sem Ordem Bancária: leitura parada pela pessoa.')
    tela.aberta.trocarConteudo([erro ? aviso(falhou(erro.message), 'vermelho') : aviso(parada)])
    tela.aberta.trocarBotoes([{ texto: 'Voltar', aoClicar: () => voltar(tela) }])
  }

  // Abre as pastas que faltam da pasta "desde" até o fim. null = parado.
  async function abrirDesde (tela, desde, { continua, andamento }) {
    const total = menuDocumento.numerosDasPastas().length
    const lida = await menuDocumento.arvoreCompleta(tela.lida, null, { desde, continua, aoAbrir: (i, deQuantas, pasta) => andamento(`Lendo a pasta ${total - pasta + 1} de ${total}…`) })
    if (lida) tela.lida = lida
    return lida
  }

  function mostrarMaisAntigas (tela) {
    return ler(tela, async passo => {
      const quantas = () => tela.lida.documentos.filter(sicaf.ehFolha).length
      const antes = quantas()
      for (const pasta of menuDocumento.pastasFechadas(tela.lida.documentos).reverse()) {
        if (!await abrirDesde(tela, pasta, passo)) return null
        if (quantas() > antes) break
      }
      return () => desenharEscolha(tela)
    })
  }

  async function lerAtesteDaArvore (doc) {
    try {
      const itens = await seiPedidos.lerAtesteDoSei(await seiPedidos.comEndereco(doc))
      if (!itens.length) log.erro('não reconheci nenhuma nota no ateste:', doc.rotulo)
      return itens
    } catch (erro) {
      log.erro('não consegui ler o ateste:', doc.rotulo, erro && erro.message)
      throw erro
    }
  }
  const achar = (tela, passo, opcoes = {}) => regras.acharPendentes(tela.lida.documentos, {
    lerAteste: lerAtesteDaArvore,
    continua: passo.continua,
    aoLer: (n, total) => passo.andamento(`Lendo o ateste ${n} de ${total}…`),
    ...opcoes
  })

  function procurar (tela) {
    return ler(tela, async passo => {
      const inicio = Date.now()
      const achado = tela.modo === 'folhas' ? await procurarNasFolhas(tela, passo) : await procurarNasPastas(tela, passo)
      if (!achado || !passo.continua()) return null
      log('notas sem Ordem Bancária:', JSON.stringify({ processo: tela.lida.numero, modo: tela.modo, documentos: tela.lida.documentos.length, notas: achado.itens.length, atestesNaoLidos: achado.naoLidos.length, segundos: Math.round((Date.now() - inicio) / 1000) }))
      return () => desenharNotas(tela, achado)
    })
  }

  async function procurarNasPastas (tela, passo) {
    const pastas = menuDocumento.numerosDasPastas()
    // Últimas N pastas: lê também a anterior (as notas dela valem quando o ateste está nas escolhidas).
    const desdePasta = tela.modo === 'ultimas' && pastas.length ? Math.max(1, pastas[pastas.length - 1] - tela.ultimas + 1) : 0
    if (!await abrirDesde(tela, Math.max(1, desdePasta - 1), passo)) return null
    const achado = await achar(tela, passo, { desdePasta })
    return achado && { ...achado, avisos: [] }
  }

  // As linhas das Folhas escolhidas (as notas são as da tabela, não as da posição na árvore).
  async function lerFolhas (tela, avisos, passo) {
    const linhas = []
    for (const folha of tela.lida.documentos.filter(doc => tela.folhas.has(doc.id))) {
      passo.andamento(`Lendo a ${nomeDaFolha(folha)}…`)
      let lida = null
      try {
        lida = folhaEncaminhamento.lerFolha((await seiPedidos.pedirAoSei((await seiPedidos.comEndereco(folha)).link)).html)
      } catch (erro) {
        log.erro('não consegui abrir a Folha:', folha.rotulo, erro && erro.message)
      }
      if (!passo.continua()) return null
      if (!lida || !lida.linhas.length) {
        log.erro('não reconheci a tabela da Folha:', folha.rotulo)
        avisos.push(`Não consegui ler a ${nomeDaFolha(folha)}.`)
        continue
      }
      linhas.push(...lida.linhas.map(linha => ({ ...linha, folha })))
    }
    return linhas
  }

  // A nota e o ateste da linha, na árvore: pelo link da Folha; a nota sem link, pelo número.
  function daLinha (documentos, linha) {
    const numero = ordemBancaria.numeroDaNf(linha.nota).curto
    const nota = linha.idNota
      ? documentos.find(doc => doc.id === linha.idNota)
      : documentos.find(doc => sicaf.tipoNaArvore(doc.rotulo) === 'nota' && regras.numerosDaNota(doc.rotulo).some(outro => outro.curto === numero))
    return { nota, ateste: linha.idAteste ? documentos.find(doc => doc.id === linha.idAteste) : null }
  }

  async function procurarNasFolhas (tela, passo) {
    const avisos = []
    const linhas = await lerFolhas(tela, avisos, passo)
    if (!linhas) return null
    const falta = linha => { const { nota, ateste } = daLinha(tela.lida.documentos, linha); return !nota || Boolean(linha.idAteste && !ateste) }
    const maisAntiga = () => Math.min(...linhas.flatMap(linha => Object.values(daLinha(tela.lida.documentos, linha))).filter(Boolean).map(doc => sei.numeroDaPasta(doc.pasta)))
    // Abre as pastas de trás para a frente até achar tudo; as OBs saem da mais antiga delas até o fim.
    for (const pasta of menuDocumento.numerosDasPastas().reverse()) {
      if (!linhas.some(falta) && pasta < maisAntiga()) break
      if (!await abrirDesde(tela, pasta, passo)) return null
    }
    const alvos = new Set()
    const preferidos = new Map()
    for (const linha of linhas) {
      const { nota, ateste } = daLinha(tela.lida.documentos, linha)
      if (!nota) {
        log.erro('nota da Folha não encontrada na árvore:', linha.nota, linha.folha.rotulo)
        avisos.push(`Não encontrei a nota ${linha.nota} da ${nomeDaFolha(linha.folha)} na árvore.`)
        continue
      }
      alvos.add(nota.id)
      if (ateste) preferidos.set(nota.id, ateste)
    }
    const achado = await achar(tela, passo, { alvos, preferidos })
    return achado && { ...achado, avisos: ajudas.semRepetir(avisos, texto => texto) }
  }

  // ---------- Criar os documentos vazios ----------
  const tituloDaNota = item => [item.numero ? `NF ${item.numero}` : 'Nota sem número', item.empresa].filter(Boolean).join(' - ')

  // Antes de criar, lê a árvore de novo (da pasta da nota marcada mais antiga até o fim): a que ganhou uma OB é pulada.
  function criarVazios (tela, marcadas, voltar) {
    return ler(tela, async passo => {
      passo.andamento('Conferindo a árvore do processo…')
      const atual = await seiPedidos.lerArvoreAtual(tela.lida)
      if (!atual) throw new Error('não consegui conferir a árvore')
      if (!atual.processoAberto) throw new Error('o processo não está aberto nesta unidade')
      const desde = Math.max(1, Math.min(...marcadas.map(item => sei.numeroDaPasta(item.doc.pasta))))
      const agora = await menuDocumento.arvoreCompleta(atual, null, { desde, html: atual.html, continua: passo.continua, aoAbrir: (i, total) => passo.andamento(`Conferindo a pasta ${i} de ${total}…`) })
      if (!agora) return null
      // As notas e os atestes já lidos continuam valendo; as OBs são só as de agora.
      const documentos = ajudas.semRepetir([...agora.documentos, ...tela.lida.documentos.filter(doc => !ordemBancaria.ehOrdem(doc))], doc => doc.id)
      const comOrdem = regras.comOrdemNaArvore(documentos, marcadas)
      return () => incluir(tela, marcadas.filter(item => !comOrdem.includes(item)), comOrdem)
    }, { parada: 'Parado. Nenhum documento foi criado.', falhou: motivo => `Nenhum documento foi criado: ${motivo}.`, voltar })
  }

  async function incluir (tela, itens, pulados) {
    const avisos = pulados.map(item => `${tituloDaNota(item)} ganhou uma Ordem Bancária nesse meio tempo e foi pulada.`)
    log('criando documentos vazios:', JSON.stringify({ processo: tela.lida.numero, criar: itens.length, pulados: pulados.length }))
    if (!itens.length) return tela.aberta.mostrarAviso(avisos.join(' '), 'amarelo')
    const novos = itens.map(item => ({ tipo: ordemBancaria.TIPO, nomeArvore: sei.nomeNaArvore(item.nome) }))
    await seiPedidos.incluirNaJanela(novos, tela.aberta, novo => novo.nomeArvore, { avisos })
  }

  // ---------- Lista ----------
  function desenharNotas (tela, achado) {
    const { itens, naoLidos, avisos } = achado
    const conteudo = [...avisos, ...naoLidos.map(doc => `Não consegui ler o ateste ${sicaf.numeroSei(doc.rotulo) || doc.rotulo}.`)].map(texto => aviso(texto))
    // v0.60.20: "Todas" só quando leu o processo todo.
    const nenhuma = tela.modo === 'todo' ? 'Todas as notas atestadas têm Ordem Bancária.' : 'Nenhuma nota sem Ordem Bancária no que foi lido.'
    if (!itens.length) conteudo.push(conteudo.length ? textoDeApoio('Nas que li, não há nota sem Ordem Bancária.') : aviso(nenhuma, 'verde'))
    const botoes = () => {
      const marcadas = itens.filter(item => item.marcada).length
      tela.aberta.trocarBotoes([
        { texto: 'Voltar', aoClicar: () => desenharEscolha(tela) },
        ...(itens.length ? [{ texto: marcadas === 1 ? 'Criar 1 documento vazio' : `Criar ${marcadas} documentos vazios`, tipo: 'principal', aoClicar: () => criarVazios(tela, itens.filter(item => item.marcada), () => desenharNotas(tela, achado)) }] : [])
      ])
      if (itens.length) tela.aberta.botoes[1].disabled = !marcadas
    }
    const linhas = itens.map(item => linhaDaNota(item, botoes))
    if (itens.length) {
      const marcarTodas = marcar => evento => {
        evento.preventDefault()
        for (const linha of linhas) linha.marcar(marcar)
        botoes()
      }
      conteudo.push(criar('p', { className: 'apoio' }, [criar('a', { href: '#', textContent: 'Marcar todas', onclick: marcarTodas(true) }), ' · ', criar('a', { href: '#', textContent: 'Desmarcar todas', onclick: marcarTodas(false) })]))
    }
    tela.aberta.trocarConteudo([...conteudo, ...linhas.map(linha => linha.elemento)])
    botoes()
  }

  function linhaDaNota (item, aoMudar) {
    const titulo = tituloDaNota(item)
    const caixa = criar('input', { type: 'checkbox', className: 'marcar', checked: item.marcada, ariaLabel: 'Marcar ' + titulo })
    const motivo = item.motivo ? aviso(item.motivo) : null
    const podeMarcar = () => !item.semNumero || regras.temNumeroNoNome(item.nome)
    const marcar = ligada => { item.marcada = ligada && podeMarcar(); caixa.checked = item.marcada }
    const conferirNumero = () => {
      caixa.disabled = !podeMarcar()
      if (item.semNumero) motivo.hidden = podeMarcar() // o número foi escrito no nome
    }
    conferirNumero()
    caixa.addEventListener('change', () => { marcar(caixa.checked); aoMudar() })
    const nome = criar('input', { type: 'text', value: item.nome, maxLength: 50 })
    nome.addEventListener('input', () => {
      item.nome = nome.value
      conferirNumero()
      if (caixa.disabled) marcar(false)
      aoMudar()
    })
    const abrirNota = criar('a', { href: '#', textContent: titulo, title: 'Abrir a nota', onclick: evento => { evento.preventDefault(); seiPedidos.abrirNaArvore(item.id) } })
    const elemento = criar('div', { className: 'cartao compacto lista' }, [
      criar('div', { className: 'linha' }, [caixa, criar('h2', {}, [abrirNota])]),
      criar('p', { className: 'detalhe', textContent: `ateste em ${item.data}` }),
      motivo,
      criar('label', {}, ['Nome na árvore', nome])
    ].filter(Boolean))
    return { elemento, marcar }
  }

  ExtensaoIFTO.ordensPendentes = { abrir }
})()
