// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 8, D14): página do pregão em andamento no Compras.gov.br. Ao
// selecionar o CNPJ de um fornecedor aparece o botão "Consultar habilitação"; o clique abre a mesma janela do SEI, com o
// CNPJ e o nome da empresa já no lugar. Sem "Incluir no processo" (aqui não há processo do SEI). O fundo só põe este
// script quando a opção não está "Desligada" e a permissão do Compras foi dada.
(function () {
  if (globalThis.extensaoIftoHabilitacaoCompras) return
  globalThis.extensaoIftoHabilitacaoCompras = true
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { regrasSicafCnpj: cnpjs, janela, habilitacaoJanela, quadro, recadoFundo } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('habilitação, Compras')

  let hospedeiro = null
  const esconder = () => { if (hospedeiro) hospedeiro.remove(); hospedeiro = null }

  // O nome da empresa fica no mesmo cartão do CNPJ (data-test="nome-participante").
  function nomeDaSelecao (selecao) {
    const no = selecao.anchorNode && (selecao.anchorNode.nodeType === 1 ? selecao.anchorNode : selecao.anchorNode.parentElement)
    const cartao = no && no.closest('[data-test="propostaItemEmSelecaoFornecedores"]')
    const nome = cartao && cartao.querySelector('[data-test="nome-participante"]')
    return nome ? nome.textContent.replace(/\s+/g, ' ').trim() : ''
  }

  function abrirJanela (cnpj, nome) {
    esconder()
    log('janela aberta para o CNPJ', cnpjs.formatarCnpj(cnpj))
    habilitacaoJanela.abrirConsulta({ abrir: janela.abrir, criar: janela.criar, pedir: recadoFundo.pedirOuNada, cnpj, nome, comProcesso: false })
  }

  function mostrar (cnpj, nome, retangulo) {
    esconder()
    hospedeiro = quadro.botaoNaSelecao({
      texto: 'Consultar habilitação',
      titulo: 'Consultar o SICAF, o TCU, a CGU, o CNJ e a Receita do CNPJ ' + cnpjs.formatarCnpj(cnpj),
      retangulo,
      reserva: 220,
      aoClicar: () => abrirJanela(cnpj, nome)
    })
  }

  function conferir () {
    const selecao = window.getSelection()
    const texto = selecao && selecao.rangeCount ? selecao.toString() : ''
    const achado = texto.length <= 40 ? cnpjs.cnpjDaSelecao(texto) : null
    if (!achado || !achado.valido) { esconder(); return }
    const retangulo = selecao.getRangeAt(0).getBoundingClientRect()
    if (!retangulo.width && !retangulo.height) { esconder(); return }
    mostrar(achado.cnpj, nomeDaSelecao(selecao), retangulo)
  }
  let espera = null
  document.addEventListener('selectionchange', () => { clearTimeout(espera); espera = setTimeout(conferir, 250) })
  window.addEventListener('scroll', esconder, true)
})()
