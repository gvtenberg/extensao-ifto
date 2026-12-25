// v0.61.0 (spec melhorias-pequenas-sei, etapa 3; D6): "Baixar em HTML" no menu do ícone de um documento feito no
// SEI. A página é lida de novo no SEI (não a da tela, que tem o que as extensões põem) e salva na pasta de
// downloads do navegador. O documento no SEI não muda. Só na página principal do SEI.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Baixar em HTML')
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { documentoHtml: regras, documentoComentarios, documentosPagamento, menuDocumento, configuracoes, janela, seiPedidos, arquivoBaixado, escolherNaArvore, umPorVez, recadoFundo, ajudas } = globalThis.ExtensaoIFTO
  if (!menuDocumento || !document.getElementById('ifrArvore')) return
  const { criar } = janela
  const TITULO = 'Baixar em HTML'

  let opcoes = await configuracoes.lerConfiguracoes()
  configuracoes.quandoMudarem(novas => { opcoes = novas })
  const podeBaixar = documento => Boolean(documento.feitoNoSei && !documento.cancelado && documento.link)
  menuDocumento.registrar({
    nome: 'baixar-html',
    ligada: () => opcoes.baixarHtml,
    opcoes: (lida, documento) => podeBaixar(documento) ? [{ texto: TITULO, aoClicar: () => baixar(lida, documento) }] : []
  })

  // A página do documento, lida de novo no SEI. Nunca devolve página de erro ou de entrada.
  async function lerPagina (documento) {
    const { html, endereco } = await seiPedidos.pedirAoSei(documento.link, null, 'no-store')
    if (regras.sessaoTerminou(html, endereco)) throw Object.assign(new Error('A sessão do SEI terminou.'), { pararTudo: true })
    if (!regras.ehPaginaDeDocumento(html)) throw new Error('O SEI não devolveu a página do documento.')
    return html
  }

  // O processo de cada link: documento da árvore aberta, o próprio processo (link no número dele) ou o que a
  // pesquisa achou (etapa 8).
  function processoDe (lida, achados) {
    const daArvore = new Set([...lida.documentos, ...(lida.cancelados || [])].map(doc => String(doc.id)))
    return id => id === lida.idProcesso || daArvore.has(id) ? lida.idProcesso : achados.get(id) || ''
  }

  // v0.61.0 (etapa 4, D9): só pergunta quando há comentário. Devolve os que vão no arquivo, ou null se a pessoa desistiu.
  function perguntarComentarios (aberta, { itens, foraDaConta }) {
    if (!itens.length) return Promise.resolve([])
    const quantos = itens.length === 1 ? 'Este documento tem 1 comentário.' : `Este documento tem ${itens.length} comentários.`
    const fora = foraDaConta ? ` ${foraDaConta === 1 ? '1 não visível fica' : foraDaConta + ' não visíveis ficam'} de fora.` : ''
    aberta.trocarConteudo([criar('p', { textContent: 'Levar os comentários?' }), criar('p', { className: 'apoio', textContent: quantos + fora })])
    return new Promise(resolve => {
      const antes = aberta.aoCancelar
      aberta.aoCancelar = () => resolve(null)
      const responder = lista => () => { aberta.aoCancelar = antes; aberta.trocarBotoes([]); resolve(lista) }
      aberta.trocarBotoes([{ texto: 'Levar', tipo: 'principal', aoClicar: responder(itens) }, { texto: 'Não levar', aoClicar: responder([]) }])
    })
  }

  // Etapa 8: Map id do documento citado → id do processo dele, com o andamento na janela.
  const processosCitados = (lida, pagina, andamento, continua) => globalThis.ExtensaoIFTO.pesquisaProtocolo.processosDosLinks(lida, pagina, {
    continua,
    aoProcurar: (vez, total) => { andamento.textContent = `Procurando os documentos citados (${vez} de ${total})…` }
  })

  // Arquivo limpo de um documento: { nome, bytes, ligados, soTexto }.
  function arquivoDe (lida, documento, pagina, itens, achados) {
    const { html, ligados, soTexto, semTrecho, tags } = regras.limparDocumento(pagina, processoDe(lida, achados), itens)
    const bytes = documentosPagamento.bytesWindows1252(html)
    const nome = regras.nomeDoHtml(documento.rotulo)
    log('arquivo pronto:', JSON.stringify({ nome, bytes: bytes.length, links: { ligados, soTexto }, comentarios: { levados: itens.length, semTrecho }, tags, comAssinaturaNoEndereco: (html.match(/infra_hash=/g) || []).length }))
    return { nome, bytes, ligados, soTexto }
  }

  // ---------- v0.61.0 (etapa 6; V1, V3, V4): vários de uma vez, numa pasta com o número do processo ----------
  const temOQueBaixar = documento => podeBaixar(documento) || Boolean(documento.temArquivo && documento.link)
  menuDocumento.registrar({
    nome: 'baixar-varios',
    ordem: 20,
    ligada: () => opcoes.baixarVarios,
    doProcesso: () => [{ texto: 'Baixar vários documentos', aoClicar: () => baixarVarios().catch(erro => log.erro('baixar vários:', erro && erro.message)) }]
  })

  async function baixarVarios () {
    if (!seiPedidos.arvoreAberta()) return janela.mensagemRapida('Abra um processo e espere a árvore aparecer.')
    const escolha = await escolherNaArvore({
      titulo: 'Baixar vários documentos',
      textoDoBotao: n => n === 1 ? 'Baixar 1 documento' : `Baixar ${n} documentos`,
      estado: documento => ({ motivo: temOQueBaixar(documento) ? '' : 'Este documento não tem arquivo.' })
    })
    if (!escolha) return
    const { lida, documentos, janela: aberta } = escolha
    let parou = false
    aberta.aoCancelar = () => { parou = true }
    const { permitido } = await recadoFundo.pedir({ tipo: 'downloadsPermitidos' })
    if (!permitido) {
      log('sem a permissão de downloads; nada foi baixado.')
      aberta.mostrarAviso('Falta permitir os downloads.', 'vermelho')
      aberta.trocarBotoes([{ texto: 'Abrir configurações', tipo: 'principal', aoClicar: j => { j.fechar(); recadoFundo.avisar({ tipo: 'abrirConfiguracoes', grupo: 'documentos' }) } }, { texto: 'Fechar', aoClicar: j => j.fechar() }])
      return
    }
    const pasta = ajudas.limparNome(lida.numero, { trocarPor: '-' }) || 'Processo do SEI'
    // Primeiro as páginas dos documentos feitos no SEI, para perguntar uma vez só pelos comentários.
    const paginas = new Map()
    const falhas = []
    const feitos = documentos.filter(podeBaixar)
    const lidos = await umPorVez(aberta, feitos, 'Lendo', async documento => {
      const pagina = await lerPagina(documento)
      paginas.set(documento.id, { pagina, ...documentoComentarios.lerComentarios(pagina) })
    }, () => parou)
    falhas.push(...lidos.falhas)
    if (lidos.parou) return resumo(aberta, 0, documentos.length, falhas, pasta)
    const comentados = [...paginas.values()].flatMap(lido => lido.itens)
    const foraDaConta = [...paginas.values()].reduce((soma, lido) => soma + lido.foraDaConta, 0)
    const escolhidos = await perguntarComentarios(aberta, { itens: comentados, foraDaConta })
    if (!escolhidos || parou) return log('cancelado pela pessoa; nada foi baixado.')
    const levar = escolhidos.length > 0

    // Os links de todas as páginas numa pesquisa só: cada documento citado é procurado uma vez.
    const procurando = criar('p', { textContent: 'Procurando os documentos citados…' })
    aberta.trocarConteudo([procurando])
    aberta.trocarBotoes([{ texto: 'Parar', aoClicar: () => { parou = true } }])
    const achados = await processosCitados(lida, [...paginas.values()].map(lido => lido.pagina).join('\n'), procurando, () => !parou)
    if (parou) return resumo(aberta, 0, documentos.length, falhas, pasta)

    let soTexto = 0
    const resultado = await umPorVez(aberta, documentos.filter(doc => paginas.has(doc.id) || !podeBaixar(doc)), 'Baixando', async documento => {
      let arquivo
      if (podeBaixar(documento)) {
        const lido = paginas.get(documento.id)
        const pronto = arquivoDe(lida, documento, lido.pagina, levar ? lido.itens : [], achados)
        soTexto += pronto.soTexto
        arquivo = { nome: pronto.nome, bytes: pronto.bytes, tipo: 'text/html' }
      } else {
        const resposta = await seiPedidos.baixarArquivo(documento.link)
        const { extensao, tipo } = arquivoBaixado.conferirExterno(resposta)
        const nome = ajudas.limparNome(documento.rotulo, { trocarPor: '-' }) || 'documento'
        arquivo = { nome: extensao && !nome.toLowerCase().endsWith('.' + extensao) ? `${nome}.${extensao}` : nome, bytes: resposta.bytes, tipo }
      }
      const gravado = await recadoFundo.pedir({ tipo: 'salvarArquivo', base64: ajudas.paraBase64(arquivo.bytes), nome: `${pasta}/${arquivo.nome}`, tipoDoArquivo: arquivo.tipo })
      if (!gravado || !gravado.ok) throw new Error((gravado && (gravado.motivo || gravado.erro)) || 'o navegador não respondeu')
    }, () => parou)
    falhas.push(...resultado.falhas)
    resumo(aberta, resultado.feitos, documentos.length, falhas, pasta, soTexto)
  }

  function resumo (aberta, feitos, total, falhas, pasta, soTexto = 0) {
    log('baixados', feitos, 'de', total, '- falhas:', falhas.length)
    const texto = `${feitos} de ${total} na pasta "${pasta}" dos downloads.` +
      (soTexto ? ` ${soTexto === 1 ? '1 link ficou só como texto' : soTexto + ' links ficaram só como texto'}.` : '')
    aberta.mostrarAviso(texto, feitos === total ? 'verde' : 'amarelo', falhas.map(falha => criar('p', { className: 'apoio', textContent: falha })))
  }

  async function baixar (lida, documento) {
    const andamento = criar('p', { textContent: `Preparando ${documento.rotulo}…` })
    const aberta = janela.abrir({ titulo: TITULO, conteudo: [andamento], botoes: [] })
    try {
      const pagina = await lerPagina(documento)
      if (aberta.cancelada) return log('cancelado pela pessoa; nada foi baixado.')
      const itens = await perguntarComentarios(aberta, documentoComentarios.lerComentarios(pagina))
      if (!itens || aberta.cancelada) return log('cancelado pela pessoa; nada foi baixado.')
      aberta.trocarConteudo([andamento])
      const achados = await processosCitados(lida, pagina, andamento, () => !aberta.cancelada)
      if (aberta.cancelada) return log('cancelado pela pessoa; nada foi baixado.')
      const arquivo = arquivoDe(lida, documento, pagina, itens, achados)
      ajudas.salvarNoNavegador(arquivo.bytes, 'text/html', arquivo.nome)
      aberta.fechar()
      const semLink = arquivo.soTexto ? ` ${arquivo.soTexto === 1 ? '1 link ficou só como texto' : arquivo.soTexto + ' links ficaram só como texto'}.` : ''
      janela.mensagemRapida(`"${arquivo.nome}" na pasta de downloads.${semLink}`)
    } catch (erro) {
      log.erro('não consegui baixar', documento.rotulo, '-', erro && erro.message)
      aberta.mostrarAviso(erro.message)
    }
  }
})()
