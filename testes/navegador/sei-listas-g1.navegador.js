// Grupo G (etapa 5, parte 2): busca do SICAF pelas janelas do CNPJ e das notas (filial sem SICAF, SICAF que já está no processo).
// Os sites de fora (SICAF, Simples, TCU) são servidos por este arquivo, como em sites-externos.navegador.js; nada sai do navegador.
/* global chrome */
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')

// O Chromium do teste não dá as permissões opcionais dos sites: a cópia da extensão deste processo já vem com elas.
// Precisa vir antes de ajudantes.js, que lê montarPasta ao carregar.
const empacotar = require('../../scripts/empacotar-chrome.js')
const montarOriginal = empacotar.montarPasta
empacotar.montarPasta = destino => {
  montarOriginal(destino)
  const arq = path.join(destino, 'manifest.json')
  const m = JSON.parse(fs.readFileSync(arq, 'utf8'))
  m.host_permissions = [...m.host_permissions, ...(m.optional_host_permissions || [])]
  m.permissions = [...m.permissions, ...(m.optional_permissions || [])]
  fs.writeFileSync(arq, JSON.stringify(m))
}
const { abrirNavegador, abrirSei, configurar, faltam, textoSalvo, comConsola } = require('./ajudantes.js')
const { janelasAbertas, esperarJanela, clicarNaJanela, esperarBotao, clicarNaBarra, abrirProcesso } = require('./pecas-grupo-c.js')
const pdfTexto = require('../../comum/pdf-texto.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const SICAF_VAZIO = 'pagina-compras/SICAF - Sistema de Cadastramento Unificado de Fornecedores2.html'
const SICAF_RESULTADO = 'pagina-compras/SICAF - Sistema de Cadastramento Unificado de Fornecedores3.html'
const SIMPLES_FORMULARIO = 'simples-nacional/Simples Nacional_files/consultaoptantes_p1CI.html'
const SIMPLES_RESULTADO = 'simples-nacional/Simples Nacional2_files/ConsultarCnpj_ZwC_.html'

const MATRIZ = '05.929.934/0001-26'
const FILIAL = '05.929.934/0002-07'
const NOME = 'EMPRESA DAS FATURAS LTDA'

const limpar = html => html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+=("[^"]*"|'[^']*')/gi, '')
const comScript = (html, js) => html.replace(/<\/body>/i, `<script>${js}</script></body>`)
const pagina = html => ({ status: 200, contentType: 'text/html; charset=utf-8', body: Buffer.from(html, 'utf8') })
const pdf = linhas => Buffer.from(pdfTexto.gerarPdf(linhas.map(texto => ({ estilo: 'texto', texto }))))
// O link "Situação do Fornecedor" aperta o botão escondido "abrirRelatorio" (o que o programa do site faz).
const SCRIPT_SICAF = `document.addEventListener('click', e => {
  const a = e.target.closest('a[id$=":detalharLink"]')
  if (!a) return
  e.preventDefault()
  document.getElementById('form').requestSubmit(document.getElementById('form:componentAbrirRelatorio:abrirRelatorio'))
})`
const SCRIPT_SIMPLES = `document.addEventListener('click', e => {
  if (!e.target.closest('#btnMaisInfo')) return
  e.preventDefault()
  setTimeout(() => { document.getElementById('maisInfoComplementar').innerHTML = '<p>Opções pelo Simples Nacional em Períodos Anteriores: Não Existem</p>' }, 300)
})`

// Serve SICAF e Simples. s.semSicaf: CNPJs (só números) que o SICAF não acha ("filial sem SICAF"). Pedidos em s.pedidos.
async function sitesFalsos (r, s = {}) {
  s.pedidos = []
  s.semSicaf = s.semSicaf || []
  await r.contexto.route(u => /^(www3\.comprasnet\.gov\.br|consopt\.www8\.receita\.fazenda\.gov\.br|certidoes-apf\.apps\.tcu\.gov\.br)$/.test(u.hostname), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    const site = url.hostname.startsWith('www3') ? 'sicaf' : url.hostname.startsWith('consopt') ? 'simples' : 'tcu'
    const corpo = pedido.postData() || ''
    s.pedidos.push({ site, metodo: pedido.method(), caminho: url.pathname, corpo })
    if (site === 'sicaf') {
      if (!/consultarSituacaoFornecedor/i.test(url.pathname)) return rota.fulfill(pagina('<html><body>SICAF</body></html>'))
      const decodificado = decodeURIComponent(corpo).replace(/\+/g, ' ')
      if (pedido.method() === 'POST' && /abrirRelatorio/.test(decodificado)) {
        const cnpj = s.ultimoCnpj || MATRIZ
        return rota.fulfill({ status: 200, contentType: 'application/pdf', body: pdf(['Sistema de Cadastramento Unificado de Fornecedores - SICAF', 'Dados do Fornecedor', `CNPJ: ${cnpj} DUNS®: 1`, `Razão Social: ${NOME}`, 'Nome Fantasia:', 'Situação do Fornecedor: Credenciado']) })
      }
      if (pedido.method() === 'POST') {
        const digitado = (decodificado.match(/cnpjPesquisa=([\d./-]+)/) || [])[1] || ''
        const numeros = digitado.replace(/\D/g, '')
        if (s.semSicaf.includes(numeros)) return rota.fulfill(pagina(limpar(textoSalvo(SICAF_VAZIO)).replace(/<\/body>/i, '<div class="ui-messages-error">Nenhum fornecedor encontrado para o CNPJ informado.</div></body>')))
        s.ultimoCnpj = digitado.length === 14 ? digitado : numeros.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
        const html = textoSalvo(SICAF_RESULTADO).replace(/14\.159\.957\/0006-02 - HM COMERCIO IMPORTACAO E EXPORTACAO LTDA\./g, `${s.ultimoCnpj} - ${NOME}`).replace(/14\.159\.957\/0006-02/g, s.ultimoCnpj)
        return rota.fulfill(pagina(comScript(limpar(html), SCRIPT_SICAF)))
      }
      return rota.fulfill(pagina(limpar(textoSalvo(SICAF_VAZIO))))
    }
    if (site === 'simples') {
      if (url.pathname !== '/consultaoptantes') return rota.fulfill({ status: 404, body: '' })
      if (pedido.method() !== 'POST') return rota.fulfill(pagina(limpar(textoSalvo(SIMPLES_FORMULARIO))))
      const digitado = new URLSearchParams(corpo).get('Cnpj') || ''
      const html = textoSalvo(SIMPLES_RESULTADO).replace(/14\.159\.957\/0001-90/g, MATRIZ).replace(/HM COMERCIO IMPORTACAO E EXPORTACAO LTDA\./g, NOME).replace(/value="\d*" id="hdnCnpj"/, `value="${digitado}" id="hdnCnpj"`)
      return rota.fulfill(pagina(comScript(limpar(html), SCRIPT_SIMPLES)))
    }
    return rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cnpj: '05929934000126', razaoSocial: NOME, certidoes: [{ tipo: 'TCU', situacao: 'NADA_CONSTA' }] }) }).catch(() => {})
  })
  r.contexto.on('page', p => p.on('console', m => { if (/Extens[aã]o IFTO|extensão IFTO/i.test(m.text())) r.consola.push(m.text()) }))
  return s
}

// Menu do botão direito "Incluir documentos deste CNPJ": o fundo leva o CNPJ para a aba do SEI (como em sei-sicaf.navegador.js).
async function menuDoCnpj (r, texto) {
  await r.fundo.evaluate(async texto => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(texto)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    // eslint-disable-next-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto, origem: 'menu', endereco: aba.url, textoDoDocumento: '' }, aba)
  }, texto)
}
const SEM_PAGINAS = faltam(DUAS_FATURAS, SICAF_VAZIO, SICAF_RESULTADO, SIMPLES_FORMULARIO, SIMPLES_RESULTADO)

test('T349 – Filial sem SICAF: o cartão mostra o erro e "Buscar a matriz"; a matriz volta com o PDF e aviso amarelo, sem buscar o resto de novo', { skip: SEM_PAGINAS }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { incluirSicaf: 'sempre', documentosCnpj: 'sicaf,simples', instrumentoCobranca: false, copiaSicaf: false, copiaConsulta: false })
    const s = await sitesFalsos(r, { semSicaf: [FILIAL.replace(/\D/g, '')] })
    const pag = await abrirProcesso(r, DUAS_FATURAS)
    await esperarBotao(pag, /^Incluir SICAF$/)
    await menuDoCnpj(r, FILIAL)
    let { janela, janelas } = await esperarJanela(pag, /CNPJ da empresa/)
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanela(pag, 'Incluir')
    ;({ janela, janelas } = await esperarJanela(pag, /Buscar a matriz/, 90000))
    assert.ok(janela, comConsola(r, janelas))
    // Cartão da filial: erro do SICAF e o botão com a matriz (8 primeiros números + 0001).
    assert.match(janela.texto, /05\.929\.934\/0002-07 SICAF: Nenhum fornecedor encontrado/, janela.texto)
    assert.ok(janela.botoes.some(b => b.texto === 'Buscar a matriz ' + MATRIZ), JSON.stringify(janela.botoes))
    assert.match(janela.texto, /Simples Nacional obtido agora/, 'o Simples já estava na janela: ' + janela.texto)
    const simplesAntes = s.pedidos.filter(p => p.site === 'simples' && p.metodo === 'POST').length
    const sicafAntes = s.pedidos.filter(p => p.site === 'sicaf' && p.metodo === 'POST').length
    assert.equal(simplesAntes, 1)
    await clicarNaJanela(pag, 'Buscar a matriz ' + MATRIZ)
    ;({ janela, janelas } = await esperarJanela(pag, /SICAF da matriz 05\.929\.934\/0001-26: a filial não tem SICAF próprio/, 90000))
    assert.ok(janela, comConsola(r, janelas))
    // Mesma janela, com o PDF do SICAF da matriz no lugar do que faltou; sem o botão da matriz.
    assert.ok(!janela.botoes.some(b => /Buscar a matriz/.test(b.texto)), 'o botão da matriz continuou: ' + janela.texto)
    assert.match(janela.texto, /Sicaf EMPRESA DAS FATURAS LTDA \(com o PDF\)/, janela.texto)
    assert.ok(!/sem PDF/.test(janela.texto), 'o Sicaf continuou sem PDF: ' + janela.texto)
    // Aviso amarelo (classe aviso amarelo no shadow DOM).
    const amarelos = await pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].flatMap(q => [...q.shadowRoot.querySelectorAll('.aviso.amarelo')].filter(a => !a.hidden).map(a => a.textContent.trim())))
    assert.ok(amarelos.some(a => /SICAF da matriz 05\.929\.934\/0001-26/.test(a)), 'aviso amarelo: ' + JSON.stringify(amarelos))
    // Só o SICAF da matriz foi pesquisado; o Simples não foi buscado de novo.
    assert.equal(s.pedidos.filter(p => p.site === 'simples' && p.metodo === 'POST').length, simplesAntes, 'o Simples foi buscado de novo')
    const pesquisas = s.pedidos.filter(p => p.site === 'sicaf' && p.metodo === 'POST' && !/abrirRelatorio/.test(decodeURIComponent(p.corpo)))
    assert.match(decodeURIComponent(pesquisas.at(-1).corpo), /cnpjPesquisa=(05\.929\.934\/0001-26|05929934000126)/, 'pesquisou a matriz')
    assert.ok(s.pedidos.filter(p => p.site === 'sicaf' && p.metodo === 'POST').length > sicafAntes)
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI sem confirmação')
  } finally { await r.fechar() }
})
