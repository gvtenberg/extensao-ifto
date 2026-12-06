// v0.39.0: impressão em paisagem nos outros sites (no sistema.gov.br entra pelo manifest.json). Só com a
// permissão opcional de todos os sites, dada pela pessoa nas configurações: sem ela, o navegador recusa e
// nada acontece.
const impressao = globalThis.ExtensaoIFTO.impressao
async function liberarImpressao (idDaAba) {
  try {
    await navegador.scripting.executeScript({ target: { tabId: idDaAba }, files: ['comum/registro.js', 'comum/ajudas.js', 'comum/configuracoes.js', 'comum/impressao.js', 'sites/impressao/paisagem.js'] })
  } catch (erro) {
    logFundo('impressão em paisagem não entrou na aba', idDaAba, '-', erro && erro.message)
    // Sem permissão, página do navegador ou aba fechada: nada a fazer.
  }
}
navegador.tabs.onUpdated.addListener(async (idDaAba, mudanca, aba) => {
  if (mudanca.status !== 'complete' || !aba.url || !impressao.ehPaginaDaWeb(aba.url)) return
  if (!(await navegador.permissions.contains({ origins: impressao.ORIGENS_TODOS }).catch(() => false))) return
  liberarImpressao(idDaAba)
})
