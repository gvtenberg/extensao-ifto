// Resumo da janela "Ordens Bancárias" (spec ordens-bancarias, D16). v0.60.21 (spec melhorias-pequenas-sei, D13):
// "◀ Anterior" e "Próximo ▶" passam pelas OBs incluídas sem sair do resumo (substitui a janela "Conferir os
// documentos incluídos"). O estado é o de ordem-bancaria.js; posicaoResumo = OB à direita, abrirNoResumo = OB
// que a página, ao recarregar, ainda tem de abrir. Só na página principal do SEI.
(function () {
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { ordemBancaria: regras, seiPedidos, menuDocumento, sei, registro, ajudas } = ExtensaoIFTO
  if (!regras) return
  const log = registro.criar('Ordens Bancárias')
  let abrindo = false
  let aviso = ''

  // Abre à direita o documento da OB (o processo já está sendo aberto). Devolve '' ou o motivo de não ter aberto.
  async function mostrarDocumento (item, continua) {
    const processo = item.dados.processo
    try {
      const lida = await seiPedidos.esperarArvore(processo, { esperar: 20000, continua })
      if (!continua()) return ''
      if (!lida) return `Não encontrei o processo ${processo} no SEI (ou ele não abriu a tempo).`
      if (!item.idDocumento) return ''
      // Documento de pasta fechada: abre as pastas até achar, anota a pasta e então abre o documento.
      const completa = await menuDocumento.arvoreAteDocumento(lida, item.idDocumento)
      if (!continua()) return ''
      seiPedidos.guardarPastas(completa.documentos)
      // A página que acabou de abrir ainda escolhe o próprio item: espera e, se ele passou na frente, clica de novo.
      for (let vez = 0; vez < 3; vez++) {
        await ajudas.esperar(1000)
        if (!continua()) return ''
        if (vez && seiPedidos.documentoADireita() === item.idDocumento) return ''
        if (!await seiPedidos.abrirNaArvore(item.idDocumento)) return `Não encontrei o documento desta Ordem Bancária no processo ${processo}.`
      }
      return ''
    } catch (erro) {
      log.erro('não consegui abrir o documento da OB:', erro && erro.message)
      return `Não consegui abrir o documento no processo ${processo}. O SEI pode estar lento; tente novamente.`
    }
  }

  // contexto: { estado(), aberta(), criar, seguro, gravar, abrirProcesso, incluir, voltar, navegar }
  function desenhar (contexto) {
    const { estado, aberta, criar, gravar } = contexto
    const agora = estado()
    const continua = () => estado() === agora && agora.fase === 'resumo' && Boolean(aberta())
    const incluidas = agora.itens.filter(item => item.estado === 'incluida')
    const total = agora.itens.length
    const porProcesso = new Map()
    for (const item of agora.itens) {
      const processo = (item.dados && item.dados.processo) || ''
      if (!porProcesso.has(processo)) porProcesso.set(processo, [])
      porProcesso.get(processo).push(item)
    }
    // Na ordem do resumo (por processo).
    const emOrdem = [...porProcesso.values()].flat().filter(item => item.estado === 'incluida')
    const navegavel = contexto.navegar && emOrdem.length > 1
    const vez = agora.posicaoResumo == null ? -1 : emOrdem.indexOf(agora.itens[agora.posicaoResumo])

    async function irNoResumo (item) {
      if (abrindo || !item || !continua()) return
      abrindo = true
      aviso = ''
      agora.posicaoResumo = agora.itens.indexOf(item)
      const lida = seiPedidos.arvoreAberta()
      try {
        if (!lida || lida.numero !== item.dados.processo) {
          // A pesquisa rápida recarrega a página: a OB fica anotada para abrir na volta.
          agora.abrirNoResumo = agora.posicaoResumo
          await gravar()
          desenhar(contexto)
          log('resumo: abrindo o processo pela pesquisa rápida:', item.dados.processo)
          if (!sei.pesquisaRapida(item.dados.processo)) {
            aviso = 'Não encontrei a caixa de pesquisa do SEI nesta página. Abra a tela inicial do SEI e tente novamente.'
            return
          }
        } else {
          await gravar()
          desenhar(contexto)
        }
        aviso = await mostrarDocumento(item, continua)
      } finally {
        abrindo = false
        if (continua()) {
          if (agora.abrirNoResumo != null) { delete agora.abrirNoResumo; await gravar() }
          desenhar(contexto)
        }
      }
    }

    const conteudo = [criar('p', { className: 'apoio', textContent: `${incluidas.length} de ${total} incluídas · ${total - incluidas.length} sem inclusão` })]
    if (aviso) conteudo.push(criar('p', { className: 'aviso vermelho', textContent: aviso }))
    if (navegavel) {
      conteudo.push(criar('p', { className: 'navegar' }, [
        criar('button', { type: 'button', className: 'pequeno', textContent: '◀ Anterior', disabled: abrindo || vez < 1, onclick: contexto.seguro(() => irNoResumo(emOrdem[ajudas.limitarPosicao(vez - 1, emOrdem.length)])) }),
        criar('span', { textContent: vez < 0 ? `${emOrdem.length} incluídas` : `${vez + 1} de ${emOrdem.length}` }),
        criar('button', { type: 'button', className: 'pequeno', textContent: 'Próximo ▶', disabled: abrindo || vez >= emOrdem.length - 1, onclick: contexto.seguro(() => irNoResumo(emOrdem[ajudas.limitarPosicao(vez + 1, emOrdem.length)])) })
      ]))
    }
    let atual = null
    for (const [processo, itens] of porProcesso) {
      const titulo = processo
        ? criar('a', { href: '#', textContent: processo, onclick: evento => { evento.preventDefault(); sei.pesquisaRapida(processo) } })
        : criar('span', { textContent: 'Sem processo' })
      const linhas = itens.map(item => {
        const { quem, situacao, nota } = regras.detalheDoResumo(item)
        const classe = item.estado === 'incluida' ? 'incluida' : 'erro'
        // D12: OB já no processo: abrir o processo para conferir ou incluir com um clique.
        const acoes = item.estado === 'jaNoProcesso'
          ? criar('p', {}, [
            criar('button', { type: 'button', className: 'pequeno', textContent: 'Abrir o processo', onclick: () => sei.pesquisaRapida(processo) }), ' ',
            criar('button', { type: 'button', className: 'pequeno', textContent: 'Incluir', onclick: contexto.seguro(() => contexto.incluir(agora.itens.indexOf(item))) })
          ])
          : null
        const linha = [criar('strong', { textContent: quem }), ' · ', criar('span', { className: classe, textContent: situacao })]
        const clicavel = navegavel && item.estado === 'incluida'
        const li = criar('li', {}, [
          ...(clicavel ? [criar('button', { type: 'button', className: 'linha', title: 'Abrir este documento', disabled: abrindo, onclick: contexto.seguro(() => irNoResumo(item)) }, linha)] : linha),
          nota ? criar('p', { className: 'apoio', textContent: nota }) : null,
          acoes
        ])
        if (vez >= 0 && item === emOrdem[vez]) { li.className = 'atual'; atual = li }
        return li
      })
      const concluido = agora.concluidos?.includes(processo)
      const falha = itens.find(item => item.erroConclusao)
      const textoDoProcesso = concluido ? 'Processo concluído nesta unidade.' : agora.reabertos?.includes(processo) ? 'Processo reaberto; continua aberto nesta unidade.' : ''
      conteudo.push(criar('section', { className: 'cartao compacto' }, [
        criar('h2', {}, [titulo]),
        textoDoProcesso ? criar('p', { className: 'apoio', textContent: textoDoProcesso }) : null,
        !concluido && falha ? criar('p', { className: 'aviso vermelho', textContent: `Não concluído: ${falha.erroConclusao}` }) : null,
        criar('ul', { className: 'resumo-itens' }, linhas)
      ]))
    }
    log('resumo:', { total, incluidas: incluidas.length, processosConcluidos: agora.concluidos?.length || 0, reabertos: agora.reabertos?.length || 0 })
    aberta().trocarConteudo(conteudo)
    aberta().trocarBotoes([
      { texto: 'Voltar', aoClicar: contexto.seguro(contexto.voltar) },
      { texto: 'Fechar', tipo: 'principal', aoClicar: () => aberta().cancelar() }
    ])
    // Deixa a OB da vez à vista.
    if (atual) setTimeout(() => atual.scrollIntoView({ block: 'nearest' }), 0)

    // Página recarregada no meio: apaga a marca antes de abrir (uma falha não se repete a cada recarga).
    if (agora.abrirNoResumo != null && !abrindo) {
      const item = agora.itens[agora.abrirNoResumo]
      delete agora.abrirNoResumo
      abrindo = true
      gravar()
        .then(() => { desenhar(contexto); return item ? mostrarDocumento(item, continua) : '' })
        .then(motivo => { aviso = motivo })
        .catch(erro => log.erro('resumo: não consegui abrir o documento:', erro && erro.message))
        .finally(() => { abrindo = false; if (continua()) desenhar(contexto) })
    }
  }

  ExtensaoIFTO.resumoDasOrdens = { desenhar, mostrarDocumento }
})()
