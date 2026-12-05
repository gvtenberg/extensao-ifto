// v0.19.0 (spec compras-ifto-no-sei): ponte na página do Compras IFTO (posta pela parte de fundo só com a
// permissão opcional dada). Avisa a página que a extensão está aqui (o Compras IFTO então mostra
// "Enviar ao SEI") e leva cada peça enviada para a lista da extensão; responde à página se deu certo.
(function () {
  if (window.top !== window || globalThis.extensaoIftoPonte) return
  globalThis.extensaoIftoPonte = true
  const navegador = globalThis.browser || globalThis.chrome
  const regras = globalThis.ExtensaoIFTO.comprasIfto
  if (!regras.ehDoCompras(location.href)) return

  const log = globalThis.ExtensaoIFTO.registro.criar('Compras IFTO') // v0.49.0 (spec mensagens-console, etapa 2)
  const versao = navegador.runtime.getManifest().version
  log('ponte pronta, versão', versao)
  const avisarPagina = mensagem => window.postMessage({ origem: 'extensao-ifto', ...mensagem }, regras.ORIGEM_COMPRAS)
  document.documentElement.setAttribute('data-extensao-ifto', versao)
  avisarPagina({ tipo: 'pronta', versao })

  window.addEventListener('message', async evento => {
    // Só a própria página do Compras IFTO (não outros quadros nem outros sites).
    if (evento.source !== window || evento.origin !== regras.ORIGEM_COMPRAS) return
    const dados = evento.data
    if (!dados || dados.origem !== 'compras-ifto') return
    if (dados.tipo === 'perguntar') { avisarPagina({ tipo: 'pronta', versao }); return }
    if (dados.tipo !== 'enviar-ao-sei') return
    const lida = regras.lerPeca(dados)
    const id = lida.peca ? lida.peca.id : (dados.peca && dados.peca.id) || ''
    if (lida.erro) { log.erro('peça recusada:', lida.erro); avisarPagina({ tipo: 'peca-recebida', id, ok: false, erro: lida.erro }); return }
    try {
      const resposta = await globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'comprasPeca', peca: lida.peca }) // v0.44.0: comum/recado-fundo.js
      if (!resposta || resposta.erro) throw new Error((resposta && resposta.erro) || 'a extensão não respondeu')
      log('peça', id, 'enviada ao SEI; total na lista', resposta.total)
      avisarPagina({ tipo: 'peca-recebida', id, ok: true, total: resposta.total })
    } catch (erro) {
      log.erro('peça', id, 'não chegou à extensão:', erro.message)
      avisarPagina({ tipo: 'peca-recebida', id, ok: false, erro: erro.message })
    }
  })
})()
