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
    if (url.pathname === '/empenho/minuta' && pedido.method() === 'GET') return rota.fulfill(respostaHtml(estado.pagina ? estado.pagina(lerSalvo(PAGINA)) : lerSalvo(PAGINA)))
    if (url.pathname === '/empenho/minuta/search' && /^\?ano_criacao=\d{4}$/.test(url.search)) return rota.fulfill(estado.semModulo ? { status: 403, body: '' } : json({ data: dados.get('search[value]') === NUMERO ? estado.minutas : [] }))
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
    await configurar(r, { consultarSaldoEmpenho: true, ...estado.opcoes })
    const aba = await r.contexto.newPage()
    aba.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
    await aba.goto('https://contratos.comprasnet.gov.br/empenho/minuta')
    if (!estado.semAbrir) await aba.locator('[data-extensao-ifto="menu-saldo"] a').evaluate(a => a.click())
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

// Barra da extensão: { visivel, recolhida, caixa } ou null.
const barra = aba => aba.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="barra"]')
  const el = h && h.shadowRoot.querySelector('.barra')
  if (!el) return null
  const { left, top, width, height } = el.getBoundingClientRect()
  return { visivel: el.checkVisibility(), recolhida: el.classList.contains('recolhida'), botoes: [...el.querySelectorAll('.botoes button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()), caixa: [left, top].map(Math.round), largura: width, altura: height }
})
const clicarBarra = (aba, texto) => aba.evaluate(t => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim() === t).click(), texto)
// Página de quem não tem o módulo "Gestão orçamentária": o menu lateral vem sem o item "Empenho".
// O arquivo salvo vem sem o estilo do site: aqui, só as medidas do alto da página (cabeçalho, menu e linha do título).
const MEDIDAS = `<style>body { margin: 0 } .main-header { height: 50px; overflow: hidden } .main-sidebar { position: absolute; top: 50px; left: 0; width: 230px }
  .content-wrapper { margin-left: 230px } .content-header { position: relative; padding: 15px 15px 0 } .content-header h1 { margin: 0; font-size: 24px } .content-header h1 * { display: inline }
  .content-header .breadcrumb { position: absolute; top: 15px; right: 10px; margin: 0 } .breadcrumb li { display: inline-block }</style>`
const semModulo = html => MEDIDAS + html.replace(/href="[^"]*\/execfin\/empenho"/g, 'href="#"')

test('T708 – Janelinha "Consultar Saldo Empenho" no Contratos.gov.br: sem o módulo Empenho, no alto à direita; nunca junto com a janela; lembra o lugar e se estava recolhida', { skip: FALTA }, async () => {
  await Promise.all([
    comMenu({ minutas: [PALMAS], semAbrir: true, pagina: semModulo }, async ({ aba, procurar }) => {
      await esperar(aba, async () => Boolean((await barra(aba) || {}).visivel), 100)
      let b = await barra(aba)
      assert.deepEqual([b.visivel, b.recolhida, b.botoes], [true, false, ['Consultar Saldo Empenho']])
      // No alto à direita, na altura do link "Contratos.gov.br" do caminho.
      const l = await aba.evaluate(() => {
        const link = document.querySelector('.content-header .breadcrumb li').getBoundingClientRect()
        return { topo: link.top, fim: link.bottom, larguraDaTela: document.documentElement.clientWidth }
      })
      assert.equal(Math.round(b.caixa[0] + b.largura), l.larguraDaTela - 12)
      assert.ok(b.caixa[1] <= l.topo && b.caixa[1] + b.altura >= l.fim, JSON.stringify([b, l]))
      assert.equal(await aba.locator('[data-extensao-ifto="menu-saldo"]').count(), 0)
      // Abre a janela: a janelinha some; o × e o Esc a trazem de volta.
      for (const fechar of [() => clicar(aba, '×'), () => aba.keyboard.press('Escape')]) {
        await clicarBarra(aba, 'Consultar Saldo Empenho')
        await procurar('2026NE6')
        await esperarTexto(aba, /Saldo: R\$ 4\.463,95/)
        assert.equal((await barra(aba)).visivel, false, 'as duas na tela')
        await aba.locator('[data-extensao-ifto="saldo-empenho"] input').focus()
        await fechar()
        await esperar(aba, async () => (await barra(aba)).visivel, 50)
        b = await barra(aba)
        assert.deepEqual([b.visivel, b.recolhida, (await janela(aba)).texto], [true, false, ''])
      }
      // Arrasta pelo topo e recolhe; depois de recarregar a página, continua assim.
      await aba.mouse.move(b.caixa[0] + 50, b.caixa[1] + 10)
      await aba.mouse.down()
      await aba.mouse.move(354, 214, { steps: 8 })
      await aba.mouse.up()
      await clicarBarra(aba, '–')
      b = await barra(aba)
      assert.deepEqual([b.caixa, b.recolhida, b.botoes], [[304, 204], true, []])
      await aba.waitForTimeout(300)
      await aba.reload()
      await esperar(aba, async () => Boolean((await barra(aba) || {}).visivel), 100)
      const depois = await barra(aba)
      assert.deepEqual([depois.caixa, depois.recolhida], [[304, 204], true])
      // Tela menor: continua à vista.
      await aba.setViewportSize({ width: 300, height: 150 })
      await esperar(aba, async () => (await barra(aba)).caixa[1] < 150, 50)
      const menor = await barra(aba)
      assert.ok(menor.caixa[0] + menor.largura <= 301 && menor.caixa[1] + menor.altura <= 151, JSON.stringify(menor))
    }),
    comMenu({ minutas: [PALMAS], semAbrir: true, semModulo: true }, async ({ aba, procurar }) => {
      await esperar(aba, async () => Boolean((await barra(aba) || {}).visivel), 100)
      await clicarBarra(aba, 'Consultar Saldo Empenho')
      await procurar('2026NE6')
      await esperarTexto(aba, /Seu usuário não tem acesso às Minutas de Empenho do site\./)
    }),
    comMenu({ minutas: [PALMAS], semAbrir: true, opcoes: { consultarSaldoEmpenho: false } }, async ({ aba }) => {
      await aba.waitForTimeout(3000)
      assert.equal(await barra(aba), null, 'opção desligada')
      assert.equal(await aba.locator('[data-extensao-ifto="menu-saldo"]').count(), 0)
    })
  ])
})

test('T714 – Acesso revogado nas configurações: a extensão não age em nenhum dos dois endereços do Contratos.gov.br, mesmo com o navegador ainda permitindo', { skip: FALTA }, async () => {
  await comMenu({ minutas: [PALMAS] }, async ({ r, aba, procurar }) => {
    const anotar = sim => r.fundo.evaluate(sim => chrome.storage.local.set({ permissoesProprias: { contratos: sim } }), sim)
    const daExtensao = () => aba.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].map(e => e.dataset.extensaoIfto).filter(nome => nome !== 'impressao-paisagem'))
    await anotar(false)
    // Página que já estava aberta: a janelinha continua até recarregar, mas o saldo não é lido.
    await procurar(NUMERO)
    await esperarTexto(aba, /Falta a permissão: nas configurações, clique em "Permitir no Contratos\.gov\.br"/)
    await configurar(r, { instrumentoCobranca: true, consultarSaldoEmpenho: true })
    await r.fundo.evaluate(() => chrome.storage.local.set({ icProcessoPendente: { processo: '23235.000001/2026-01', cnpj: '04795101000157', empresa: 'FENIX', empenho: '2026NE000006', material: true, quando: Date.now() } }))
    for (const host of ['contratos.comprasnet.gov.br', 'contratos.sistema.gov.br']) {
      await aba.goto(`https://${host}/empenho/minuta`)
      await new Promise(resolver => setTimeout(resolver, 1500))
      assert.deepEqual(await daExtensao(), [], host)
    }
    await anotar(true)
    for (const [host, nome] of [['contratos.sistema.gov.br', 'minutas-empenho'], ['contratos.comprasnet.gov.br', 'menu-saldo']]) {
      await aba.goto(`https://${host}/empenho/minuta`)
      await esperar(aba, async () => (await daExtensao()).includes(nome), 50)
      assert.ok((await daExtensao()).includes(nome), `${host}: permitido novamente, não apareceu: ${await daExtensao()}`)
    }
  })
})
