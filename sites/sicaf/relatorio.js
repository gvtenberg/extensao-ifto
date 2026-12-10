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
          const ehPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 // "%PDF"
          if (!resposta.ok || !ehPdf) throw new Error('O SICAF não devolveu o PDF.')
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

  ExtensaoIFTO.sicafRelatorio = { falhasDoSistema, textoDosErros, pedirComoAPagina, pegarPdf }
})()
