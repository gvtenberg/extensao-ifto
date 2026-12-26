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

// Abre a janela no processo, marca só as consultas pedidas e clica em "Consultar".
const consultarCom = async (r, marcadas, incluir = false) => {
  const pagina = await abrirSei(r, ABERTO)
  await esperarBotao(pagina, /^Consultar habilitação$/)
  await clicarNaBarra(pagina, /^Consultar habilitação$/)
  await esperarJanela(pagina, /CNPJ da empresa/)
  await escreverCnpj(pagina, '05929934000126')
  await pagina.evaluate(([marcadas, incluir]) => {
    const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
    for (const caixa of raiz.querySelectorAll('label.escolha input')) {
      if (caixa.dataset.id) caixa.checked = marcadas.includes(caixa.dataset.id)
      else if (/Incluir no processo/.test(caixa.parentElement.textContent)) caixa.checked = incluir
    }
  }, [marcadas, incluir])
  await clicarNaJanela(pagina, 'Consultar')
  return pagina
}
const verJanela = async (r, pagina, padrao) => {
  const { janela, janelas } = await esperarJanela(pagina, padrao)
  assert.ok(janela, padrao + ' ' + comConsola(r, janelas))
  return janela
}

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

// v0.66.4 (spec salvar-habilitacao): o Playwright grava todo download com nome aleatório; aqui a pasta é de mentira.
test('T946 – Arquivo que já está na pasta: "Cancelar", × e "Substituir"', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { consultarHabilitacao: 'sempre' })
    await r.fundo.evaluate(() => {
      /* eslint-disable no-undef, no-global-assign */
      pedidoDePermissao = () => ({ origins: [] })
      const passo = (id, nome) => async t => { comecar(t, [id]); t.nomes.receita = 'EMPRESA'; guardarArquivo(t, id, nome, 'JVBERg=='); marcarLinha(t, id, 'salvo') }
      passoTcu = passo('tcu', 'TCU - CNPJ.pdf')
      passoReceita = passo('receita', 'Receita - Comprovante de Inscrição.pdf')
      const disco = globalThis.disco = new Map()
      const itens = []
      const downloads = {
        download: async ({ filename, conflictAction }) => {
          let nome = '/casa/' + filename
          for (let n = 1; conflictAction !== 'overwrite' && disco.has(nome); n++) nome = ('/casa/' + filename).replace(/\.pdf$/, ` (${n}).pdf`)
          itens.push({ id: itens.length + 1, filename: nome, state: 'complete' })
          disco.set(nome, itens.length)
          return itens.length
        },
        search: async ({ id }) => itens.filter(item => item.id === id),
        removeFile: async id => { disco.delete(itens[id - 1].filename) },
        erase: async () => {},
        cancel: async () => {}
      }
      Object.defineProperty(navegador, 'downloads', { value: downloads, configurable: true })
    })
    const naPasta = () => r.fundo.evaluate(() => [...globalThis.disco].map(([nome, id]) => nome.split('/').pop() + ' ' + id))
    const consultar = (marcadas, incluir) => consultarCom(r, marcadas, incluir)
    const ver = (pagina, padrao) => verJanela(r, pagina, padrao)
    // Pasta vazia: salva sem perguntar.
    let pagina = await consultar(['tcu'])
    const primeira = await ver(pagina, /TCU[^:]*Salvo/)
    assert.match(primeira.texto, /Salvo em \/casa\//)
    await clicarNaJanela(pagina, 'Fechar')
    assert.deepEqual(await naPasta(), ['TCU - CNPJ.pdf 1'])
    // TCU repetido e Receita nova: a pergunta só mostra o TCU, e a Receita já está salva.
    pagina = await consultar(['tcu', 'receita'], true)
    const pergunta = await ver(pagina, /já estão na pasta da empresa/)
    assert.deepEqual(pergunta.botoes.map(b => b.texto).filter(texto => /[a-z]/i.test(texto)), ['Cancelar', 'Manter os dois', 'Substituir'])
    assert.doesNotMatch(pergunta.texto, /Receita/)
    assert.deepEqual(await naPasta(), ['TCU - CNPJ.pdf 1', 'Receita - Comprovante de Inscrição.pdf 3'])
    await clicarNaJanela(pagina, 'Cancelar')
    const fim = await ver(pagina, /Não salvo[\s\S]*Arquivos para incluir no processo/)
    assert.match(fim.texto, /Salvo em \/casa\//)
    assert.deepEqual(fim.caixas.map(c => [c.texto.replace(/ \(documento.*/, ''), c.marcada]), [['TCU - CNPJ.pdf', false], ['Receita - Comprovante de Inscrição.pdf', true]])
    await clicarNaJanela(pagina, 'Fechar')
    assert.equal((await naPasta()).length, 2, 'sobrou cópia depois de "Cancelar"')
    // × com a pergunta aberta: nenhuma cópia.
    pagina = await consultar(['tcu'])
    await ver(pagina, /já estão na pasta da empresa/)
    await clicarNaJanela(pagina, '×')
    await pagina.waitForTimeout(500)
    assert.deepEqual(await naPasta(), ['TCU - CNPJ.pdf 1', 'Receita - Comprovante de Inscrição.pdf 3'])
    // "Substituir": um arquivo só, o novo.
    pagina = await consultar(['tcu'])
    await ver(pagina, /já estão na pasta da empresa/)
    await clicarNaJanela(pagina, 'Substituir')
    await ver(pagina, /TCU[^:]*Salvo/)
    const depois = await naPasta()
    assert.equal(depois.length, 2)
    assert.ok(!depois.includes('TCU - CNPJ.pdf 1'), depois.join())
  } finally { await r.fechar() }
})

// v0.66.5 (spec consultas-em-paralelo, etapa 2): o TCU de mentira nunca responde.
test('T949 – "Pular" numa consulta que está rodando', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { consultarHabilitacao: 'sempre' })
    await r.fundo.evaluate(() => {
      /* eslint-disable no-undef, no-global-assign */
      pedidoDePermissao = () => ({ origins: [] })
      buscarTcu = (cnpjs, id, aoComecar) => { aoComecar(); return new Promise(() => {}) }
    })
    const pagina = await consultarCom(r, ['tcu'])
    const rodando = await verJanela(r, pagina, /TCU[^:]*Consultando…/)
    assert.ok(rodando.botoes.some(b => b.texto === 'Pular'), JSON.stringify(rodando.botoes))
    await pagina.waitForTimeout(3500) // a janela não se redesenha à toa: o botão continua o mesmo
    await clicarNaJanela(pagina, 'Pular')
    const fim = await verJanela(r, pagina, /Não feito[\s\S]*Você pulou esta consulta\.[\s\S]*Tentar novamente/)
    assert.ok(!fim.botoes.some(b => b.texto === 'Pular'))
  } finally { await r.fechar() }
})
// v0.66.7 (revisão das telas): o que a pessoa faz agora, o botão do SICAF e a gravação que falha sem refazer a consulta.
test('T960 – "Consultar habilitação": aviso do login do SICAF, "Pular o SICAF" e "Salvar novamente"', { skip: faltam(ABERTO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { consultarHabilitacao: 'sempre' })
    await r.fundo.evaluate(() => {
      /* eslint-disable no-undef, no-global-assign */
      pedidoDePermissao = () => ({ origins: [] })
      // O SICAF espera o login até a pessoa pular; o TCU chega na hora.
      passoSicaf = (t, ids) => comPular(t, ids, sinal => new Promise(resolver => {
        comecar(t, ids)
        t.frente.vez = novoPedido('')
        sinal.addEventListener('abort', () => { t.frente.vez = null; falharTodas(t, ids, PULOU); resolver() })
      }))
      passoTcu = async t => { globalThis.consultasDoTcu = (globalThis.consultasDoTcu || 0) + 1; comecar(t, ['tcu']); guardarArquivo(t, 'tcu', 'TCU - CNPJ.pdf', 'JVBERg=='); marcarLinha(t, 'tcu', 'salvo') }
      globalThis.gravacoes = 0
      gravarOlhandoODisco = async () => { await new Promise(resolver => setTimeout(resolver, 2000)); return ++globalThis.gravacoes === 1 ? { ok: false, motivo: 'disco cheio' } : { ok: true, id: 1, onde: 'Downloads/Habilitação', nomeMudado: '' } }
    })
    const pagina = await consultarCom(r, ['sicaf-situacao', 'sicaf-ativas', 'tcu'])
    const esperando = await verJanela(r, pagina, /Na aba do SICAF, entre com o Gov\.br, se o site pedir\.[\s\S]*SICAF – Situação do Fornecedor/)
    assert.equal(esperando.botoes.filter(b => b.texto === 'Pular o SICAF').length, 2, JSON.stringify(esperando.botoes))
    // O foco do teclado não se perde quando as linhas são redesenhadas.
    const raiz = () => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
    await pagina.evaluate(`(${raiz})().querySelectorAll('.pular')[1].focus()`)
    await r.fundo.evaluate(() => { trabalho.nomes.receita = 'EMPRESA DE TESTE' })
    await verJanela(r, pagina, /EMPRESA DE TESTE/)
    assert.equal(await pagina.evaluate(`(${raiz})().activeElement.dataset.id`), 'sicaf-ativas')
    await clicarNaJanela(pagina, 'Pular o SICAF')
    await verJanela(r, pagina, /Salvando…/)
    const falhou = await verJanela(r, pagina, /Não consegui salvar: TCU - CNPJ\.pdf\.[\s\S]*SICAF – Situação do Fornecedor/)
    assert.ok(falhou.botoes.some(b => b.texto === 'Salvar novamente'), JSON.stringify(falhou.botoes))
    await clicarNaJanela(pagina, 'Salvar novamente')
    const salvou = await verJanela(r, pagina, /Salvo em Downloads\/Habilitação\./)
    assert.doesNotMatch(salvou.texto, /Não consegui salvar/)
    assert.ok(!salvou.botoes.some(b => b.texto === 'Salvar novamente'))
    assert.equal(await r.fundo.evaluate(() => globalThis.consultasDoTcu), 1, 'a consulta foi refeita')
  } finally { await r.fechar() }
})
