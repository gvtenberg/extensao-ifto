// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 4, D12): Portal de Certidões da CGU, aberto pela fila da consulta de
// habilitação. Marca "Ente Privado", digita o CNPJ (ou o CPF) e clica em Consultar; a pessoa resolve o captcha; na página do
// resultado, pega o PDF do botão "Relatório" (capturado por sites/cgu/captura-pdf.js) e devolve também o nome consultado e
// os links de sanção (CEIS, CNEP). O script nunca tenta resolver o captcha.
(async function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { habilitacao, ajudas: { esperar } } = ExtensaoIFTO
  const inicio = await ExtensaoIFTO.habilitacaoPagina.comecarPagina('habilitação, CGU', 'extensaoIftoCguRodando', true)
  if (!inicio) return
  const { log, pedido } = inicio
  const documento = pedido.documento
  const ehCpf = ExtensaoIFTO.ajudas.soDigitos(documento).length === 11
  const mostrado = ehCpf ? habilitacao.formatarCpf(documento) : ExtensaoIFTO.regrasSicafCnpj.formatarCnpj(documento)
  const aviso = ExtensaoIFTO.avisoDoSite.criarAviso({ nome: 'aviso-cgu', tipoParar: 'habilitacaoCancelar', titulo: 'Consulta de habilitação' })
  const dizer = texto => { aviso.textContent = texto }
  const { entregarPagina, avisar } = ExtensaoIFTO.recadoFundo

  let pdf = ''
  window.addEventListener('message', evento => {
    if (evento.source !== window || !evento.data || evento.data.origem !== 'extensao-ifto-captura-pdf' || pdf) return
    const recebido = String(evento.data.base64 || '')
    if (recebido.startsWith('JVBERi')) pdf = recebido // só o que começa como PDF
  })

  // v0.66.5 (spec consultas-em-paralelo, R9): sem limite aqui; o fundo fecha a aba se a página não chegar ao "Consultar".
  let captchaNaTela = false
  let digitou = false
  let clicouRelatorio = false
  let passouPelaEntrada = false
  let voltouDoLogin = false
  dizer(`Extensão IFTO: consultando ${ehCpf ? 'o CPF' : 'o CNPJ'} ${ehCpf ? habilitacao.cpfParaConsole(documento) : mostrado} na CGU. Quando aparecer o desafio (captcha), resolva-o. Não feche esta aba.`)
  for (;;) {
    // v0.66.3: o site vai para a tela de login quando recusa um pedido dele. Volta à página inicial uma vez (usuário:
    // uma nova tentativa costuma passar); na segunda, não há o que esperar.
    if (location.pathname === '/signin') {
      const inicial = document.querySelector('a[href="/"]')
      if (!voltouDoLogin && inicial) {
        voltouDoLogin = true; passouPelaEntrada = false; digitou = false
        log('o site foi para a tela de login; volto à página inicial'); inicial.click(); await esperar(1000); continue
      }
      log.erro('o site foi para a tela de login; a consulta não foi feita')
      return entregarPagina({ erro: 'A CGU pediu login e não fez a consulta.' })
    }
    const temCaptcha = captchaEmPortugues()
    if (temCaptcha && !captchaNaTela) avisar({ tipo: 'habilitacaoEspera', pessoa: true })
    captchaNaTela = temCaptcha
    const botaoRelatorio = document.querySelector('button[id^="btnEmitirCertidao_"]')
    if (botaoRelatorio && !clicouRelatorio) {
      clicouRelatorio = true
      dizer('Extensão IFTO: resultado da CGU recebido. Pegando o PDF…')
      const nome = nomeConsultado()
      // v0.55.1: o resultado tem de ser do documento pedido.
      const lido = documentoConsultado()
      if (lido && lido !== ExtensaoIFTO.ajudas.soDigitos(documento)) return entregarPagina({ erro: 'A CGU mostrou outro documento. Tente de novo.' })
      const links = [...document.querySelectorAll('.grupo-linha a[href]')].map(link => link.href)
      log('resultado na página; links de sanção:', links.length)
      botaoRelatorio.click()
      for (let vez = 0; vez < 120 && !pdf; vez++) await esperar(500)
      if (!pdf) { log.erro('o PDF do relatório não chegou em 60 segundos'); return entregarPagina({ erro: 'A CGU não entregou o PDF do relatório.' }) }
      return entregarPagina({ arquivo: pdf, nome, links })
    }
    // v0.66.3: aberto direto, o formulário manda para o login; o site só o aceita vindo da página inicial (usuário).
    const entrada = document.querySelector('a[href="/consulta-certidao"] button')
    if (entrada && !passouPelaEntrada) { passouPelaEntrada = true; await esperar(1000); log('página inicial; abrindo a consulta de entes privados'); entrada.click() }
    // v0.66.3: nada vem marcado, e o campo do documento só existe depois de escolher "Ente Privado".
    const ente = [...document.querySelectorAll('input[type="radio"]')].find(radio => /Ente Privado/i.test((radio.labels && radio.labels[0] && radio.labels[0].textContent) || ''))
    if (ente && !ente.checked) { ente.click(); await esperar(500) }
    const campo = document.getElementById('cpfCnpj')
    if (campo && !digitou && !botaoRelatorio) { digitou = true; await preencher(campo) } // uma vez só
    await esperar(500)
  }

  // v0.66.3 (usuário): o captcha da CGU vem no idioma do navegador; a extensão escolhe português e clica em "Apply".
  // Ele pode estar num quadro escondido da página (shadow root), por isso a procura entra neles. true = há captcha na tela.
  function captchaEmPortugues (raiz = document) {
    const lista = raiz.querySelector('#amzn-captcha-lang-select')
    if (lista && lista.value !== 'pt') {
      lista.value = 'pt'
      for (const tipo of ['input', 'change']) lista.dispatchEvent(new Event(tipo, { bubbles: true }))
      const aplicar = raiz.querySelector('.amzn-captcha-lang-apply')
      if (aplicar) { log('captcha em outro idioma; mudo para português'); aplicar.click() }
    }
    let achou = Boolean(lista)
    for (const elemento of raiz.querySelectorAll('*')) {
      const dentro = elemento.openOrClosedShadowRoot || (globalThis.chrome && globalThis.chrome.dom ? globalThis.chrome.dom.openOrClosedShadowRoot(elemento) : elemento.shadowRoot)
      if (dentro && captchaEmPortugues(dentro)) achou = true
    }
    return achou
  }

  // "Consultado: NOME CPF/CNPJ: número" da página do resultado.
  function nomeConsultado () {
    const texto = (document.querySelector('.certidao-requerente') || {}).textContent || ''
    const achado = /Consultado:\s*(.*?)\s*CPF\/CNPJ/i.exec(texto.replace(/\s+/g, ' '))
    return achado ? achado[1].trim() : ''
  }
  // CNPJ (14) ou CPF (11) inteiro depois de "CPF/CNPJ:"; mascarado ou ausente = '' (não dá para conferir).
  function documentoConsultado () {
    const texto = (document.querySelector('.certidao-requerente') || {}).textContent || ''
    const achado = /CPF\/CNPJ\s*:?\s*([\d./-]+)/i.exec(texto.replace(/\s+/g, ' '))
    const numeros = achado ? ExtensaoIFTO.ajudas.soDigitos(achado[1]) : ''
    return numeros.length === 11 || numeros.length === 14 ? numeros : ''
  }
  // As certidões marcadas, o documento no campo, "+" e Consultar.
  async function preencher (campo) {
    // v0.66.3: o site só consulta com uma certidão marcada; com mais de uma na lista, nenhuma vem marcada.
    const certidoes = () => [...document.querySelectorAll('table input[type="checkbox"]')]
    for (let vez = 0; vez < 20 && !certidoes().length; vez++) await esperar(500)
    for (const caixa of certidoes()) if (!caixa.checked) caixa.click()
    ExtensaoIFTO.ajudas.escreverNoCampo(campo, mostrado)
    await esperar(500)
    const adicionar = document.querySelector('button[title="Adicionar CPF/CNPJ"]')
    if (adicionar) { adicionar.click(); await esperar(500) }
    let consultar = document.getElementById('consultar')
    for (let vez = 0; vez < 20 && !consultar; vez++) { await esperar(500); consultar = document.getElementById('consultar') }
    if (!consultar) { log.erro('botão Consultar não encontrado'); return }
    log('documento digitado; clicando em Consultar')
    consultar.click()
    avisar({ tipo: 'habilitacaoEspera' })
  }
})()
