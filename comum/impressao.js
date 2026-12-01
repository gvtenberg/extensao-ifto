// v0.39.0: impressão em paisagem. Alguns sites travam o papel no estilo de impressão (ex.: Contratos.gov.br,
// "@page{size:a3}"); com o tamanho travado, o Firefox e o Chrome escondem a escolha Retrato/Paisagem.
// "size: auto" devolve a escolha (orientação e tamanho do papel) à tela de impressão do navegador.
(function (raiz) {
  const ESTILO_LIBERAR = '@page { size: auto !important; }'
  // Site onde funciona sozinho (manifest.json); nos outros, só com a permissão opcional dada pela pessoa.
  const ORIGENS_CONTRATOS = Object.freeze(['*://contratos.sistema.gov.br/*'])
  const ORIGENS_TODOS = Object.freeze(['*://*/*'])
  function ehPaginaDaWeb (endereco) {
    try { return ['http:', 'https:'].includes(new URL(endereco).protocol) } catch (erro) { return false }
  }
  const api = { ESTILO_LIBERAR, ORIGENS_CONTRATOS, ORIGENS_TODOS, ehPaginaDaWeb }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { impressao: api })
})(globalThis)
