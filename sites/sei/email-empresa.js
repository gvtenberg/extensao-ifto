// v0.62.0 (spec enviar-empenhos-fornecedores, D11): o que "Avisar a empresa" (SICAF vencido) e "Enviar empenhos"
// fazem igual no processo: ler os documentos e abrir a tela de e-mail do SEI. Nunca clica em Enviar.
(function () {
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { seiPedidos, ajudas, enviarEmail, janela } = ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const log = ExtensaoIFTO.registro.criar('e-mail à empresa')

  const SESSAO_TERMINADA = 'a sessão do SEI terminou'
  // Página de um documento feito no SEI (ou de um e-mail enviado): { html, texto (em linhas) }.
  async function paginaDoDocumento (doc) {
    const { html, endereco } = await seiPedidos.pedirAoSei(doc.link)
    if (ExtensaoIFTO.documentoHtml.sessaoTerminou(html, endereco)) throw new Error(SESSAO_TERMINADA)
    return { html, texto: ajudas.textoDoHtml(html, { linhas: true }) }
  }
  // Texto de um documento da árvore. As leituras de PDF são as guardadas por sicaf.js (uma vez por documento, até 10
  // páginas); paginas: ler mais (ata e Termo de Referência), sem guardar.
  async function textoDoDocumento (doc, { paginas = 0 } = {}) {
    if (doc.feitoNoSei || doc.email) return (await paginaDoDocumento(doc)).texto
    if (paginas) return (await seiPedidos.leituraDoDocumento(doc, paginas)).texto
    return ExtensaoIFTO.notasDoProcesso.textoDoDocumento(doc)
  }

  // Empenhos anexados a um e-mail enviado: pelo nome do anexo, pelo documento da árvore com o mesmo número SEI e, sem
  // o número, pelo PDF (no máximo 3 por e-mail). Devolve { numeros, dosPdfs: notas lidas }. O anexo com CNPJ no nome fica
  // de fora ("Avisar a empresa" decide pelo CNPJ); comCnpjNoNome: entra também, como o empenho do SIAFI (v0.65.2).
  async function empenhosDosAnexos (anexos, documentos, { comCnpjNoNome = false } = {}) {
    const { sicaf, sicafCertidoes, notaEmpenho, notasDoProcesso } = ExtensaoIFTO
    const numeros = []
    const dosPdfs = []
    let abertos = 0
    for (const anexo of anexos) {
      const nome = anexo.nome
      const temCnpj = sicafCertidoes.cnpjsDoAnexo(nome).length > 0
      if (!/\.pdf$/i.test(nome) || /^ata[_ ]/i.test(nome) || (temCnpj && !comCnpjNoNome)) continue
      const doNome = sicaf.empenhosDoTexto(nome.replace(/[_-]/g, ' '))
      const daArvore = sicafCertidoes.numerosSeiDoAnexo(nome).map(numero => documentos.find(doc => sicaf.numeroSei(doc.rotulo) === numero)).filter(Boolean)
      numeros.push(...doNome, ...notaEmpenho.empenhosDaArvore(daArvore))
      // Abre o PDF quando o nome não diz nada ou só traz o número do empenho.
      if ((daArvore.length && !doNome.length) || (temCnpj && doNome.length)) continue
      if (abertos >= 3) continue
      abertos++
      let nota = null
      try {
        nota = await notasDoProcesso.lerEmpenhoDoArquivo(await seiPedidos.baixarPdf(new URL(anexo.link, location.href).href))
      } catch (erro) { log.erro('não consegui ler o anexo', nome, '-', erro.message) }
      if (nota) { dosPdfs.push(nota); numeros.push(nota.numero) }
    }
    return { numeros: ajudas.semRepetir(numeros), dosPdfs }
  }

  // Página do documento na árvore (com o endereço da janela de e-mail dele); '' se o SEI não tem.
  async function linkDoEmailDoDocumento (documento) {
    if (!documento || !documento.linkArvore) return ''
    const pagina = await seiPedidos.pedirAoSei(documento.linkArvore)
    return enviarEmail.linkDoEmail(pagina.html, 'documento_enviar_email')
  }
  async function faltaEmailDaUnidade (documento, linkLido = '') {
    try {
      const link = linkLido || await linkDoEmailDoDocumento(documento)
      if (!link) return false
      return (await enviarEmail.perguntarSemEmail(link, endereco => seiPedidos.pedirAoSei(endereco).then(pagina => pagina.html))) === true
    } catch (erro) {
      log.erro('não consegui conferir o e-mail da unidade:', erro.message)
      return false
    }
  }

  // Outro processo na tela desde que a janela foi aberta.
  const outroProcesso = lida => seiPedidos.arvoreAberta()?.idProcesso !== lida.idProcesso
  const avisoDeOutroProcesso = lida => `Abra novamente o processo ${lida.numero}.`

  // Aviso com o botão que abre "Minhas unidades".
  const faltaOEmailDoSetor = texto => janela.criar('p', { className: 'aviso amarelo' }, [texto, janela.criar('button', { type: 'button', className: 'pequeno', textContent: 'Cadastrar', onclick: () => ExtensaoIFTO.recadoFundo.avisar({ tipo: 'abrirConfiguracoes', grupo: 'unidades' }) })])

  // Guarda o que a tela de e-mail do SEI vai preencher (sites/sei/enviar-email.js) e abre a tela. Devolve
  // { janela } ou { falha: o que dizer à pessoa }.
  async function abrirTelaDoEmail (endereco, dados) {
    // v0.60.12: guarda ANTES de abrir. No Firefox, window.open logo depois de um set sem await perde os dados
    // ("An unexpected error occurred") e a tela do SEI abria vazia.
    try {
      await navegador.storage.local.set({ emailCertidao: { ...dados, hora: Date.now() } })
    } catch (erro) {
      log.erro('não consegui guardar os dados do e-mail:', erro.message)
      return { falha: 'Não consegui preencher o e-mail. Tente novamente.' }
    }
    const aberta = window.open(endereco, '_blank', 'width=900,height=700')
    if (!aberta) {
      log.erro('o navegador bloqueou a tela de e-mail do SEI.')
      navegador.storage.local.remove('emailCertidao')
      return { falha: 'O navegador bloqueou a tela do SEI. Permita pop-ups e tente novamente.' }
    }
    return { janela: aberta }
  }

  log('pronto')
  ExtensaoIFTO.emailEmpresa = { outroProcesso, avisoDeOutroProcesso, linkDoEmailDoDocumento, faltaEmailDaUnidade, faltaOEmailDoSetor, abrirTelaDoEmail, SESSAO_TERMINADA, paginaDoDocumento, textoDoDocumento, empenhosDosAnexos }
})()
