// v0.13.0: aviso da extensão nas páginas do Compras.gov.br durante a busca no SICAF (posto pelo fundo).
// v0.17.3 (pedido do usuário em 13/11/2026): a extensão clica sozinha em "Entrar com Gov.br" (o login no
// Gov.br continua sendo da pessoa) e, na Área de Trabalho, abre o SICAF pelo menu do usuário. Textos curtos;
// quando um passo não dá certo, o aviso diz exatamente onde clicar.
(function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Aviso do Compras.gov.br') // v0.49.0 (spec mensagens-console)
  const dados = globalThis.extensaoIftoAviso || {}
  const anterior = document.querySelector('[data-extensao-ifto="aviso-compras"]')
  // v0.37.0 (T299): a Área de Trabalho avisa de novo que abriu enquanto a tentativa anterior continua; trocar o
  // aviso deixava o novo parado em "Abrindo o SICAF…" (a tentativa escrevia no aviso já tirado). Fica o mesmo.
  if (anterior && dados.modo === 'areaDeTrabalho' && globalThis.extensaoIftoAbrindoSicaf) return
  if (anterior) anterior.remove()

  const TEXTOS = {
    login: 'Entrando com Gov.br para buscar o SICAF…',
    loginManual: 'Para buscar o SICAF, clique em "Entrar com Gov.br" (destacado abaixo).',
    loginGovBr: 'Entrando com o certificado SerproID… Depois leia o QR code e digite o código.',
    loginGovBrManual: 'Para entrar, clique em "Seu certificado digital em nuvem" e depois em "SerproID".',
    areaDeTrabalho: 'Abrindo o SICAF…',
    menuManual: 'Clique no seu nome (no alto, à direita) e depois em "SICAF". O resto é automático.',
    naoAbriu: 'O SICAF não abriu. Entre no Compras.gov.br com Gov.br, clique no seu nome (no alto, à direita) e depois em "SICAF". O resto é automático.'
  }
  // v0.43.0 (spec quadro-unico-e-cores, etapa 5): quadro de comum/quadro.js (IFTO, ×, Esc, foco, cores), agora
  // também movível (regra das janelas). No alto, no meio da página, como antes.
  // v0.43.0 (regra "fechar para o fluxo"): ×, Esc: a extensão para de clicar na página e apaga a busca guardada.
  let parado = false
  const quadro = globalThis.ExtensaoIFTO.quadro.criarQuadro({
    titulo: 'Busca do SICAF',
    pai: null,
    aoCancelar: () => {
      parado = true
      globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'sicafCancelar' }) // v0.44.0: comum/recado-fundo.js
      log('aviso do Compras.gov.br fechado pela pessoa; a extensão não clica mais.')
    },
    estilo: '.janela { top: 12px; left: calc(50% - min(280px, calc(50vw - 16px))); width: min(560px, calc(100vw - 32px)); }'
  })
  quadro.hospedeiro.dataset.extensaoIfto = 'aviso-compras'
  const texto = document.createElement('p')
  const escrever = chave => { texto.textContent = TEXTOS[chave] }
  quadro.corpo.append(texto)
  document.documentElement.append(quadro.hospedeiro)
  quadro.focar()

  // Depois de fechado, nenhuma espera termina: o fluxo para onde estava e não clica mais.
  const esperarOuParar = ms => new Promise(pronto => setTimeout(() => { if (!parado) pronto() }, ms))
  // Passos no console (F12), para saber onde parou se o SICAF não abrir.
  const registrar = passo => console.info('[extensão IFTO] Área de Trabalho:', passo)
  // Tenta várias vezes (as páginas montam os botões aos poucos).
  async function tentar (achar, vezes = 20) {
    for (let vez = 0; vez < vezes; vez++) {
      if (parado) return null
      const achado = achar()
      if (achado) return achado
      await esperarOuParar(500)
    }
    return null
  }

  if (dados.modo === 'login') {
    escrever(dados.clicar ? 'login' : 'loginManual')
    // Abre o cartão "Governo" e clica (ou só destaca) "Entrar com Gov.br".
    const cartao = document.querySelector('.br-card.governo')
    if (cartao && cartao.getAttribute('expanded') !== 'on') {
      const abrir = cartao.querySelector('button.expand')
      if (abrir) abrir.click()
    }
    tentar(() => document.querySelector('.br-card.governo button.is-primary')).then(entrar => {
      if (!entrar) { escrever('loginManual'); return }
      if (dados.clicar) { entrar.click(); return }
      entrar.style.outline = '4px solid #1E5E33'
      entrar.style.outlineOffset = '3px'
      entrar.scrollIntoView({ block: 'center' })
    })
  } else if (dados.modo === 'loginGovBr') {
    // v0.21.2: página de login do Gov.br › botão SerproID (fica na janela "Provedores de Certificados em
    // Nuvem"; o clique funciona mesmo com a janela fechada e passa pela verificação hCaptcha do Gov.br).
    escrever(dados.clicar ? 'loginGovBr' : 'loginGovBrManual')
    // v0.21.4 (T104 falhou): o clique só vale depois que a verificação hCaptcha do Gov.br carregou (o quadro
    // "data-hcaptcha-widget-id" aparece); antes disso o Gov.br ignora o clique e a página fica parada.
    const serproPronto = () => {
      const botao = document.getElementById('login-external-authentication-neoid')
      return botao && document.querySelector('iframe[data-hcaptcha-widget-id]') ? botao : null
    }
    tentar(serproPronto, 30).then(async serpro => {
      serpro = serpro || document.getElementById('login-external-authentication-neoid')
      if (!serpro) { escrever('loginGovBrManual'); return }
      if (dados.clicar) {
        serpro.click()
        // Se o Gov.br mostrar o erro da verificação ("Tente novamente"), o aviso diz onde clicar.
        await esperarOuParar(3000)
        const erro = document.getElementById('hcaptcha-error')
        if (erro && erro.style.display === 'flex') escrever('loginGovBrManual')
        return
      }
      const abrir = document.querySelector('#cert-digital-cloud button')
      if (abrir) { abrir.style.outline = '4px solid #1E5E33'; abrir.style.outlineOffset = '3px'; abrir.scrollIntoView({ block: 'center' }) }
    })
  } else if (dados.modo === 'areaDeTrabalho') {
    escrever('areaDeTrabalho')
    // A página pode avisar mais de uma vez que terminou de abrir: só uma tentativa por página.
    if (!globalThis.extensaoIftoAbrindoSicaf) {
      globalThis.extensaoIftoAbrindoSicaf = true
      peloMenu()
    }
  } else {
    escrever(TEXTOS[dados.modo] ? dados.modo : 'naoAbriu')
  }

  // v0.21.6: se o SICAF não abrir em 20 segundos, o aviso diz onde clicar (antes ficava parado em "Abrindo…").
  function peloMenu () {
    abrirSicafPeloMenu().then(async abriu => {
      if (abriu) await esperarOuParar(20000)
      escrever('menuManual')
    })
  }

  // v0.37.0 (T299): o menu pede o endereço do SICAF ao Compras e só depois chama window.open(endereço, '_blank');
  // como não foi a pessoa que clicou, o navegador barrava essa janela nova. Antes de clicar, a janela nova que a
  // página pedir vira esta mesma aba (no Firefox, pela função exportada para a página).
  function janelaNovaNaMesmaAba () {
    const abrirAqui = url => {
      const destino = url ? new URL(String(url), location.href) : null
      if (destino && /^https?:$/.test(destino.protocol)) { registrar('abrindo ' + destino.href.slice(0, 80)); location.assign(destino.href) }
      return null
    }
    if (window.wrappedJSObject && typeof exportFunction === 'function') window.wrappedJSObject.open = exportFunction(abrirAqui, window)
    else window.open = abrirAqui
  }

  // Menu do usuário (botão com o nome, no alto à direita) › SICAF.
  async function abrirSicafPeloMenu () {
    const ehSicaf = elemento => /\bSICAF\b/i.test(elemento.textContent || '') && (elemento.textContent || '').trim().length < 120
    // v0.37.0 (T260): qualquer link ou botão do menu aberto com "SICAF" (antes, só algumas classes).
    const itemDoSicaf = () => [...document.querySelectorAll('.systems a, .systems button, .system, .dropdown-menu a, .dropdown-menu button, [role="menu"] a, [role="menu"] button, [role="menuitem"], a[href*="sicaf" i]')].find(ehSicaf) ||
      [...document.querySelectorAll('a, button')].find(elemento => ehSicaf(elemento) && elemento.offsetParent)
    // O botão com o nome só aparece quando o login terminou (até 15 segundos).
    const menu = await tentar(() => document.getElementById('avatar-dropdown-trigger'), 30)
    if (!menu) { registrar('botão com o nome não apareceu'); return false }
    await esperarOuParar(1000)
    if (!itemDoSicaf()) menu.click()
    // A lista de sistemas do menu tem rolagem própria: rola aos poucos até o "SICAF" aparecer.
    const item = await tentar(() => {
      const achado = itemDoSicaf()
      const lista = document.querySelector('.systems')
      if (!achado && lista) lista.scrollTop = lista.scrollTop + lista.clientHeight >= lista.scrollHeight ? 0 : lista.scrollTop + 150
      if (achado) achado.scrollIntoView({ block: 'nearest' })
      return achado
    }, 30)
    if (!item) { registrar('item SICAF não apareceu no menu'); return false }
    // O clique vale no próprio item (ou no link/botão em volta dele), não num botão de dentro (ex.: favoritar).
    const clicavel = item.closest('a, button') || item
    registrar('clicando em ' + (clicavel.textContent || '').trim().slice(0, 60))
    // v0.37.0 (T260): o menu abre o SICAF numa janela nova, e o navegador barra janela aberta pela extensão
    // (não foi a pessoa que clicou): por isso o SICAF não abria. Com o endereço do link, abre na mesma aba;
    // no Firefox, a janela nova que a página pedir vira a mesma aba.
    const endereco = clicavel.getAttribute && clicavel.getAttribute('href')
    if (endereco && !/^(#|javascript:)/i.test(endereco)) {
      location.assign(new URL(endereco, location.href).href)
      return true
    }
    janelaNovaNaMesmaAba()
    clicavel.click()
    return true
  }
})()
