// v0.10.0: texto de um PDF (nota fiscal, SICAF), com o pdf.js da Mozilla (bibliotecas/pdfjs, Apache-2.0).
// Carregado só quando precisa (a primeira leitura demora um pouco). Sem "worker" separado: a página do
// SEI não deixa a extensão abrir um; o pdf.js trabalha aqui mesmo (globalThis.pdfjsWorker).
// v0.17.5: no Firefox, dentro da página do SEI o navegador bloqueia o pdf.js ("Permission denied"); lá a
// página manda o PDF para a parte de fundo da extensão (que também carrega este arquivo) e recebe o texto.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const navegador = globalThis.browser || globalThis.chrome
  // v0.43.2 (teste no navegador): o Chrome novo também tem "browser"; o Firefox se reconhece pelo endereço moz-extension:.
  const paginaDoFirefox = navegador.runtime.getURL('').startsWith('moz-extension:') && !/-extension:$/.test(location.protocol)
  const log = ExtensaoIFTO.registro.criar('leitura de PDF') // v0.49.0 (spec mensagens-console, etapa 3)
  let carregando = null

  function carregar () {
    if (!carregando) {
      carregando = (async () => {
        const endereco = arquivo => navegador.runtime.getURL('bibliotecas/pdfjs/' + arquivo)
        globalThis.pdfjsWorker = await import('/bibliotecas/pdfjs/pdf.worker.min.mjs')
        const pdfjs = await import('/bibliotecas/pdfjs/pdf.min.mjs')
        pdfjs.GlobalWorkerOptions.workerSrc = endereco('pdf.worker.min.mjs')
        return pdfjs
      })()
      carregando.catch(erro => { log.erro('não consegui carregar o leitor de PDF:', erro && erro.message); carregando = null })
    }
    return carregando
  }

  // bytes: ArrayBuffer ou Uint8Array. Devolve o texto das páginas (uma linha por linha do PDF).
  // PDF só com imagem (nota escaneada) devolve texto vazio.
  // v0.41.0: texto e pedaços com a posição na página ({ t, x, y, w, h, p }, só as 3 primeiras páginas), para ler as
  // faturas cujo texto o pdf.js entrega fora de ordem (comum/instrumento-cobranca.js, lerPelaPosicao).
  async function textoDoPdf (bytes) {
    return (await lerPdf(bytes)).texto
  }
  // paginas (v0.62.0): quantas ler no máximo. 10 basta para nota e certidão; a ata tem o preço e a assinatura no fim.
  async function lerPdf (bytes, paginas = 10) {
    if (paginaDoFirefox) {
      // v0.37.0: vai como texto (base64): os bytes chegavam à parte de fundo presos à página e o pdf.js parava
      // em "Permission denied to access property constructor" (nenhum PDF do processo abria).
      const resposta = await ExtensaoIFTO.recadoFundo.pedir({ tipo: 'lerPdf', base64: ExtensaoIFTO.sicaf.paraBase64(bytes), paginas }) // v0.44.0: comum/recado-fundo.js
      if (!resposta || typeof resposta.texto !== 'string') log.erro('o fundo não devolveu o texto do PDF:', (resposta && resposta.erro) || 'sem resposta')
      if (!resposta || typeof resposta.texto !== 'string') throw new Error((resposta && resposta.erro) || 'Sem resposta da extensão.')
      return { texto: resposta.texto, itens: resposta.itens || [] }
    }
    let texto = ''
    const itens = []
    try {
      await comPdf(bytes, async documento => {
        for (let numero = 1; numero <= Math.min(documento.numPages, paginas); numero++) {
          const pagina = await documento.getPage(numero)
          const conteudo = await pagina.getTextContent()
          texto += conteudo.items.map(item => (item.str || '') + (item.hasEOL ? '\n' : ' ')).join('') + '\n'
          if (numero > 3) continue
          for (const item of conteudo.items) {
            if (!String(item.str || '').trim() || !item.transform) continue
            itens.push({ t: item.str, x: item.transform[4], y: item.transform[5], w: item.width || 0, h: item.height || Math.abs(item.transform[3]) || 0, p: numero })
          }
        }
      })
    } catch (erro) {
      log.erro('o leitor de PDF parou:', erro && erro.message)
      throw erro
    }
    log('PDF lido:', texto.length, 'caracteres', texto.trim() ? '' : '(sem texto: PDF só com imagem?)')
    return { texto, itens }
  }

  // v0.57.2: abre o PDF no pdf.js, entrega o documento a usar(documento) e fecha a tarefa no fim (antes, o mesmo
  // código em lerPdf e três vezes em chave-imagem.js). v0.17.5: quem fecha é a tarefa de abertura (o documento não
  // tem "destroy" no pdf.js 6; antes toda leitura terminava em erro, mesmo com o texto lido).
  async function comPdf (bytes, usar) {
    const pdfjs = await carregar()
    const dados = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes.slice(0))
    const tarefa = pdfjs.getDocument({ data: dados, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false })
    try {
      return await usar(await tarefa.promise)
    } finally {
      tarefa.destroy().catch(() => {})
    }
  }

  // v0.54.0 (spec nota-imagem): chave-imagem.js usa o mesmo carregamento e o mesmo caminho (fundo no Firefox).
  ExtensaoIFTO.pdfTexto = { textoDoPdf, lerPdf, comPdf, carregar, viaFundo: paginaDoFirefox }
})()
