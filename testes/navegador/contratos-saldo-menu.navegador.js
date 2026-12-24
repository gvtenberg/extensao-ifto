// v0.60.1 (spec consulta-direta-saldo-empenho, etapa 4): menu "Consultar Saldo Empenho" no Contratos.gov.br falso (página
// salva de Minutas de Empenho; as respostas de busca, id, subelementos e saldo são montadas aqui). Nada é salvo.
const test = require('node:test')
const assert = require('node:assert')
require('./ajudantes.js').liberarPermissoesOpcionais(['*://contratos.sistema.gov.br/*', '*://contratos.comprasnet.gov.br/*'])
const { abrirNavegador, configurar, faltam, lerSalvo, respostaHtml, esperar } = require('./ajudantes.js')

const PAGINA = 'paginas-contratos-ic-2026-12/contratos-pesquisa-empenhos-modulo-gestao-orcamentaria.html'
const FALTA = faltam(PAGINA)
const NUMERO = '2026NE000006'
const COMECO = `${new Date().getFullYear()}NE`
const linha = (ug, credor) => ['<input type="checkbox"><script>window.x=1</script>', '158131 - IF DO TOCANTINS', `<span>\n\t${ug}\n</span>`, `<span>${credor}</span>`, 'Pregão', `<span>${NUMERO}</span>`, 'Ações']
const PALMAS = linha('158336 - IFTO/CAMPUS PALMAS', '04.795.101/0001-57 - FENIX ASSESSORIA LTDA')
const REITORIA = linha('158131 - IF DO TOCANTINS', '14.211.195/0001-23 - BALMANT VIAGENS')
const IDS = { 158336: 14236723, 158131: 14220335 }
const SUBS = { 14236723: [{ id: 3007, descricao_subelemento: '17 - TIC' }, { id: 3016, descricao_subelemento: '26 - ENERGIA' }], 14220335: [{ id: 3196, descricao_subelemento: '02 - LIMPEZA' }] }
const SALDOS = { '14236723/3007': '50,95', '14236723/3016': '4.413,00', '14236723/0': '9.999,00', '14220335/3196': '160.047,20', '14220335/0': '1,00' }

async function servir (r, estado) {
  Object.assign(estado, { pedidos: [], ...estado })
  const json = corpo => ({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) })
  const texto = corpo => ({ status: 200, contentType: 'text/plain', body: corpo })
  await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), async rota => {
    const pedido = rota.request()
    const url = new URL(pedido.url())
    const dados = new URLSearchParams(pedido.postData() || '')
    estado.pedidos.push(`${pedido.method()} ${url.host.split('.')[1]} ${url.pathname}${url.search}`)
    if (url.pathname === '/empenho/minuta' && pedido.method() === 'GET') return rota.fulfill(respostaHtml(lerSalvo(PAGINA)))
    if (url.pathname === '/empenho/minuta/search' && /^\?ano_criacao=\d{4}$/.test(url.search)) return rota.fulfill(json({ data: dados.get('search[value]') === NUMERO ? estado.minutas : [] }))
    if (url.pathname === '/api/empenho/autocomplete/select2') {
      estado.ultimoId = Object.fromEntries(dados)
      return rota.fulfill(json([{ id: IDS[dados.get('unidade_id')], numero: dados.get('query') }]))
    }
    if (url.pathname === '/dashboard') {
      if (estado.semEntrada) return rota.fulfill({ status: 401, body: '' }) // o site falso não redireciona pedidos do fundo
      return rota.fulfill(respostaHtml('<meta name="csrf-token" content="segredo">'))
    }
    if (url.pathname === '/listasubelementoparainstrumentocobranca') {
      assert.equal(pedido.headers()['x-csrf-token'], 'segredo')
      return rota.fulfill(json({ current_page: 1, last_page: 1, data: SUBS[dados.get('empenho_id')] }))
    }
    const saldo = /^\/consultasaldocontabilempenho\/(.+)$/.exec(url.pathname)
    if (saldo) {
      if (estado.atraso) await new Promise(resolver => setTimeout(resolver, estado.atraso))
      if (estado.siafiFora) return rota.fulfill(texto(SALDOS[saldo[1].replace(/\/\d+$/, '/0')]))
      return rota.fulfill(saldo[1] === estado.falha ? { status: 500, body: 'erro' } : texto(SALDOS[saldo[1]]))
    }
    return rota.fulfill(respostaHtml(''))
  })
}

async function comMenu (estado, tarefa) {
  const r = await abrirNavegador()
  try {
    await servir(r, estado)
    await configurar(r, {})
    const aba = await r.contexto.newPage()
    aba.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
    await aba.goto('https://contratos.comprasnet.gov.br/empenho/minuta')
    await aba.locator('[data-extensao-ifto="menu-saldo"] a').evaluate(a => a.click())
    await tarefa({ r, aba, estado, procurar: numero => procurar(aba, numero) })
  } finally { await r.fechar() }
}
const janela = aba => aba.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="saldo-empenho"]')
  if (!h) return { texto: '', botoes: [] }
  return { texto: h.shadowRoot.querySelector('.janela').innerText.replace(/\s+/g, ' '), botoes: [...h.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) }
})
async function esperarTexto (aba, padrao) {
  let j
  await esperar(aba, async () => padrao.test((j = await janela(aba)).texto), 150)
  assert.match(j.texto, padrao)
  return j
}
const procurar = (aba, numero) => aba.evaluate(n => {
  const raiz = document.querySelector('[data-extensao-ifto="saldo-empenho"]').shadowRoot
  raiz.querySelector('input').value = n
  ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Procurar').click()
}, numero)
const clicar = (aba, texto) => aba.evaluate(t => [...document.querySelector('[data-extensao-ifto="saldo-empenho"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.includes(t)).click(), texto)

test('T694, T705 – Menu "Consultar Saldo Empenho": número curto, a UG 158336 primeiro, saldo pela soma dos subelementos; o mesmo número em outra UG tem outro saldo', { skip: FALTA }, async () => {
  await comMenu({ minutas: [REITORIA, PALMAS] }, async ({ aba, estado, procurar }) => {
    assert.equal(await aba.evaluate(() => document.querySelector('[data-extensao-ifto="menu-saldo"]').previousElementSibling.textContent.trim()), 'Empenho')
    await procurar('2026NE6')
    const j = await esperarTexto(aba, /Escolha o empenho/)
    const empenhos = j.botoes.filter(b => b.startsWith('2026NE6 '))
    assert.deepEqual(empenhos, ['2026NE6 · UG 158336 - IFTO/CAMPUS PALMAS · FENIX ASSESSORIA LTDA', '2026NE6 · UG 158131 - IF DO TOCANTINS · BALMANT VIAGENS'])
    assert.ok(!estado.pedidos.some(p => /consultasaldo/.test(p)), 'leu saldo sem a pessoa escolher')
    await clicar(aba, 'UG 158336')
    const q = await esperarTexto(aba, /Saldo: R\$ 4\.463,95/)
    assert.match(q.texto, /17 - TIC: R\$ 50,95 26 - ENERGIA: R\$ 4\.413,00/)
    assert.doesNotMatch(q.texto, /9\.999/)
    // v0.60.3: "Trocar UG/UASG" e "Limpar" na mesma linha, do mesmo tamanho, com cores diferentes.
    const [trocar, limpar] = await aba.evaluate(() => ['Trocar UG/UASG', 'Limpar'].map(texto => {
      const botao = [...document.querySelector('[data-extensao-ifto="saldo-empenho"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent === texto)
      const { top, width, height } = botao.getBoundingClientRect()
      return { caixa: [top, width, height].map(Math.round), raio: getComputedStyle(botao).borderRadius, cor: getComputedStyle(botao).color }
    }))
    assert.deepEqual(trocar.caixa, limpar.caixa)
    assert.equal(trocar.raio, limpar.raio)
    assert.notEqual(trocar.cor, limpar.cor)
    assert.ok(trocar.caixa[2] >= 36 && trocar.caixa[1] < 210, trocar.caixa.join())
    // v0.60.3: a lista some depois da escolha; o botão a mostra outra vez.
    assert.doesNotMatch(q.texto, /Escolha o empenho/)
    assert.deepEqual(q.botoes.filter(b => !/^[–×]$/.test(b)), ['Procurar', '▼ Mostrar a lista completa (2)', 'Trocar UG/UASG', 'Limpar'])
    assert.deepEqual(estado.ultimoId, { fornecedor: '04.795.101/0001-57 - FENIX ASSESSORIA LTDA', unidade_id: '158336', query: NUMERO })
    await clicar(aba, 'Mostrar a lista completa')
    assert.ok((await esperarTexto(aba, /Escolha o empenho/)).botoes.includes('▲ Esconder a lista completa'))
    // A seta para baixo é verdadeira: a lista abre logo abaixo do botão.
    assert.ok(await aba.evaluate(() => {
      const [botao, lista] = ['Esconder a lista', 'UG 158336'].map(t => [...document.querySelector('[data-extensao-ifto="saldo-empenho"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.includes(t)))
      return botao.getBoundingClientRect().bottom <= lista.getBoundingClientRect().top
    }), 'a lista abriu acima do botão')
    await clicar(aba, 'Esconder a lista')
    assert.doesNotMatch((await janela(aba)).texto, /Escolha o empenho/)
    await clicar(aba, 'Mostrar a lista completa')
    await clicar(aba, 'UG 158131')
    const outro = await esperarTexto(aba, /UG 158131 - IF DO TOCANTINS BALMANT VIAGENS Saldo: R\$ 160\.047,20 02 - LIMPEZA/)
    assert.ok(!/Escolha o empenho/.test(outro.texto) && outro.botoes.includes('▼ Mostrar a lista completa (2)'), outro.texto)
  })
})

test('T695 – Menu do saldo: um só empenho mostra o saldo na hora; subelemento não lido e SIAFI fora não viram 0,00; sem entrada no sistema, avisa', { skip: FALTA }, async () => {
  await Promise.all([
    comMenu({ minutas: [PALMAS], falha: '14236723/3007' }, async ({ aba, procurar }) => {
      await procurar(NUMERO)
      const q = await esperarTexto(aba, /Saldo não lido 17 - TIC: saldo não lido 26 - ENERGIA: R\$ 4\.413,00/)
      assert.ok(q.botoes.includes('Ler novamente'))
      assert.doesNotMatch(q.texto, /Escolha o empenho|R\$ 0,00/)
    }),
    comMenu({ minutas: [PALMAS], siafiFora: true }, async ({ aba, procurar }) => {
      await procurar(NUMERO)
      const q = await esperarTexto(aba, /O SIAFI pode estar fora do ar/)
      assert.match(q.texto, /17 - TIC: saldo não lido 26 - ENERGIA: saldo não lido/)
      assert.doesNotMatch(q.texto, /R\$/)
    }),
    comMenu({ minutas: [PALMAS], semEntrada: true }, async ({ aba, procurar }) => {
      await procurar(NUMERO)
      await esperarTexto(aba, /Entre no contratos\.sistema\.gov\.br/)
    })
  ])
})

test('T696, T707 – Menu do saldo: número errado e não encontrado; fechar a janela para a leitura', { skip: FALTA }, async () => {
  await Promise.all([
    comMenu({ minutas: [PALMAS] }, async ({ aba, estado, procurar }) => {
      // v0.60.3: campo da largura da janela, já com o ano atual e "NE"; a pessoa digita só o resto.
      const campo = aba.locator('[data-extensao-ifto="saldo-empenho"] input')
      assert.equal(await campo.inputValue(), COMECO)
      const [larguraDoCampo, larguraDoCorpo] = await campo.evaluate(c => [c.offsetWidth, c.closest('.corpo').clientWidth])
      assert.ok(larguraDoCampo >= larguraDoCorpo - 40, `campo com ${larguraDoCampo} de ${larguraDoCorpo}`)
      await aba.keyboard.type('6')
      assert.equal(await campo.inputValue(), COMECO + '6')
      await procurar('123')
      await esperarTexto(aba, new RegExp(`Digite o número como ${COMECO}123\\.`))
      await procurar('2026NE999')
      const q = await esperarTexto(aba, /Não encontrei o 2026NE999 na UG 158131\./)
      assert.ok(q.botoes.includes('Trocar UG/UASG') && q.botoes.includes('Limpar') && !q.botoes.includes('Procurar novamente'), q.botoes.join(' | '))
      assert.ok(!estado.pedidos.some(p => /sistema/.test(p)))
    }),
    comMenu({ minutas: [PALMAS], atraso: 2000 }, async ({ aba, estado, procurar }) => {
      await procurar(NUMERO)
      await esperar(aba, async () => estado.pedidos.some(p => /consultasaldo/.test(p)), 100)
      await aba.evaluate(() => document.querySelector('[data-extensao-ifto="saldo-empenho"]').shadowRoot.querySelector('button[aria-label="Fechar"], button[title="Fechar"]').click())
      await aba.waitForTimeout(6000)
      assert.equal(estado.pedidos.filter(p => /consultasaldo/.test(p)).length, 1, estado.pedidos.join('\n'))
    })
  ])
})

test('T706 – Janela do saldo: "Limpar" e o menu lateral deixam a janela como ao abrir, mesmo recolhida ou com a leitura em andamento', { skip: FALTA }, async () => {
  const comoAoAbrir = async aba => {
    await esperar(aba, async () => !/2026NE6|Lendo/.test((await janela(aba)).texto), 100)
    const j = await janela(aba)
    assert.deepEqual(j.botoes.filter(b => !/^[–×]$/.test(b)), ['Procurar'], j.texto)
    assert.equal(await aba.evaluate(() => document.querySelector('[data-extensao-ifto="saldo-empenho"]').shadowRoot.querySelector('input').value), COMECO)
    assert.equal(await aba.locator('[data-extensao-ifto="saldo-empenho"]').count(), 1)
  }
  const menu = aba => aba.locator('[data-extensao-ifto="menu-saldo"] a').evaluate(a => a.click())
  await Promise.all([
    comMenu({ minutas: [PALMAS] }, async ({ aba, procurar }) => {
      await procurar('2026NE6')
      const q = await esperarTexto(aba, /Saldo: R\$ 4\.463,95/)
      assert.ok(!q.botoes.some(b => /lista/i.test(b)), 'um só empenho não precisa do botão da lista')
      await clicar(aba, 'Limpar')
      await comoAoAbrir(aba)
      await procurar('2026NE6')
      await esperarTexto(aba, /Saldo: R\$ 4\.463,95/)
      await clicar(aba, '–')
      await menu(aba)
      await comoAoAbrir(aba)
    }),
    comMenu({ minutas: [PALMAS], atraso: 1500 }, async ({ aba, estado, procurar }) => {
      await procurar('2026NE6')
      await esperar(aba, async () => estado.pedidos.some(p => /consultasaldo/.test(p)), 100)
      await clicar(aba, 'Limpar')
      await aba.waitForTimeout(4000)
      await comoAoAbrir(aba)
      assert.equal(estado.pedidos.filter(p => /consultasaldo/.test(p)).length, 1, 'a leitura continuou depois de limpar')
    })
  ])
})
