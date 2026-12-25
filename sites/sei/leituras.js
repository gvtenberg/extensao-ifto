// v0.64.0 (spec dados-da-nota, D1 a D3): as leituras guardadas (storage.local) e a memória da página. Cada documento é
// lido uma vez; as regras do que se guarda e por quanto tempo estão em comum/leituras.js.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const navegador = globalThis.browser || globalThis.chrome
  const regras = ExtensaoIFTO.leiturasRegras
  const log = ExtensaoIFTO.registro.criar('leituras guardadas')
  const naFila = ExtensaoIFTO.ajudas.emFila()
  const memoria = new Map() // chave -> promessa da leitura desta página
  const ouvintes = []

  const todas = async () => regras.validas((await navegador.storage.local.get(regras.CHAVE))[regras.CHAVE])
  const mudar = fazer => naFila(async () => {
    try { await navegador.storage.local.set({ [regras.CHAVE]: fazer(await todas()) }) } catch (erro) { log.erro('não guardei a leitura:', erro && erro.message) }
  })
  // As vencidas saem ao abrir qualquer página do SEI; sem nenhuma vencida, nada é gravado.
  async function tirarVencidas () {
    const quantas = guardadas => Object.keys(guardadas || {}).length
    try {
      const guardadas = (await navegador.storage.local.get(regras.CHAVE))[regras.CHAVE]
      if (quantas(regras.validas(guardadas)) < quantas(guardadas)) await mudar(validas => validas)
    } catch (erro) { log.erro('não tirei as leituras vencidas:', erro && erro.message) }
  }
  tirarVencidas()

  async function guardado (chave) {
    try { return (await todas())[chave] || null } catch (erro) { log.erro('não li o que estava guardado:', erro && erro.message); return null }
  }
  const gravar = (chave, dados) => mudar(validas => ({ ...validas, [chave]: { ...dados, em: new Date().toISOString() } }))

  // Uma leitura por documento. ler(): lê de verdade; paraGuardar(valor): o que fica (null = não fica);
  // doGuardado(registro): o valor a partir do que ficou. A leitura que falha não é guardada.
  function obter (tipo, doc, { ler, paraGuardar, doGuardado, novo = false }) {
    const id = regras.idDoDocumento(doc)
    const chave = regras.chaveDe(tipo, id)
    if (!novo && memoria.has(chave)) return memoria.get(chave)
    const leitura = (async () => {
      const registro = novo ? null : await guardado(chave)
      if (registro) {
        log(tipo, id, 'já lido em', ExtensaoIFTO.ajudas.diaEHora(registro.em), '- uso o que ficou guardado')
        return doGuardado(registro)
      }
      const valor = await ler()
      log(tipo, id, 'lido agora')
      const fica = valor && paraGuardar(valor)
      if (fica) await gravar(chave, fica)
      else if (tipo === 'ateste' || tipo === 'folha') memoria.delete(chave) // sem assinatura pode mudar: lê de novo
      return valor
    })()
    memoria.set(chave, leitura)
    leitura.catch(() => memoria.delete(chave))
    return leitura
  }

  const ateste = doc => obter('ateste', doc, {
    ler: () => ExtensaoIFTO.seiPedidos.lerAtesteDoSei(doc),
    paraGuardar: itens => regras.atesteAssinado(itens) ? { itens } : null,
    doGuardado: registro => registro.itens
  })

  // ler(): a leitura do PDF como hoje ({ texto, itens, … }). Do guardado vem o resumo no lugar do texto.
  // Nota só em imagem não entra aqui: a chave e o site oficial já ficam guardados (sites/sei/nota-imagem.js).
  const nota = (doc, ler, { novo = false } = {}) => obter('nota', doc, {
    ler,
    novo,
    paraGuardar: leitura => !leitura.somenteImagem && String(leitura.texto || '').trim() ? { resumo: regras.resumirNota(leitura.texto, leitura.itens) } : null,
    doGuardado: registro => ({ texto: registro.resumo, itens: [], produtos: registro.resumo.produtos, chaveDaImagem: null })
  })

  // Os nomes de empresa que a conferência procura na nota: anota se estão nela; no resumo sem a resposta, lê de novo.
  async function comNomes (doc, leitura, nomes, ler) {
    let atual = leitura
    if (atual.texto && atual.texto.resumo) {
      if (!regras.nomesQueFaltam(atual.texto, nomes).length) return atual
      atual = await nota(doc, ler, { novo: true })
    }
    const chave = regras.chaveDe('nota', regras.idDoDocumento(doc))
    const registro = await guardado(chave)
    if (registro && !atual.texto.resumo) await gravar(chave, { resumo: { ...registro.resumo, nomes: regras.anotarNomes(registro.resumo.nomes, atual.texto, nomes) } })
    return atual
  }

  // ler(): notaEmpenho.lerNotaEmpenho do documento, ou null. O documento da árvore não é guardado.
  const empenho = (doc, ler) => obter('empenho', doc, {
    ler,
    paraGuardar: lido => ({ empenho: { ...lido, doc: undefined } }),
    doGuardado: registro => ({ ...registro.empenho })
  })

  // ler(): lerComprovanteSuap do documento, ou null (não é relatório: não fica guardado).
  const suap = (doc, ler) => obter('suap', doc, {
    ler,
    paraGuardar: lido => ({ suap: lido }),
    doGuardado: registro => registro.suap
  })

  // v0.65.0 (S1): o que cada linha de uma Folha levou. Só a assinada fica guardada.
  const folha = doc => obter('folha', doc, {
    ler: async () => {
      const { seiPedidos, folhaEncaminhamento } = ExtensaoIFTO
      const lida = folhaEncaminhamento.lerFolha((await seiPedidos.pedirAoSei((await seiPedidos.comEndereco(doc)).link)).html)
      if (!lida) throw new Error('não encontrei a tabela da Folha')
      return lida.linhas.map(({ idNota, nota, empresa }) => ({ idNota, nota, empresa }))
    },
    paraGuardar: linhas => doc.assinaturas && doc.assinaturas.length ? { linhas } : null,
    doGuardado: registro => registro.linhas
  })
  // As Folhas que vêm depois da primeira destas notas → { idDaFolha: linhas }; a que não abrir fica de fora (vale a posição).
  async function folhasDepoisDe (documentos, ids) {
    const posicoes = (ids || []).map(id => documentos.findIndex(doc => doc.id === id)).filter(posicao => posicao >= 0)
    if (!posicoes.length) return {}
    const lidas = {}
    for (const doc of documentos.slice(Math.min(...posicoes)).filter(ExtensaoIFTO.sicaf.ehFolha)) {
      try { lidas[doc.id] = await folha(doc) } catch (erro) { log.erro('não li a', doc.rotulo, '-', erro && erro.message) }
    }
    return lidas
  }

  const produtosDa = leitura => leitura.produtos || ExtensaoIFTO.instrumentoCobranca.produtosDaNota(leitura.itens)

  // "Ler novamente": o PDF de um documento externo pode ser trocado com o mesmo número SEI.
  async function esquecer (documentos) {
    const ids = new Set((documentos || []).map(regras.idDoDocumento))
    const fora = chave => ids.has(regras.idDaChave(chave))
    for (const chave of [...memoria.keys()].filter(fora)) memoria.delete(chave)
    for (const ouvinte of ouvintes) ouvinte(ids, documentos)
    await mudar(validas => Object.fromEntries(Object.entries(validas).filter(([chave]) => !fora(chave))))
    log('a pessoa pediu para ler novamente', ids.size, 'documento(s)')
  }
  const aoEsquecer = ouvinte => ouvintes.push(ouvinte)

  // O botão das janelas que usam o guardado. documentos: os do processo; depois(): a janela recomeça.
  function botaoLerNovamente (documentos, depois) {
    const botao = ExtensaoIFTO.ajudas.criarElemento('button', { type: 'button', className: 'pequeno ler-novamente', textContent: 'Ler novamente', title: 'Ler os documentos outra vez (quando um arquivo foi trocado)' })
    botao.addEventListener('click', async () => { botao.disabled = true; await esquecer(documentos); depois() })
    return botao
  }

  ExtensaoIFTO.leituras = { guardado, gravar, ateste, nota, comNomes, empenho, suap, folhasDepoisDe, produtosDa, esquecer, aoEsquecer, botaoLerNovamente }
})()
