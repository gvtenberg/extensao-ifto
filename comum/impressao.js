// v0.39.0: impressão em paisagem. Alguns sites travam o papel no estilo de impressão (ex.: Contratos.gov.br,
// "@page{size:a3}"); com o tamanho travado, o Firefox e o Chrome escondem a escolha Retrato/Paisagem.
// "size: auto" devolve a escolha (orientação e tamanho do papel) à tela de impressão do navegador.
(function (raiz) {
  const ESTILO_LIBERAR = '@page { size: auto !important; }'
  // Site onde funciona sozinho (manifest.json); nos outros, só com a permissão opcional dada pela pessoa.
  // v0.39.0 (01/12/2026, usuário): todo o sistema.gov.br (contratos, atas e compras).
  const ORIGENS_SISTEMA_GOV = Object.freeze(['*://*.sistema.gov.br/*'])
  const ORIGENS_TODOS = Object.freeze(['*://*/*'])
  function ehPaginaDaWeb (endereco) {
    try { return ['http:', 'https:'].includes(new URL(endereco).protocol) } catch (erro) { return false }
  }
  // v0.39.0 (revisão): com "todos os sites" dado, permissions.contains diz sim para qualquer site. Compras IFTO
  // e Gov.br continuam pedindo a permissão própria: conta o que o navegador lista com o endereço do site, ou a
  // anotação feita no clique do botão do site (o navegador não lista um site já coberto por "todos os sites").
  const CHAVE_PROPRIAS = 'permissoesProprias'
  function acessoProprio (concedidas, pedidas, anotado) {
    return Boolean(anotado) || pedidas.every(origem => (concedidas || []).includes(origem))
  }
  async function temAcessoProprio (navegador, pedidas, nome) {
    try {
      const lido = await navegador.storage.local.get(CHAVE_PROPRIAS)
      const anotado = (lido[CHAVE_PROPRIAS] || {})[nome] && await navegador.permissions.contains({ origins: pedidas })
      return acessoProprio((await navegador.permissions.getAll()).origins, pedidas, anotado)
    } catch (erro) { return false }
  }
  async function anotarAcessoProprio (navegador, nome, sim) {
    const lido = await navegador.storage.local.get(CHAVE_PROPRIAS)
    await navegador.storage.local.set({ [CHAVE_PROPRIAS]: { ...(lido[CHAVE_PROPRIAS] || {}), [nome]: Boolean(sim) } })
  }
  const api = { ESTILO_LIBERAR, ORIGENS_SISTEMA_GOV, ORIGENS_TODOS, ehPaginaDaWeb, acessoProprio, temAcessoProprio, anotarAcessoProprio }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { impressao: api })
})(globalThis)
