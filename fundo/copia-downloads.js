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
  return (await gravarEmDownloads(base64, nomeDoArquivo, { conflito })).ok
}
// v0.66.3: a pasta onde o navegador gravou de verdade (ele pode não usar "Downloads"); '' se não der para saber.
async function pastaGravada (id) {
  try {
    const [item] = await navegador.downloads.search({ id })
    return String((item && item.filename) || '').replace(/[\\/][^\\/]*$/, '')
  } catch (erro) {
    return ''
  }
}
// Chrome: endereço "data" grande pode ser recusado. Acima disto, o "blob" é feito na página escondida.
const MAIOR_EM_DATA = 1500000
// Espera o navegador terminar: '' se gravou; senão o motivo que ele deu.
async function fimDoDownload (id) {
  for (let i = 0; i < 600; i++) {
    const [item] = await navegador.downloads.search({ id })
    if (!item) return ''
    if (item.state === 'complete') return ''
    if (item.state === 'interrupted') return item.error || 'download interrompido'
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  return 'o navegador não terminou o download'
}
// v0.61.0: o mesmo, com o tipo do arquivo, o motivo da falha e, com esperar, só responde depois de gravado.
async function gravarEmDownloads (base64, nomeDoArquivo, { conflito = 'uniquify', tipo = 'application/pdf', esperar = false } = {}) {
  // D15 (v0.55.1): o CPF que vai no nome do arquivo não aparece inteiro nas mensagens.
  const nomeNoConsole = String(nomeDoArquivo).replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, cpf => globalThis.ExtensaoIFTO.habilitacao.cpfParaConsole(cpf))
  try {
    // Firefox (página de fundo): endereço "blob"; Chrome (service worker): endereço "data" ou, grande, "blob" da
    // página escondida.
    let id = null
    const gravar = async url => {
      id = await navegador.downloads.download({ url, filename: nomeDoArquivo, saveAs: false, conflictAction: conflito })
      const motivo = esperar || url.startsWith('blob:chrome') ? await fimDoDownload(id) : ''
      if (motivo) throw new Error(motivo)
    }
    if (typeof URL.createObjectURL === 'function') {
      const url = URL.createObjectURL(new Blob([regras.deBase64(base64)], { type: tipo }))
      // v0.55.1: solta o endereço "blob" depois que o navegador já leu o arquivo (v0.66.1: também quando a gravação falha).
      try { await gravar(url) } finally { setTimeout(() => URL.revokeObjectURL(url), 60000) }
    } else if (base64.length > MAIOR_EM_DATA) {
      await comEnderecoNaPaginaEscondida(base64, tipo, gravar)
    } else await gravar(`data:${tipo};base64,${base64}`)
    logDownloads('arquivo salvo em Downloads:', nomeNoConsole)
    return { ok: true, id }
  } catch (erro) {
    logDownloads.erro('não consegui salvar', nomeNoConsole, 'em Downloads:', erro && erro.message)
    return { ok: false, motivo: (erro && erro.message) || 'o navegador não deu o motivo' }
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
