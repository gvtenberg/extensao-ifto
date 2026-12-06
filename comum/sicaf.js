// v0.10.0: SICAF automático (spec sicaf-automatico): regras sem depender da página (testáveis no computador).
// v0.51.0 (spec dividir-sicaf-comum): fachada; as regras estão em sicaf-cnpj.js, sicaf-ateste.js, sicaf-arvore.js, sicaf-inclusao.js e sicaf-selecao.js.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const pecas = nodejs
    ? ['cnpj', 'ateste', 'arvore', 'inclusao', 'selecao'].map(nome => require('./sicaf-' + nome + '.js'))
    : ['Cnpj', 'Ateste', 'Arvore', 'Inclusao', 'Selecao'].map(nome => raiz.ExtensaoIFTO['regrasSicaf' + nome])
  const tudo = {}
  for (const peca of pecas) {
    for (const nome of Object.keys(peca)) {
      if (nome in tudo) throw new Error('SICAF: "' + nome + '" está em duas partes')
      tudo[nome] = peca[nome]
    }
  }
  if (nodejs) module.exports = tudo
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { sicaf: tudo })
})(globalThis)
