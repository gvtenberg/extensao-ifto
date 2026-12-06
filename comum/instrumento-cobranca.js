// v0.40.0 (spec instrumento-cobranca, etapa 1): regras do Instrumento de Cobrança no Contratos.gov.br, sem página.
// v0.50.1 (spec dividir-instrumento-cobranca): fachada; as regras estão em ic-contratos.js, ic-nota.js e ic-preencher.js.
(function (raiz) {
  const pecas = ['icContratos', 'icNota', 'icPreencher'].map(nome => typeof module !== 'undefined' && module.exports ? require('./' + nome.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + '.js') : raiz.ExtensaoIFTO[nome])
  const tudo = {}
  for (const peca of pecas) {
    for (const nome of Object.keys(peca)) {
      if (nome in tudo) throw new Error('Instrumento de Cobrança: "' + nome + '" está em duas partes')
      tudo[nome] = peca[nome]
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = tudo
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { instrumentoCobranca: tudo })
})(globalThis)
