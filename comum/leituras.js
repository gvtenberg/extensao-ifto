// v0.64.0 (spec dados-da-nota, D1 a D3): o que foi lido de cada documento fica guardado, só os dados (nunca o PDF, o texto
// inteiro ou o texto do OCR), pelo número do documento no SEI. Regras puras; quem grava é sites/sei/leituras.js.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const ajudas = nodejs ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const sicaf = nodejs ? require('./sicaf.js') : raiz.ExtensaoIFTO.sicaf
  const modIcNota = () => nodejs ? require('./ic-nota.js') : raiz.ExtensaoIFTO.icNota
  const produtos = () => nodejs ? require('./ic-preencher.js') : raiz.ExtensaoIFTO.instrumentoCobranca

  const CHAVE = 'leituras'
  const DIA = 24 * 60 * 60 * 1000
  // D2: 7 dias; a conferência no site oficial (nota cancelada ou não) vale só 24 horas.
  const validadeDe = tipo => tipo === 'portal' ? DIA : 7 * DIA

  const idDoDocumento = doc => String((doc && (sicaf.numeroSei(doc.rotulo) || doc.sei || doc.id)) || '')
  const chaveDe = (tipo, id) => `${tipo}:${id}`
  const tipoDaChave = chave => String(chave).split(':')[0]
  const idDaChave = chave => chave.slice(chave.indexOf(':') + 1)

  function validas (todas, agora = new Date()) {
    return Object.assign({}, ...Object.entries(todas || {}).map(([chave, registro]) => ajudas.recentes({ [chave]: registro }, agora, validadeDe(tipoDaChave(chave)))))
  }
  // Depois da Folha: saem a nota, o site oficial e o relatório dela; o ateste e o empenho servem a outras notas e ficam 7 dias.
  function semAsNotas (todas, numeros) {
    const fora = new Set((numeros || []).map(String))
    return Object.fromEntries(Object.entries(todas || {}).filter(([chave]) => ['ateste', 'empenho'].includes(tipoDaChave(chave)) || !fora.has(idDaChave(chave))))
  }
  // D3: ateste sem assinatura ainda pode mudar: não é guardado.
  const atesteAssinado = itens => Boolean(itens && itens.length && itens.every(item => item.data))

  // O que as conferências precisam de uma nota com texto (o texto não é guardado). nomes: { nome: está na nota? }.
  function resumirNota (texto, itens = null, nomes = []) {
    return {
      resumo: true,
      semTexto: false,
      cnpjs: sicaf.todosOsCnpjs(texto),
      numeros: [...sicaf.numerosDoTexto(texto)],
      valores: [...sicaf.valoresDoTexto(texto)],
      valorTotal: sicaf.valorTotalDoTexto(texto),
      empenhos: sicaf.empenhosDoTexto(texto),
      nota: modIcNota().lerNotaParaIc(texto, itens),
      optante: modIcNota().optanteDaNota(texto),
      produtos: produtos().produtosDaNota(itens),
      nomes: anotarNomes({}, texto, nomes)
    }
  }
  function anotarNomes (anteriores, texto, nomes) {
    return Object.assign({}, anteriores, ...(nomes || []).filter(Boolean).map(nome => ({ [nome]: sicaf.nomeNoTexto(nome, texto) })))
  }
  // Os nomes que o resumo ainda não conferiu (a nota tem de ser lida de novo para saber).
  const nomesQueFaltam = (resumo, nomes) => (nomes || []).filter(nome => nome && !(nome in resumo.nomes))

  const api = { CHAVE, idDoDocumento, chaveDe, idDaChave, validas, semAsNotas, atesteAssinado, resumirNota, anotarNomes, nomesQueFaltam }
  if (nodejs) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { leiturasRegras: api })
})(globalThis)
