// Spec nomes-situacoes-apropriacao (etapa 5, v0.56.0): nomes das empresas na janela "Como deseja apropriar?" do
// Contratos.gov.br. A página salva tem a janela (#select_padrao) vazia: o site põe as opções depois, e este teste faz o
// mesmo com os códigos da janela real (inclusive um código repetido, como o site mostra).
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, lerSalvo, respostaHtml, esperar } = require('./ajudantes.js')

const PAGINA = 'paginas-financeiro/Apropriação instrumentos de cobrança __ Contratos.gov.br.html'
const CAMINHO = '/gescon/fatura?situacao=PEN&emissao=2026&ug_ic=158336'
const NOMES = [{ codigo: '2026NP001666', nome: 'Banco do Brasil S.A.' }, { codigo: '2025DD000016', nome: 'Alfa Ltda' }, { codigo: '2026NP000172', nome: 'Zeta Comercio' }]
const OPCOES = [['1985927', '2026NP001666'], ['1951633', '2026NP001614'], ['1506307', '2026NP000172'], ['1625097', '2026NP000172'], ['944100', '2025DD000016']]

async function abrirFatura (r, valores = {}) {
  await r.contexto.route(u => u.host === 'contratos.comprasnet.gov.br', rota => rota.fulfill(new URL(rota.request().url()).pathname === '/gescon/fatura' ? respostaHtml(lerSalvo(PAGINA)) : { status: 200, contentType: 'text/html', body: '' }))
  await configurar(r, valores)
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto('https://contratos.comprasnet.gov.br' + CAMINHO, { waitUntil: 'load' })
  // O site monta a lista quando a janela abre (e o select2 antigo mostra o texto que leu).
  await pagina.evaluate(opcoes => {
    document.getElementById('select_padrao').innerHTML = '<option value="">Selecione uma apropriação anterior</option>' + opcoes.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')
    const caixa = document.createElement('div'); caixa.id = 's2id_select_padrao'
    caixa.innerHTML = '<a class="select2-choice"><span class="select2-chosen">Selecione uma apropriação anterior</span></a>'
    document.getElementById('select_padrao').before(caixa)
  }, OPCOES)
  return pagina
}
const opcoes = pagina => pagina.evaluate(() => [...document.getElementById('select_padrao').options].map(o => [o.value, o.textContent]))

test('T619 – Janela de apropriação: "código - nome" nas opções, o valor continua o do site, o código repetido tem o mesmo nome nas duas linhas, sem nome fica só o código', { skip: faltam(PAGINA) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirFatura(r, { nomesApropriacao: NOMES })
    await esperar(pagina, async () => (await opcoes(pagina))[1][1].includes(' - '))
    assert.deepEqual(await opcoes(pagina), [
      ['', 'Selecione uma apropriação anterior'],
      ['1985927', '2026NP001666 - Banco do Brasil S.A.'],
      ['1951633', '2026NP001614'],
      ['1506307', '2026NP000172 - Zeta Comercio'],
      ['1625097', '2026NP000172 - Zeta Comercio'],
      ['944100', '2025DD000016 - Alfa Ltda']
    ])
    // O item escolhido do select2 também mostra o nome.
    await pagina.evaluate(() => { const s = document.getElementById('select_padrao'); s.value = '944100'; s.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('.select2-chosen').textContent = '2025DD000016' })
    await esperar(pagina, async () => (await pagina.evaluate(() => document.querySelector('.select2-chosen').textContent)).includes(' - '))
    assert.equal(await pagina.evaluate(() => document.querySelector('.select2-chosen').textContent), '2025DD000016 - Alfa Ltda')
    // O site refaz a lista: os nomes voltam.
    await pagina.evaluate(() => { document.getElementById('select_padrao').innerHTML = '<option value="">Selecione</option><option value="1985927">2026NP001666</option>' })
    await esperar(pagina, async () => (await opcoes(pagina))[1][1].includes(' - '))
    assert.equal((await opcoes(pagina))[1][1], '2026NP001666 - Banco do Brasil S.A.')
  } finally { await r.fechar() }
})

test('T620 – Janela de apropriação: "Mostrar primeiro os códigos com nome" põe os nomeados antes, em ordem alfabética; desligada, a ordem é a do site', { skip: faltam(PAGINA) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirFatura(r, { nomesApropriacao: NOMES, nomeadosPrimeiro: true })
    await esperar(pagina, async () => (await opcoes(pagina))[1][1].includes('Alfa'))
    assert.deepEqual((await opcoes(pagina)).map(o => o[0]), ['', '944100', '1985927', '1506307', '1625097', '1951633'])
  } finally { await r.fechar() }
  const r2 = await abrirNavegador()
  try {
    const pagina = await abrirFatura(r2, { nomesApropriacao: NOMES, nomeadosPrimeiro: false })
    await esperar(pagina, async () => (await opcoes(pagina))[1][1].includes(' - '))
    assert.deepEqual((await opcoes(pagina)).map(o => o[0]), ['', '1985927', '1951633', '1506307', '1625097', '944100'])
  } finally { await r2.fechar() }
})

test('T621 – Botão "Nomear": pede para escolher uma apropriação; com uma escolhida, Enter guarda o nome nas configurações e a lista mostra o nome; nada é enviado ao site', { skip: faltam(PAGINA) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirFatura(r)
    const envios = []
    r.contexto.on('request', pedido => { if (pedido.method() !== 'GET') envios.push(pedido.url()) })
    await pagina.waitForSelector('#nomear-apropriacao-ifto button')
    await pagina.click('#nomear-apropriacao-ifto button:has-text("Nomear")')
    assert.match(await pagina.textContent('#nomear-apropriacao-ifto'), /Escolha uma apropriação antes/)
    await pagina.selectOption('#select_padrao', '1951633')
    await pagina.click('#nomear-apropriacao-ifto button:has-text("Nomear")')
    await pagina.fill('#nomear-apropriacao-ifto input', '  Banco   Novo  ')
    await pagina.press('#nomear-apropriacao-ifto input', 'Enter')
    await esperar(pagina, async () => (await opcoes(pagina)).some(o => o[1].includes('Banco Novo')))
    assert.ok((await opcoes(pagina)).some(o => o[0] === '1951633' && o[1] === '2026NP001614 - Banco Novo'), JSON.stringify(await opcoes(pagina)))
    const guardado = await r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes.nomesApropriacao)
    assert.deepEqual(guardado, [{ codigo: '2026NP001614', nome: 'Banco Novo' }])
    assert.equal(await pagina.evaluate(() => document.querySelector('#nomear-apropriacao-ifto input').closest('div').hidden), true)
    assert.equal(await pagina.evaluate(() => document.getElementById('select_padrao').value), '1951633')
    assert.deepEqual(envios, [], 'a extensão enviou algo ao site')
    // O site e o select2 refazem o que está dentro do grupo da lista; o botão fica fora dele. Se o formulário todo for refeito, o botão volta.
    await pagina.evaluate(() => { const g = document.querySelector('#form-apropriar-fatura .form-group'); const s = document.getElementById('select_padrao'); g.innerHTML = ''; g.append(s) })
    await pagina.waitForTimeout(400)
    assert.equal(await pagina.locator('#nomear-apropriacao-ifto').count(), 1, 'o botão sumiu quando o grupo da lista foi refeito')
    await pagina.evaluate(() => { const f = document.getElementById('form-apropriar-fatura'); f.outerHTML = f.outerHTML.replace('id="nomear-apropriacao-ifto"', 'id="outro"').replace(/<div id="outro"[\s\S]*?<\/div><\/div>/, '') })
    await esperar(pagina, async () => (await pagina.locator('#nomear-apropriacao-ifto').count()) === 1)
    assert.equal(await pagina.locator('#nomear-apropriacao-ifto').count(), 1, 'o botão não voltou quando o formulário foi refeito')
  } finally { await r.fechar() }
})
