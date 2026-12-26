// v0.54.1 (spec nota-imagem, etapa 4, D3, D7): roda na aba da Consulta Pública da NFS-e Nacional (injetado a cada carregamento).
// Formulário: escreve a chave e pede à pessoa para resolver o desafio (hCaptcha) e clicar em "Consultar". Resultado: lê a nota e
// entrega. A extensão não resolve o desafio nem clica por conta própria.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  async function baixarDanfse (log) {
    try {
      const link = document.querySelector('a[href*="/ConsultaPublica/Download/DANFSe"]')
      if (!link || new URL(link.href).origin !== location.origin) { log('sem link do DANFSe na página'); return '' }
      // v0.66.2: o arquivo que não chega não segura a nota já lida.
      const { resposta, bytes } = await ExtensaoIFTO.ajudas.noLimite('O site da NFS-e', async signal => {
        const resposta = await fetch(link.href, { credentials: 'include', signal })
        return { resposta, bytes: new Uint8Array(await resposta.arrayBuffer()) }
      }, 20000)
      if (!resposta.ok || !ExtensaoIFTO.ajudas.ehPdf(bytes)) { log.erro('o download do DANFSe não deu um PDF (resposta', resposta.status + ')'); return '' }
      log('DANFSe baixado:', bytes.length, 'bytes')
      return ExtensaoIFTO.ajudas.paraBase64(bytes)
    } catch (erro) { log.erro('não baixei o DANFSe:', erro && erro.message); return '' }
  }
  ExtensaoIFTO.portalNfePagina.rodarNaPagina({
    nomeDoLog: 'NFS-e Nacional',
    nomeDoAviso: 'portal-nfse',
    seletorCampo: '#ChaveAcesso',
    soSeVazio: true,
    lerResultado: ExtensaoIFTO.portalNfe.lerNfse,
    lerFalha: ExtensaoIFTO.portalNfe.falhaDaNfse,
    logResultado: (nota, log) => log('resultado lido: NFS-e', nota.numero, '- situação', nota.situacao || '(não lida)'),
    // v0.54.5 (etapa 4, D4): o PDF oficial (DANFSe) vai junto, para o cadastro usar quando o PDF do SEI for só imagem.
    aoLer: (nota, log) => baixarDanfse(log).then(pdfBase64 => ExtensaoIFTO.recadoFundo.avisar({ tipo: 'portalLido', portal: pdfBase64 ? { ...nota, pdfBase64 } : nota })),
    logCampo: 'chave no campo; esperando a pessoa resolver o desafio e consultar',
    textoDoAviso: 'Resolva o desafio do site e clique em "Consultar". A extensão lê a nota sozinha.'
  })
})()
