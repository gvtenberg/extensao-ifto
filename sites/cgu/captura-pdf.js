// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 4, D12): roda no mundo da própria página (world MAIN) do site de
// certidões da CGU. O botão "Relatório" entrega o PDF em base64 (num Blob, num link "data:" ou na resposta do site);
// este script pega esse PDF, avisa a extensão (postMessage) e impede o download duplicado na pasta Downloads.
(function () {
  if (window.extensaoIftoCapturaPdf) return
  window.extensaoIftoCapturaPdf = true
  const MARCA = 'extensao-ifto-captura-pdf'
  const PADRAO_BASE64 = /JVBERi0[A-Za-z0-9+/=]{100,}/
  const urlsCapturadas = new Set()
  const leituras = new Map() // endereço do Blob -> promessa que diz se era PDF
  console.log('Extensão IFTO: habilitação, CGU: capturador de PDF preparado na página')
  const enviar = base64 => { console.log('Extensão IFTO: habilitação, CGU: PDF do relatório capturado (' + base64.length + ' letras em base64)'); window.postMessage({ origem: MARCA, base64 }, window.location.origin) }

  function bytesParaBase64 (bytes) {
    let texto = ''
    for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
    return btoa(texto)
  }
  function lerBlob (blob, url) {
    leituras.set(url, blob.arrayBuffer().then(buffer => {
      const bytes = new Uint8Array(buffer)
      const ehPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46
      if (ehPdf) { urlsCapturadas.add(url); enviar(bytesParaBase64(bytes)) }
      return ehPdf
    }).catch(() => false))
  }
  function procurarNoTexto (texto) {
    const achado = PADRAO_BASE64.exec(String(texto || ''))
    if (achado) enviar(achado[0])
  }

  // 1) Blob de PDF preparado para baixar
  const criarUrl = URL.createObjectURL
  URL.createObjectURL = function (objeto) {
    const url = criarUrl.apply(this, arguments)
    // v0.55.1: PDF já marcado na hora, porque a página clica no link antes de a leitura terminar.
    if (objeto instanceof Blob) { if (/pdf/i.test(objeto.type)) urlsCapturadas.add(url); lerBlob(objeto, url) }
    return url
  }
  // 2) link "data:application/pdf" ou o link do Blob já lido: o clique é segurado (o PDF segue para a extensão)
  const clicar = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function () {
    const endereco = String(this.href || '')
    if (/^data:application\/pdf/i.test(endereco)) { enviar(endereco.split(',')[1] || ''); return }
    if (urlsCapturadas.has(endereco)) return
    // v0.66.3: o PDF da CGU vem num Blob sem tipo, e o clique chega antes da leitura: espera saber o que é.
    const leitura = leituras.get(endereco)
    if (leitura) { leitura.then(ehPdf => { if (!ehPdf) clicar.apply(this, arguments) }); return }
    return clicar.apply(this, arguments)
  }
  // 3) resposta do site com o PDF em base64 (fetch e XMLHttpRequest)
  const buscar = window.fetch
  window.fetch = function () {
    return buscar.apply(this, arguments).then(resposta => { try { resposta.clone().text().then(procurarNoTexto).catch(() => {}) } catch (erro) { /* resposta sem texto */ } return resposta })
  }
  const abrir = XMLHttpRequest.prototype.open
  XMLHttpRequest.prototype.open = function () {
    this.addEventListener('load', () => { try { if (this.responseType === '' || this.responseType === 'text') procurarNoTexto(this.responseText) } catch (erro) { /* sem texto */ } })
    return abrir.apply(this, arguments)
  }
})()
