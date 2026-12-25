// v0.40.0 (spec instrumento-cobranca, etapa 1): botão "Instrumento de Cobrança" na barra da extensão. Mesmas regras do
// aviso do SICAF (D41): só na CGOC com "Automática", e só com nota ou fatura depois da última Folha ou contrato salvo.
// Contrato salvo: abre a tela de cadastro dele no Contratos.gov.br; nenhum: abre o site e guarda o processo, para o
// quadro "Salvar este contrato" (sites/contratos/instrumento-cobranca.js) sugerir o número (D40).
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Instrumento de Cobrança') // v0.49.0 (spec mensagens-console)
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { sicaf, instrumentoCobranca: regras, configuracoes, barra, seiPedidos, janela } = ExtensaoIFTO
  const unidade = ExtensaoIFTO.sei.unidadeDaPagina()
  const quadroArvore = document.getElementById('ifrArvore')
  if (!barra || !unidade || !quadroArvore) return
  const navegador = globalThis.browser || globalThis.chrome
  const { criar } = janela
  let opcoes = await configuracoes.lerConfiguracoes()

  const ID = 'instrumento-cobranca'
  barra.botao(ID, { texto: 'Instrumento de Cobrança', titulo: 'Abrir o cadastro do Instrumento de Cobrança no Contratos.gov.br', ordem: 17, aoClicar: () => clicou() })
  const ligado = () => opcoes.instrumentoCobranca && sicaf.sicafAutomatico(opcoes, unidade)

  function atualizar () {
    const lida = ligado() ? seiPedidos.arvoreAberta() : null
    // v0.43.2 (usuário, 04/12/2026): processo fechado nesta unidade não recebe o PDF: o botão não aparece.
    if (!lida || !lida.processoAberto) { barra.mostrar(ID, false); return }
    const temNota = sicaf.situacaoDoProcesso(lida.documentos).notas.length > 0
    barra.mostrar(ID, temNota || regras.contratosDoProcesso(opcoes.contratosIc, lida.numero).length > 0)
  }

  // v0.40.0 (etapa 3, D7, D12, D14): com contrato salvo, antes de abrir o cadastro a extensão escolhe a nota (uma
  // de cada vez), confere nota × ateste e CNPJ × contrato, e procura no site se a nota já tem Instrumento de
  // Cobrança. Nada é escrito no site; no SEI, só o PDF no Anexo, depois do clique da pessoa.
  let ocupado = false
  async function clicou () {
    const lida = seiPedidos.arvoreAberta()
    if (!lida) { janela.mensagemRapida('Espere o processo terminar de abrir e clique de novo.'); return }
    const salvos = regras.contratosDoProcesso(opcoes.contratosIc, lida.numero)
    if (!salvos.length) { semContrato(lida.numero); return }
    const notas = ExtensaoIFTO.notasDoProcesso
    if (!notas) { salvos.length === 1 ? abrirCadastro(salvos[0]) : escolher(salvos); return }
    if (ocupado) return
    ocupado = true
    const aberta = janela.abrir({ titulo: 'Instrumento de Cobrança', conteudo: [criar('p', { textContent: 'Lendo as notas do processo…' })], aoCancelar: cancelarIc, botoes: [{ texto: 'Fechar', aoClicar: j => j.cancelar() }] })
    try {
      const resultado = await notas.analisar()
      const semIc = resultado ? resultado.situacao.notas.filter(nota => !nota.anexoFeito) : []
      if (!semIc.length) {
        aberta.trocarConteudo([criar('p', { className: 'aviso verde', textContent: 'Todas as notas depois da última Folha de Encaminhamento já têm o PDF do Instrumento de Cobrança no Anexo.' })])
        aberta.trocarBotoes([{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }, { texto: 'Abrir o cadastro assim mesmo', aoClicar: j => { j.fechar(); salvos.length === 1 ? abrirCadastro(salvos[0]) : escolher(salvos) } }])
        return
      }
      if (semIc.length === 1) { await conferirNotaNoContratos(semIc[0], salvos, resultado, aberta); return }
      // D7: uma nota de cada vez.
      aberta.trocarConteudo([criar('p', { textContent: 'Escolha a nota do Instrumento de Cobrança (uma de cada vez):' })])
      aberta.trocarBotoes([
        ...semIc.map(nota => ({ texto: `Nota ${nota.numeroIc || nota.numero || '?'}${nota.fornecedor ? ' – ' + nota.fornecedor : ''}`, aoClicar: () => conferirNotaNoContratos(nota, salvos, resultado, aberta) })),
        { texto: 'Cancelar', aoClicar: j => j.fechar() }
      ])
    } catch (erro) {
      aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Não consegui ler as notas do processo. Atualize a página (F5) e tente de novo.' })])
      log.erro('não consegui ler as notas do processo:', erro.message)
    } finally {
      ocupado = false
    }
  }

  // v0.55.1: erro em qualquer passo (também pelos botões de nota) aparece na janela.
  async function conferirNotaNoContratos (nota, salvos, resultado, aberta, novo = false) {
    try {
      await conferirNotaEContrato(nota, salvos, resultado, aberta, novo)
    } catch (erro) {
      log.erro('não consegui conferir a nota -', erro && erro.message)
      aberta.mostrarAviso('Não consegui conferir a nota. Atualize a página (F5) e tente de novo.')
    }
  }
  async function conferirNotaEContrato (nota, salvos, resultado, aberta, novo) {
    const notas = ExtensaoIFTO.notasDoProcesso
    aberta.trocarConteudo([criar('p', { textContent: `Conferindo a nota ${nota.numeroIc || nota.numero || '?'} com o ateste…` })])
    aberta.trocarBotoes([{ texto: 'Fechar', aoClicar: j => j.fechar() }])
    let conferida
    try {
      conferida = await notas.conferir(nota, { antesDoIc: true, novo })
    } catch (erro) {
      // v0.54.0 (spec nota-imagem, etapa 3): a pessoa fechou a aba do Portal da NF-e: o fluxo para e a janela fecha.
      if (erro && erro.cancelado) { log('conferência no Portal da NF-e cancelada pela pessoa; a janela fecha.'); aberta.fechar(); return }
      throw erro
    }
    const cnpj = conferida.cnpj || nota.cnpj
    const doCnpj = regras.contratosDaNota(opcoes.contratosIc, resultado.lida.numero, cnpj)
    const seguir = contrato => mostrarConferencia(conferida, cnpj, contrato, resultado, aberta, salvos).catch(erro => { log.erro('não consegui mostrar a conferência -', erro && erro.message); aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Não consegui conferir a nota. Atualize a página (F5) e tente de novo.' })]) })
    if (doCnpj.length === 1) { await seguir(doCnpj[0]); return }
    // D6: mais de um contrato possível: a pessoa escolhe.
    aberta.trocarConteudo([criar('p', { textContent: 'Este processo tem mais de um contrato salvo. Escolha o contrato da nota:' })])
    aberta.trocarBotoes([...doCnpj.map(item => ({ texto: nomeDoContrato(item), aoClicar: () => seguir(item) })), { texto: 'Cancelar', aoClicar: j => j.fechar() }])
  }

  async function mostrarConferencia (nota, cnpj, contrato, resultado, aberta, salvosDaJanela) {
    const notas = ExtensaoIFTO.notasDoProcesso
    const fornecedor = { cnpj, nome: nota.fornecedor || '', notas: [nota], jaTemSicaf: true, jaTemConsulta: true }
    // D12: procura no site (só a lista deste contrato) se a nota já tem Instrumento de Cobrança.
    // v0.55.1: × na janela da busca para o fluxo todo.
    if (await notas.buscarIcs([fornecedor], resultado.lida.numero, [contrato], { cadastrar: false }) === 'cancelado') { aberta.fechar(); return }
    // v0.41.0 (etapa 4a): o que a extensão leu da nota para o cadastro (nada é preenchido ainda).
    let lido = null
    try { lido = await notas.lerDadosDaNota(nota, resultado.lida) } catch (erro) { log.erro('não consegui ler os dados da nota para o cadastro -', erro && erro.message) }
    // v0.64.0: depois da busca no site, para comparar também com o Instrumento já cadastrado.
    await notas.conferirJuntas([nota], resultado.lida)
    // v0.49.0 (spec ateste-nao-confiavel, etapa 3): os avisos incluem a nota de empenho (D2); sem o PDF dela, o aviso amarelo e o
    // campo do número SEI. Ao mudar o empenho, os avisos são refeitos (a janela e a busca no site continuam).
    let avisos = []
    const zonaDosAvisos = criar('div', {})
    const desenharAvisos = () => {
      avisos = [...(nota.avisos || []), ...regras.conferirContrato(contrato, nota.cnpj || cnpj), ...(lido ? lido.avisos : [])]
      zonaDosAvisos.replaceChildren(...avisos.map(aviso => criar('p', { className: 'aviso ' + aviso.nivel, textContent: aviso.texto })), ...(!avisos.length && !nota.ic ? [criar('p', { className: 'aviso verde', textContent: 'Nota, ateste e contrato conferem.' })] : []))
    }
    desenharAvisos()
    const blocoDoEmpenho = nota.empenhoDados ? notas.blocoDoEmpenho(nota.empenhoDados, async () => { await notas.reconferir(nota, [nota], resultado.lida); desenharAvisos() }) : null
    const titulo = `Nota ${nota.numeroIc || nota.numero || '?'} – ${nomeDoContrato(contrato)}`
    const lerNovamente = ExtensaoIFTO.leituras.botaoLerNovamente(resultado.lida.documentos, async () => {
      aberta.trocarConteudo([criar('p', { textContent: 'Lendo os documentos do processo…' })])
      const novo = await notas.analisar()
      const mesma = novo && novo.situacao.notas.find(outra => outra.id === nota.id)
      if (mesma) await conferirNotaNoContratos(mesma, salvosDaJanela, novo, aberta)
      else aberta.fechar()
    })
    // v0.64.0 (D16): o site que não respondeu pode ser consultado de novo; a pessoa também pode seguir sem ele.
    const conferirNovamente = nota.siteFalhou ? [criar('button', { type: 'button', textContent: 'Conferir novamente', onclick: () => conferirNotaNoContratos(nota, salvosDaJanela, resultado, aberta, true) })] : []
    const linhas = [zonaDosAvisos, ...conferirNovamente, ...(blocoDoEmpenho ? [blocoDoEmpenho] : []), lerNovamente]
    if (nota.ic) {
      linhas.push(criar('p', { className: 'aviso vermelho', textContent: `Esta nota já tem Instrumento de Cobrança no Contratos.gov.br (nº ${nota.ic.numero}${nota.ic.situacao ? ', ' + nota.ic.situacao : ''}${nota.ic.valor ? ', ' + nota.ic.valor : ''}). Não cadastre de novo.` }), criar('p', {}, ['PDF da página "Visualizar": ', notas.linkDoPdf(nota.ic.bytes)]))
      const itens = itensDoAnexo(fornecedor, resultado.lida)
      aberta.trocarConteudo([criar('h2', { textContent: titulo }), ...linhas, criar('p', { className: 'apoio', textContent: itens.length ? 'Quer pôr este PDF no Anexo da nota no SEI?' : 'O Anexo desta nota foi criado por outra unidade: anexe o PDF à mão.' })])
      aberta.trocarBotoes([
        { texto: 'Fechar', aoClicar: j => j.fechar() },
        ...(itens.length ? [{ texto: 'Pôr o PDF no Anexo', tipo: 'principal', aoClicar: j => seiPedidos.incluirNaJanela(itens, j, item => item.anexoDoProcesso ? ExtensaoIFTO.ajudas.semNumeroNoFim(item.anexoDoProcesso.rotulo || 'Anexo') : item.tipo + (item.nomeArvore ? ' ' + item.nomeArvore : '')) }] : [])
      ])
      return
    }
    if (nota.icNenhum) linhas.push(criar('p', { className: 'aviso verde', textContent: 'A nota ainda não tem Instrumento de Cobrança no Contratos.gov.br.' }))
    else if (nota.icErro) linhas.push(criar('p', { className: 'aviso amarelo', textContent: `Não consegui conferir se a nota já tem Instrumento de Cobrança: ${nota.icErro} Confira na lista do site antes de cadastrar.` }))
    const alerta = criar('p', { className: 'aviso vermelho', hidden: true })
    const lidos = lido && lido.linhas.length ? [criar('p', { className: 'apoio', textContent: 'O que li da nota para o cadastro:' }), criar('ul', {}, lido.linhas.map(([nome, valor]) => criar('li', { textContent: nome + ': ' + valor })))] : []
    aberta.trocarConteudo([criar('h2', { textContent: titulo }), ...linhas, ...lidos, alerta])
    // D14: vermelho de CNPJ ou valor pede duas confirmações; outro vermelho, uma.
    let confirmou = 0
    aberta.trocarBotoes([
      { texto: 'Cancelar', aoClicar: j => j.fechar() },
      {
        texto: 'Abrir o cadastro',
        tipo: 'principal',
        aoClicar: j => {
          if (confirmou < sicaf.confirmacoesNecessarias(avisos)) {
            confirmou++
            alerta.hidden = false
            alerta.textContent = confirmou === 1 ? 'Há diferenças em vermelho. Confira antes de continuar.' : 'Confirme de novo: ' + avisos.filter(aviso => aviso.nivel === 'vermelho').map(aviso => aviso.texto).join(' ')
            j.botoes[1].textContent = confirmou === 1 ? 'Continuar mesmo assim' : 'Sim, continuar mesmo assim'
            j.botoes[1].className = 'acao perigo'
            return
          }
          j.fechar()
          abrirCadastro(contrato, nota, resultado.lida)
        }
      }
    ])
  }

  // Anexo da nota que recebe o PDF: o que já está no processo (com nome e sem PDF), um em branco ou um novo.
  function itensDoAnexo (fornecedor, lida) {
    const itens = sicaf.aproveitarEmBranco(sicaf.documentosParaIncluir([fornecedor], { sicaf: false, simples: false, anexo: true, ordem: true }), lida.documentos)
    for (const item of itens) {
      const nota = fornecedor.notas.find(outra => outra.id === item.notaId)
      if (nota && nota.ic) item.arquivo = { bytes: nota.ic.bytes, nome: nota.ic.nomeDoArquivo }
    }
    return itens.filter(item => item.arquivo)
  }

  // v0.41.0: mesma abertura da janela das notas (sites/sei/sicaf.js): aba aberta no clique, dados da nota guardados.
  // v0.41.2 (usuário, 03/12/2026): fechar uma janela daqui (×, Esc, Fechar ou Cancelar) para o fluxo do Instrumento de Cobrança.
  const cancelarIc = () => ExtensaoIFTO.recadoFundo.avisar({ tipo: 'icCancelar' }) // v0.44.0: comum/recado-fundo.js
  const abrirCadastro = (contrato, nota = null, lida = null) => ExtensaoIFTO.notasDoProcesso
    ? ExtensaoIFTO.notasDoProcesso.abrirCadastroIc(contrato, nota, lida)
    : window.open(regras.enderecoCadastro(contrato.id), '_blank')
  const nomeDoContrato = item => [item.contrato ? 'Contrato ' + item.contrato : 'ID ' + item.id, item.fornecedor].filter(Boolean).join(' – ')

  // D6: mais de um contrato no processo: a pessoa escolhe.
  function escolher (salvos) {
    janela.abrir({
      titulo: 'Instrumento de Cobrança',
      conteudo: [criar('p', { textContent: 'Este processo tem mais de um contrato salvo. Escolha o contrato da nota:' })],
      aoCancelar: cancelarIc,
      botoes: [
        ...salvos.map(item => ({ texto: nomeDoContrato(item), aoClicar: j => { j.fechar(); abrirCadastro(item) } })),
        { texto: 'Cancelar', aoClicar: j => j.cancelar() }
      ]
    })
  }

  async function semContrato (processo) {
    await navegador.storage.local.set({ icProcessoPendente: { processo, quando: Date.now() } })
    janela.abrir({
      titulo: 'Instrumento de Cobrança',
      conteudo: [
        criar('p', { textContent: `Nenhum contrato salvo para o processo ${processo}.` }),
        criar('p', { textContent: 'No Contratos.gov.br, abra o contrato, vá em "Instrumentos de cobrança" e clique em "Adicionar". A extensão vai perguntar se você quer salvar o contrato para este processo. Da próxima vez, este botão abre direto a tela certa.' })
      ],
      aoCancelar: cancelarIc,
      botoes: [
        { texto: 'Abrir o Contratos.gov.br', tipo: 'principal', aoClicar: j => { j.fechar(); window.open(regras.SITE, '_blank') } },
        { texto: 'Cancelar', aoClicar: j => j.cancelar() }
      ]
    })
  }

  // ---------- v0.41.1 (usuário, 02/12/2026): Instrumento de Cobrança recém-salvo no Contratos.gov.br ----------
  // A lista do contrato achou o Instrumento que a pessoa acabou de salvar e mandou o PDF (cópia da página
  // "Visualizar") para cá: só a aba com o mesmo processo aberto aceita. A janela pergunta se põe o PDF no Anexo da
  // nota (o vazio com o número dela, se houver; senão um novo). Nada é gravado sem o clique. Vários salvos seguidos
  // (uma nota em cada aba) entram na mesma janela.
  let salvos = []
  let janelaDosSalvos = null
  navegador.runtime.onMessage.addListener((recado, remetente, responder) => {
    if (!recado || recado.tipo !== 'icSalvo') return
    const lida = opcoes.instrumentoCobranca ? seiPedidos.arvoreAberta() : null
    if (!lida || !regras.mesmoProcesso(lida.numero, recado.processo)) { responder({ recebido: false }); return }
    responder({ recebido: true })
    levarIcAoAnexo({ ...recado, contrato: (opcoes.contratosIc || []).find(item => String(item.id) === String(recado.contratoId)), ic: globalThis.ExtensaoIFTO.icContratos.icComBytes(recado.ic) })
    // v0.53.0 (spec documentos-vazios-ic, R6): o PDF desta nota chegou ao SEI: agora abre o cadastro da próxima nota da fila.
    const notas = ExtensaoIFTO.notasDoProcesso
    if (notas && notas.abrirProximoIc) notas.abrirProximoIc('nota ' + numeroDoRecado(recado) + ' salva').catch(erro => log.erro('não consegui abrir o cadastro da próxima nota -', erro && erro.message))
  })
  // Leva o PDF ao Anexo: { numero, contrato, ic, jaExistia }. v0.60.5: também o Instrumento que já estava cadastrado
  // (nota de material, sites/sei/sicaf-ic.js); jaExistia só muda os textos.
  function levarIcAoAnexo (recado) {
    // v0.41.2 (usuário, 03/12/2026): a janela "Incluir no processo" ainda está aberta com o Anexo desta nota: o PDF
    // entra nela, sem abrir outra (antes as duas criavam um Anexo cada).
    const notas = ExtensaoIFTO.notasDoProcesso
    if (notas && notas.icNaJanelaAberta(numeroDoRecado(recado), recado.ic, situacaoDoRecado(recado))) return
    salvos = salvos.filter(outro => outro.numero !== recado.numero).concat([recado])
    mostrarSalvos().catch(erro => log.erro('não consegui mostrar o Instrumento de Cobrança salvo -', erro && erro.message))
  }
  ExtensaoIFTO.icSalvo = { receber: levarIcAoAnexo }
  const numeroDoRecado = recado => globalThis.ExtensaoIFTO.ajudas.semZeros(recado.numero)
  const situacaoDoRecado = recado => recado.jaExistia ? 'já estava cadastrado' : 'salvo'
  // Linhas da janela e documentos a incluir, com a árvore de agora.
  async function montarSalvos () {
    const notas = ExtensaoIFTO.notasDoProcesso
    let lida = (notas && await notas.arvoreDoTrecho()) || seiPedidos.arvoreAberta()
    if (!lida) return
    // v0.41.1 (correção, usuário 02/12/2026, processo 23236.021969/2024-31): o Anexo vazio da nota pode estar numa
    // pasta fechada de antes da Folha de Encaminhamento (a pasta aberta só tinha a Folha e a Ordem Bancária). Sem
    // Anexo à vista, lê as pastas de antes (o mesmo pedido que o SEI faz ao clicar na pasta) e procura de novo.
    let completa = null
    const lerPastasAnteriores = async () => {
      if (!completa) completa = await ExtensaoIFTO.menuDocumento.arvoreCompletaOuMesma(lida)
      return completa
    }
    const linhas = []
    const itens = []
    for (const recado of salvos) {
      const contrato = recado.contrato || {}
      const numeroIc = numeroDoRecado(recado)
      const { ic } = recado
      let anexos = sicaf.anexosDaNota(lida.documentos, numeroIc, contrato.fornecedor || '')
      if (!anexos.anexoFeito && !anexos.anexoSemPdf) {
        const maior = await lerPastasAnteriores()
        const deNovo = sicaf.anexosDaNota(maior.documentos, numeroIc, contrato.fornecedor || '')
        if (deNovo.anexoFeito || deNovo.anexoSemPdf) { lida = maior; anexos = deNovo }
      }
      const nota = { id: 'ic-salvo-' + numeroIc, numero: numeroIc, numeroIc, fornecedor: contrato.fornecedor || '', ic, ...anexos }
      const fornecedor = { cnpj: contrato.cnpj || '', nome: contrato.fornecedor || '', notas: [nota], jaTemSicaf: true, jaTemConsulta: true }
      const daNota = nota.anexoFeito ? [] : itensDoAnexo(fornecedor, lida)
      const destino = nota.anexoFeito ? 'o Anexo desta nota já tem PDF: nada a fazer.'
        : !daNota.length ? 'o Anexo desta nota foi criado por outra unidade: anexe o PDF à mão.'
          : daNota[0].anexoDoProcesso ? `vai para o Anexo vazio ${String(daNota[0].anexoDoProcesso.rotulo || '').trim()}.`
            : 'não encontrei Anexo vazio desta nota: será criado um Anexo novo.'
      linhas.push(criar('p', { className: 'aviso ' + (daNota.length ? 'verde' : 'amarelo') }, [`Nota ${numeroIc}: Instrumento de Cobrança nº ${ic.numero || '?'}${ic.situacao ? ', ' + ic.situacao : ''}${ic.valor ? ', ' + ic.valor : ''} ${situacaoDoRecado(recado)} no Contratos.gov.br; ${destino} `, notas ? notas.linkDoPdf(ic.bytes) : '']))
      itens.push(...daNota)
    }
    return { linhas, itens }
  }
  async function mostrarSalvos () {
    const montado = await montarSalvos()
    if (!montado) return
    const { linhas, itens } = montado
    if (janelaDosSalvos) janelaDosSalvos.fechar()
    const { nomeDoItem } = sicaf
    janelaDosSalvos = janela.abrir({
      titulo: salvos.every(recado => recado.jaExistia) ? 'Instrumento de Cobrança já cadastrado' : 'Instrumento de Cobrança salvo',
      aoCancelar: cancelarIc,
      conteudo: [...linhas, criar('p', { className: 'apoio', textContent: itens.length ? 'Quer pôr o PDF no processo?' : 'Nada para pôr no processo.' })],
      botoes: [
        { texto: 'Fechar', aoClicar: j => { j.cancelar(); janelaDosSalvos = null; salvos = [] } },
        ...(itens.length ? [{ texto: itens.length === 1 ? 'Pôr o PDF no Anexo' : `Pôr os ${itens.length} PDFs nos Anexos`, tipo: 'principal', aoClicar: async j => {
          // v0.41.2 (usuário, 03/12/2026): o destino é visto de novo no clique: um Anexo vazio desta nota pode ter
          // entrado no processo depois que a janela abriu (outra janela da extensão); o PDF vai para ele.
          j.botoes.forEach(botao => { botao.disabled = true })
          const agora = await montarSalvos().catch(() => null)
          salvos = []
          janelaDosSalvos = null
          const lista = agora ? agora.itens : itens
          if (!lista.length) { j.trocarConteudo([...(agora ? agora.linhas : linhas), criar('p', { className: 'apoio', textContent: 'Nada para pôr no processo.' })]); j.trocarBotoes([{ texto: 'Fechar', tipo: 'principal', aoClicar: k => k.fechar() }]); return }
          seiPedidos.incluirNaJanela(lista, j, nomeDoItem)
        } }] : [])
      ]
    })
  }

  quadroArvore.addEventListener('load', () => setTimeout(atualizar, 300))
  configuracoes.quandoMudarem(novas => { opcoes = novas; atualizar() })
  atualizar()
})()
