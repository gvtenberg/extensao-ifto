// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 2): captura do PDF de um relatório do SICAF, tirada de
// sites/sicaf/consulta.js para servir também aos outros relatórios e ao Nível I. O SICAF prepara o relatório e aperta
// um botão escondido ("abrirRelatorio") que envia o formulário; a extensão segura esse envio e faz o mesmo pedido,
// para receber o PDF aqui, sem abrir outra aba.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const log = ExtensaoIFTO.registro.criar('SICAF, relatório')

  function falhasDoSistema () {
    return [...document.querySelectorAll('.ui-growl-error, .ui-messages-error')].filter(item => /falha do sistema/i.test(item.textContent)).length
  }
  function textoDosErros () {
    return [...document.querySelectorAll('.ui-messages-error, .ui-message-error')].map(item => item.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ')
  }

  // Firefox: content.fetch faz o pedido como a própria página (mesmos cookies e origem); Chrome: fetch.
  function pedirComoAPagina (endereco, corpo) {
    const opcoes = { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo }
    if (globalThis.content && typeof globalThis.content.fetch === 'function' && typeof globalThis.cloneInto === 'function') {
      return globalThis.content.fetch(endereco, globalThis.cloneInto(opcoes, window))
    }
    return fetch(endereco, opcoes)
  }

  // Clica em "elemento" (link do relatório ou botão "Relatório") e devolve os bytes do PDF. limiteMs: tempo para o SICAF responder.
  function pegarPdf (elemento, limiteMs = 90000) {
    return new Promise((resolver, recusar) => {
      const falhasAntes = falhasDoSistema()
      const parar = () => { clearTimeout(tempo); clearInterval(vigia); document.removeEventListener('submit', aoEnviar, true) }
      const tempo = setTimeout(() => {
        parar()
        recusar(new Error(textoDosErros() || 'O SICAF demorou para gerar o PDF. Tente de novo.'))
      }, limiteMs)
      // v0.37.0 (T274): aviso de "falha do sistema" do SICAF depois do clique: dá para tentar de novo.
      const vigia = setInterval(() => {
        if (falhasDoSistema() <= falhasAntes) return
        parar()
        recusar(Object.assign(new Error('O SICAF respondeu "falha do sistema" várias vezes. Espere um pouco e tente de novo.'), { deNovo: true }))
      }, 500)
      async function aoEnviar (evento) {
        const botao = evento.submitter
        if (!botao || !/abrirRelatorio$/.test(botao.id || '')) return
        evento.preventDefault()
        evento.stopImmediatePropagation()
        parar()
        try {
          const formulario = evento.target
          const corpo = new URLSearchParams(new FormData(formulario, botao)).toString()
          const resposta = await pedirComoAPagina(formulario.action, corpo)
          const bytes = new Uint8Array(await resposta.arrayBuffer())
          if (!resposta.ok || !ExtensaoIFTO.ajudas.ehPdf(bytes)) throw new Error('O SICAF não devolveu o PDF.')
          resolver(bytes)
        } catch (erro) {
          recusar(erro)
        }
      }
      document.addEventListener('submit', aoEnviar, true)
      log('clicando em', elemento.id || elemento.textContent.trim().slice(0, 40))
      elemento.click()
    })
  }

  // v0.57.2: pegarPdf com novas tentativas quando o SICAF diz "falha do sistema" (falha.deNovo): espera 1 s antes de cada
  // uma. acharElemento() devolve o link ou botão de cada vez (a página pode ter se refeito). parou() vira verdadeiro quando
  // a página está saindo: devolve null. Antes, o mesmo laço em consulta.js (duas vezes).
  async function pegarPdfComNovasTentativas (acharElemento, { parou = () => false } = {}) {
    const tentativas = 3
    for (let vez = 0; vez < tentativas; vez++) {
      await ExtensaoIFTO.ajudas.esperar(1000)
      if (parou()) return null
      try { return await pegarPdf(acharElemento()) } catch (falha) { if (!falha.deNovo || vez === tentativas - 1) throw falha }
    }
    return null
  }

  // v0.57.2: escreve o CNPJ no campo da pesquisa do SICAF como a pessoa faria e clica em Pesquisar. O campo tem máscara
  // do próprio SICAF, que ao receber o foco reescreve o campo um pouco depois e podia apagar o número (T271): espera,
  // escreve e confere; só pesquisa com o número certo. aoPesquisar() avisa o fundo antes do clique.
  async function pesquisarCnpj ({ campo, botao, cnpj, mensagemSeRecusar, aoPesquisar }) {
    // v0.66.4: a marca semConsulta diz ao fundo que a página do SICAF não abriu a consulta (site fora do ar ou página mudada).
    if (!campo || !botao) throw Object.assign(new Error('Não encontrei o campo CNPJ na página do SICAF.'), { semConsulta: true })
    const { esperar, soDigitos } = ExtensaoIFTO.ajudas
    const { formatarCnpj } = ExtensaoIFTO.sicaf
    campo.focus()
    await esperar(400)
    for (const valor of [formatarCnpj(cnpj), cnpj]) {
      campo.value = valor
      for (const tipo of ['input', 'keyup', 'change']) campo.dispatchEvent(new Event(tipo, { bubbles: true }))
      await esperar(400)
      if (soDigitos(campo.value) === cnpj) break
    }
    if (soDigitos(campo.value) !== cnpj) throw new Error(mensagemSeRecusar)
    await aoPesquisar()
    botao.click()
  }

  ExtensaoIFTO.sicafRelatorio = { falhasDoSistema, textoDosErros, pedirComoAPagina, pegarPdf, pegarPdfComNovasTentativas, pesquisarCnpj }
})()
