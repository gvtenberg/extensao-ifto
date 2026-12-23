// v0.59.1 (spec empenho-mais-antigo-com-saldo): o mais antigo com saldo, uma linha (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { FALTA, ANO, campusNe, comCadastro, valores, esperarQuadro, esperarLista, clicarNoEmpenho, doBloco } = require('./ic-e4-comum.js')

const EMPENHO = 'contratofaturasempenhos[0][empenho]'
const VALOR = 'contratofaturasempenhos[0][valorref]'
const antigo = campusNe(1, ANO - 1, 45)
const novo = campusNe(2, ANO, 12)

test('T675 – Instrumento de Cobrança sem empenho na nota usa o mais antigo do campus com saldo', { skip: FALTA }, async () => {
  await Promise.all([
    // Mais antigo cobre a nota: uma linha, sem aviso de escolha.
    comCadastro({ empenhos: [novo, antigo], preparar: r => { r.estado.saldo = '99.999,00' } }, async ({ aba, q }) => {
      assert.match(q.texto, new RegExp(`Empenho ${ANO - 1}NE45 \\(restos a pagar\\)`), q.texto)
      assert.doesNotMatch(q.texto, /Escolha do empenho/, q.texto)
      const v = await valores(aba)
      assert.match(v[EMPENHO], new RegExp(`^${ANO - 1}NE000045`))
      assert.equal(v[VALOR], '42.705,02')
    }),
    // Citado mais novo fica, com o aviso do antigo.
    comCadastro({ empenhos: [antigo, novo], doDocumento: `${ANO}NE12`, preparar: r => { r.estado.saldoPorId = { 1: '1.234,56', 2: '99.999,00' } } }, async ({ q }) => {
      assert.match(q.texto, new RegExp(`Empenho ${ANO}NE12\\b`), q.texto)
      assert.match(q.texto, new RegExp(`O ${ANO - 1}NE45 é mais antigo e tem saldo \\(R\\$ 1\\.234,56\\)`), q.texto)
    }),
    // v0.60.1: vale a soma dos subelementos; o total gravado no site, velho (0,00 ou maior), não conta.
    comCadastro({ vezes: 500, empenhos: [antigo, novo], preparar: r => { r.estado.saldoPorId = { 1: '99.999,00', 2: '99.999,00' }; r.estado.totalPorId = { 1: '0,00' } } }, async ({ r, q }) => {
      assert.match(q.texto, new RegExp(`Empenho ${ANO - 1}NE45\\b`), q.texto)
      assert.doesNotMatch(q.texto, /Não consegui ler o saldo/, q.texto)
      assert.ok(r.estado.saldoPedidos.includes('/consultasaldocontabilempenho/1/3197'), 'não leu o subelemento')
    }),
    comCadastro({ vezes: 500, empenhos: [antigo, novo], preparar: r => { r.estado.saldoPorId = { 1: '99.999,00', 2: '99.999,00' }; r.estado.totalPorId = { 1: '999.999,00' } } }, async ({ aba, q }) => {
      assert.match(q.texto, new RegExp(`Empenho ${ANO - 1}NE45\\b`), q.texto)
      const lista = await esperarLista(aba, l => l.length === 2)
      assert.match(lista[0].texto, /99\.999,00/, 'a lista mostrou o total gravado: ' + lista[0].texto)
    })
  ])
})

test('T676 – Saldo diferente no site e saldo não lido: escolhe de novo uma vez ou avisa; contrato da lista não troca', { skip: FALTA }, async () => {
  await Promise.all([
    // O site mostra 0,00 para o mais antigo e a releitura confirma: escolhe o outro.
    comCadastro({ vezes: 700, empenhos: [antigo, novo], preparar: r => { r.estado.saldoPorId = { 1: '99.999,00', 2: '99.999,00' }; r.estado.saldoDoSite = { '1/3197': '0,00' } } }, async ({ q }) => {
      // A releitura da extensão continua a dizer 99.999,00: só avisa que veio diferente.
      assert.match(q.texto, new RegExp(`O saldo do ${ANO - 1}NE45 veio diferente \\(R\\$ 99\\.999,00 e R\\$ 0,00\\)`), q.texto)
    }),
    // Nenhum empenho com saldo: campo vazio em vermelho.
    comCadastro({ empenhos: [antigo, novo], preparar: r => { r.estado.saldoPorId = { 1: '0,00', 2: '0,00' } } }, async ({ aba, q }) => {
      assert.match(q.texto, /Nenhum empenho do campus tem saldo: escolha/, q.texto)
      assert.doesNotMatch((await valores(aba))[EMPENHO] || '', /NE/)
    })
  ])
})

test('T677 – Contrato da lista sem a regra: sem troca; sem empenho citado, o campo fica vazio', { skip: FALTA }, async () => {
  const excecao = r => { r.estado.saldoPorId = { 1: '99.999,00', 2: '0,00' } }
  const semRegra = { contratosSemMaisAntigo: '11/2022' }
  await Promise.all([
    comCadastro({ empenhos: [antigo, novo], doDocumento: `${ANO}NE12`, preparar: excecao, configuracao: semRegra }, async ({ aba, q }) => {
      assert.match(q.texto, new RegExp(`O ${ANO}NE12 está sem saldo: escolha o empenho certo`), q.texto)
      assert.match((await valores(aba))[EMPENHO], new RegExp(`^${ANO}NE000012`))
    }),
    comCadastro({ empenhos: [antigo, novo], preparar: excecao, configuracao: semRegra }, async ({ aba, q }) => {
      assert.match(q.texto, /Escolha o empenho na lista/, q.texto)
      assert.doesNotMatch((await valores(aba))[EMPENHO] || '', /NE/)
    })
  ])
})

test('T678 – O site mostra outro saldo e a releitura confirma: escolhe de novo; resposta atrasada de outra escolha não conta; recusa do site pergunta de novo', { skip: FALTA }, async () => {
  await Promise.all([
    comCadastro({ vezes: 700, empenhos: [antigo, novo], preparar: r => { r.estado.saldoPorId = { 1: '99.999,00', 2: '99.999,00' }; r.estado.saldoDoSite = { '1/3197': '0,00' }; r.estado.siteAtualiza = true } }, async ({ aba, q }) => {
      assert.match(q.texto, new RegExp(`Empenho ${ANO}NE12\\b`), q.texto)
      assert.match((await valores(aba))[EMPENHO], new RegExp(`^${ANO}NE000012`))
    }),
    // A resposta do site para o primeiro empenho chega depois de a pessoa trocar para o segundo: é ignorada.
    comCadastro({ vezes: 900, empenhos: [antigo, novo], preparar: r => { r.estado.saldoPorId = { 1: '99.999,00', 2: '99.999,00' }; r.estado.saldoDoSite = { '1/3197': '1,00' }; r.estado.atrasoDoSite = { 1: 17000 } } }, async ({ aba }) => {
      await esperarLista(aba, l => l.length === 2)
      assert.ok(await clicarNoEmpenho(aba, `${ANO}NE12`))
      await esperarLista(aba, l => l.some(x => x.texto.startsWith(`${ANO}NE12 `) && /em uso/.test(x.texto)) && !l.some(x => x.desligado), 150)
      assert.doesNotMatch(await doBloco(aba), /veio diferente|Não consegui trocar/)
    }),
    // Depois de o site recusar, a tela que volta continua a conferir ao salvar.
    comCadastro({ empenhos: [antigo], preparar: r => { r.estado.saldo = '99.999,00' } }, async ({ r, aba }) => {
      const perguntas = []
      aba.on('dialog', d => { perguntas.push(d.message()); d.accept() })
      const salvar = () => aba.evaluate(() => document.querySelector('form#crudForm, form[method="post"]').requestSubmit())
      const caminho = await aba.evaluate(() => new URL(document.querySelector('form#crudForm, form[method="post"]').action).pathname)
      // O site recusa e volta para a tela de cadastro.
      const volta = aba.url()
      r.estado.paginas[caminho] = () => `<meta http-equiv="refresh" content="0;url=${volta}">`
      await aba.evaluate(() => { document.querySelector('[name="contratofaturasempenhos[0][valorref]"]').value = '1,00' })
      await salvar()
      await esperarQuadro(aba, x => /Não salvei/.test(x.texto), 200)
      await aba.evaluate(() => document.querySelector('[bp-field-name="contratofaturasempenhos"] .add-repeatable-element-button').click())
      await aba.waitForTimeout(1500)
      await aba.evaluate(() => { document.querySelector('[name="contratofaturasempenhos[0][valorref]"]').value = '2,00' })
      await salvar()
      await aba.waitForTimeout(1500)
      assert.equal(perguntas.length, 2, perguntas.join(' | '))
      assert.match(perguntas[1], /Valor do Empenho: R\$ 2,00/)
    })
  ])
})
