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
  function nomeDaEmpresa (selecao) {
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
    hospedeiro = document.createElement('div')
    hospedeiro.dataset.extensaoIfto = 'cnpj-selecionado'
    const raiz = hospedeiro.attachShadow({ mode: 'open' })
    const estilo = document.createElement('style')
    estilo.textContent = `
      :host { all: initial; ${quadro.VARIAVEIS} }
      .botoes { position: fixed; z-index: 2147483000; display: flex; gap: 6px; }
      button { display: flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 6px; border: 1px solid var(--marca); background: var(--ok-fundo); color: var(--marca); font: 13px/1.4 system-ui, sans-serif; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,.18); }
      button:hover { filter: brightness(.95); }
      .marca { background: var(--marca); color: var(--cartao); font-size: 10px; font-weight: 700; line-height: 1.4; padding: 1px 4px; border-radius: 4px; }
    `
    const caixa = document.createElement('div')
    caixa.className = 'botoes'
    const botao = document.createElement('button')
    botao.type = 'button'
    const marca = document.createElement('span')
    marca.className = 'marca'
    marca.textContent = 'IFTO'
    botao.append(marca, ' Consultar habilitação')
    botao.title = 'Consultar o SICAF, o TCU, a CGU e a Receita do CNPJ ' + cnpjs.formatarCnpj(cnpj)
    botao.addEventListener('mousedown', evento => evento.preventDefault()) // não apagar a seleção antes do clique
    botao.addEventListener('click', () => abrirJanela(cnpj, nome))
    caixa.append(botao)
    Object.assign(caixa.style, { top: Math.max(Math.min(retangulo.bottom + 6, window.innerHeight - 34), 4) + 'px', left: Math.max(Math.min(retangulo.left, window.innerWidth - 220), 4) + 'px' })
    raiz.append(estilo, caixa)
    document.documentElement.append(hospedeiro)
  }

  function conferir () {
    const selecao = window.getSelection()
    const texto = selecao && selecao.rangeCount ? selecao.toString() : ''
    const achado = texto.length <= 40 ? cnpjs.cnpjDaSelecao(texto) : null
    if (!achado || !achado.valido) { esconder(); return }
    const retangulo = selecao.getRangeAt(0).getBoundingClientRect()
    if (!retangulo.width && !retangulo.height) { esconder(); return }
    mostrar(achado.cnpj, nomeDaEmpresa(selecao), retangulo)
  }
  let espera = null
  document.addEventListener('selectionchange', () => { clearTimeout(espera); espera = setTimeout(conferir, 250) })
  window.addEventListener('scroll', esconder, true)
})()
