// v0.66.0 (spec enviar-empenhos-fornecedores, etapa 9): regras das entregas atrasadas. Dados inventados.
const test = require('node:test')
const assert = require('node:assert/strict')
const regras = require('../comum/atraso-empenho.js')
const envio = require('../comum/envio-empenho.js')
const ajudas = require('../comum/ajudas.js')

const CNPJ = '12345678000195'
const empenho = (mais = {}) => ({ numero: '2026NE102', cnpj: CNPJ, empresa: 'Alfa Comércio de Papel Ltda', valorCentavos: 616700, ...mais })
const email = (data = '28/05/2026', mais = {}) => ({ data, assunto: 'IFTO - Campus Palmas - Nota de Empenho nº 2026NE102', ordem: 5, ...mais })
const nota = (mais = {}) => ({ id: 'n1', ordem: 8, numero: '51', cnpj: CNPJ, nome: '', empenho: '2026NE102', valorCentavos: 616700, ...mais })
const situacao = (dados = {}, envios = [email()], doEmpenho = empenho()) => regras.situacaoDoEmpenho(doEmpenho, envios, { hoje: '15/09/2026', ...dados })
const motivos = resultado => resultado.motivos.map(motivo => motivo.texto)

test('datas: dias do calendário, ida e volta, e a última', () => {
  assert.equal(ajudas.diaDoCalendario(''), null)
  assert.equal(ajudas.dataDoDia(ajudas.diaDoCalendario('31/12/2026') + 1), '01/01/2027')
  assert.equal(ajudas.diaDoCalendario('28/05/2026', 1), ajudas.diaDoCalendario('28/05/2027'))
  assert.equal(ajudas.ultimaData(['02/01/2027', '31/12/2026']), '02/01/2027')
})

test('último dia: 30 dias, com sábado e domingo para a segunda, e a virada do ano', () => {
  assert.equal(regras.ultimoDiaDoPrazo('28/05/2026'), '29/06/2026', 'sábado')
  assert.equal(regras.ultimoDiaDoPrazo('29/05/2026'), '29/06/2026', 'domingo')
  assert.equal(regras.ultimoDiaDoPrazo('01/06/2026'), '01/07/2026', 'dia útil')
  assert.equal(regras.ultimoDiaDoPrazo('15/12/2026'), '14/01/2027')
  assert.equal(regras.ultimoDiaDoPrazo(''), '')
})

test('atrasado só a partir do dia seguinte ao último', () => {
  assert.equal(situacao({ hoje: '29/06/2026' }).atraso, 0)
  assert.equal(situacao({ hoje: '29/06/2026' }).emAtraso, false)
  const depois = situacao({ hoje: '30/06/2026' })
  assert.deepEqual([depois.atraso, depois.emAtraso, depois.motivos], [1, true, []])
  assert.equal(regras.linhaDaSituacao(situacao()), 'Enviado em 28/05/2026. Prazo até 29/06/2026. Atrasado há 78 dias.')
  assert.equal(regras.situacaoDoEmpenho(empenho(), [], { hoje: '15/09/2026' }), null)
})

test('enviado duas vezes: conta o primeiro, e o segundo não é cobrança', () => {
  const resultado = situacao({ hoje: '15/09/2026' }, [email('10/06/2026', { ordem: 7 }), email('28/05/2026'), email('10/09/2026', { ordem: 9 })])
  assert.deepEqual([resultado.enviadoEm, resultado.prazo, resultado.motivos], ['28/05/2026', '29/06/2026', []])
  assert.equal(situacao({}, [email('')]).aviso, regras.NAO_CONFERIDA, 'data não lida')
})

test('nota do empenho: entregue, parcial, de outro empenho, antes do envio, repetida', () => {
  assert.equal(situacao({ notas: [nota()] }).entregue, true)
  const parcial = situacao({ notas: [nota({ valorCentavos: 100000 })] })
  assert.deepEqual([parcial.parcial, motivos(parcial)], [true, ['Entrega parcial: notas de R$ 1.000,00 de R$ 6.167,00. Confira.']])
  assert.equal(situacao({ notas: [nota({ empenho: '2026NE103' })] }).atraso, 78)
  assert.equal(situacao({ notas: [nota({ ordem: 3 })] }).atraso, 78, 'nota de antes do envio')
  const repetida = situacao({ notas: [nota({ valorCentavos: 400000 }), nota({ id: 'fatura', valorCentavos: 400000 })] })
  assert.equal(repetida.parcial, true, 'a fatura que repete a nota não soma')
})

test('nota sem o número do empenho: com um empenho enviado é dele; com dois, a pessoa confere', () => {
  const semNumero = nota({ empenho: '' })
  assert.equal(situacao({ notas: [semNumero] }).entregue, true)
  const dois = situacao({ notas: [semNumero], unico: false })
  assert.deepEqual(motivos(dois), ['Nota 51 sem o número do empenho. Confira.'])
  assert.equal(situacao({ notas: [nota({ empenho: '', cnpj: '11222333000181' })] }).atraso, 78, 'de outra empresa')
  assert.equal(situacao({ notas: [nota({ empenho: '', cnpj: '', nome: 'ALFA COMERCIO DE PAPEL' })] }).entregue, true, 'pelo nome')
  assert.equal(situacao({ notas: [nota({ empenho: '', cnpj: '', nome: 'Beta Ferragens' })] }).atraso, 78)
})

test('o que não foi lido nunca vira atraso', () => {
  for (const dados of [{ notas: [nota({ empenho: '', valorCentavos: null })] }, { notas: [nota({ valorCentavos: null })] }, { notas: [nota({ empenho: '', cnpj: '', nome: '' })] }]) {
    const resultado = situacao(dados)
    assert.deepEqual([resultado.aviso, resultado.atraso, resultado.emAtraso], [regras.NAO_CONFERIDA, 0, false])
  }
  assert.equal(situacao({ semConferir: 'Pesquise em todo o processo para conferir a entrega.' }).aviso, 'Pesquise em todo o processo para conferir a entrega.')
  assert.equal(situacao({ hoje: '01/06/2026', semConferir: 'x' }).aviso, '', 'no prazo não há o que conferir')
  assert.equal(situacao({ notas: [nota()], semConferir: 'x' }).entregue, true)
})

test('resposta da empresa, antes e depois da data digitada', () => {
  const respostas = [{ id: 'r1', ordem: 9, rotulo: 'E-mail resposta' }]
  assert.deepEqual(motivos(situacao({ respostas })), ['Há resposta da empresa. Confira.'])
  assert.deepEqual(motivos(situacao({ respostas: [{ id: 'r0', ordem: 2 }] })), [], 'de antes do envio')
  const digitado = { data: '20/09/2026', respostas: ['r1'] }
  const noNovoPrazo = situacao({ respostas, prazoDigitado: digitado })
  assert.deepEqual([noNovoPrazo.atraso, motivos(noNovoPrazo)], [0, ['Novo prazo: 20/09/2026.']])
  const vencido = situacao({ hoje: '25/09/2026', respostas, prazoDigitado: digitado })
  assert.deepEqual([vencido.atraso, vencido.prazo, motivos(vencido)], [5, '20/09/2026', []])
  assert.deepEqual(motivos(situacao({ hoje: '25/09/2026', respostas: [...respostas, { id: 'r2', ordem: 12 }], prazoDigitado: digitado })), ['Há resposta da empresa. Confira.'])
})

test('cobrança: 14 e 15 dias, assunto do modelo de agora e e-mail que não é cobrança', () => {
  const cobranca = (data, assunto = 'Atraso na entrega - 2026NE102 - Alfa') => email(data, { assunto, ordem: 9 })
  assert.deepEqual(motivos(situacao({ hoje: '15/09/2026' }, [email(), cobranca('01/09/2026')])), ['Cobrada em 01/09/2026.'])
  assert.deepEqual(motivos(situacao({ hoje: '16/09/2026' }, [email(), cobranca('01/09/2026')])), [])
  assert.deepEqual(motivos(situacao({}, [email(), cobranca('29/06/2026')])), [], 'no último dia não é cobrança')
  const modelo = 'Cobrança de material {empenhos}\ntexto'
  assert.equal(regras.assuntoDeCobranca('COBRANCA DE MATERIAL 2026NE102', { modelo }), true)
  assert.equal(regras.assuntoDeCobranca('Atraso na entrega - x', { modelo }), true, 'modelo mudado depois da cobrança')
  assert.equal(regras.assuntoDeCobranca('IFTO - Campus Palmas - 2026NE102', { modelo: '{empresa} em atraso\nx' }), false, 'modelo que começa com um campo')
  assert.equal(regras.assuntoDeCobranca('IFTO - Campus Palmas - 2026NE102', { modelo: 'IFTO - Campus {x}\ny' }), false, 'começo igual ao do empenho')
  assert.equal(regras.assuntoDeCobranca('Aviso 2026NE102', { modelo: 'Aviso {x}\ny' }), false, 'menos de 10 letras')
})

test('notificação do mesmo empenho desmarca; de outro, não', () => {
  const notificacoes = [{ ordem: 9, sei: '3326816', numeros: ['2026NE102'] }]
  assert.deepEqual(motivos(situacao({ notificacoes })), ['Já notificada (3326816).'])
  assert.deepEqual(motivos(situacao({ notificacoes: [{ ...notificacoes[0], numeros: ['2026NE103'] }] })), [])
})

test('documentos da árvore: nota de entrega, resposta e notificação', () => {
  const externo = rotulo => ({ rotulo, temArquivo: true, feitoNoSei: false })
  assert.equal(regras.ehNotaDeEntrega(externo('Nota fiscal nº 51 Alfa (3413157)')), true)
  assert.equal(regras.ehNotaDeEntrega(externo('Boleto nº 109/69057787-1 (3413158)')), false)
  for (const nome of ['E-mail resposta empresa', 'E-mail Resposta Pontual (3440000)', 'Anexo Solicitação de prorrogação do prazo', 'Anexo pedido de mais prazo', 'Justificativa']) assert.equal(regras.ehResposta(externo(nome)), true, nome)
  assert.equal(regras.ehResposta(externo('Proposta')), false)
  assert.equal(regras.ehResposta({ rotulo: 'E-mail (1)', email: true, feitoNoSei: true }), false, 'enviado pelo SEI')
  assert.equal(regras.ehNotificacao({ rotulo: 'Notificação 3 (3326816)', feitoNoSei: true }), true)
  assert.equal(regras.respostaDaEmpresa('De: vendas@alfa.com.br', empenho({ nome: 'x' }), ['Vendas@alfa.com.br']), true)
  assert.equal(regras.respostaDaEmpresa('CNPJ 12.345.678/0001-95', { cnpj: CNPJ, nome: 'x' }), true)
  assert.equal(regras.respostaDaEmpresa('sem nada', { cnpj: CNPJ, nome: 'Alfa Comércio' }), false)
})

test('texto do atraso: um, vários com as mesmas datas, datas diferentes e parcial', () => {
  const um = { numero: '2026NE102', enviadoEm: '28/05/2026', prazo: '29/06/2026' }
  assert.equal(regras.textoDoAtraso([um]), 'O prazo de entrega da Nota de Empenho nº 2026NE102, enviada em 28/05/2026, terminou em 29/06/2026 e não localizamos a entrega do material.')
  assert.equal(regras.textoDoAtraso([um, { ...um, numero: '2026NE103' }]), 'O prazo de entrega das Notas de Empenho nº 2026NE102 e 2026NE103, enviadas em 28/05/2026, terminou em 29/06/2026 e não localizamos a entrega do material.')
  assert.equal(regras.textoDoAtraso([um, { ...um, numero: '2026NE103', prazo: '20/07/2026', parcial: true }]), 'Não localizamos a entrega de todo o material destas Notas de Empenho:\n- nº 2026NE102, enviada em 28/05/2026, com prazo até 29/06/2026\n- nº 2026NE103, enviada em 28/05/2026, com prazo até 20/07/2026')
})

test('datas digitadas ficam um ano', () => {
  const agora = new Date('2027-01-01T00:00:00Z')
  assert.deepEqual(Object.keys(regras.prazosValidos({ a: { em: '2026-06-01T00:00:00Z' }, b: { em: '2025-06-01T00:00:00Z' } }, agora)), ['a'])
})

test('todos os envios ficam guardados no empenho, além do último', () => {
  const [marcado] = envio.marcarEnviados([{ numero: '2026NE102' }], [
    { numeros: ['2026NE102'], para: 'a@alfa.com.br', data: '28/05/2026' },
    { numeros: ['2026NE102'], para: 'a@alfa.com.br', data: '02/06/2026' },
    { numeros: ['2026NE102'], para: 'x@ifto.edu.br', data: '01/05/2026' }
  ])
  assert.deepEqual([marcado.enviadoEm, marcado.envios.map(item => item.data)], ['02/06/2026', ['28/05/2026', '02/06/2026']])
})

test('e-mail da cobrança: assunto, para onde responder, nome longo cortado e modelo da pessoa', () => {
  const dados = { empresa: 'ALFA LTDA', processo: '1/2026', empenhos: [{ numero: '2026NE102', enviadoEm: '28/05/2026', prazo: '29/06/2026' }], almoxarifado: 'a@ifto.edu.br', emailDaUnidade: 'A@ifto.edu.br', assinatura: '', unidade: 'SAL' }
  const { assunto, texto } = regras.montarEmailDoAtraso('', dados)
  assert.equal(assunto, 'Atraso na entrega - Nota de Empenho nº 2026NE102 - ALFA LTDA')
  assert.match(texto, /dias úteis, para a@ifto\.edu\.br, com:/)
  assert.match(texto, /Processo SEI nº 1\/2026\.\n\nAtenciosamente,\nSAL$/)
  assert.match(regras.montarEmailDoAtraso('', { ...dados, almoxarifado: '', emailDaUnidade: '' }).texto, /dias úteis, com:/)
  const longo = regras.montarEmailDoAtraso('', { ...dados, empresa: 'X'.repeat(300) }).assunto
  assert.ok(longo.length <= 250 && longo.includes('2026NE102'), longo)
  assert.equal(regras.montarEmailDoAtraso('Oi {empresa}\n\ncorpo', dados).assunto, 'Oi ALFA LTDA')
  assert.deepEqual(regras.camposErradosDoAtraso('{resposta} {atraso}'), ['resposta'])
  assert.ok(regras.assuntoDeCobranca(assunto, '', envio.MODELO_DO_EMPENHO))
})

test('v0.66.1: novo prazo ainda não vencido: o e-mail diz a data que já passou, nunca uma futura', () => {
  const futuro = situacao({ prazoDigitado: { data: '20/01/2027', respostas: [] } })
  assert.deepEqual([futuro.prazo, futuro.terminou, motivos(futuro)], ['20/01/2027', '29/06/2026', ['Novo prazo: 20/01/2027.']])
  assert.equal(situacao({ prazoDigitado: { data: '10/09/2026', respostas: [] } }).terminou, '10/09/2026')
  assert.equal(situacao().terminou, '29/06/2026')
})

test('v0.66.1: resposta ou notificação que não abriu desmarca a cobrança, com o documento', () => {
  const documento = { id: 'r1', ordem: 9, rotulo: 'E-mail resposta empresa' }
  assert.deepEqual(situacao({ naoLidos: [documento] }).motivos, [{ texto: 'Não consegui ler:', documentos: [documento] }])
  assert.deepEqual(motivos(situacao({ naoLidos: [{ ...documento, ordem: 2 }] })), [], 'de antes do envio')
})

test('v0.66.1: prazo vencido conta do primeiro envio; com data não lida, não dá para dizer', () => {
  const envios = [email('10/09/2026', { ordem: 9 }), email('28/05/2026')]
  assert.equal(regras.primeiroEnvio(envios).data, '28/05/2026')
  assert.deepEqual(['29/06/2026', '30/06/2026'].map(hoje => regras.prazoVencido(envios, hoje)), [false, true])
  assert.equal(regras.prazoVencido([email('')], '15/09/2026'), false)
})
