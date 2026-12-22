// v0.48.0 (spec ordens-bancarias-arrastar): OB do SIAFI (PDF) arrastada para a árvore do processo ou para um documento
// em branco. Lê os PDFs, confere a árvore (documento em branco da mesma NF, OB já no processo) e devolve a linha de
// cada OB para a lista de sites/sei/arrastar-arquivos.js. Só leitura; quem grava é a lista (seiPedidos.incluirNaJanela).
// Regras puras: comum/ordem-bancaria.js (linhaArrastada, avisoDoVazio).
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  if (!ExtensaoIFTO || !ExtensaoIFTO.registro) return
  const log = ExtensaoIFTO.registro.criar('Ordens Bancárias (arrastar)')
  const ehArquivoPdf = arquivo => /\.pdf$/i.test(arquivo.name) || arquivo.type === 'application/pdf'

  // A1: só onde "Ordens Bancárias" está ligada para esta unidade, o arrastar arquivos está ligado e a pessoa ligou a leitura ao arrastar (v0.56.2).
  function obLigada (opcoes) {
    const unidade = ExtensaoIFTO.sei.unidadeDaPagina()
    return Boolean(opcoes && opcoes.arrastarArquivos && opcoes.ordensBancariasArrastar && unidade && ExtensaoIFTO.ordemBancaria && ExtensaoIFTO.sei.funcaoLigada(opcoes, 'ordensBancarias', unidade))
  }

  // A2: o PDF solto: { bytes, texto, dados }; null se não for PDF. dados = a OB do SIAFI lida (null se não for OB ou
  // se o arquivo ou o texto não puder ser lido: texto fica ''). v0.57.2: a janela das Ordens Bancárias lê o arquivo por aqui também.
  async function lerPdf (arquivo) {
    if (!ehArquivoPdf(arquivo)) return null
    // Firefox: os bytes do arquivo arrastado ficam presos à página do SEI; o Response da extensão faz a cópia (v0.43.1).
    let bytes = null
    let texto = ''
    try {
      bytes = new Uint8Array(await new Response(arquivo).arrayBuffer())
      texto = await ExtensaoIFTO.pdfTexto.textoDoPdf(bytes)
    } catch (erro) {
      log.erro(`não consegui ler o PDF "${arquivo.name}":`, erro && erro.message)
    }
    const dados = ExtensaoIFTO.ordemBancaria.lerOrdemBancaria(texto)
    log(`arquivo lido: "${arquivo.name}"`, JSON.stringify({ letras: texto.length, ordemBancaria: Boolean(dados), processo: dados && dados.processo, ob: dados && dados.ob, nf: dados && dados.nf, parcela: dados && dados.parcela }))
    return { bytes, texto, dados }
  }

  // Documentos vazios (candidatos) com a unidade que criou cada um (página Alterar, só leitura). v0.57.2: antes havia
  // uma cópia aqui e outra na janela das Ordens Bancárias. continua(): a janela ainda está aberta (senão devolve null).
  async function vaziosDaUnidade (documentos, continua = () => true) {
    const vazios = []
    for (const doc of documentos) {
      if (!continua()) return null
      let daUnidade = null
      try {
        daUnidade = ExtensaoIFTO.ordemBancaria.criadoPorEstaUnidade((await ExtensaoIFTO.seiPedidos.pedirAoSei(doc.linkAlterar)).html, location.href)
      } catch (erro) {
        log.erro(`não consegui abrir o documento vazio ${doc.rotulo} para ver a unidade que o criou:`, erro && erro.message)
      }
      vazios.push({ doc, daUnidade })
    }
    return vazios
  }

  // Árvore aberta e a linha de cada OB: Map arquivo → linhaArrastada. Vazio se nenhum PDF for OB.
  // continua(): a janela ainda está aberta (senão, para sem terminar).
  async function ler (arquivos, lida, continua = () => true) {
    const regras = ExtensaoIFTO.ordemBancaria
    const lidas = []
    for (const arquivo of arquivos) {
      if (!continua()) return new Map()
      lidas.push({ arquivo: arquivo.name, dados: (await lerPdf(arquivo))?.dados || null })
    }
    const resultado = new Map()
    if (!lidas.some(item => item.dados)) return resultado
    // A7: a cópia da mesma OB fica desmarcada, com a nota.
    const marcadas = regras.semRepetidas(lidas)
    const completa = lida.processoAberto ? await ExtensaoIFTO.menuDocumento.arvoreCompletaOuMesma(lida) : lida
    const usados = new Set()
    for (let posicao = 0; posicao < arquivos.length; posicao++) {
      const { dados, repetida, nota } = marcadas[posicao]
      if (!dados) continue
      if (!continua()) return new Map()
      const candidatos = regras.candidatos(completa, dados)
      const mesmoProcesso = !dados.processo || !lida.numero || lida.numero.includes(dados.processo)
      // D8: o documento vazio só vale se foi criado por esta unidade (página Alterar, só leitura); um em branco por OB.
      const vazios = await vaziosDaUnidade(candidatos.vazios.filter(doc => mesmoProcesso && !usados.has(doc.id)))
      const linha = regras.linhaArrastada({ dados, processo: lida.numero || '', vazios, comArquivo: candidatos.comArquivo, repetida: repetida ? nota : '' })
      if (!linha.fora && linha.acao === 'anexar') usados.add(linha.doc.id)
      log('conferência:', { arquivo: arquivos[posicao].name, processo: dados.processo, ob: dados.ob, nf: dados.nf, vazios: vazios.map(item => ({ documento: regras.numeroSeiDoDoc(item.doc), daUnidade: item.daUnidade })), comArquivo: candidatos.comArquivo.map(regras.numeroSeiDoDoc), acao: linha.acao, desmarcada: linha.fora, nota: linha.nota })
      resultado.set(arquivos[posicao], linha)
    }
    return resultado
  }

  // A8: PDF solto num documento em branco aberto: texto do aviso ('' = nada a avisar).
  async function avisoDoVazio (arquivo, alvo, opcoes) {
    if (!obLigada(opcoes)) return ''
    const dados = (await lerPdf(arquivo))?.dados
    if (!dados) return ''
    const aviso = ExtensaoIFTO.ordemBancaria.avisoDoVazio({ dados, processo: (ExtensaoIFTO.seiPedidos.arvoreAberta() || {}).numero || '', rotulo: alvo.rotulo })
    log('PDF de OB solto no documento em branco:', { documento: alvo.sei || alvo.id, aviso: aviso || 'nada a avisar' })
    return aviso
  }

  ExtensaoIFTO.arrastarOrdemBancaria = { obLigada, ler, lerPdf, vaziosDaUnidade, avisoDoVazio }
})()
