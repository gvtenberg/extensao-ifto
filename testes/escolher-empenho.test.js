// v0.59.1 (spec empenho-mais-antigo-com-saldo, etapa 1): qual empenho vai no Instrumento de Cobrança.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const saldo = require('../comum/saldo-empenho.js')
const ne = require('../comum/nota-empenho.js')
const { lerAteste } = require('../comum/sicaf.js')
const ic = require('../comum/instrumento-cobranca.js')

const e = (numero, valor) => ({ numero, saldo: valor })
const citado = (numero, extra = {}) => ({ numero, tambem: [], deFora: false, ...extra })
const escolher = (empenhos, valor = 100000, extra = {}) => saldo.escolherEmpenhos({ empenhos, valor, ...extra })
const linhas = r => r.linhas.map(linha => [linha.numero, linha.valor])
const vermelhos = r => r.avisos.filter(aviso => aviso.nivel === 'vermelho').map(aviso => aviso.texto)
const textos = r => r.avisos.map(aviso => aviso.texto)

test('nada citado: o mais antigo com saldo, comparando ano e número como números', () => {
  const r = escolher([e('2026NE2', 500000), e('2025NE100', 200000), e('2025NE45', 150000), e('2024NE9', 0)])
  assert.deepEqual(linhas(r), [['2025NE45', 100000]])
  assert.deepEqual(r.avisos, [])
})

test('citado com saldo fica; mais antigo com saldo vira aviso; não lido não vira', () => {
  const r = escolher([e('2025NE45', 123456), e('2026NE12', 500000)], 100000, { citado: citado('2026NE12') })
  assert.deepEqual(linhas(r), [['2026NE12', 100000]])
  assert.deepEqual(textos(r), ['O 2025NE45 é mais antigo e tem saldo (R$ 1.234,56).'])
  assert.deepEqual(escolher([e('2025NE45', null), e('2026NE12', 500000)], 100000, { citado: citado('2026NE12') }).avisos, [])
  // saldo do citado não lido: fica, e os antigos continuam conferidos
  const semLer = escolher([e('2025NE45', 1000), e('2026NE12', null)], 100000, { citado: citado('2026NE12') })
  assert.deepEqual(linhas(semLer), [['2026NE12', 100000]])
  assert.equal(semLer.avisos.length, 1)
})

test('citado com 0,00: o mais antigo com saldo; sem outro com saldo lido, fica', () => {
  const troca = escolher([e('2025NE45', 500000), e('2026NE12', 0)], 100000, { citado: citado('2026NE12') })
  assert.deepEqual(linhas(troca), [['2025NE45', 100000]])
  assert.deepEqual(textos(troca), ['O 2026NE12 está sem saldo: usei o 2025NE45.'])
  for (const outros of [[], [e('2025NE45', 0)], [e('2025NE45', null)], [e('2025NE45', null), e('2025NE50', null)]]) {
    const fica = escolher([...outros, e('2026NE12', 0)], 100000, { citado: citado('2026NE12') })
    assert.deepEqual(linhas(fica), [['2026NE12', 100000]])
    assert.equal(textos(fica)[0], 'O 2026NE12 está sem saldo: escolha o empenho certo')
  }
})

test('saldo não lido nunca é zero: um só é usado; dois ou mais, do jeito antigo', () => {
  const um = escolher([e('2025NE45', null), e('2026NE12', 0)])
  assert.deepEqual(linhas(um), [['2025NE45', 100000]])
  assert.deepEqual(textos(um), ['Não consegui ler o saldo do 2025NE45: confira.'])
  const dois = escolher([e('2025NE45', null), e('2026NE12', null), e('2026NE13', 0)])
  assert.equal(dois.hoje, true)
  assert.deepEqual(textos(dois), ['Não li os saldos: pode haver empenho mais antigo.'])
  // o não lido mais antigo que o usado é dito; o mais novo não precisa
  const antigo = escolher([e('2025NE45', null), e('2026NE12', 500000), e('2026NE13', null)])
  assert.deepEqual(linhas(antigo), [['2026NE12', 100000]])
  assert.deepEqual(textos(antigo), ['Não consegui ler o saldo do 2025NE45: confira.'])
  // saldo que nem precisou ser conferido (undefined) não conta como não lido
  assert.deepEqual(escolher([e('2025NE45', 500000), e('2026NE12')]).avisos, [])
})

test('lista não lida: jeito antigo com aviso; todos 0,00 e sem candidato', () => {
  const sem = saldo.escolherEmpenhos({ empenhos: null, valor: 100000 })
  assert.equal(sem.hoje, true)
  assert.deepEqual(textos(sem), ['Não li os saldos: pode haver empenho mais antigo.'])
  const zeros = escolher([e('2025NE45', 0), e('2026NE12', 0)])
  assert.deepEqual(linhas(zeros), [])
  assert.deepEqual(vermelhos(zeros), ['Nenhum empenho do campus tem saldo: escolha.'])
  const nenhum = escolher([])
  assert.deepEqual([nenhum.linhas, nenhum.avisos], [[], []])
})

test('dividir em 2 e em 3 empenhos, somando no centavo a nota', () => {
  const dois = escolher([e('2025NE45', 50000), e('2026NE12', 900000)], 200000)
  assert.deepEqual(linhas(dois), [['2025NE45', 50000], ['2026NE12', 150000]])
  assert.deepEqual(textos(dois), ['Nota dividida: 2025NE45 R$ 500,00 e 2026NE12 R$ 1.500,00. Confira.'])
  const tres = escolher([e('2025NE45', 1), e('2025NE46', 2), e('2026NE12', 900000)], 1000)
  assert.deepEqual(linhas(tres), [['2025NE45', 1], ['2025NE46', 2], ['2026NE12', 997]])
})

test('nem todos juntos cobrem: o resto vai na última, em vermelho; uma linha só não avisa aqui', () => {
  const r = escolher([e('2025NE45', 50000), e('2026NE12', 20000), e('2026NE20', null)], 100000)
  assert.deepEqual(linhas(r), [['2025NE45', 50000], ['2026NE12', 50000]])
  assert.deepEqual(vermelhos(r), ['Faltam R$ 300,00 de saldo: deixei no 2026NE12.'])
  assert.ok(textos(r).includes('Não consegui ler o saldo do 2026NE20: confira.'))
  const uma = escolher([e('2025NE45', 50000)], 100000)
  assert.deepEqual([linhas(uma), uma.avisos], [[['2025NE45', 100000]], []])
})

test('sem o valor da nota: o mais antigo, sem dividir', () => {
  const r = escolher([e('2025NE45', 1), e('2026NE12', 900000)], null)
  assert.deepEqual(linhas(r), [['2025NE45', null]])
  assert.deepEqual(textos(r), ['Não li o valor da nota: confira os valores.'])
})

test('contrato da lista de exceções: sem troca e sem aviso de antigo', () => {
  const lista = [e('2025NE45', 500000), e('2026NE12', 0)]
  const fica = escolher(lista, 100000, { citado: citado('2026NE12'), excecao: true })
  assert.deepEqual(linhas(fica), [['2026NE12', 100000]])
  assert.deepEqual(textos(fica), ['O 2026NE12 está sem saldo: escolha o empenho certo'])
  const nada = escolher(lista, 100000, { excecao: true })
  assert.deepEqual([nada.linhas, vermelhos(nada)], [[], ['Escolha o empenho na lista.']])
  assert.equal(textos(escolher(lista, 100000, { excecao: 'sem-numero' }))[0], 'Não li o número do contrato: confira o empenho.')
})

test('"Usar mesmo assim": um candidato é usado; mais de um, a pessoa escolhe', () => {
  const deFora = citado('', { deFora: true })
  assert.deepEqual(linhas(escolher([e('2025NE45', 500000)], 100000, { citado: deFora })), [['2025NE45', 100000]])
  const varios = escolher([e('2025NE45', 500000), e('2026NE12', 500000)], 100000, { citado: deFora })
  assert.deepEqual(varios.linhas, [])
  assert.deepEqual(textos(varios), ['Você indicou um empenho de fora do processo: escolha na lista.'])
})

test('vários PDFs marcados: o primeiro, com aviso', () => {
  const r = escolher([e('2026NE12', 500000), e('2026NE20', 500000)], 100000, { citado: citado('2026NE12', { tambem: ['2026NE20'] }) })
  assert.deepEqual(linhas(r), [['2026NE12', 100000]])
  assert.ok(textos(r).includes('Você marcou também o 2026NE20: confira a divisão.'))
})

test('saldo do empenho = soma dos subelementos; o total gravado no site só denuncia o SIAFI fora', () => {
  const s = (valor, antes) => ({ saldo: valor, antes })
  // 2026NE000166: total gravado errado (5.299,26) não muda a soma.
  assert.equal(saldo.somaDosSubelementos([s(5095, 529926), s(441300, 529926), s(44313, 490708)]), 490708)
  assert.equal(saldo.somaDosSubelementos([s(16004720)]), 16004720) // um só: não precisa do total
  assert.equal(saldo.somaDosSubelementos([s(0, 0), s(0, 0)]), 0)
  assert.equal(saldo.somaDosSubelementos([s(0, 700), s(700, 700)]), 700) // só um com saldo: igual ao total, certo
  // SIAFI fora: cada subelemento (ou só um deles) responde o total gravado.
  assert.equal(saldo.somaDosSubelementos([s(490708, 490708), s(490708, 490708)]), null)
  assert.equal(saldo.somaDosSubelementos([s(5095, 490708), s(490708, 490708)]), null)
  assert.equal(saldo.somaDosSubelementos([s(5095, null), s(44313, 490708)]), null)
  for (const lidos of [null, [], [s(null)], [s(100, 1), s(null, 1)]]) assert.equal(saldo.somaDosSubelementos(lidos), null)
})

test('uma linha por subelemento só com a soma exata e dois ou mais com saldo', () => {
  const subs = [{ id: 1, saldo: 5095 }, { id: 2, saldo: 441300 }, { id: 3, saldo: 0 }]
  assert.deepEqual(saldo.linhasPorSubelemento(subs, 446395).map(l => [l.id, l.valor]), [[1, 5095], [2, 441300]])
  assert.equal(saldo.linhasPorSubelemento(subs, 446394), null)
  assert.equal(saldo.linhasPorSubelemento([{ saldo: 100 }, { saldo: 0 }], 100), null)
  assert.equal(saldo.linhasPorSubelemento([{ saldo: 100 }, { saldo: null }], 100), null)
  assert.equal(saldo.linhasPorSubelemento(subs, null), null)
})

const ateste = linhasDoAteste => lerAteste(['Empresa: X LTDA', ...linhasDoAteste].join('\n'))[0]
const citadoDe = (dados) => ne.empenhoCitado(dados).numero

test('citado no ateste: ligado à nota; vários em uma ou duas linhas sem ligação não citam', () => {
  const ligado = ateste(['Número da nota fiscal: 10', 'Nota de Empenho: 2026NE1', 'Número da nota fiscal: 11', 'Nota de Empenho: 2026NE2'])
  assert.equal(citadoDe({ ateste: ligado, nota: { numero: '11' } }), '2026NE2')
  const umaLinha = ateste(['Número da nota fiscal: 10', 'Nota de Empenho: 2026NE1 e 2026NE2'])
  assert.equal(citadoDe({ ateste: umaLinha, nota: { numero: '10' } }), '')
  const duasLinhas = ateste(['Nota de Empenho: 2026NE1', 'Nota de Empenho: 2026NE2', 'Número da nota fiscal: 10'])
  assert.equal(citadoDe({ ateste: duasLinhas, nota: { numero: '10' } }), '')
  const unico = ateste(['Nota de Empenho: 2026NE7', 'Número da nota fiscal: 10'])
  assert.equal(citadoDe({ ateste: unico, nota: { numero: '10' } }), '2026NE7')
  // a função antiga continua dando o primeiro
  assert.equal(require('../comum/sicaf.js').empenhoDaNota(umaLinha, { numero: '10' }), '2026NE1')
})

test('citado: texto da nota, PDF marcado sozinho, escolha da pessoa e empenho de fora', () => {
  const pdf = (numero, extra = {}) => ({ escolhido: { numero }, ...extra })
  assert.equal(citadoDe({ texto: 'Empenho 2026NE000012 referente ao serviço prestado no mês. '.repeat(4), dados: pdf('2026NE12') }), '2026NE12')
  assert.equal(citadoDe({ texto: 'Empenhos 2026NE1 e 2026NE2 do serviço. '.repeat(4) }), '')
  // PDF achado pelo nome na árvore: ninguém o cita
  assert.equal(citadoDe({ texto: 'nota sem número de empenho '.repeat(5), dados: pdf('2026NE99') }), '')
  assert.deepEqual(ne.empenhoCitado({ dados: { daPessoa: true, escolhido: { numero: '2026NE1 e 2026NE2', numeros: ['2026NE1', '2026NE2'] } } }), { numero: '2026NE1', tambem: ['2026NE2'], deFora: false })
  assert.deepEqual(ne.empenhoCitado({ texto: 'Empenho 2026NE1 do serviço. '.repeat(4), dados: { foraDoProcesso: { numero: '123' } } }), { numero: '', tambem: [], deFora: true })
})

test('o pacote e o plano levam o empenho citado e o tipo Empenho', () => {
  const base = { processo: '23236.000001/2026-11', contratoId: 1, nota: { modelo: 'NF-e' } }
  const pacote = ic.montarPacote({ ...base, empenho: '2026NE000012', citado: { numero: '', tambem: ['2026NE000020'], deFora: true }, tipoEmpenho: true })
  assert.deepEqual(ic.planoDoCadastro(pacote).citado, { numero: '', tambem: ['2026NE20'], deFora: true })
  assert.equal(ic.planoDoCadastro(pacote).tipoEmpenho, true)
  const antigo = ic.montarPacote({ ...base, empenho: '2026NE000012' })
  assert.deepEqual(ic.planoDoCadastro(antigo).citado, { numero: '2026NE12', tambem: [], deFora: false })
})

test('lista de exceções: zeros à esquerda, linha fora do formato e contrato não lido', () => {
  assert.deepEqual(ic.lerExcecoes(' 00063/2024\nabc\n\n12/2025\n63/2024'), { lista: ['63/2024', '12/2025'], puladas: ['abc'] })
  assert.equal(ic.excecaoDoContrato('00063/2024', '63/2024'), true)
  assert.equal(ic.excecaoDoContrato('00064/2024', '63/2024'), false)
  assert.equal(ic.excecaoDoContrato('', '63/2024'), 'sem-numero')
  assert.equal(require('../comum/configuracoes.js').PADROES.contratosSemMaisAntigo, '63/2024')
})

test('v0.60.15: SIAFI sem resposta: linhas pelo PDF da nota de empenho só quando a soma é o valor da nota e cada código é um só na lista do site', () => {
  const subs = [{ id: '3016', texto: '26 - MATERIAL ELETRICO', saldo: 276980 }, { id: '3014', texto: '24 - MANUTENCAO', saldo: 276980 }]
  const pdf = [{ codigo: '26', valor: 200000 }, { codigo: '24', valor: 76980 }]
  assert.deepEqual(saldo.linhasPeloPdf(subs, pdf, 276980), [{ id: '3016', texto: '26 - MATERIAL ELETRICO', saldo: null, valor: 200000 }, { id: '3014', texto: '24 - MANUTENCAO', saldo: null, valor: 76980 }])
  assert.equal(saldo.linhasPeloPdf(subs, pdf, 100000), null)
  assert.equal(saldo.linhasPeloPdf(subs, [pdf[0], { codigo: '30', valor: 76980 }], 276980), null)
  assert.equal(saldo.linhasPeloPdf([...subs, { id: '9', texto: '26 - OUTRO' }], pdf, 276980), null)
  assert.equal(saldo.linhasPeloPdf(subs, [{ codigo: '26', valor: 276980 }], 276980), null)
  for (const [a, b, c] of [[null, pdf, 276980], [subs, null, 276980], [subs, pdf, null]]) assert.equal(saldo.linhasPeloPdf(a, b, c), null)
})
