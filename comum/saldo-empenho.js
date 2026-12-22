// v0.57.0 (spec consulta-direta-saldo-empenho): regras puras da consulta direta do saldo de um empenho no
// Contratos.gov.br: endereço, leitura estrita da resposta e ordem da lista. A página (jQuery do site) fica em
// sites/contratos/ic-pagina.js. Só aqui aparece o nome da rota do saldo (testes/padroes.test.js).
(function (raiz) {
  const comoModulo = typeof module !== 'undefined' && module.exports
  const { centavos } = comoModulo ? require('./ic-contratos.js') : raiz.ExtensaoIFTO.icContratos
  const { empenhosDoAno } = comoModulo ? require('./ic-preencher.js') : raiz.ExtensaoIFTO.icPreencher
  const { semRepetir } = comoModulo ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  // Só com o id que veio da lista do próprio site: id digitado ou inventado também responde "0,00".
  const enderecoDoSaldo = id => /^\d+$/.test(String(id == null ? '' : id)) ? `/consultasaldocontabilempenho/${id}/0` : null

  // Resposta inteira (sem espaços nas pontas) no formato do site; qualquer outra coisa (vazio, HTML, negativo,
  // erro) é "não li", nunca zero. Sozinha, centavos() aceitaria um valor dentro de HTML e perderia o sinal de menos.
  const FORMATO_DO_SALDO = /^\d{1,3}(\.\d{3})*,\d{2}$/
  function lerSaldo (resposta) {
    if (typeof resposta !== 'string') return null
    const texto = resposta.trim()
    return FORMATO_DO_SALDO.test(texto) ? centavos(texto) : null
  }

  // Sem repetidos (pelo id) e só os do campus dos anos pedidos.
  function doCampusDosAnos (itens, anos) {
    const comId = (itens || []).filter(item => item && item.id != null)
    return semRepetir(comId, item => String(item.id)).filter(item => anos.some(ano => empenhosDoAno([item.descricao], ano).length > 0))
  }

  // "2026NE13" → [2026, 13]: ano e número comparados como números.
  const anoENumeroDoEmpenho = numero => { const achado = /^(\d{4})NE(\d+)$/.exec(String(numero || '')); return achado ? [Number(achado[1]), Number(achado[2])] : [9999, 0] }
  const maisAntigoPrimeiro = (a, b) => { const [anoA, numA] = anoENumeroDoEmpenho(a.numero); const [anoB, numB] = anoENumeroDoEmpenho(b.numero); return anoA - anoB || numA - numB }
  // Ordem da lista da janela: com saldo (mais antigo primeiro), depois "saldo não lido", depois 0,00.
  // itens: { numero: "2026NE13", saldo: centavos | null }.
  function ordenarEmpenhos (itens) {
    const grupo = item => item.saldo == null ? 1 : item.saldo === 0 ? 2 : 0
    return [...(itens || [])].sort((a, b) => grupo(a) - grupo(b) || maisAntigoPrimeiro(a, b))
  }

  const api = { enderecoDoSaldo, lerSaldo, doCampusDosAnos, ordenarEmpenhos }
  if (comoModulo) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { saldoEmpenho: api })
})(globalThis)
