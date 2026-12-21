// Cadastro do Instrumento de Cobrança no Contratos.gov.br falso (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { SUBS, FALTA, quadro, valores, ANO, cadastroComEmpenhos, DOIS, campusNe, comCadastro, NO_QUADRO, esperarLista, clicarNoEmpenho, doBloco } = require('./ic-e4-comum.js')
test('T614 – Empenho com saldo 0,00: troca pelo outro do campus que cobre a nota e avisa; sem outro com saldo, fica e avisa', { skip: FALTA }, async () => {
  // Os cadastros rodam ao mesmo tempo (cada um com o seu navegador).
  const [troca, fica] = await Promise.all([
    cadastroComEmpenhos(DOIS, '', { 1: '0,00', 2: '99.999,00' }, `${ANO}NE13`),
    cadastroComEmpenhos(DOIS, '', { 1: '0,00', 2: '0,00' }, `${ANO}NE13`)
  ])
  assert.match(troca.q.texto, new RegExp(`Empenho ${ANO}NE116\\b`), troca.q.texto)
  assert.match(troca.q.texto, new RegExp(`O ${ANO}NE13 está sem saldo`), troca.q.texto)
  assert.match(fica.q.texto, new RegExp(`Empenho ${ANO}NE13\\b`), fica.q.texto)
  assert.match(fica.q.texto, /sem saldo: escolha o empenho certo/, fica.q.texto)
})

test('T636 – Clicar num empenho da lista troca o empenho do site sem salvar nada: atualiza empenho, saldo, subelemento e valor; uma troca por vez; valor digitado fica; vários subelementos pedem a escolha; com duas linhas de empenho o clique não troca', { skip: FALTA }, async () => {
  // Os cenários rodam ao mesmo tempo (cada um com o seu navegador).
  const cenarios = []
  const dois = [campusNe(1, ANO, 13), campusNe(2, ANO, 116)]
  const preparar = r => { r.estado.saldoPorId = { 1: '99.999,00', 2: '50.000,00' } }
  cenarios.push(comCadastro({ empenhos: dois, doDocumento: `${ANO}NE13`, preparar }, async ({ r, aba }) => {
    let linhas = await esperarLista(aba, l => l.length === 2)
    assert.match(linhas.find(l => l.texto.startsWith(`${ANO}NE13 `)).texto, /em uso/, JSON.stringify(linhas))
    // Duas ordens seguidas: só a primeira vale (a lista fica desligada até a troca acabar).
    await aba.evaluate(([seletor, a, b]) => { const h = document.querySelector(seletor); const botoes = () => [...h.shadowRoot.querySelectorAll('.lista-empenhos button')]; botoes().find(x => x.textContent.startsWith(a + ' ')).click(); const outro = botoes().find(x => x.textContent.startsWith(b + ' ')); if (outro) outro.click() }, [NO_QUADRO, `${ANO}NE116`, `${ANO}NE13`])
    linhas = await esperarLista(aba, l => l.length === 2 && l.find(x => x.texto.startsWith(`${ANO}NE116 `) && /em uso/.test(x.texto)) && !l.some(x => x.desligado), 150)
    assert.match((await valores(aba))['contratofaturasempenhos[0][empenho]'], new RegExp(`^${ANO}NE000116`), 'o campo não mudou')
    const q = await quadro(aba)
    assert.match(q.texto, new RegExp(`Empenho ${ANO}NE116\\b`), q.texto)
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  }))
  // Valor digitado fica; vários subelementos: pede a escolha.
  cenarios.push(comCadastro({ vezes: 700, empenhos: dois, doDocumento: `${ANO}NE13`, preparar: r => { preparar(r); r.estado.respostas.sub = [SUBS[0], { id: 3198, descricao_subelemento: '04 - OUTRO' }] } }, async ({ aba }) => {
    await esperarLista(aba, l => l.length === 2)
    await aba.evaluate(() => { const el = document.querySelector('[name="contratofaturasempenhos[0][valorref]"]'); el.value = '1,00'; el.dispatchEvent(new Event('input', { bubbles: true })) })
    assert.ok(await clicarNoEmpenho(aba, `${ANO}NE116`))
    const texto = await (async () => { for (let i = 0; i < 150; i++) { const t = await doBloco(aba); if (/Escolha o subelemento\./.test(t)) return t; await aba.waitForTimeout(200) } return await doBloco(aba) })()
    assert.match(texto, /Escolha o subelemento\./, texto)
    assert.equal((await valores(aba))['contratofaturasempenhos[0][valorref]'], '1,00', 'trocou o valor digitado')
  }))
  // Duas linhas de empenho: a lista só mostra, sem botões.
  cenarios.push(comCadastro({ empenhos: dois, doDocumento: `${ANO}NE13`, preparar }, async ({ aba }) => {
    await esperarLista(aba, l => l.length === 2)
    await aba.evaluate(() => document.querySelector('[bp-field-name="contratofaturasempenhos"] .add-repeatable-element-button').click())
    const linhas = await esperarLista(aba, l => l.length === 2 && !l.some(x => x.botao), 100)
    assert.ok(linhas.length === 2 && !linhas.some(x => x.botao), 'com duas linhas ainda há botões: ' + JSON.stringify(linhas))
  }))
  await Promise.all(cenarios)
})
