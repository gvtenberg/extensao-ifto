// v0.11.0: CNPJ selecionado numa página do SEI (decisão D6): aparece um botão "Buscar SICAF" ao lado da
// seleção. Roda em todos os quadros do SEI (documento aberto, árvore…); o clique avisa a página principal
// pela extensão (fundo/fundo.js), que abre a janela do SICAF. v0.16.0: com "Automática", só na CGOC; nas
// outras unidades, com "Sempre ligada".
// v0.18.0 (pedido de 13/11/2026): na CGOC, um botão "Incluir SICAF, Simples e Anexo"; nas outras unidades,
// dois: "Incluir SICAF" e "Incluir Simples Nacional".
// v0.26.10 (pedido de 19/11/2026, T62): nas outras unidades só "Incluir SICAF" (licitação não usa o Simples).
// v0.40.0 (spec documentos-do-cnpj): um botão só, com os documentos escolhidos nas configurações (D1–D3).
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('CNPJ selecionado') // v0.49.0 (spec mensagens-console)
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { sicaf: regras, configuracoes } = ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  let opcoes = await configuracoes.lerConfiguracoes()

  let hospedeiro = null
  function esconder () {
    if (hospedeiro) hospedeiro.remove()
    hospedeiro = null
  }
  function mostrar (cnpj, retangulo, documentos) {
    esconder()
    hospedeiro = document.createElement('div')
    hospedeiro.dataset.extensaoIfto = 'cnpj-selecionado'
    const raiz = hospedeiro.attachShadow({ mode: 'open' })
    const estilo = document.createElement('style')
    estilo.textContent = `
      :host { all: initial; ${globalThis.ExtensaoIFTO.quadro.VARIAVEIS} }
      .botoes { position: fixed; z-index: 2147483000; display: flex; gap: 6px; }
      button { display: flex; align-items: center; gap: 6px; padding: 4px 8px;
        border-radius: 6px; border: 1px solid var(--marca); background: var(--ok-fundo); color: var(--marca); font: 13px/1.4 system-ui, sans-serif;
        cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,.18); }
      button:hover { filter: brightness(.95); }
      button:focus-visible { outline: 2px solid var(--marca); outline-offset: 2px; }
      /* v0.43.0: cores da lista única (comum/quadro.js) */
      .marca { background: var(--marca); color: var(--cartao); font-size: 10px; font-weight: 700; line-height: 1.4; padding: 1px 4px; border-radius: 4px; }
    `
    // v0.40.0 (spec documentos-do-cnpj, D1): um botão só. Um documento ligado nas configurações = vai direto
    // ("Incluir SICAF"); mais de um = "Incluir documentos", que abre a janela com as caixas.
    const texto = regras.textoDoBotaoCnpj(documentos)
    const caixa = document.createElement('div')
    caixa.className = 'botoes'
    const botao = document.createElement('button')
    botao.type = 'button'
    const marca = document.createElement('span')
    marca.className = 'marca'
    marca.textContent = 'IFTO'
    botao.append(marca, ' ' + texto)
    botao.title = (documentos.length === 1 ? texto : 'Escolher os documentos a incluir') + ' do CNPJ ' + regras.formatarCnpj(cnpj)
    // mousedown não pode apagar a seleção antes do clique.
    botao.addEventListener('mousedown', evento => evento.preventDefault())
    botao.addEventListener('click', () => {
      esconder()
      globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'sicafCnpj', cnpj, origem: 'selecao', ...ondeFoiSelecionado() }) // v0.44.0: comum/recado-fundo.js
    })
    caixa.append(botao)
    const topo = Math.min(retangulo.bottom + 6, window.innerHeight - 34)
    const esquerda = Math.min(Math.max(retangulo.left, 4), window.innerWidth - 200)
    Object.assign(caixa.style, { top: Math.max(topo, 4) + 'px', left: Math.max(esquerda, 4) + 'px' })
    raiz.append(estilo, caixa)
    document.documentElement.append(hospedeiro)
    ExtensaoIFTO.quadro.evitarSobreposicao(caixa)
  }

  // v0.40.0 (spec documentos-do-cnpj, D8, D12, D13): o documento onde o CNPJ foi selecionado (ateste ou nota),
  // para a página principal achar as notas e o nome da empresa. Endereço com o número do documento e o texto.
  function ondeFoiSelecionado () {
    if (window.top === window) return {}
    const texto = document.body ? String(document.body.innerText || '').slice(0, 30000) : ''
    return { endereco: location.href, textoDoDocumento: texto }
  }

  // v0.16.0: unidade aberta no SEI (quadro principal, mesmo site). "Automática" = botão só na CGOC.
  function unidadeAberta () {
    try {
      const campo = window.top.document.getElementById('lnkInfraUnidade')
      return campo ? campo.textContent.trim() : ''
    } catch (erro) {
      return ''
    }
  }

  function conferir () {
    // v0.40.0 (D2, D3): as configurações decidem, em qualquer unidade; nada marcado = nenhum botão.
    const documentos = regras.documentosDoCnpj(opcoes, unidadeAberta())
    if (!documentos.length) { esconder(); return }
    const selecao = window.getSelection()
    const texto = selecao && selecao.rangeCount ? selecao.toString() : ''
    const achado = texto.length <= 40 ? regras.cnpjDaSelecao(texto) : null
    if (!achado || !achado.valido) { esconder(); return }
    // v0.43.2 (usuário, 04/12/2026): só com o processo aberto nesta unidade (fechado, o SEI não deixa incluir).
    let pagina = null
    try { pagina = window.top.document } catch (erro) { pagina = null }
    if (!ExtensaoIFTO.sei.processoAbertoNaPagina(pagina)) {
      log('o botão não aparece, porque não há processo aberto nesta unidade na página.')
      esconder()
      return
    }
    const retangulo = selecao.getRangeAt(0).getBoundingClientRect()
    if (!retangulo.width && !retangulo.height) { esconder(); return }
    mostrar(achado.cnpj, retangulo, documentos)
  }

  let espera = null
  document.addEventListener('selectionchange', () => { clearTimeout(espera); espera = setTimeout(conferir, 250) })
  window.addEventListener('scroll', esconder, true)

  navegador.storage.onChanged.addListener(async (mudancas, area) => {
    if (area !== 'local' || !mudancas.configuracoes) return
    opcoes = await configuracoes.lerConfiguracoes()
  })
})()
