// v0.38.0 (saiu de fundo.js): cópia dos PDFs na pasta Downloads, só com a opção ligada nas configurações.
// v0.18.2: cópia em Downloads só com a opção ligada nas configurações (uma para cada documento).
const logDownloads = globalThis.ExtensaoIFTO.registro.criar('cópia em Downloads') // v0.49.0 (spec mensagens-console, etapa 2)
async function salvarSeConfigurado (opcao, base64, nomeDoArquivo) {
  const configuracoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!configuracoes[opcao]) { logDownloads('cópia desligada nas configurações (' + opcao + ')'); return false }
  return salvarEmDownloads(base64, nomeDoArquivo)
}
async function salvarEmDownloads (base64, nomeDoArquivo) {
  try {
    // Firefox (página de fundo): endereço "blob"; Chrome (service worker): endereço "data".
    const url = typeof URL.createObjectURL === 'function'
      ? URL.createObjectURL(new Blob([regras.deBase64(base64)], { type: 'application/pdf' }))
      : 'data:application/pdf;base64,' + base64
    await navegador.downloads.download({ url, filename: nomeDoArquivo, saveAs: false, conflictAction: 'uniquify' })
    logDownloads('PDF salvo em Downloads:', nomeDoArquivo)
    return true
  } catch (erro) {
    logDownloads.erro('não consegui salvar', nomeDoArquivo, 'em Downloads:', erro && erro.message)
    return false
    // Sem salvar em Downloads, o PDF ainda vai para o SEI.
  }
}
