// v0.40.0 (spec instrumento-cobranca, etapa 2): aviso na aba do Contratos.gov.br aberta pela busca do Instrumento
// de Cobrança. A entrada (Gov.br) é sempre da pessoa: a extensão só explica o que fazer.
(function () {
  const dados = globalThis.extensaoIftoAviso || {}
  const textos = {
    entrar: 'Extensão IFTO: entrando com gov.br para procurar o contrato…',
    entrarManual: 'Extensão IFTO: clique em "Entrar com gov.br" (destacado) para procurar o contrato.',
    login: 'Extensão IFTO: entre no Contratos.gov.br (botão "Entrar com gov.br"). Depois da entrada, a extensão volta sozinha para a lista de Instrumentos de Cobrança do contrato.',
    naoAbriu: 'Extensão IFTO: o Contratos.gov.br não abriu a lista de Instrumentos de Cobrança do contrato. Abra o endereço abaixo nesta aba; a busca continua sozinha.'
  }
  let hospedeiro = document.querySelector('[data-extensao-ifto="aviso-ic"]')
  if (!hospedeiro) {
    hospedeiro = document.createElement('div')
    hospedeiro.dataset.extensaoIfto = 'aviso-ic'
    hospedeiro.attachShadow({ mode: 'open' }).append(document.createElement('div'))
    document.documentElement.append(hospedeiro)
  }
  const caixa = hospedeiro.shadowRoot.firstChild
  caixa.textContent = textos[dados.modo] || textos.login
  if (dados.modo === 'naoAbriu' && dados.endereco) {
    const link = document.createElement('a')
    link.href = dados.endereco
    link.textContent = dados.endereco
    link.style.cssText = 'display:block;margin-top:6px;color:#1E5E33;word-break:break-all;'
    caixa.append(link)
  }
  if (dados.modo === 'entrar') {
    // v0.40.0 (D45): clica em "Entrar com gov.br" uma vez (o login no Gov.br continua sendo da pessoa).
    ;(async () => {
      let botao = null
      for (let vez = 0; vez < 20 && !botao; vez++) { botao = document.getElementById('acessogov'); if (!botao) await new Promise(resolver => setTimeout(resolver, 500)) }
      if (!botao) { caixa.textContent = textos.entrarManual; return }
      if (dados.clicar) { botao.click(); return }
      caixa.textContent = textos.entrarManual
      botao.style.outline = '4px solid #1E5E33'
      botao.scrollIntoView({ block: 'center' })
    })()
  }
  caixa.setAttribute('style', 'position:fixed;z-index:2147483000;bottom:12px;left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 32px));padding:12px 14px;border-radius:10px;background:#FFF6D6;color:#1B2420;border:2px solid #B7791F;box-shadow:0 6px 20px rgba(0,0,0,.2);font:14px/1.5 system-ui,sans-serif;')
})()
