// v0.61.0 (spec melhorias-pequenas-sei, etapa 8): acha o processo dos documentos citados que não estão na árvore
// aberta, pela "Pesquisa" do menu do SEI. Só lê: nunca abre o processo nem o documento citado, e não segue o SEI
// quando ele quer abrir outra tela (a pesquisa rápida abre o processo, que pode ficar como recebido na unidade).
(function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Pesquisa de documento citado')
  const { pesquisaProtocolo: regras, documentoHtml, ajudas, seiPedidos } = globalThis.ExtensaoIFTO

  async function abrirPesquisa () {
    const menu = document.querySelector('a[link="protocolo_pesquisar"]')
    if (!menu) throw new Error('não há "Pesquisa" no menu do SEI')
    const { html, endereco } = await seiPedidos.pedirAoSei(menu.href, null, 'no-store')
    const formulario = seiPedidos.lerHtml(html).getElementById('frmPesquisaProtocolo')
    if (!formulario) throw new Error('o SEI não abriu a tela de pesquisa')
    return { formulario, endereco }
  }

  // Ids e textos dos links da página para protocolos que a árvore aberta não tem.
  function linksDeFora (lida, pagina) {
    const daArvore = new Set([lida.idProcesso, ...[...lida.documentos, ...(lida.cancelados || [])].map(doc => String(doc.id))])
    const deFora = new Map()
    documentoHtml.ligarLinks(pagina, (id, dentro) => {
      if (!daArvore.has(id)) deFora.set(id, ajudas.textoDoHtml(dentro))
      return ''
    })
    return deFora
  }

  // Map id do protocolo → id do processo dele (só os achados). Uma pesquisa por vez; no primeiro erro, para de pesquisar.
  async function processosDosLinks (lida, pagina, { continua = () => true, aoProcurar = () => {} } = {}) {
    const achados = new Map()
    const documentos = []
    for (const [id, texto] of linksDeFora(lida, pagina)) {
      if (regras.ehNumeroDeProcesso(texto)) achados.set(id, id) // o id do link já é o do processo
      else if (regras.ehNumeroSei(texto)) documentos.push([id, texto])
      else log('link sem número de documento ou de processo; fica como texto.')
    }
    let pesquisa = null
    for (const [posicao, [id, numero]] of documentos.entries()) {
      if (!continua()) break
      aoProcurar(posicao + 1, documentos.length, numero)
      try {
        pesquisa = pesquisa || await abrirPesquisa()
        const { html } = await seiPedidos.enviar(pesquisa.formulario, pesquisa.endereco, regras.camposDaBusca(numero), { redirect: 'manual' })
        const processo = regras.processoNoResultado(html, id)
        if (processo) { achados.set(id, processo); log('documento', numero, 'é do processo de id', processo) } else {
          log('a pesquisa não trouxe o documento', numero, '- resultados na resposta:', (html.match(/pesquisaTituloRegistro/g) || []).length, '; tem a tela de pesquisa:', html.includes('frmPesquisaProtocolo'))
        }
      } catch (erro) {
        log.erro('não consegui pesquisar o documento', numero, '-', erro && erro.message, '- os que faltam ficam como texto.')
        break
      }
    }
    return achados
  }

  globalThis.ExtensaoIFTO.pesquisaProtocolo = { ...regras, abrirPesquisa, processosDosLinks }
})()
