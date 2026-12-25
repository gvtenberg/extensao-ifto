// v0.54.5 (spec nota-imagem, etapa 5, D12): roda dentro da página escondida do Chrome (fundo/ocr-offscreen.html). Recebe a imagem
// da página da nota (PNG em base64) do service worker, lê com o OCR e devolve { texto, confiavel } ou { erro }.
const log = globalThis.ExtensaoIFTO.registro.criar('OCR da nota (página escondida)')
chrome.runtime.onMessage.addListener((recado, remetente, responder) => {
  // v0.61.0: o service worker não cria endereço "blob"; esta página cria.
  if (recado && recado.tipo === 'blobOffscreen') {
    responder({ url: URL.createObjectURL(new Blob([globalThis.ExtensaoIFTO.ajudas.deBase64(recado.base64)], { type: recado.tipoDoArquivo })) })
    return
  }
  if (!recado || recado.tipo !== 'ocrOffscreen') return
  log('imagem recebida:', Math.round(recado.base64.length / 1024), 'KB')
  ;(async () => {
    const figura = new Image()
    await new Promise((resolve, reject) => { figura.onload = resolve; figura.onerror = () => reject(new Error('imagem inválida')); figura.src = 'data:image/png;base64,' + recado.base64 })
    const tela = document.createElement('canvas')
    tela.width = figura.width
    tela.height = figura.height
    tela.getContext('2d').drawImage(figura, 0, 0)
    return globalThis.ExtensaoIFTO.ocrNota.lerTexto(tela)
  })().then(responder, erro => { log.erro('o OCR falhou:', erro && erro.message); responder({ erro: (erro && erro.message) || 'o OCR falhou' }) })
  return true
})
