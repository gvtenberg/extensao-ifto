// Spec consulta-habilitacao-licitacao: configurações e janela "Consultar habilitação" no SEI (T579, T580).
// As consultas nos sites de fora (SICAF, CGU, Receita…) são manuais (T581 a T589); aqui só o que roda no SEI salvo.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, comConsola } = require('./ajudantes.js')
const { janelasAbertas, esperarJanela, clicarNaJanela } = require('./pecas-grupo-c.js')
const { esperarBotao, clicarNaBarra } = require('./ajudantes-janelas.js')

const ABERTO = 'paginas-sei/SEI - 23236.005567_2026-51.html' // processo aberto na GAC (fora da CCL)
const lerGuardado = (r, chave) => r.fundo.evaluate(async chave => (await chrome.storage.local.get(chave))[chave], chave) // eslint-disable-line no-undef
const escreverCnpj = (pagina, texto) => pagina.evaluate(texto => {
  const campo = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('input[type="text"]')
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
}, texto)

test('T579 – Configurações: "Sempre ligada" do SICAF saiu e o cartão "Consultar habilitação" aparece', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await r.contexto.newPage()
    await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html`, { waitUntil: 'load' })
    await pagina.waitForTimeout(500)
    const v = await pagina.evaluate(() => {
      const nomes = nome => [...document.querySelectorAll(`input[name="${nome}"]`)].map(i => i.value)
      const pasta = document.querySelector('[data-config="habilitacaoPasta"]')
      return { sicaf: nomes('incluirSicaf'), habilitacao: nomes('consultarHabilitacao'), pasta: pasta ? pasta.value : null, texto: document.body.textContent }
    })
    assert.deepEqual(v.sicaf, ['automatica', 'desligada'], 'SICAF sem "Sempre ligada"')
    assert.deepEqual(v.habilitacao, ['automatica', 'sempre', 'desligada'])
    assert.equal(v.pasta, 'Habilitação', 'pasta padrão')
    assert.match(v.texto, /CPF/, 'aviso do CPF')
  } finally { await r.fechar() }
})

test('T580 – Botão "Consultar habilitação" e a janela: caixas, CNPJ errado, nenhuma caixa; "Desligada" tira o botão', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { consultarHabilitacao: 'sempre' })
    const pagina = await abrirSei(r, ABERTO)
    const { achado, lista } = await esperarBotao(pagina, /^Consultar habilitação$/)
    assert.ok(achado, 'sem o botão: ' + lista.join(', ') + ' ' + r.consola.join(' | '))
    await clicarNaBarra(pagina, /^Consultar habilitação$/)
    const { janela, janelas } = await esperarJanela(pagina, /CNPJ da empresa/)
    assert.ok(janela, comConsola(r, janelas))
    const caixas = janela.caixas.map(c => [c.texto, c.marcada])
    assert.ok(caixas.length >= 8, 'uma caixa por consulta: ' + JSON.stringify(caixas))
    // v0.65.1: a linha do CNJ pelo CPF vem depois da CGU pelo CPF, marcada.
    const nomes = caixas.map(c => c[0])
    assert.equal(nomes.indexOf('CNJ (CPF do responsável legal)'), nomes.indexOf('CGU (CPF do responsável legal)') + 1, JSON.stringify(nomes))
    assert.ok(caixas.filter(c => /Simples/.test(c[0])).every(c => !c[1]), 'Simples desmarcado: ' + JSON.stringify(caixas))
    assert.ok(caixas.filter(c => !/Simples|Incluir no processo/.test(c[0])).every(c => c[1]), 'as demais marcadas: ' + JSON.stringify(caixas))
    assert.deepEqual(caixas.filter(c => /Salvar no computador|Incluir no processo/.test(c[0])), [['Salvar no computador', true], ['Incluir no processo', false]])
    // v0.66.3: "Desmarcar todas" e "Marcar todas" valem para as consultas, não para "Salvar" e "Incluir".
    const marcadas = async () => (await esperarJanela(pagina, /CNPJ da empresa/)).janela.caixas.filter(c => !/Salvar no computador|Incluir no processo/.test(c.texto)).map(c => c.marcada)
    await clicarNaJanela(pagina, 'Desmarcar todas')
    assert.ok((await marcadas()).every(m => !m), 'sobrou caixa marcada')
    await clicarNaJanela(pagina, 'Marcar todas')
    assert.ok((await marcadas()).every(m => m), 'faltou marcar')
    // CNPJ errado: o aviso aparece e nenhuma consulta começa.
    await escreverCnpj(pagina, '05929934000127')
    await clicarNaJanela(pagina, 'Consultar')
    await pagina.waitForTimeout(500)
    assert.ok((await janelasAbertas(pagina)).some(j => /CNPJ inválido/.test(j.texto)), 'sem o aviso do CNPJ')
    // CNPJ certo e nenhuma caixa marcada.
    await escreverCnpj(pagina, '05929934000126')
    await pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('label.escolha input[data-id]').forEach(i => { i.checked = false }))
    await clicarNaJanela(pagina, 'Consultar')
    await pagina.waitForTimeout(500)
    assert.ok((await janelasAbertas(pagina)).some(j => /Marque ao menos uma consulta/.test(j.texto)), 'sem o aviso das caixas')
    assert.equal(await lerGuardado(r, 'sicafTarefa'), undefined, 'a consulta começou sem dados válidos')
    // Fechar a janela parada não mexe em nada e "Desligada" tira o botão.
    await configurar(r, { consultarHabilitacao: 'desligada' })
    const outra = await abrirSei(r, ABERTO)
    await outra.waitForTimeout(2500)
    assert.ok(!(await botoesDaBarra(outra)).includes('Consultar habilitação'), 'botão com a opção Desligada')
  } finally { await r.fechar() }
})

// v0.65.1 (C10): o site do CNJ cai várias vezes ao dia. O SICAF (os CPFs inventados) e o site do CNJ são de mentira.
test('T900 – CNJ fora do ar: a linha fica "Não feito" com o link, e "Tentar de novo" consulta só o CNJ', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { consultarHabilitacao: 'sempre' })
    await r.fundo.evaluate(() => {
      /* eslint-disable no-undef, no-global-assign */
      pedidoDePermissao = () => ({ origins: [] })
      passoSicaf = async t => { t.cpfs = ['111.444.777-35', '529.982.247-25'] }
      globalThis.pedidosAoCnj = 0
      globalThis.cnjNoAr = false
      fetch = async (endereco, opcoes) => {
        if (!String(endereco).startsWith('https://www.cnj.jus.br/')) throw new Error('sem rede no teste')
        globalThis.pedidosAoCnj++
        if (!globalThis.cnjNoAr) return new Response('fora', { status: 503 })
        return new Response(opcoes.method === 'POST' ? "+:var res = ''; res;" : '%PDF-1.4 certidao')
      }
    })
    const pedidos = () => r.fundo.evaluate(() => globalThis.pedidosAoCnj)
    const pagina = await abrirSei(r, ABERTO)
    await esperarBotao(pagina, /^Consultar habilitação$/)
    await clicarNaBarra(pagina, /^Consultar habilitação$/)
    await esperarJanela(pagina, /CNPJ da empresa/)
    await escreverCnpj(pagina, '05929934000126')
    await pagina.evaluate(() => {
      const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
      for (const caixa of raiz.querySelectorAll('label.escolha input')) caixa.checked = caixa.dataset.id === 'cnj-cpf'
    })
    await clicarNaJanela(pagina, 'Consultar')
    const fora = await esperarJanela(pagina, /Não feito[\s\S]*O site do CNJ respondeu com erro \(503\)[\s\S]*Abrir o site[\s\S]*Tentar novamente/)
    assert.ok(fora.janela, comConsola(r, fora.janelas))
    assert.equal(await pedidos(), 1, 'o segundo CPF não é pedido com o site fora do ar')
    await r.fundo.evaluate(() => { globalThis.cnjNoAr = true })
    await clicarNaJanela(pagina, 'Tentar novamente')
    const voltou = await esperarJanela(pagina, /CNJ \(CPF do responsável legal\)\s*Pronto/)
    assert.ok(voltou.janela, comConsola(r, voltou.janelas))
    assert.equal(await pedidos(), 5)
    assert.doesNotMatch(voltou.janela.texto, /Abrir o site/)
    assert.doesNotMatch(voltou.janela.texto, /\bnull\b/)
  } finally { await r.fechar() }
})
