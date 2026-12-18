// Spec nomes-situacoes-apropriacao (etapas 2 e 3, v0.56.0): nomes das situações na apropriação do Contratos.gov.br.
// A página salva só tem a aba Principal; Dedução (select2), Despesa Anular e Outros Lançamentos usam uma página
// montada aqui com os mesmos ids e nomes que a leitura da apropriação de rascunho mostrou.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, lerSalvo, respostaHtml, esperar } = require('./ajudantes.js')

const PRINCIPAL = 'paginas-financeiro/Contratos.gov.br-apropriacao-principal-com-orcamento.html'
const CAMINHO = '/apropriacao/fatura-form/alterar-antes-apropriar/1982245'

const opcoes = codigos => '<option value="">Selecione...</option>' + codigos.map(c => `<option value="${c}">${c}</option>`).join('')
const PAGINA_ABAS = `<!DOCTYPE html><html><body>
<div class="tab-pane"><div class="box"><select id="sfdeducaocodsit1" name="sfdeducaocodsit[]">${opcoes(['DDF001', 'DDF002', 'ZZZ999'])}</select>
<span class="select2-container"><span class="select2-selection__rendered" title="DDF002">DDF002</span></span>
<div id="descricaoSituacao1">IMPOSTO DE RENDA RETIDO NA FONTE - IRRF</div></div></div>
<div class="tab-pane"><div class="box"><select id="codsit_despesa_anular_1" name="codsit_despesa_anular[1]">${opcoes(['ADS001', 'ADS101'])}</select>
<div id="descricaoSituacaoDespesaAnular1">NOME NOVO DO SIAFI</div></div></div>
<div class="tab-pane"><div class="row"><select id="codsit9" name="codsit[9]">${opcoes(['ETQ001', 'IMB026'])}</select>
<div class="label-title">Nome da Situação:</div><div>-</div></div></div>
<script>document.getElementById('sfdeducaocodsit1').value = 'DDF002'; document.getElementById('codsit_despesa_anular_1').value = 'ADS001'</script>
</body></html>`

async function abrir (r, corpo, valores = {}) {
  await r.contexto.route(u => u.host === 'contratos.comprasnet.gov.br', rota => rota.fulfill(corpo.startsWith('<') ? { status: 200, contentType: 'text/html; charset=utf-8', body: corpo } : respostaHtml(lerSalvo(corpo))))
  await configurar(r, valores)
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await pagina.goto('https://contratos.comprasnet.gov.br' + CAMINHO, { waitUntil: 'load' })
  return pagina
}
const lerLista = (pagina, seletor) => pagina.evaluate(s => [...document.querySelector(s).options].map(o => [o.value, o.textContent]), seletor)

test('T615 – Aba Principal: cada opção mostra "código - nome", o valor continua o código, a escolhida mostra o nome da página; refeita pelo site, os nomes voltam', { skip: faltam(PRINCIPAL) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrir(r, PRINCIPAL)
    await esperar(pagina, async () => (await lerLista(pagina, '[name="codsit[]"]'))[2][1].includes(' - '))
    const lista = await lerLista(pagina, '[name="codsit[]"]')
    assert.equal(lista.length, 57)
    assert.deepEqual(lista[0], ['', 'Selecione...'])
    for (const [valor, texto] of lista.slice(1)) assert.ok(texto.startsWith(valor + ' - '), `${valor}: ${texto}`)
    assert.deepEqual(lista.find(o => o[0] === 'DSP001'), ['DSP001', 'DSP001 - AQUISICAO DE SERVICOS - PESSOAS JURIDICAS'])
    assert.deepEqual(lista.find(o => o[0] === 'DSP005'), ['DSP005', 'DSP005 - DESPESAS TRIBUTARIAS COM A UNIAO, ESTADOS OU MUNICIPIOS - RECOLH. OB/GRU'])
    // O site refaz a lista depois de uma escolha: só os códigos voltam, e os nomes são postos de novo.
    await pagina.evaluate(() => { const s = document.querySelector('[name="codsit[]"]'); s.innerHTML = '<option value="">Selecione...</option><option value="DSP001">DSP001</option><option value="DSP002">DSP002</option>' })
    await esperar(pagina, async () => (await lerLista(pagina, '[name="codsit[]"]'))[1][1].includes(' - '))
    assert.deepEqual(await lerLista(pagina, '[name="codsit[]"]'), [['', 'Selecione...'], ['DSP001', 'DSP001 - AQUISICAO DE SERVICOS - PESSOAS JURIDICAS'], ['DSP002', 'DSP002 - AQUISICAO SERVICOS - PESSOA JURIDICA (CONTRATO TIPO CREDOR + PC OU RC)']])
  } finally { await r.fechar() }
})

test('T616 – Desligada nas configurações: as listas ficam só com o código', { skip: faltam(PRINCIPAL) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrir(r, PRINCIPAL, { situacoesApropriacao: false })
    await esperar(pagina, async () => r.consola.some(l => /desligados nas configurações/.test(l)))
    assert.ok(r.consola.some(l => /desligados nas configurações/.test(l)), r.consola.join(' | '))
    const lista = await lerLista(pagina, '[name="codsit[]"]')
    assert.deepEqual(lista.find(o => o[0] === 'DSP001'), ['DSP001', 'DSP001'])
  } finally { await r.fechar() }
})

test('T617 – Dedução (select2), Despesa Anular e Outros Lançamentos: nomes nas listas e no item escolhido; o nome da página vale mais e o console diz a diferença', async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrir(r, PAGINA_ABAS)
    await esperar(pagina, async () => (await lerLista(pagina, '#codsit9'))[1][1].includes(' - '))
    assert.deepEqual(await lerLista(pagina, '#sfdeducaocodsit1'), [['', 'Selecione...'], ['DDF001', 'DDF001 - RETENÇÃO DE IMPOSTOS SOBRE CONTRIBUIÇÕES DIVERSAS- IN 1234 SRF, DE 11/1/12.'], ['DDF002', 'DDF002 - IMPOSTO DE RENDA RETIDO NA FONTE - IRRF'], ['ZZZ999', 'ZZZ999']])
    assert.equal(await pagina.evaluate(() => document.querySelector('.select2-selection__rendered').textContent), 'DDF002 - IMPOSTO DE RENDA RETIDO NA FONTE - IRRF')
    assert.equal(await pagina.evaluate(() => document.querySelector('.select2-selection__rendered').title), 'DDF002 - IMPOSTO DE RENDA RETIDO NA FONTE - IRRF')
    // Despesa Anular: o nome do site (diferente da lista) aparece na opção escolhida; a outra usa o da lista.
    const anular = await lerLista(pagina, '#codsit_despesa_anular_1')
    assert.equal(anular[1][1], 'ADS001 - NOME NOVO DO SIAFI')
    assert.equal(anular[2][1], 'ADS101 - DESPESA A ANULAR COM AQUISIÇÃO DE MATERIAIS PARA ESTOQUE')
    assert.ok(r.consola.some(l => /situação ADS001: lista "DESPESA A ANULAR DE SERVIÇOS - PESSOA JURÍDICA", página "NOME NOVO DO SIAFI"/.test(l)), r.consola.join(' | '))
    // Outros Lançamentos: o site mostra "-" (esperando): vale o nome da lista.
    assert.equal((await lerLista(pagina, '#codsit9'))[1][1], 'ETQ001 - BAIXA DE ESTOQUES DE ALMOXARIFADO POR CONSUMO (C/C 007)')
    // A lista aberta do select2 é montada depois, com o código; os nomes entram nela também.
    await pagina.evaluate(() => { const ul = document.createElement('ul'); ul.innerHTML = '<li class="select2-results__option">DDF001</li><li class="select2-results__option">ZZZ999</li>'; document.querySelector('.select2-container').appendChild(ul) })
    await esperar(pagina, async () => (await pagina.evaluate(() => document.querySelector('.select2-results__option').textContent)).includes(' - '))
    assert.deepEqual(await pagina.evaluate(() => [...document.querySelectorAll('.select2-results__option')].map(l => l.textContent)), ['DDF001 - RETENÇÃO DE IMPOSTOS SOBRE CONTRIBUIÇÕES DIVERSAS- IN 1234 SRF, DE 11/1/12.', 'ZZZ999'])
  } finally { await r.fechar() }
})
