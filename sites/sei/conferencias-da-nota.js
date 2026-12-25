// v0.64.0 (spec dados-da-nota, etapa 10): para as janelas das notas, do CNPJ e do Instrumento de Cobrança, lê o que
// as conferências novas precisam (comprovantes do SUAP, atestes, anulações e saldos) e devolve os avisos de cada nota.
// As regras são puras (comum/conferencia-nota.js e comum/nota-documentos.js).
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const navegador = globalThis.browser || globalThis.chrome
  const log = ExtensaoIFTO.registro.criar('conferências da nota')

  // Cada documento em separado: o que não abrir não derruba os outros avisos.
  async function lerCada (documentos, ler) {
    const lidos = {}
    await Promise.all(documentos.map(async doc => {
      try { lidos[doc.id] = await ler(doc) } catch (erro) { log.erro('não li', doc.rotulo, '-', erro && erro.message) }
    }))
    return lidos
  }

  // O comprovante do SUAP de um documento; null = o documento não é um. Erro = não deu para ler.
  const lerSuap = doc => ExtensaoIFTO.leituras.suap(doc, async () => {
    const { texto } = await ExtensaoIFTO.seiPedidos.leituraDoDocumento(doc)
    // v0.65.0: só em imagem não é "não é relatório": a leitura falha (não é guardada) e vale o nome no SEI.
    if (ExtensaoIFTO.sicaf.notaSemTexto(texto)) throw new Error('o comprovante é só imagem')
    return ExtensaoIFTO.comprovanteSuap.lerComprovanteSuap(texto)
  })

  async function relatoriosDoSuap (documentos, notas) {
    const { notaDocumentos } = ExtensaoIFTO
    const ler = lerSuap
    let lidos = await lerCada(notaDocumentos.relatoriosALer(documentos, notas), ler)
    let achado = notaDocumentos.relatoriosDasNotas(documentos, notas, lidos)
    if (achado.aLer.length) {
      lidos = { ...lidos, ...await lerCada(achado.aLer, ler) }
      achado = notaDocumentos.relatoriosDasNotas(documentos, notas, lidos)
    }
    // v0.65.0 (F7, S5): o comprovante que a pessoa escolheu ou digitou vale.
    for (const nota of notas.filter(nota => nota.suapEscolhido)) {
      const doc = nota.suapEscolhido
      const lido = await lerCada([doc], ler)
      achado.porNota[nota.id] = { ...achado.porNota[nota.id], coluna: doc, leitura: lido[doc.id] || null, doisDoMesmoTipo: false }
    }
    return achado.porNota
  }

  // Os empenhos da nota: o escolhido e, quando o ateste cita mais de um, os outros que foram lidos (S6, S13).
  function empenhosDa (nota) {
    const dados = nota.empenhoDados
    if (!dados || !dados.escolhido) return []
    const citados = ExtensaoIFTO.conferenciaNota.empenhosDaNotaNoAteste(nota.ateste, nota)
    const outros = citados.length > 1 ? (dados.achados || []).map(item => item.empenho).filter(empenho => citados.includes(empenho.numero) && empenho.numero !== dados.escolhido.numero) : []
    return [dados.escolhido, ...outros]
  }

  // A nota como as regras puras pedem. O que veio do site oficial vale mais que o PDF (D4).
  function paraConferir (nota) {
    const lida = nota.lida || {}
    const portal = nota.portal || {}
    const empenhos = empenhosDa(nota)
    return {
      id: nota.id,
      numero: nota.numeroIc || nota.numero || '?',
      sei: nota.sei,
      numeroImpresso: portal.numero || (lida.daChave ? '' : lida.numero || ''),
      cnpj: nota.cnpjEscolhido || nota.cnpj || '',
      fornecedor: nota.fornecedor || '',
      emissao: portal.emissao || lida.emissao || '',
      valor: portal.valor || lida.valor || '',
      produtos: nota.produtos || [],
      suapEscolhido: nota.suapEscolhido,
      encargos: lida.encargos,
      operacao: lida.operacao,
      chave: (nota.chaveDaImagem && nota.chaveDaImagem.chave) || lida.chave || lida.chaveNfse || '',
      material: ExtensaoIFTO.conferenciaNota.ehDeMaterial(empenhos, nota.ateste),
      ateste: nota.ateste,
      empenhosLidos: empenhos,
      empenhos: empenhos.map(empenho => empenho.numero)
    }
  }

  // notas: as conferidas da janela ({ id, ateste, lida, empenhoDados, cnpj, ic?, suapEscolhido? }). Devolve
  // { idDaNota: [avisos] }. saida (janela da Folha, v0.65.0): recebe porNota ({ material, permanente,
  // consumoImediato, relatorio }) e somaDas(ids): os avisos de soma acima do empenho só com essas notas (D11).
  async function conferir (notas, documentos, saida = {}) {
    const { conferenciaNota, notaDocumentos, sicaf, leituras, notaEmpenho, ajudas, ordensPendentesRegras } = ExtensaoIFTO
    const { lerEmpenho } = ExtensaoIFTO.notasDoProcesso
    const todas = notas.map(paraConferir)
    const { tipoProcesso = '' } = ExtensaoIFTO.seiPedidos.arvoreAberta() || {} // S13: dois empenhos só em contrato
    const porSuap = await relatoriosDoSuap(documentos, todas)
    const docsDoAteste = ajudas.semRepetir(todas.flatMap(nota => notaDocumentos.atestesDoIntervalo(documentos, nota)), doc => doc.id)
    const atestes = await lerCada(docsDoAteste, leituras.ateste)
    const comOrdem = ordensPendentesRegras.comOrdemNaArvore(documentos, notas.map(nota => ({ id: nota.id, nome: nota.rotulo || '', empresa: nota.fornecedor || '' })))
    const folhas = await leituras.folhasDepoisDe(documentos, todas.map(nota => nota.id))
    const porNota = {}
    for (const [posicao, nota] of todas.entries()) {
      const doAteste = notaDocumentos.atesteDaNota(documentos, nota, atestes)
      if (doAteste) nota.atesteSei = sicaf.numeroSei(doAteste.doc.rotulo)
      const relatorio = porSuap[nota.id]
      if (relatorio.coluna) nota.suapDoc = relatorio.coluna.id
      const anulacaoSemLer = []
      for (const numero of nota.empenhos) {
        const anulacoes = notaEmpenho.documentosDoEmpenho(documentos, numero).filter(doc => /\(\s*-\s*\)/.test(doc.rotulo))
        const lidas = await lerCada(anulacoes, lerEmpenho)
        if (conferenciaNota.anulacaoNaoLida(documentos, numero, Object.keys(lidas).filter(id => lidas[id]))) anulacaoSemLer.push(numero)
      }
      const ic = notas[posicao].ic
      const daNota = nota.material
        ? conferenciaNota.conferirMaterial(nota, { ateste: nota.ateste, empenhos: nota.empenhosLidos, tipoProcesso, suap: relatorio.leitura || (relatorio.coluna ? { semLeitura: true } : null), doisSuap: relatorio.doisDoMesmoTipo })
        : []
      porNota[nota.id] = [...daNota, ...conferenciaNota.conferirGerais(nota, {
        ateste: nota.ateste,
        atesteSei: nota.atesteSei || '',
        doisAtestes: Boolean(doAteste && doAteste.dois),
        empenhos: nota.empenhosLidos,
        ic: ic ? { numero: ic.numero, valor: String(ic.valor || '').replace(/^\s*R\$\s*/, '') } : null,
        folha: sicaf.folhaQueLevouANota(documentos, nota.id, undefined, folhas),
        temOrdem: comOrdem.some(item => item.id === nota.id),
        anulacaoSemLer
      })]
    }
    const { saldosDosEmpenhos = {} } = await navegador.storage.local.get('saldosDosEmpenhos')
    const saldos = Object.fromEntries(Object.entries(saldosDosEmpenhos).map(([numero, saldo]) => [numero, { centavos: saldo.centavos, quando: ajudas.diaEHora(saldo.quando) }]))
    const empenhosLidos = ajudas.semRepetir(todas.flatMap(nota => nota.empenhosLidos), empenho => empenho.numero)
    const lote = conferenciaNota.conferirLote(todas, { empenhos: empenhosLidos, saldos })
    saida.porNota = Object.fromEntries(todas.map(nota => [nota.id, { ...conferenciaNota.classificar(nota.empenhosLidos, nota.ateste, nota.numero), relatorio: porSuap[nota.id] }]))
    saida.somaDas = ids => {
      const soma = conferenciaNota.conferirLote(todas.filter(nota => ids.has(nota.id)), { empenhos: empenhosLidos, saldos })
      return Object.fromEntries(Object.entries(soma).map(([id, avisos]) => [id, avisos.filter(aviso => / acima d(o|o saldo) /.test(aviso.texto))]))
    }
    return Object.fromEntries(todas.map(nota => [nota.id, conferenciaNota.juntar(porNota[nota.id], lote[nota.id])]))
  }

  ExtensaoIFTO.conferenciasDaNota = { conferir, lerSuap, relatoriosDoSuap }
})()
