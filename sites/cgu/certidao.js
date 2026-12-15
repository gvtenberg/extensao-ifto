// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 4, D12): Portal de Certidões da CGU, aberto pela fila da consulta de
// habilitação. Marca "Ente Privado", digita o CNPJ (ou o CPF) e clica em Consultar; a pessoa resolve o captcha; na página do
// resultado, pega o PDF do botão "Relatório" (capturado por sites/cgu/captura-pdf.js) e devolve também o nome consultado e
// os links de sanção (CEIS, CNEP). O script nunca tenta resolver o captcha.
(async function () {
  if (globalThis.extensaoIftoCguRodando) return
  globalThis.extensaoIftoCguRodando = true
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { habilitacao, sei: { esperar } } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('habilitação, CGU')
  const pedido = await ExtensaoIFTO.recadoFundo.pedir({ tipo: 'habilitacaoQualPagina' })
  if (!pedido || pedido.fim || !pedido.documento) return
  const documento = pedido.documento
  const ehCpf = documento.replace(/\D/g, '').length === 11
  const mostrado = ehCpf ? habilitacao.formatarCpf(documento) : ExtensaoIFTO.regrasSicafCnpj.formatarCnpj(documento)
  const aviso = ExtensaoIFTO.avisoDoSite.criar({ nome: 'aviso-cgu', tipoParar: 'habilitacaoCancelar', titulo: 'Consulta de habilitação' })
  const dizer = texto => { aviso.textContent = texto }
  const entregar = resultado => ExtensaoIFTO.recadoFundo.pedir({ tipo: 'habilitacaoPaginaPronta', resultado })

  let pdf = ''
  window.addEventListener('message', evento => {
    if (evento.source !== window || !evento.data || evento.data.origem !== 'extensao-ifto-captura-pdf' || pdf) return
    const recebido = String(evento.data.base64 || '')
    if (recebido.startsWith('JVBERi')) pdf = recebido // só o que começa como PDF
  })

  const fim = Date.now() + (pedido.esperaMs || 300000)
  let digitou = false
  let clicouRelatorio = false
  dizer(`Extensão IFTO: consultando ${ehCpf ? 'o CPF' : 'o CNPJ'} ${ehCpf ? habilitacao.cpfParaConsole(documento) : mostrado} na CGU. Quando aparecer o desafio (captcha), resolva-o. Não feche esta aba.`)
  while (Date.now() < fim) {
    const botaoRelatorio = document.querySelector('button[id^="btnEmitirCertidao_"]')
    if (botaoRelatorio && !clicouRelatorio) {
      clicouRelatorio = true
      dizer('Extensão IFTO: resultado da CGU recebido. Pegando o PDF…')
      const nome = nomeConsultado()
      // v0.55.1: o resultado tem de ser do documento pedido.
      const lido = documentoConsultado()
      if (lido && lido !== documento.replace(/\D/g, '')) return entregar({ erro: 'A CGU mostrou outro documento. Tente de novo.' })
      const links = [...document.querySelectorAll('.grupo-linha a[href]')].map(link => link.href)
      log('resultado na página; links de sanção:', links.length)
      botaoRelatorio.click()
      for (let vez = 0; vez < 120 && !pdf; vez++) await esperar(500)
      if (!pdf) { log.erro('o PDF do relatório não chegou em 60 segundos'); return entregar({ erro: 'A CGU não entregou o PDF do relatório.' }) }
      return entregar({ arquivo: pdf, nome, links })
    }
    const campo = document.getElementById('cpfCnpj')
    if (campo && !digitou && !botaoRelatorio) { digitou = true; await preencher(campo) } // uma vez só
    await esperar(500)
  }
  log.erro('passou do tempo de espera do resultado')
  return entregar({ erro: 'Passou do tempo de espera. Resolva o desafio (captcha) mais depressa ou tente de novo.' })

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
    const numeros = achado ? achado[1].replace(/\D/g, '') : ''
    return numeros.length === 11 || numeros.length === 14 ? numeros : ''
  }
  function escrever (campo, valor) {
    const escritor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    escritor.call(campo, valor)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    campo.dispatchEvent(new Event('change', { bubbles: true }))
  }
  // "Ente Privado (Ex.: uso em licitações)", o documento no campo, "+" e Consultar.
  async function preencher (campo) {
    const enteDoRotulo = [...document.querySelectorAll('input[type="radio"]')].find(radio => /Ente Privado/i.test((radio.labels && radio.labels[0] && radio.labels[0].textContent) || ''))
    if (enteDoRotulo && !enteDoRotulo.checked) { enteDoRotulo.click(); await esperar(500) }
    escrever(campo, mostrado)
    await esperar(500)
    const adicionar = document.querySelector('button[title="Adicionar CPF/CNPJ"]')
    if (adicionar) { adicionar.click(); await esperar(500) }
    let consultar = document.getElementById('consultar')
    for (let vez = 0; vez < 20 && !consultar; vez++) { await esperar(500); consultar = document.getElementById('consultar') }
    if (!consultar) { log.erro('botão Consultar não encontrado'); return }
    log('documento digitado; clicando em Consultar')
    consultar.click()
  }
})()
