// Cadastro do Instrumento de Cobrança no Contratos.gov.br falso (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { ITENS, GRADE, FALTA, servirCadastro, abrirCadastro, esperarFim, valores, abrirNavegador, comConsola, esperar } = require('./ic-e4-comum.js')
test('T396 – Preenchimento vai até o fim (itens, empenho, datas), mostra a janela com o resultado e o console diz quanto levou; nada é salvo', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const aba = await abrirCadastro(r)
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    assert.match(q.texto, /Cadastro preenchido \(não salvo\)/, q.texto)
    assert.doesNotMatch(q.texto, /Não consegui preencher|não respondeu|Receiving end/, q.texto)
    assert.ok(r.consola.some(l => /preenchimento do Instrumento de Cobrança levou \d+ s/.test(l)), comConsola(r, 'tempo no console'))
    const v = await valores(aba)
    assert.equal(v['contratofaturasempenhos[0][valorref]'], '42.705,02')
    assert.match(v['contratofaturasempenhos[0][empenho]'], /^2026NE000013/)
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally { await r.fechar() }
})

test('T376 – Unidade 158336, item com valor e quantidade do site diferentes (aviso amarelo; fica o valor da nota e quantidade 1), total/referência/empenho = nota; console "cadastro do Instrumento de Cobrança"', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    r.estado.respostas.grade = [{ ...GRADE, valorunitario: '40.000,0000', quantidade: '2.00000000000000000' }]
    const aba = await abrirCadastro(r)
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    const v = await valores(aba)
    assert.equal(v.unidade_id, '158336 - IFTO/CAMPUS PALMAS')
    assert.equal(v['contratofaturasitem[0][quantidade_faturado]'], '1')
    assert.equal(v['contratofaturasitem[0][valorunitario_faturado]'], '42.705,02')
    for (const campo of ['contratofaturasitem[0][valortotal_faturado]', 'contratofaturasmesano[0][valorref]', 'contratofaturasempenhos[0][valorref]']) assert.equal(v[campo], '42.705,02', campo)
    assert.match(q.texto, /Confira:.*(Valor unitário|Quantidade)/, q.texto)
    assert.ok(r.consola.some(l => /cadastro do Instrumento de Cobrança/.test(l)), comConsola(r, 'linhas do cadastro'))
  } finally { await r.fechar() }
})

test('T377 – Ao criar com valor diferente: pergunta listando a diferença; "Cancelar" não cria; "OK" cria; com tudo certo não pergunta e cria', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    const aba = await abrirCadastro(r)
    assert.ok(await esperarFim(aba), comConsola(r, 'o quadro final não apareceu'))
    const perguntas = []
    let resposta = false
    aba.on('dialog', d => { perguntas.push(d.message()); resposta ? d.accept() : d.dismiss() })
    const criar = () => aba.evaluate(() => { const f = document.querySelector('form#crudForm') || document.querySelector('form[method="post"]'); f.requestSubmit() })
    const envios = () => r.enviados.filter(e => e.metodo === 'POST').length
    // O que o site fará ao criar: o formulário envia para o endereço da própria tela (anotado em r.enviados).
    await aba.evaluate(() => { document.querySelector('[name="contratofaturasitem[0][valortotal_faturado]"]').value = '1.000,00' })
    await criar()
    await aba.waitForTimeout(1500)
    assert.equal(perguntas.length, 1, 'perguntas: ' + perguntas.join(' | '))
    assert.match(perguntas[0], /Confira antes de criar[\s\S]*Valor total do item/, perguntas[0])
    assert.equal(envios(), 0, 'Cancelar criou mesmo assim')
    resposta = true
    await criar()
    await esperar(aba, async () => envios() === 1, 40)
    assert.equal(perguntas.length, 2)
    assert.equal(envios(), 1, 'OK não criou')
    // Tudo certo (cadastro novo, o site saiu da tela ao criar): sem pergunta.
    const aba2 = await abrirCadastro(r)
    assert.ok(await esperarFim(aba2), comConsola(r, 'o quadro final do segundo cadastro não apareceu'))
    const perguntas2 = []
    aba2.on('dialog', d => { perguntas2.push(d.message()); d.dismiss() })
    await aba2.evaluate(() => { document.querySelector('form#crudForm, form[method="post"]').requestSubmit() })
    await esperar(aba2, async () => envios() === 2, 40)
    assert.deepEqual(perguntas2, [], 'perguntou com tudo certo')
    assert.equal(envios(), 2, 'não criou com tudo certo')
  } finally { await r.fechar() }
})

test('T665 – A pessoa clica em outra lista enquanto o empenho é procurado: o empenho é escolhido mesmo assim', { skip: FALTA }, async () => {
  const r = await abrirNavegador()
  try {
    await servirCadastro(r, { temUg: true })
    r.estado.respostas.itens = [ITENS[0]]
    // O clique em outro campo: fecha a lista do empenho e abre a do mês, antes de o site responder a pesquisa.
    await r.contexto.addInitScript(() => {
      if (!/instrumento-cobranca\/create/.test(location.href)) return
      let feito = false
      new MutationObserver(() => {
        const empenho = document.querySelector('[name="contratofaturasempenhos[0][empenho]"].select2-hidden-accessible')
        const mes = document.querySelector('[name="contratofaturasmesano[0][mesref]"].select2-hidden-accessible')
        if (feito || !empenho || !mes || !empenho.nextElementSibling.classList.contains('select2-container--open')) return
        feito = true
        setTimeout(() => { window.jQuery(empenho).select2('close'); window.jQuery(mes).select2('open'); console.log('Extensão IFTO: teste abriu outra lista') }, 100)
      }).observe(document, { subtree: true, childList: true, attributes: true })
    })
    const aba = await abrirCadastro(r)
    const q = await esperarFim(aba)
    assert.ok(q, comConsola(r, 'o quadro final não apareceu'))
    assert.ok(r.consola.some(l => /teste abriu outra lista/.test(l)), comConsola(r, 'o clique não foi feito'))
    assert.match((await valores(aba))['contratofaturasempenhos[0][empenho]'], /^2026NE000013/, comConsola(r, q.texto))
    assert.doesNotMatch(q.texto, /Empenho:/, q.texto)
  } finally { await r.fechar() }
})
