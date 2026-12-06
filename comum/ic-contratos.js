// v0.50.0 (spec dividir-instrumento-cobranca, etapa 1): ajudas de texto e valor que as outras partes do Instrumento de Cobrança usam.
// A etapa 3 traz para cá as regras de processo e contrato.
(function (raiz) {
  const { semAcento, soDigitos } = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  // "PRESTAÇÃO DE SERVIÇOS" e "Prestação de serviços" são o mesmo tipo; aceita o começo ("Pequenos credores").
  const simples = texto => semAcento(texto).toUpperCase().replace(/\s+/g, ' ').trim()
  const semZeros = texto => soDigitos(texto).replace(/^0+(?=\d)/, '')
  // "R$ 42.705,02" → 4270502 (centavos); sem valor: null.
  function centavos (texto) {
    const achado = /(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/.exec(String(texto || ''))
    return achado ? Number(achado[1].replace(/\./g, '') + achado[2]) : null
  }

  const api = { simples, semZeros, centavos }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icContratos: api })
})(globalThis)
