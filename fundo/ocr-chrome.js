// v0.54.5 (spec nota-imagem, etapa 5, D12): no Chrome o OCR roda numa página escondida (offscreen, fundo/ocr-offscreen.html);
// o service worker abre a página, passa a imagem e fecha a página. No Firefox o OCR roda na própria parte de fundo (ocr-nota.js).
const logOcrChrome = globalThis.ExtensaoIFTO.registro.criar('OCR da nota (Chrome)')

// v0.55.1: uma leitura de cada vez (só há uma página escondida; uma não fecha a página da outra).
const filaDoOcr = globalThis.ExtensaoIFTO.ajudas.emFila()
const ocrNoOffscreen = recado => filaDoOcr(() => lerNoOffscreen(recado))
// A extensão só pode ter uma página escondida: abre, usa e fecha (chamar sempre dentro de filaDoOcr).
async function naPaginaEscondida (motivos, justificativa, usar) {
  const api = globalThis.chrome && globalThis.chrome.offscreen
  if (!api) throw new Error('o navegador não tem a página escondida (offscreen)')
  const abertas = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })
  if (!abertas.length) await api.createDocument({ url: 'fundo/ocr-offscreen.html', reasons: motivos, justification: justificativa })
  try {
    return await usar()
  } finally {
    api.closeDocument().catch(() => {})
  }
}
// v0.61.0: endereço "blob" de um arquivo grande, para o download; vale enquanto a página escondida está aberta.
const comEnderecoNaPaginaEscondida = (base64, tipo, usar) => filaDoOcr(() => naPaginaEscondida(['BLOBS'], 'Gravar na pasta de downloads um arquivo grande do SEI.', async () => {
  const resposta = await chrome.runtime.sendMessage({ tipo: 'blobOffscreen', base64, tipoDoArquivo: tipo })
  if (!resposta || !resposta.url) throw new Error('a página escondida não preparou o arquivo')
  return usar(resposta.url)
}))
const lerNoOffscreen = recado => naPaginaEscondida(['WORKERS'], 'Ler o texto da imagem da nota fiscal (OCR) sem enviar a imagem para fora.', async () => {
  try {
    const resposta = await chrome.runtime.sendMessage({ tipo: 'ocrOffscreen', base64: recado.base64 })
    if (!resposta || resposta.erro) throw new Error((resposta && resposta.erro) || 'a página do OCR não respondeu')
    return resposta
  } catch (erro) {
    logOcrChrome.erro('OCR falhou:', erro && erro.message)
    throw erro
  }
})
