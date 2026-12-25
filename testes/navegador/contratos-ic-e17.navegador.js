// v0.59.1 (spec empenho-mais-antigo-com-saldo, D10 a D13): uma linha por subelemento (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { SUBS, FALTA, ANO, campusNe, comCadastro, valores, quadro, esperarQuadro, esperarLista, clicarNoEmpenho, doBloco } = require('./ic-e4-comum.js')

const um = campusNe(1, ANO, 12)
const outro = campusNe(2, ANO, 13)
const TRES = [{ id: 3007, descricao_subelemento: '17 - TIC' }, { id: 3016, descricao_subelemento: '26 - ENERGIA' }, { id: 3014, descricao_subelemento: '24 - PREDIAL' }]
// Soma dos três: 42.705,02, o valor da nota.
const EXATA = { '1/3007': '2.705,02', '1/3016': '30.000,00', '1/3014': '10.000,00' }
const com = (saldoPorSub, total = '42.705,02') => r => { r.estado.respostas.sub = TRES; r.estado.saldoPorSub = saldoPorSub; r.estado.saldoPorId = { 1: total, 2: '99.999,00' } }
const linhas = async aba => { const v = await valores(aba); return [0, 1, 2, 3].filter(i => v[`contratofaturasempenhos[${i}][valorref]`]).map(i => [String(v[`contratofaturasempenhos[${i}][subelemento]`]).slice(0, 2), v[`contratofaturasempenhos[${i}][valorref]`]]) }
const TRES_LINHAS = [['17', '2.705,02'], ['26', '30.000,00'], ['24', '10.000,00']]
const escolherSub = (aba, linha, id) => aba.evaluate(([l, v]) => { const s = document.querySelector(`[name="contratofaturasempenhos[${l}][subelemento]"]`); s.append(new Option('escolhido', v, true, true)); window.jQuery(s).val(v).trigger('change') }, [linha, id])
const escreverValor = (aba, valor) => aba.evaluate(v => { const el = document.querySelector('[name="contratofaturasempenhos[0][valorref]"]'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }, valor)
const esperarBloco = async (aba, cond) => { let texto = ''; for (let i = 0; i < 60; i++) { texto = await doBloco(aba); if (cond(texto)) break; await aba.waitForTimeout(200) } return texto }

test('T681 – Instrumento de Cobrança: uma linha por subelemento quando o valor é igual à soma dos saldos', { skip: FALTA }, async () => {
  await Promise.all([
    comCadastro({ vezes: 900, empenhos: [um], preparar: com(EXATA) }, async ({ aba, q }) => {
      assert.deepEqual(await linhas(aba), TRES_LINHAS, q.texto)
      assert.match(q.texto, new RegExp(`${ANO}NE12 dividido em 3 subelementos: confira`), q.texto)
    }),
    // Contrato do tipo Empenho: a mesma regra do subelemento.
    comCadastro({ vezes: 900, empenhos: [um], plano: { tipoEmpenho: true, empenho: `${ANO}NE12` }, preparar: com(EXATA) }, async ({ aba, q }) => {
      assert.deepEqual(await linhas(aba), TRES_LINHAS, q.texto)
    }),
    // Contrato da lista de exceções: também.
    comCadastro({ vezes: 900, empenhos: [um], doDocumento: `${ANO}NE12`, configuracao: { contratosSemMaisAntigo: '11/2022' }, preparar: com(EXATA) }, async ({ aba, q }) => {
      assert.deepEqual(await linhas(aba), TRES_LINHAS, q.texto)
    }),
    // O site mostra outro saldo num subelemento: para, mantém as linhas e avisa.
    comCadastro({ vezes: 900, empenhos: [um], preparar: r => { com(EXATA)(r); r.estado.saldoDoSite = { '1/3016': '1,00' } } }, async ({ aba, q }) => {
      assert.match(q.texto, /O saldo do subelemento 26 mudou: confira os valores/, q.texto)
      assert.equal((await linhas(aba)).length, 2)
    })
  ])
})

test('T682 – Subelementos: outro valor, um só com saldo ou saldo não lido: a pessoa escolhe e vê o aviso', { skip: FALTA }, async () => {
  const umaLinha = async (aba, q) => {
    assert.match(q.texto, /há mais de um subelemento: escolha o certo/, q.texto)
    assert.equal((await valores(aba))['contratofaturasempenhos[0][valorref]'], '42.705,02')
    assert.doesNotMatch(q.texto, /dividido em/, q.texto)
  }
  await Promise.all([
    comCadastro({ vezes: 900, empenhos: [um], preparar: com({ '1/3007': '2.705,02', '1/3016': '30.000,00', '1/3014': '99.000,00' }, '131.705,02') }, async ({ aba, q }) => {
      await umaLinha(aba, q)
      await esperarLista(aba, l => l.length === 1)
      await escolherSub(aba, 0, '3007')
      const texto = await esperarBloco(aba, t => /Saldo do subelemento/.test(t))
      assert.match(texto, /Saldo do subelemento \(R\$ 2\.705,02\) menor que o valor \(R\$ 42\.705,02\): confira/, texto)
      await escreverValor(aba, '1.000,00')
      assert.doesNotMatch(await esperarBloco(aba, t => !/Saldo do subelemento/.test(t)), /Saldo do subelemento/)
    }),
    comCadastro({ vezes: 900, empenhos: [um], preparar: com({ '1/3007': '0,00', '1/3016': '42.705,02', '1/3014': '0,00' }) }, async ({ aba, q }) => umaLinha(aba, q)),
    comCadastro({ vezes: 900, empenhos: [um], preparar: r => { com(EXATA)(r); r.estado.saldoPorSub = { ...EXATA, '1/3014': 'erro' } } }, async ({ aba, q }) => umaLinha(aba, q)),
    // v0.60.1: SIAFI fora: o site repete o total em cada subelemento; não é saldo lido (a soma daria o triplo).
    comCadastro({ vezes: 900, empenhos: [um], preparar: r => { com(EXATA)(r); r.estado.siafiFora = true } }, async ({ aba, q }) => {
      await umaLinha(aba, q)
      assert.match(q.texto, new RegExp(`Não consegui ler o saldo do ${ANO}NE12: confira`), q.texto)
      const lista = await esperarLista(aba, l => l.length === 1)
      assert.match(lista[0].texto, /saldo não lido/, lista[0].texto)
    }),
    // v0.60.1: total gravado errado (o último subelemento lido no lugar do primeiro) não atrapalha a divisão.
    comCadastro({ vezes: 900, empenhos: [um], preparar: r => { com(EXATA)(r); r.estado.totalPorId = { 1: '50.000,00' } } }, async ({ r, aba, q }) => {
      assert.deepEqual(await linhas(aba), TRES_LINHAS, q.texto)
      const lidos = r.estado.saldoPedidos.filter(p => /\/1\/3\d+$/.test(p)).slice(0, 3)
      assert.ok(lidos[2].endsWith('/3007'), 'o primeiro da lista não foi o último a ser lido: ' + lidos.join(' '))
    })
  ])
})

test('T683 – Empenho usado inteiro numa nota dividida: uma linha por subelemento; a troca por clique refaz, e o valor digitado fica', { skip: FALTA }, async () => {
  await Promise.all([
    // O mais antigo é usado inteiro (três subelementos); o resto vai para o outro empenho.
    comCadastro({ vezes: 900, empenhos: [um, outro], preparar: r => { r.estado.respostas.sub = TRES; r.estado.subsPorId = { 2: [SUBS[0]] }; r.estado.saldoPorSub = { '1/3007': '1.000,00', '1/3016': '2.000,00', '1/3014': '3.000,00' }; r.estado.saldoPorId = { 1: '6.000,00', 2: '99.999,00' } } }, async ({ aba, q }) => {
      const feitas = await linhas(aba)
      assert.deepEqual(feitas.map(linha => linha[1]), ['1.000,00', '2.000,00', '3.000,00', '36.705,02'], q.texto)
    }),
    comCadastro({ vezes: 900, empenhos: [um, outro], doDocumento: `${ANO}NE13`, preparar: r => { com(EXATA)(r); r.estado.subsPorId = { 2: [SUBS[0]] } } }, async ({ aba }) => {
      await esperarLista(aba, l => l.length === 2)
      assert.ok(await clicarNoEmpenho(aba, `${ANO}NE12`))
      await esperarQuadro(aba, x => /dividido em 3 subelementos/.test(x.texto), 300)
      assert.deepEqual(await linhas(aba), TRES_LINHAS, (await quadro(aba)).texto)
    }),
    comCadastro({ vezes: 900, empenhos: [um, outro], doDocumento: `${ANO}NE13`, preparar: r => { com(EXATA)(r); r.estado.subsPorId = { 2: [SUBS[0]] } } }, async ({ aba }) => {
      await esperarLista(aba, l => l.length === 2)
      await escreverValor(aba, '1,00')
      assert.ok(await clicarNoEmpenho(aba, `${ANO}NE12`))
      await esperarBloco(aba, t => /Escolha o subelemento\./.test(t))
      assert.deepEqual((await linhas(aba)).map(linha => linha[1]), ['1,00'])
    })
  ])
})

// v0.60.15 (usuário, 24/12/2026): o SIAFI não respondeu num contrato do tipo Empenho com vários subelementos.
test('T723 – SIAFI sem resposta: os subelementos vêm da nota de empenho, sem esperar um minuto', { skip: FALTA }, async () => {
  const fora = r => { com(EXATA)(r); r.estado.siafiFora = true }
  const tipoEmpenho = { tipoEmpenho: true, empenho: `${ANO}NE12` }
  const doPdf = { [`${ANO}NE12`]: [{ codigo: '17', valor: 270502 }, { codigo: '26', valor: 3000000 }, { codigo: '24', valor: 1000000 }] }
  const semEspera = r => {
    const levou = r.consola.map(l => (/levou (\d+) s/.exec(l) || [])[1]).filter(Boolean).map(Number).pop()
    assert.ok(levou < 50, `o preenchimento levou ${levou} s`)
    assert.ok(!r.consola.some(l => /subelementos do empenho na linha: não vieram/.test(l)), 'esperou a lista da linha')
  }
  await Promise.all([
    comCadastro({ vezes: 900, empenhos: [um], plano: { ...tipoEmpenho, subelementosDosPdfs: doPdf }, preparar: fora }, async ({ r, aba, q }) => {
      assert.deepEqual(await linhas(aba), TRES_LINHAS, q.texto)
      assert.match(q.texto, new RegExp(`O SIAFI não respondeu: dividi o ${ANO}NE12 pela nota de empenho\\. Confira\\.`), q.texto)
      assert.doesNotMatch(q.texto, /escolha o certo/, q.texto)
      semEspera(r)
    }),
    // Contrato comum: a mesma divisão.
    comCadastro({ vezes: 900, empenhos: [um], plano: { subelementosDosPdfs: doPdf }, preparar: fora }, async ({ aba, q }) => assert.deepEqual(await linhas(aba), TRES_LINHAS, q.texto)),
    // Sem o PDF: a pessoa escolhe, com o motivo, e sem a espera.
    comCadastro({ vezes: 900, empenhos: [um], plano: tipoEmpenho, preparar: fora }, async ({ r, q }) => {
      assert.match(q.texto, /há mais de um subelemento: escolha o certo/, q.texto)
      assert.match(q.texto, /Não consegui ler o saldo: o SIAFI pode estar fechado/, q.texto)
      semEspera(r)
    })
  ])
})
