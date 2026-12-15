// v0.54.5 (spec nota-imagem, etapa 5, D12): no Chrome o OCR roda numa página escondida (offscreen, fundo/ocr-offscreen.html);
// o service worker abre a página, passa a imagem e fecha a página. No Firefox o OCR roda na própria parte de fundo (ocr-nota.js).
const logOcrChrome = globalThis.ExtensaoIFTO.registro.criar('OCR da nota (Chrome)')

// v0.55.1: uma leitura de cada vez (só há uma página escondida; uma não fecha a página da outra).
let filaDoOcr = Promise.resolve()
function ocrNoOffscreen (recado) {
  const leitura = filaDoOcr.then(() => lerNoOffscreen(recado))
  filaDoOcr = leitura.catch(() => {})
  return leitura
}
async function lerNoOffscreen (recado) {
  const api = globalThis.chrome && globalThis.chrome.offscreen
  if (!api) throw new Error('o OCR no Chrome precisa da página escondida do navegador (offscreen)')
  const abertas = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })
  if (!abertas.length) await api.createDocument({ url: 'fundo/ocr-offscreen.html', reasons: ['WORKERS'], justification: 'Ler o texto da imagem da nota fiscal (OCR) sem enviar a imagem para fora.' })
  try {
    const resposta = await chrome.runtime.sendMessage({ tipo: 'ocrOffscreen', base64: recado.base64 })
    if (!resposta || resposta.erro) throw new Error((resposta && resposta.erro) || 'a página do OCR não respondeu')
    return resposta
  } catch (erro) {
    logOcrChrome.erro('OCR falhou:', erro && erro.message)
    throw erro
  } finally {
    api.closeDocument().catch(() => {})
  }
}
