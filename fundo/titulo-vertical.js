// v0.45.0 (spec titulo-vertical-compras): botão "Título vertical" no editor de documentos do Compras.gov.br.
// Entra na página (no mundo dela, onde vive o editor) a cada página que termina de abrir e logo depois que a
// pessoa dá a permissão do Compras (abas já abertas). Ligado por padrão; sem a permissão o navegador recusa.
const tituloVertical = globalThis.ExtensaoIFTO.tituloVertical
async function porTituloVertical (idDaAba) {
  try {
    if (!(await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()).tituloVertical) return
    if (!(await navegador.permissions.contains({ origins: tituloVertical.ORIGENS_EDITOR }))) return
    await navegador.scripting.executeScript({ target: { tabId: idDaAba }, world: 'MAIN', files: ['comum/janela-movel.js', 'comum/quadro.js', 'comum/titulo-vertical.js', 'sites/compras/titulo-vertical.js'] })
    console.log('Extensão IFTO: título vertical: preparado na aba', idDaAba)
  } catch (erro) {
    console.warn('Extensão IFTO: título vertical: não consegui preparar a aba', idDaAba, '-', erro.message)
  }
}
navegador.tabs.onUpdated.addListener((idDaAba, mudanca, aba) => {
  if (mudanca.status === 'complete' && aba.url && tituloVertical.ehEditorDoCompras(aba.url)) porTituloVertical(idDaAba)
})
if (navegador.permissions && navegador.permissions.onAdded) {
  navegador.permissions.onAdded.addListener(async () => {
    try {
      for (const aba of await navegador.tabs.query({ url: tituloVertical.ORIGENS_EDITOR })) if (aba.url && tituloVertical.ehEditorDoCompras(aba.url)) porTituloVertical(aba.id)
    } catch (erro) {
      console.warn('Extensão IFTO: título vertical: não consegui preparar as abas abertas:', erro.message)
    }
  })
}
