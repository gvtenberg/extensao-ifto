// v0.64.0 (spec dados-da-nota, etapa 3): o relatório de entrada do SUAP e o ateste de cada nota, pela árvore do processo
// e pelo que já foi lido dos documentos. Regras puras: quem lê é a tela. nota = { id (documento na árvore), numero, sei,
// cnpj, fornecedor, material (false = serviço) }.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const ajudas = nodejs ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const sicaf = nodejs ? require('./sicaf.js') : raiz.ExtensaoIFTO.sicaf

  const nomeDe = doc => ajudas.semAcento(doc.rotulo).toUpperCase()
  const ehExternoComPdf = doc => doc.temArquivo && !doc.feitoNoSei
  const ehRelatorio = nome => /^\s*RELATORIO\b/.test(nome)
  const OUTRO_RELATORIO = /\bSCDP\b|MEDICAO/
  // F6: documento externo "Relatório …" ou com "SUAP" no nome.
  const podeSer = doc => ehExternoComPdf(doc) && !OUTRO_RELATORIO.test(nomeDe(doc)) && (ehRelatorio(nomeDe(doc)) || /SUAP/.test(nomeDe(doc)))
  // F7: sem o número no nome, só estes são lidos de primeira.
  const falaDeEntrada = doc => /SUAP|ENTRADA|INVENTARIO/.test(nomeDe(doc))
  // "Relatório …" só vale pelo número quando também diz "entrada", "SUAP" ou "nota".
  const numeroNoNomeServe = (doc, nota) => sicaf.mesmoNumero(sicaf.numeroDoIc(doc.rotulo), nota.numero) && (!ehRelatorio(nomeDe(doc)) || /ENTRADA|SUAP|NOTA/.test(nomeDe(doc)))
  // S3: o relatório do SUAP nunca vai para nota de serviço.
  const recebe = nota => nota.material !== false

  const posicaoDe = (documentos, id) => (documentos || []).findIndex(doc => doc.id === id)
  // Da Folha anterior à nota até o fim do processo (S2), do mais perto da nota para o mais longe.
  function doIntervalo (documentos, nota, serve) {
    const posicao = posicaoDe(documentos, nota.id)
    const inicio = posicao < 0 ? 0 : sicaf.ultimaFolha(documentos.slice(0, posicao)) + 1
    return documentos.slice(inicio).map((doc, i) => ({ doc, distancia: posicao < 0 ? 0 : Math.abs(inicio + i - posicao), antes: inicio + i < posicao }))
      .filter(({ doc }) => serve(doc)).sort((a, b) => a.distancia - b.distancia || a.antes - b.antes).map(({ doc }) => doc) // empate: o de depois (a ordem usual)
  }

  // Os PDFs a ler primeiro: os que casam pelo nome e os que falam de entrada sem o número de nenhuma nota.
  function relatoriosALer (documentos, notas) {
    const quer = notas.filter(recebe)
    return (documentos || []).filter(doc => podeSer(doc) && (quer.some(nota => numeroNoNomeServe(doc, nota)) || (falaDeEntrada(doc) && !quer.some(nota => sicaf.mesmoNumero(sicaf.numeroDoIc(doc.rotulo), nota.numero)))))
  }

  // A nota do relatório: a do número e CNPJ escritos nele; sem nota assim, a do nome. leitura: null = lido e não é
  // relatório; undefined = não lido (vale o nome). Entre duas iguais, a mais perto na árvore.
  function donaDoRelatorio (documentos, doc, notas, leitura) {
    if (leitura === null) return null
    const maisPerto = candidatas => {
      const posicao = posicaoDe(documentos, doc.id)
      return candidatas.sort((a, b) => Math.abs(posicaoDe(documentos, a.id) - posicao) - Math.abs(posicaoDe(documentos, b.id) - posicao))[0] || null
    }
    const escrita = leitura ? maisPerto(notas.filter(nota => sicaf.mesmoNumero(leitura.numero, nota.numero) && (!leitura.cnpj || !nota.cnpj || leitura.cnpj === nota.cnpj))) : null
    return escrita || maisPerto(notas.filter(nota => numeroNoNomeServe(doc, nota)))
  }

  const ehInventario = (doc, leitura) => leitura ? leitura.paginas === 'inventario' : /INVENTARIO/.test(nomeDe(doc))
  // F15: entrada e inventário: a coluna leva o inventário; dois do mesmo tipo: o mais novo (a pessoa pode trocar, S5).
  function escolherDoisOuUm (documentos, doNota, lidos) {
    const emOrdem = [...doNota].sort((a, b) => posicaoDe(documentos, a.id) - posicaoDe(documentos, b.id))
    const inventarios = emOrdem.filter(doc => ehInventario(doc, lidos[doc.id]))
    const ambas = emOrdem.filter(doc => !inventarios.includes(doc) && lidos[doc.id] && lidos[doc.id].paginas === 'ambas')
    const entradas = emOrdem.filter(doc => !inventarios.includes(doc) && !ambas.includes(doc))
    const coluna = inventarios[inventarios.length - 1] || ambas[ambas.length - 1] || entradas[entradas.length - 1] || null
    const dosNumeros = ambas[ambas.length - 1] || entradas[entradas.length - 1] || coluna
    return {
      coluna,
      documentos: emOrdem,
      leitura: (dosNumeros && lidos[dosNumeros.id]) || null,
      doisDoMesmoTipo: inventarios.length + ambas.length > 1 || entradas.length + ambas.length > 1
    }
  }

  // lidos: { idDoDocumento: lerComprovanteSuap() ou null }. Devolve { porNota: { idDaNota: … }, aLer: [docs ainda a ler] }.
  function relatoriosDasNotas (documentos, notas, lidos = {}) {
    const quer = notas.filter(recebe)
    const candidatos = (documentos || []).filter(doc => ehExternoComPdf(doc) && !OUTRO_RELATORIO.test(nomeDe(doc)) && (podeSer(doc) || lidos[doc.id]))
    const daNota = new Map(notas.map(nota => [nota.id, []]))
    for (const doc of candidatos) {
      const dona = donaDoRelatorio(documentos, doc, quer, lidos[doc.id])
      if (dona) daNota.get(dona.id).push(doc)
    }
    const porNota = Object.fromEntries(notas.map(nota => [nota.id, escolherDoisOuUm(documentos, daNota.get(nota.id), lidos)]))
    // F7: quem ficou sem relatório: os outros "Relatório …" desde a Folha anterior são lidos.
    const semRelatorio = quer.filter(nota => !porNota[nota.id].coluna)
    const aLer = ajudas.semRepetir(semRelatorio.flatMap(nota => doIntervalo(documentos, nota, doc => podeSer(doc) && ehRelatorio(nomeDe(doc)) && !(doc.id in lidos) && !quer.some(outra => numeroNoNomeServe(doc, outra)))), doc => doc.id)
    return { porNota, aLer }
  }

  // ---------- Ateste (S2) ----------
  const atestesDoIntervalo = (documentos, nota) => doIntervalo(documentos, nota, doc => sicaf.tipoNaArvore(doc.rotulo) === 'ateste')
  const diaEmOrdem = data => String(data || '').split('/').reverse().join('')

  // itensPorDoc: { idDoAteste: lerAteste() }. Devolve { doc, item, dois, semAssinatura } ou null.
  function atesteDaNota (documentos, nota, itensPorDoc) {
    const citada = (itens, numeros) => sicaf.itemDoAteste(itens, { sei: nota.sei, numeros, fornecedor: nota.fornecedor })
    const peloSeiDaNota = item => Boolean(citada([item], []))
    // O mesmo número de outra empresa não é o desta nota.
    const daEmpresa = item => !item.empresa || !nota.fornecedor || sicaf.nomesParecidos(item.empresa, nota.fornecedor) || Boolean(item.cnpj && item.cnpj === nota.cnpj)
    const achados = atestesDoIntervalo(documentos, nota).map(doc => ({ doc, item: citada(itensPorDoc[doc.id], [nota.numero].filter(Boolean)) }))
      .filter(({ item }) => item && (peloSeiDaNota(item) || daEmpresa(item)))
    if (!achados.length) return null
    const peloSei = achados.filter(({ item }) => peloSeiDaNota(item))
    const candidatos = peloSei.length ? peloSei : achados
    const assinados = candidatos.filter(({ item }) => item.data)
    // O mais novo: pela assinatura; no mesmo dia, o que vem depois na árvore.
    const maisNovo = [...(assinados.length ? assinados : candidatos)].sort((a, b) => diaEmOrdem(b.item.data).localeCompare(diaEmOrdem(a.item.data)) || posicaoDe(documentos, b.doc.id) - posicaoDe(documentos, a.doc.id))[0]
    return { ...maisNovo, dois: candidatos.length > 1, semAssinatura: !maisNovo.item.data }
  }

  const api = { relatoriosALer, relatoriosDasNotas, atestesDoIntervalo, atesteDaNota }
  if (nodejs) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { notaDocumentos: api })
})(globalThis)
