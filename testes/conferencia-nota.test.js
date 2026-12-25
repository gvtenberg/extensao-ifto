// v0.64.0 (spec dados-da-nota, etapa 4): as conferências da nota de material e os erros E1 e E2.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const regras = require('../comum/conferencia-nota.js')
const notaEmpenho = require('../comum/nota-empenho.js')
const sicaf = require('../comum/sicaf.js')
const preencher = require('../comum/ic-preencher.js')
const { lerComprovanteSuap } = require('../comum/comprovante-suap.js')
const { lerNotaParaIc } = require('../comum/ic-nota.js')
const { lerPdf, pastaDasNotas } = require('./ler-pdf-como-no-navegador.js')

const semArquivos = !pastaDasNotas() && 'sem ferramentas-de-teste/'
const empenho = (extra = {}) => ({ numero: '2026NE32', cnpj: '31302907000139', empresa: 'CHC', valor: '1.000,00', valorCentavos: 100000, natureza: '339030', tipo: 'material', modalidade: 'Ordinário', ...extra })
const relatorio = (extra = {}) => ({ paginas: 'detalhamento', numero: '51', data: '28/01/2026', cnpj: '31302907000139', empenho: '2026NE32', campus: 'PALMAS', entrada: '20/02/2026', itens: [{ quantidade: 5, unitario: 20000, total: 100000 }], total: 100000, ...extra })
const nota = (extra = {}) => ({ id: 'n1', numero: '51', cnpj: '31302907000139', emissao: '28/01/2026', valor: '1.000,00', produtos: [{ quantidade: '5,0000', unitario: '200,0000', desconto: '0,00', total: '1.000,00' }], ...extra })
const conferir = (n = nota(), dados = {}) => regras.conferirMaterial(n, { ateste: { data: '19/02/2026' }, empenhos: [empenho()], suap: relatorio(), ...dados })
const textos = avisos => avisos.map(aviso => aviso.texto)

test('tudo igual: nenhum aviso', () => {
  assert.deepEqual(conferir(), [])
})

test('D10: número diferente no SUAP é vermelho e desmarca; sem número também', () => {
  assert.deepEqual(conferir(nota(), { suap: relatorio({ numero: '52' }) }), [{ nivel: 'vermelho', texto: 'Nota 51: o comprovante do SUAP é da nota 52. Peça a correção ao almoxarifado.', desmarca: true }])
  assert.match(textos(conferir(nota(), { suap: relatorio({ numero: '' }) }))[0], /não traz o número da nota/)
})

test('CNPJ e total do SUAP desmarcam; empenho, data e campus só avisam', () => {
  const avisos = conferir(nota(), { suap: relatorio({ cnpj: '11319557000378', total: 90000, itens: [], empenho: '2026NE99', data: '29/01/2026', campus: 'GURUPI' }) })
  assert.deepEqual(avisos.map(a => [a.texto, a.desmarca]), [
    ['Nota 51: CNPJ no SUAP 11.319.557/0003-78, na nota 31.302.907/0001-39.', true],
    ['Nota 51: total no SUAP R$ 900,00, na nota R$ 1.000,00.', true],
    ['Nota 51: empenho no SUAP 2026NE99, no empenho 2026NE32.', false],
    ['Nota 51: data no SUAP 29/01/2026, na nota 28/01/2026.', false],
    ['Nota 51: campus no SUAP GURUPI, e a nota é do Campus Palmas.', false]
  ])
})

test('D9: itens só com o mesmo número de linhas, em qualquer ordem; amarelo', () => {
  const produtos = [{ quantidade: '1', unitario: '160,00', total: '160,00' }, { quantidade: '2', unitario: '420,00', total: '840,00' }]
  const itens = [{ quantidade: 2, unitario: 42000, total: 84000 }, { quantidade: 1, unitario: 15000, total: 15000 }]
  const avisos = conferir(nota({ produtos }), { suap: relatorio({ itens, total: 100000 }) })
  assert.deepEqual(avisos, [{ nivel: 'amarelo', texto: 'Nota 51: item de R$ 160,00 na nota, R$ 150,00 no SUAP.', desmarca: false }])
  const quantidade = conferir(nota({ produtos }), { suap: relatorio({ itens: [itens[0], { quantidade: 3, unitario: 16000, total: 16000 }], total: 100000 }) })
  assert.deepEqual(textos(quantidade), ['Nota 51: item com quantidade 1 na nota, 3 no SUAP.'])
  assert.deepEqual(conferir(nota({ produtos }), { suap: relatorio({ itens: [itens[0]] }) }), [], 'linhas diferentes: só o total')
  assert.deepEqual(conferir(nota({ produtos }), { suap: relatorio({ paginas: 'inventario', itens: [] }) }), [])
})

test('sem comprovante do SUAP: desmarca, menos no consumo imediato; permanente sempre precisa e não aceita consumo imediato', () => {
  assert.deepEqual(conferir(nota(), { suap: null }), [{ nivel: 'vermelho', texto: 'Nota 51: falta o comprovante do SUAP.', desmarca: true }])
  assert.deepEqual(conferir(nota(), { suap: null, ateste: { data: '19/02/2026', consumoImediato: true } }), [])
  const permanente = { empenhos: [empenho({ natureza: '449052' })], suap: null, ateste: { data: '19/02/2026', consumoImediato: true } }
  assert.deepEqual(textos(conferir(nota(), permanente)), ['Nota 51: material permanente não pode ser de consumo imediato.', 'Nota 51: falta o comprovante do SUAP.'])
})

test('D4: a natureza do empenho decide; ateste que não combina é amarelo; sem natureza não se confere permanente', () => {
  assert.deepEqual(textos(conferir(nota(), { ateste: { data: '19/02/2026', material: false } })), ['Nota 51: o ateste é de serviço, mas o empenho é de material.'])
  assert.deepEqual(textos(conferir(nota(), { empenhos: [empenho({ natureza: '339039', tipo: 'servico' })], ateste: { material: true }, suap: null })), ['Nota 51: o ateste é de material, mas o empenho é de serviço.'])
  assert.equal(regras.ehDeMaterial([empenho({ natureza: '', tipo: 'servico' })], { material: true }), true)
  assert.deepEqual(conferir(nota(), { empenhos: [], ateste: { material: true, consumoImediato: true }, suap: null }), [{ nivel: 'vermelho', texto: 'Nota 51: não encontrei o PDF do empenho no processo.', desmarca: true }])
})

test('mesmo comprovante em duas notas, notas trocadas e soma acima do empenho ou do saldo', () => {
  const a = { ...nota(), suapDoc: '900', empenhos: ['2026NE32'], valor: '600,00' }
  const b = { ...nota({ id: 'n2', numero: '52' }), suapDoc: '900', empenhos: ['2026NE32'], valor: '600,00' }
  const avisos = regras.conferirLote([a, b], { empenhos: [empenho()] })
  assert.deepEqual(avisos.n1.map(x => [x.texto, x.desmarca]), [
    ['Notas 51 e 52: usam o mesmo comprovante do SUAP.', true],
    ['Notas 51 e 52 (R$ 1.200,00) acima do empenho 2026NE32 (R$ 1.000,00).', true]
  ])
  assert.equal(avisos.n2.length, 2)
  // A que já passa sozinha tem o aviso dela (conferirComEmpenho): a soma não repete.
  assert.deepEqual(regras.conferirLote([{ ...nota(), empenhos: ['2026NE32'], valor: '1.200,00' }], { empenhos: [empenho()] }).n1, [])
  const saldo = regras.conferirLote([{ ...nota(), empenhos: ['2026NE32'] }], { empenhos: [empenho({ modalidade: 'Estimativo' })], saldos: { '2026NE32': { centavos: 90000, quando: '23/12/2026 10:15' } } })
  assert.deepEqual(saldo.n1, [{ nivel: 'amarelo', texto: 'Nota 51 (R$ 1.000,00) acima do saldo do empenho 2026NE32 (R$ 900,00 em 23/12/2026 10:15): precisa de reforço.', desmarca: false }])
  const ateste = { notas: ['2195', '2190'], valores: ['273,70', '440,96'] }
  const trocadas = regras.conferirLote([{ id: 'a', numero: '2195', valor: '440,96', ateste }, { id: 'b', numero: '2190', valor: '273,70', ateste }])
  assert.deepEqual(trocadas.a.map(x => x.texto), ['Notas 2195 e 2190: valores trocados no ateste.'])
  assert.equal(trocadas.b[0].desmarca, true)
  // Na Folha cada nota tem a sua cópia do item do ateste.
  const emCopias = regras.conferirLote([{ id: 'a', numero: '2195', valor: '440,96', ateste: { ...ateste } }, { id: 'b', numero: '2190', valor: '273,70', ateste: { ...ateste } }])
  assert.deepEqual(emCopias.a.map(x => x.texto), ['Notas 2195 e 2190: valores trocados no ateste.'])
})

test('conferirNota com a nota: o valor comparado é o dela (ateste 3388446 com valores trocados)', () => {
  const ateste = { empresa: 'X', cnpj: null, notas: ['2195', '2190'], seis: [], empenhos: [], valores: ['273,70', '440,96'] }
  const texto = 'DANFE nota 2195 valor total da nota 440,96 tomador 10.742.006/0003-50 emitente 31.302.907/0001-39'
  const semNota = sicaf.conferirNota(texto, ateste).avisos.map(a => a.texto)
  assert.ok(!semNota.some(t => /Valor diferente/.test(t)), 'sem a nota, qualquer valor do ateste serve')
  const comNota = sicaf.conferirNota(texto, ateste, { nota: { numero: '2195' } }).avisos.map(a => a.texto)
  assert.ok(comNota.includes('Valor diferente – no ateste: R$ 273,70; na nota: R$ 440,96 (diferença de R$ 167,26).'), comNota.join(' | '))
})

test('E2: empenho anulado avisa e desmarca; D14: material em Estimativo é amarelo', () => {
  const anulado = notaEmpenho.conferirComEmpenho(empenho({ numero: '2026NE85', valor: '0,00', valorCentavos: 0 }), { texto: '', numeroNota: '51' })
  assert.deepEqual(anulado.avisos, [{ nivel: 'vermelho', texto: 'Empenho 2026NE85 anulado.', desmarca: true }])
  const acima = modalidade => notaEmpenho.conferirComEmpenho(empenho({ modalidade }), { ateste: { valores: ['2.000,00'] }, numeroNota: '51' }).avisos.filter(a => /acima/.test(a.texto))
  assert.equal(acima('Ordinário')[0].nivel, 'vermelho')
  assert.equal(acima('Global')[0].desmarca, true)
  assert.equal(acima('Estimativo')[0].nivel, 'amarelo')
  assert.match(acima('Estimativo')[0].texto, /precisa de reforço/)
})

test('E2 e tipo do empenho nos PDFs reais', { skip: semArquivos }, async () => {
  const ler = async arquivo => notaEmpenho.lerNotaEmpenho((await lerPdf(arquivo)).texto)
  const anulado = await ler('NE_158336_2026NE000085_v007_07783734000133_20261130112153.pdf')
  assert.deepEqual([anulado.numero, anulado.valor, anulado.natureza, anulado.modalidade], ['2026NE85', '0,00', '339030', 'Estimativo'])
  const ordinario = await ler('NE_158336_2026NE000032_v002_31302907000139_20260126175137.pdf')
  assert.deepEqual([ordinario.modalidade, ordinario.tipo], ['Ordinário', 'material'])
})

async function reais (nf, ne, suap) {
  const pdf = await lerPdf(nf)
  const lida = lerNotaParaIc(pdf.texto, pdf.itens)
  const produtos = preencher.produtosDaNota(pdf.itens)
  const lido = notaEmpenho.lerNotaEmpenho((await lerPdf(ne)).texto)
  const dados = { id: 'n', numero: lida.numero, cnpj: sicaf.cnpjsDaNota(pdf.texto)[0], emissao: lida.emissao, valor: lida.valor, produtos }
  return { lida, produtos, avisos: regras.conferirMaterial(dados, { ateste: { material: true }, empenhos: [lido], suap: lerComprovanteSuap((await lerPdf(suap)).texto) }) }
}

test('nota 51 real: nenhum aviso', { skip: semArquivos }, async () => {
  assert.deepEqual((await reais('NF_e_51___CHC_Solucoes.pdf', 'NE_158336_2026NE000032_v002_31302907000139_20260126175137.pdf', 'relatorio-entrada-suap.pdf')).avisos, [])
})

test('E1: nota 397 real com os 4 itens: nenhum aviso, nem na soma nem no SUAP (2 linhas × 4)', { skip: semArquivos }, async () => {
  const { lida, produtos, avisos } = await reais('NFE_32260561474811000119550000000003971145454973.pdf', 'NE_158336_2025NE000185_v004_61474811000119_20251227080847.pdf', 'relatorio_ar_condicionado.pdf')
  assert.equal(produtos.length, 4)
  assert.deepEqual(preencher.conferirContasDaNota(produtos, lida.valor).avisos, [])
  assert.equal(preencher.planoDosItens(produtos, lida.valor).linhas.length, 4)
  assert.deepEqual(avisos, [])
})

// ---------- Etapa 5: situações menos comuns (S4, S6, S7, S8, S13) ----------
const linha = total => ({ quantidade: '1,0000', unitario: total, desconto: '0,00', total })

test('S4: soma explicada por frete, seguro, despesas, IPI ou desconto é amarela; sem explicação, vermelha como hoje', () => {
  const contas = (valor, encargos) => preencher.conferirContasDaNota([linha('950,00')], valor, encargos)
  assert.deepEqual([contas('1.000,00', { frete: 5000 }).avisos, contas('1.000,00', { frete: 5000 }).explicada], [[], 'Itens R$ 950,00 + frete R$ 50,00 = R$ 1.000,00.'])
  assert.equal(contas('940,00', { desconto: 1000 }).explicada, 'Itens R$ 950,00 − desconto R$ 10,00 = R$ 940,00.')
  assert.equal(contas('990,00', { frete: 2000, ipi: 3000, desconto: 1000 }).explicada, 'Itens R$ 950,00 + frete R$ 20,00 + IPI R$ 30,00 − desconto R$ 10,00 = R$ 990,00.')
  // Desconto que já saiu do item não conta outra vez.
  assert.equal(contas('1.000,00', { seguro: 5000, desconto: 700 }).explicada, 'Itens R$ 950,00 + seguro R$ 50,00 = R$ 1.000,00.')
  assert.equal(contas('950,01', { frete: 5000 }).explicada, '')
  assert.deepEqual(contas('1.100,00', { frete: 5000 }).avisos, ['Os itens somam R$ 950,00, mas a nota é R$ 1.100,00. Peça à empresa outra nota fiscal.'])
})

test('S4: frete, IPI, ST, despesas e desconto lidos pela posição no quadro do imposto; o desconto da tabela não conta', () => {
  const pedaco = (t, x, y) => ({ t, x, y, w: t.length * 4, h: 7, p: 1 })
  const itens = [pedaco('VALOR DO FRETE', 10, 500), pedaco('50,00', 40, 490), pedaco('VALOR DO SEGURO', 100, 500), pedaco('0,00', 130, 490),
    pedaco('DESCONTO', 200, 500), pedaco('10,00', 210, 490), pedaco('OUTRAS DESPESAS ACESSÓRIAS', 260, 500), pedaco('5,00', 300, 490),
    pedaco('VALOR TOTAL DO IPI', 400, 500), pedaco('3,00', 430, 490), pedaco('VALOR DO ICMS SUBST.', 500, 520), pedaco('2,00', 520, 510),
    pedaco('DESCONTO', 200, 300), pedaco('999,00', 210, 290)]
  assert.deepEqual(require('../comum/ic-nota.js').encargosDaNota(itens), { frete: 5000, desconto: 1000, outras: 500, ipi: 300, icmsSt: 200 })
  assert.deepEqual(require('../comum/ic-nota.js').encargosDaNota([]), null)
})

test('S4: nota real sem frete nem desconto não tem encargos', { skip: semArquivos }, async () => {
  const pdf = await lerPdf('NF_e_51___CHC_Solucoes.pdf')
  assert.equal(lerNotaParaIc(pdf.texto, pdf.itens).encargos, undefined)
})

test('S4: soma explicada e total igual no SUAP: o unitário diferente não avisa (a quantidade sim)', () => {
  const n = nota({ produtos: [linha('950,00')], encargos: { frete: 5000 } })
  assert.deepEqual(conferir(n, { suap: relatorio({ itens: [{ quantidade: 1, unitario: 100000, total: 100000 }] }) }), [])
  assert.match(textos(conferir(n, { suap: relatorio({ itens: [{ quantidade: 2, unitario: 100000, total: 100000 }] }) }))[0], /quantidade/)
})

test('S6: nota mista pela natureza dos empenhos', () => {
  const mista = natureza => textos(conferir(nota(), { empenhos: [empenho(), empenho({ numero: '2026NE33', natureza })], tipoProcesso: 'Gestão de Contrato: Processo de Pagamento' }))
  assert.ok(mista('449052').includes('Nota 51: consumo e permanente na mesma nota não é permitido.'))
  assert.ok(mista('339039').includes('Nota 51: material e serviço na mesma nota não é permitido.'))
})

test('S13: dois empenhos só em contrato; tipo não lido é amarelo; com natureza diferente só o S6', () => {
  const dois = (tipoProcesso, extra) => conferir(nota(), { empenhos: [empenho(), empenho({ numero: '2026NE33', ...extra })], tipoProcesso }).filter(a => /dois empenhos/.test(a.texto))
  const texto = 'Nota 51: dois empenhos na mesma nota só é permitido em contrato.'
  assert.deepEqual(dois('Material: Aquisição'), [{ nivel: 'vermelho', texto, desmarca: true }])
  assert.deepEqual(dois(''), [{ nivel: 'amarelo', texto, desmarca: false }])
  assert.deepEqual(dois('Gestão de Contrato: Processo de Pagamento'), [])
  assert.deepEqual(dois('Gestão de Contrato: Alteração'), [])
  assert.deepEqual(dois('Material', { natureza: '449052' }), [])
  const juntos = notaEmpenho.juntarEmpenhos([empenho(), empenho({ numero: '2026NE33' })])
  assert.equal(conferir(nota(), { empenhos: [juntos], tipoProcesso: 'Material' }).filter(a => /dois empenhos/.test(a.texto)).length, 1)
})

test('S13: os empenhos da nota pelo ateste', () => {
  const uma = { notas: ['51'], empenhos: ['2026NE32', '2026NE33'], empenhoDasNotas: ['2026NE32'], empenhoDuvidoso: [0] }
  assert.deepEqual(regras.empenhosDaNotaNoAteste(uma, { numero: '51' }), ['2026NE32', '2026NE33'])
  const duas = { notas: ['2195', '2190'], empenhos: ['2026NE167', '2026NE171'], empenhoDasNotas: ['2026NE167', '2026NE171'] }
  assert.deepEqual(regras.empenhosDaNotaNoAteste(duas, { numero: '2190' }), ['2026NE171'])
  assert.deepEqual(regras.empenhosDaNotaNoAteste({ ...duas, empenhoDuvidoso: [0, 1] }, { numero: '2190' }), [])
})

test('S8: consumo imediato com comprovante do SUAP é vermelho e desmarca', () => {
  const avisos = conferir(nota(), { ateste: { data: '19/02/2026', consumoImediato: true } })
  assert.deepEqual(avisos, [{ nivel: 'vermelho', texto: 'Nota 51: o ateste diz "consumo imediato", mas há comprovante do SUAP. Corrija o ateste ou a entrada no SUAP.', desmarca: true }])
})

test('S7: só parte das notas é de consumo imediato: pelo texto do ateste ou pelos comprovantes; o S8 sai', () => {
  const ateste = texto => sicaf.lerAteste(['Empresa: ALFA LTDA', 'Número da nota: 51, 52', texto, 'Valor: 10,00 e 20,00'].join('\n'))[0]
  assert.deepEqual(ateste('A nota fiscal nº 51 é de consumo imediato.').consumoImediatoSo, ['51'])
  assert.equal(ateste('O material das referidas notas fiscais, de 19/02/2026, é de consumo imediato.').consumoImediatoSo, undefined)
  assert.equal(ateste('As notas 51 e 52 são de consumo imediato.').consumoImediatoSo, undefined)

  const aviso = 'Ateste 3073486: só parte das notas é de consumo imediato. Peça um ateste para cada caso.'
  const lote = (atesteDeles, suaps) => regras.conferirLote(['51', '52'].map((numero, i) => ({ id: numero, numero, valor: '10,00', ateste: atesteDeles, atesteSei: '3073486', suapDoc: suaps[i] || null })))
  const peloTexto = lote(ateste('A nota fiscal nº 51 é de consumo imediato.'), [])
  assert.deepEqual(peloTexto['52'].map(a => [a.texto, a.desmarca]), [[aviso, true]])
  const todos = { notas: ['51', '52'], consumoImediato: true }
  const porComprovante = lote(todos, ['900'])
  assert.equal(porComprovante['51'][0].texto, aviso)
  assert.deepEqual(lote(todos, [])['51'], [])
  assert.deepEqual(lote(todos, ['900', '901'])['51'], [], 'todos com comprovante: S8 em cada uma, não S7')
  const juntos = regras.juntar([{ nivel: 'vermelho', texto: 'Nota 51: o ateste diz "consumo imediato", mas há comprovante do SUAP. Corrija o ateste ou a entrada no SUAP.', desmarca: true }], porComprovante['51'])
  assert.deepEqual(juntos.map(a => a.texto), [aviso])
})

// ---------- Etapa 6: nota de serviço e as conferências gerais ----------
const assinado = (extra = {}) => ({ data: '19/02/2026', ...extra })
const geral = (n = nota(), dados = {}) => regras.conferirGerais(n, { ateste: assinado(), atesteSei: '3073486', ...dados })
// Chave da NF-e 51 (CHC), com o dígito verificador certo.
const CHAVE_51 = '53260131302907000139550010000000511137054208'

test('tudo certo: nenhum aviso geral', () => {
  assert.deepEqual(geral(nota({ chave: CHAVE_51 }), { empenhos: [empenho({ emissao: '26/01/2026' })] }), [])
})

test('ateste: falta, sem assinatura, dois, data escrita com mais de um mês de diferença', () => {
  assert.deepEqual(geral(nota(), { ateste: null }), [{ nivel: 'vermelho', texto: 'Nota 51: não encontrei o ateste.', desmarca: true }])
  assert.deepEqual(geral(nota(), { ateste: { data: '' } }), [{ nivel: 'vermelho', texto: 'Nota 51: o ateste não está assinado.', desmarca: true }])
  assert.deepEqual(textos(geral(nota(), { doisAtestes: true })), ['Nota 51: há dois atestes. Usei o mais novo.'])
  assert.deepEqual(textos(geral(nota(), { ateste: assinado({ dataEscrita: '19/02/2025' }) })), ['Ateste 3073486: data 19/02/2025 no texto, assinado em 19/02/2026.'])
  assert.deepEqual(geral(nota(), { ateste: assinado({ dataEscrita: '02/02/2026' }) }), [])
  assert.deepEqual(sicaf.lerAteste('Empresa: ALFA\nNúmero da nota: 51\nPalmas, 19 de fevereiro de 2025.\nDocumento assinado eletronicamente por X, em 19/02/2026, às 10:38')[0].dataEscrita, '19/02/2025')
})

test('datas fora de ordem: atestada antes da emissão, emitida antes do empenho', () => {
  assert.deepEqual(textos(geral(nota({ emissao: '20/02/2026' }))), ['Nota 51: atestada antes da emissão.'])
  assert.deepEqual(textos(geral(nota(), { empenhos: [empenho({ emissao: '29/01/2026' })] })), ['Nota 51: emitida antes do empenho.'])
})

test('chave diferente do número, CNPJ ou mês; natureza da operação', () => {
  assert.deepEqual(textos(geral(nota({ chave: CHAVE_51, numero: '52' }))), ['Nota 52: a chave de acesso é da nota 51.'])
  assert.deepEqual(textos(geral(nota({ chave: CHAVE_51, cnpj: '11319557000378' }))), ['Nota 51: a chave de acesso é do CNPJ 31.302.907/0001-39.'])
  assert.deepEqual(textos(geral(nota({ chave: CHAVE_51, emissao: '28/12/2025' }))), ['Nota 51: a chave de acesso é do mês 01/2026.'])
  assert.deepEqual(geral(nota({ operacao: 'devolução' })), [{ nivel: 'amarelo', texto: 'Nota 51: confira a natureza da operação (devolução).', desmarca: false }])
})

test('valor unitário acima do empenho: só quando um único item do empenho comporta a quantidade e o total', () => {
  const produtos = [{ quantidade: '2', unitario: '160,00', total: '320,00' }]
  const item = { quantidade: 4, unitario: 15000, total: 60000 }
  const com = itens => textos(geral(nota({ produtos }), { empenhos: [empenho({ itens })] }))
  assert.deepEqual(com([item]), ['Nota 51: item de R$ 160,00 na nota, R$ 150,00 no empenho.'])
  assert.deepEqual(com([item, { quantidade: 5, unitario: 16000, total: 80000 }]), [], 'dois comportam: não se sabe qual')
  assert.deepEqual(com([{ ...item, unitario: 16000 }]), [])
})

test('Instrumento de Cobrança diferente da nota', () => {
  const ic = { numero: '52', emissao: '29/01/2026', valor: '900,00', empenhos: ['2026NE99'] }
  assert.deepEqual(textos(geral(nota(), { ic, empenhos: [empenho()] })), [
    'Nota 51: número no Instrumento de Cobrança 52, na nota 51.',
    'Nota 51: data no Instrumento de Cobrança 29/01/2026, na nota 28/01/2026.',
    'Nota 51: valor no Instrumento de Cobrança R$ 900,00, na nota R$ 1.000,00.',
    'Nota 51: empenho no Instrumento de Cobrança 2026NE99, no empenho 2026NE32.'
  ])
  assert.deepEqual(geral(nota(), { ic: { numero: '51', emissao: '28/01/2026' } }), [])
})

test('já enviada ou com Ordem Bancária, e empenho anulado em parte sem leitura', () => {
  assert.deepEqual(geral(nota(), { folha: 'Folha de Encaminhamento 41' }), [{ nivel: 'vermelho', texto: 'Nota 51: já enviada na Folha de Encaminhamento 41.', desmarca: true }])
  assert.deepEqual(textos(geral(nota(), { temOrdem: true })), ['Nota 51: já tem Ordem Bancária.'])
  const arvore = [{ id: '1', rotulo: 'Empenho (-) nº2026NE85 EMPRESA (3000001)' }, { id: '2', rotulo: 'Empenho 2026NE85 (3000002)' }]
  assert.equal(regras.anulacaoNaoLida(arvore, '2026NE85', ['2']), true)
  assert.equal(regras.anulacaoNaoLida(arvore, '2026NE85', ['1', '2']), false)
  assert.equal(regras.anulacaoNaoLida(arvore, '2026NE86', []), false)
  assert.deepEqual(geral(nota(), { anulacaoSemLer: ['2026NE85'] }), [{ nivel: 'amarelo', texto: 'Empenho 2026NE85: não consegui ler a anulação. Confira o valor.', desmarca: false }])
})

test('nota repetida: mesma chave, ou número, CNPJ e tipo iguais; só a segunda', () => {
  const a = { id: 'a', numero: '51', cnpj: '31302907000139', material: true, chave: CHAVE_51 }
  const mesmo = regras.conferirLote([a, { ...a, id: 'b' }])
  assert.deepEqual([mesmo.a, mesmo.b], [[], [{ nivel: 'vermelho', texto: 'Nota 51: repetida no processo.', desmarca: true }]])
  assert.equal(regras.conferirLote([{ ...a, chave: '' }, { ...a, id: 'b', chave: '' }]).b.length, 1)
  // S3: NF-e 51 e NFS-e 51 da mesma empresa não são repetidas.
  assert.deepEqual(regras.conferirLote([a, { ...a, id: 'b', material: false, chave: '' }]).b, [])
})

test('S9: o ateste com o valor bruto passa; com o líquido é amarelo; outro é vermelho e desmarca', () => {
  const texto = 'NOTA FISCAL DE SERVICOS numero 1800 da empresa prestadora 31.302.907/0001-39 tomador 10.742.006/0003-50 146.564,89 146.594,89'
  const ateste = valor => ({ empresa: '', cnpj: '31302907000139', notas: ['1800'], seis: [], empenhos: [], valores: [valor] })
  const lida = { valor: '146.594,89', valoresLiquidos: ['146.564,89'] }
  const valores = valor => sicaf.conferirNota(texto, ateste(valor), { lida }).avisos.filter(a => /Ateste|líquido|Valor/.test(a.texto))
  assert.deepEqual(valores('146.594,89'), [])
  assert.deepEqual(valores('146.564,89'), [{ nivel: 'amarelo', texto: 'Atestada pelo valor líquido (R$ 146.564,89). Avise o setor: o ateste deve ter o valor bruto (R$ 146.594,89).' }])
  assert.deepEqual(valores('100,00'), [{ nivel: 'vermelho', texto: 'Ateste R$ 100,00, nota R$ 146.594,89. Confira com quem atestou.', duplo: true, desmarca: true }])
})

test('nota em imagem de devolução ou entrada e IC lido do PDF', () => {
  const pedaco = (t, x, y) => ({ t, x, y, w: t.length * 4, h: 7, p: 1 })
  const { operacaoDaNota } = require('../comum/ic-nota.js')
  assert.equal(operacaoDaNota([pedaco('NATUREZA DA OPERAÇÃO', 10, 700), pedaco('DEVOLUÇÃO DE COMPRA', 12, 690)]), 'devolução')
  assert.equal(operacaoDaNota([pedaco('NATUREZA DA OPERAÇÃO', 10, 700), pedaco('Venda', 12, 690), pedaco('0 - ENTRADA', 250, 716), pedaco('0', 316, 711)]), 'entrada')
  assert.equal(operacaoDaNota([pedaco('0 - ENTRADA', 250, 716), pedaco('1', 316, 711)]), '')
  const { lerPdfDoIc } = require('../comum/instrumento-cobranca.js')
  assert.deepEqual(lerPdfDoIc('Instrumentos de cobrança Número: 9853 Dt. Emissão: 24/09/2026 Valor Faturado: R$ 840,80 Empenhos: 2026NE000104 14'), { numero: '9853', emissao: '24/09/2026', valor: '840,80', empenhos: ['2026NE104'] })
})

test('notas reais: natureza "Venda", sem operação; itens do empenho 2026NE32', { skip: semArquivos }, async () => {
  const pdf = await lerPdf('NF_e_51___CHC_Solucoes.pdf')
  const lida = lerNotaParaIc(pdf.texto, pdf.itens)
  assert.equal(lida.operacao, undefined)
  const lido = notaEmpenho.lerNotaEmpenho((await lerPdf('NE_158336_2026NE000032_v002_31302907000139_20260126175137.pdf')).texto)
  assert.deepEqual(lido.itens.map(item => [item.quantidade, item.unitario, item.total]), [[4, 16000, 64000], [5, 28500, 142500], [10, 3200, 32000]])
})

test('um aviso por problema entre os de hoje e os novos (D12)', () => {
  const de = (...texto) => texto.map(t => ({ texto: t }))
  const junta = (hoje, novos, opcoes) => textos(regras.umPorProblema(de(...hoje), de(...novos), opcoes))
  assert.deepEqual(junta(['Ateste R$ 1,00, nota R$ 2,00. Confira com quem atestou.', 'Outro.'], ['Notas 1 e 2: valores trocados no ateste.', 'Outro.']), ['Outro.', 'Notas 1 e 2: valores trocados no ateste.'])
  assert.deepEqual(junta(['Não encontrei o ateste desta nota.'], ['Nota 51: não encontrei o ateste.']), ['Não encontrei o ateste desta nota.'])
  assert.deepEqual(junta(['Não encontrei a nota de empenho no processo.'], ['Nota 51: não encontrei o PDF do empenho no processo.']), ['Nota 51: não encontrei o PDF do empenho no processo.'])
  assert.deepEqual(junta([], ['Nota 51: não encontrei o PDF do empenho no processo.'], { blocoDoEmpenho: true }), [])
})

// v0.65.0: relatório só em imagem (ou que não abriu): o número no nome vale, com aviso amarelo, sem "falta o comprovante".
test('comprovante que não deu para ler: amarelo, a nota continua marcada', () => {
  assert.deepEqual(conferir(nota(), { suap: { semLeitura: true } }), [{ nivel: 'amarelo', texto: 'Nota 51: não consegui ler o comprovante.', desmarca: false }])
})
