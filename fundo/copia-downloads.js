// v0.38.0 (saiu de fundo.js): cópia dos PDFs na pasta Downloads, só com a opção ligada nas configurações.
// v0.18.2: cópia em Downloads só com a opção ligada nas configurações (uma para cada documento).
const logDownloads = globalThis.ExtensaoIFTO.registro.criar('cópia em Downloads') // v0.49.0 (spec mensagens-console, etapa 2)
async function salvarSeConfigurado (opcao, base64, nomeDoArquivo) {
  const configuracoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  if (!configuracoes[opcao]) { logDownloads('cópia desligada nas configurações (' + opcao + ')'); return false }
  return salvarEmDownloads(base64, nomeDoArquivo)
}
// v0.55.0 (spec consulta-habilitacao-licitacao, D6, D8): nomeDoArquivo pode levar pastas ("Habilitação/…/arquivo.pdf");
// conflito = 'uniquify' (os dois ficam) ou 'overwrite' (substitui).
async function salvarEmDownloads (base64, nomeDoArquivo, conflito = 'uniquify') {
  // D15 (v0.55.1): o CPF que vai no nome do arquivo não aparece inteiro nas mensagens.
  const nomeNoConsole = String(nomeDoArquivo).replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, cpf => globalThis.ExtensaoIFTO.habilitacao.cpfParaConsole(cpf))
  try {
    // Firefox (página de fundo): endereço "blob"; Chrome (service worker): endereço "data".
    const url = typeof URL.createObjectURL === 'function'
      ? URL.createObjectURL(new Blob([regras.deBase64(base64)], { type: 'application/pdf' }))
      : 'data:application/pdf;base64,' + base64
    await navegador.downloads.download({ url, filename: nomeDoArquivo, saveAs: false, conflictAction: conflito })
    logDownloads('PDF salvo em Downloads:', nomeNoConsole)
    // v0.55.1: solta o endereço "blob" depois que o navegador já leu o arquivo.
    if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 60000)
    return true
  } catch (erro) {
    logDownloads.erro('não consegui salvar', nomeNoConsole, 'em Downloads:', erro && erro.message)
    return false
    // Sem salvar em Downloads, o PDF ainda vai para o SEI.
  }
}

// v0.55.0 (D8): caminhos completos dos arquivos já baixados que ainda existem na pasta da empresa (lista de downloads do
// navegador; o que a extensão não salvou não aparece nem se sabe de quem é).
async function arquivosJaSalvos (pasta) {
  try {
    const itens = await navegador.downloads.search({ filenameRegex: globalThis.ExtensaoIFTO.habilitacao.regexDaPasta(pasta), exists: true })
    return itens.filter(item => item.exists !== false).map(item => item.filename)
  } catch (erro) {
    logDownloads.erro('não consegui olhar a lista de downloads:', erro && erro.message)
    return []
  }
}
