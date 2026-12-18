// v0.56.0 (spec nomes-situacoes-apropriacao, etapas 2 e 3): na apropriação do Contratos.gov.br, as listas "Situação"
// (Principal, Dedução, Despesa Anular e Outros Lançamentos) mostram "código - nome". Só muda o texto que a pessoa vê:
// o valor da opção, que o site grava, continua sendo o código. O site refaz as listas depois de cada escolha (AJAX),
// então os nomes são postos de novo a cada mudança da página. Nada é enviado ao site.
(async function () {
  if (window.top !== window) return
  const { configuracoes, registro, situacoesApropriacao: situacoes } = globalThis.ExtensaoIFTO
  const log = registro.criar('apropriação') // v0.44.0 (spec mensagens-console)
  const opcoes = await configuracoes.lerConfiguracoes()
  if (opcoes.situacoesApropriacao === false) { log('nomes das situações desligados nas configurações'); return }

  const CODIGO = /^[A-Z]{3}\d{3}$/
  const listas = () => [...document.querySelectorAll('select')].filter(s => /codsit/.test(s.name + s.id))

  // "Nome da Situação:" que o site mostra para a lista: o elemento descricaoSituacao… (Dedução e Despesa Anular) ou
  // o texto ao lado do rótulo (aba Principal). "-" e "..." são o site esperando a resposta.
  function nomeDaPagina (lista) {
    const caixa = lista.closest('.box, .tab-pane') || document
    const alvo = caixa.querySelector('[id^="descricaoSituacao"]')
    let nome = alvo ? alvo.textContent : null
    if (nome === null) {
      const linha = lista.closest('.row')
      const rotulo = linha && [...linha.querySelectorAll('.label-title')].find(l => /Nome da Situa/i.test(l.textContent))
      nome = rotulo && rotulo.nextElementSibling ? rotulo.nextElementSibling.textContent : ''
    }
    nome = nome.replace(/\s+/g, ' ').trim()
    return /^[-.…\s]*$/.test(nome) ? '' : nome
  }

  // D3: o nome da página vale mais; se difere da lista da extensão, o console diz (uma vez por código e nome).
  const jaAvisados = new Set()
  function avisarDiferenca (codigo, nomeDaPag) {
    const chave = codigo + '|' + nomeDaPag
    if (!situacoes.nomeDiferente(codigo, nomeDaPag) || jaAvisados.has(chave)) return
    jaAvisados.add(chave)
    log(`situação ${codigo}: lista "${situacoes.NOMES[codigo]}", página "${nomeDaPag}"`)
  }

  function trocarTexto (elemento, texto) {
    if (elemento.textContent === texto) return false
    elemento.textContent = texto
    return true
  }

  function aplicar () {
    let mudou = 0
    for (const lista of listas()) {
      const daPagina = lista.value ? nomeDaPagina(lista) : ''
      if (daPagina) avisarDiferenca(lista.value, daPagina)
      for (const opcao of lista.options) {
        if (!CODIGO.test(opcao.value)) continue
        if (trocarTexto(opcao, situacoes.textoDaOpcao(opcao.value, opcao.value === lista.value ? daPagina : ''))) mudou++
      }
    }
    // Dedução usa select2: ele guarda o texto que leu uma vez, então o item escolhido e a lista aberta são trocados aqui.
    for (const item of document.querySelectorAll('.select2-selection__rendered, .select2-results__option')) {
      const codigo = item.textContent.trim()
      if (!CODIGO.test(codigo) || !situacoes.NOMES[codigo]) continue
      const caixa = item.closest('.select2-container')
      const lista = caixa && caixa.previousElementSibling
      const daPagina = lista && lista.tagName === 'SELECT' && lista.value === codigo ? nomeDaPagina(lista) : ''
      const texto = situacoes.textoDaOpcao(codigo, daPagina)
      if (trocarTexto(item, texto)) { mudou++; if (item.title !== undefined && item.hasAttribute('title')) item.title = texto }
    }
    return mudou
  }

  let espera = null
  const agendar = () => { clearTimeout(espera); espera = setTimeout(() => { const n = aplicar(); if (n) log('nomes postos em', n, 'opções') }, 150) }
  new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true })
  const primeiros = aplicar()
  log(`${listas().length} listas de situação; nomes postos em ${primeiros} opções`)
})()
