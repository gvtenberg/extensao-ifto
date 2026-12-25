// v0.65.0 (spec folha-encaminhamento-material, etapa 4): nota que ficou fora de uma Folha (S1) e SICAF vencido na data
// em que foi emitido (S11, E5). Dados inventados.
const test = require('node:test')
const assert = require('node:assert')
const sicaf = require('../comum/sicaf.js')
const regras = require('../comum/sicaf-certidoes.js')

// ---------- S1 ----------
const doc = (id, rotulo, outros = {}) => ({ id: String(id), rotulo, temArquivo: true, link: 'x', pasta: '', assinaturas: [], ...outros })
const NOTA_50 = doc(1, 'Nota fiscal nº 50 EMPRESA ALFA (3000001)')
const NOTA_51 = doc(2, 'Nota fiscal nº 51 EMPRESA ALFA (3000002)')
const FOLHA_41 = doc(3, 'Folha de Encaminhamento 41 (3000003)', { temArquivo: false })
const NOTA_60 = doc(4, 'Nota fiscal nº 60 EMPRESA ALFA (3000004)')
const arvore = [NOTA_50, NOTA_51, FOLHA_41, NOTA_60]
const linha = (nota, outros = {}) => ({ nota, idNota: '', empresa: 'EMPRESA ALFA', ...outros })
const fora = (documentos, lidas) => sicaf.notasForaDaFolha(documentos, lidas).map(item => [item.doc.id, item.folha])

test('S1: nota sem link nem número em nenhuma Folha ficou fora, com o nome da primeira Folha depois dela', () => {
  assert.deepEqual(fora(arvore, { 3: [linha('50')] }), [['2', 'Folha 41']])
  assert.deepEqual(fora(arvore, { 3: [linha('x', { idNota: '1' }), linha('51')] }), [])
  assert.equal(fora([NOTA_51, doc(3, 'Folha de Encaminhamento (3000003)')], { 3: [] })[0][1], 'Folha 3000003')
})
test('S1: o link para outra nota da árvore não conta como esta; link para documento que não é nota vale o número', () => {
  assert.deepEqual(fora(arvore, { 3: [linha('50'), linha('51', { idNota: '1' })] }), [['2', 'Folha 41']])
  assert.deepEqual(fora([...arvore, doc(9, 'Anexo NF 51 (3000009)')], { 3: [linha('50'), linha('51', { idNota: '9' })] }), [])
})
test('S1: mesmo número de outra empresa não é a nota; sem o nome em um dos lados, vale o número', () => {
  assert.deepEqual(fora(arvore, { 3: [linha('50'), linha('51', { empresa: 'COMERCIAL BETA' })] }), [['2', 'Folha 41']])
  assert.deepEqual(fora(arvore, { 3: [linha('50'), linha('51', { empresa: '' })] }), [])
})
test('S1: número com ponto de milhar e com o ano', () => {
  const notas = [doc(1, 'Nota fiscal nº 7679 ALFA (3000001)'), doc(2, 'Nota fiscal nº 2026-1800 ALFA (3000002)'), FOLHA_41]
  assert.deepEqual(fora(notas, { 3: [linha('7.679', { empresa: 'ALFA' }), linha('2026-1800', { empresa: 'ALFA' })] }), [])
})
test('S1: Folha que não foi lida: vale a posição (enviada); nota depois da última Folha não entra', () => {
  assert.deepEqual(fora(arvore, {}), [])
  assert.deepEqual(fora([NOTA_60], { 3: [] }), [])
})
test('S1: nota numa Folha posterior está enviada', () => {
  const documentos = [NOTA_50, FOLHA_41, NOTA_60, doc(5, 'Folha de Encaminhamento 42 (3000005)')]
  assert.deepEqual(fora(documentos, { 3: [linha('60')], 5: [linha('50')] }), [])
})
test('S1: pasta fechada entre a nota e o fim = vale a posição', () => {
  const em = (documento, pasta) => ({ ...documento, pasta })
  const documentos = [em(NOTA_51, 'PASTA1'), em(FOLHA_41, 'PASTA3'), em(NOTA_60, 'PASTA3')]
  assert.deepEqual(fora(documentos, { 3: [] }), [])
  assert.deepEqual(fora([em(NOTA_51, 'PASTA1'), em(FOLHA_41, 'PASTA2'), em(NOTA_60, 'PASTA3')], { 3: [] }), [['2', 'Folha 41']])
})
test('S1: boleto e nota sem arquivo não entram', () => {
  assert.deepEqual(fora([doc(1, 'Boleto nº 109 (3000001)'), doc(2, 'Nota fiscal nº 7 (3000002)', { temArquivo: false }), FOLHA_41], { 3: [] }), [])
})
test('S1 na janela do CNPJ: com as Folhas lidas, a nota que nenhuma levou não está "já enviada"', () => {
  assert.equal(sicaf.folhaQueLevouANota(arvore, '2'), 'Folha de Encaminhamento 41')
  assert.equal(sicaf.folhaQueLevouANota(arvore, '2', undefined, { 3: [linha('50')] }), '')
  assert.equal(sicaf.folhaQueLevouANota(arvore, '1', undefined, { 3: [linha('50')] }), 'Folha de Encaminhamento 41')
  assert.equal(sicaf.folhaQueLevouANota(arvore, '2', undefined, {}), 'Folha de Encaminhamento 41')
  const ateste = doc(8, 'Ateste (3000008)')
  const itens = [{ cnpj: '11222333000181', empresa: 'EMPRESA ALFA', notas: ['51'], seis: ['3000002'], valores: [] }]
  const nota = lidas => sicaf.notasDaSelecao([...arvore, ateste], ateste, '11222333000181', itens, lidas).notas[0]
  assert.equal(nota().enviadaNaFolha, 'Folha de Encaminhamento 41')
  assert.equal(nota({ 3: [] }).enviadaNaFolha, '')
})
test('S11: o Sicaf da Folha é o mais novo com PDF', () => {
  const documentos = [doc(1, 'Sicaf EMPRESA ALFA (3000001)'), doc(2, 'Sicaf EMPRESA ALFA (3000002)'), doc(3, 'Sicaf EMPRESA ALFA (3000003)', { temArquivo: false })]
  const selecao = { nome: 'EMPRESA ALFA' }
  assert.equal(sicaf.jaTemNoTrecho(documentos, selecao).sicaf.id, '1')
  assert.equal(sicaf.jaTemNoTrecho(documentos, selecao, { soComPdf: true, maisNovo: true }).sicaf.id, '2')
})

// ---------- S11 ----------
const AVISO = 'Níveis cadastrados: Documento(s) assinalado(s) com "*" está(ão) com prazo(s) vencido(s).'
const pdf = ({ aviso = AVISO, estadual = 'Validade: 14/07/2026 (*)', municipal = '(Isento)', qualificacao = '30/06/2026 (*)' } = {}) => [
  'CNPJ: 11.222.333/0001-81', 'Razão Social: EMPRESA ALFA LTDA', aviso,
  'Receita Federal e PGFN Validade: 20/04/2027 Automática', 'FGTS Validade: 08/01/2027 Automática',
  'Trabalhista (http://www.tst.jus.br/certidao) Validade: 17/05/2027 Automática',
  'IV - Regularidade Fiscal Estadual/Distrital e Municipal (Possui Pendência)',
  `Receita Estadual/Distrital ${estadual}`, `Receita Municipal ${municipal}`,
  'VI - Qualificação Econômico-Financeira (Possui Pendência)', `Validade: ${qualificacao}`,
  'Declaração', 'Emitido em: 23/12/2026 21:52'
].join('\n')
const vencidas = opcoes => regras.vencidasNaEmissao(regras.lerCertidoes(pdf(opcoes))).map(c => c.nome)

test('S11: as certidões marcadas com (*); sem a frase do SICAF, nada vencido', () => {
  assert.deepEqual(vencidas(), ['Receita Estadual/Distrital', 'Qualificação Econômico-Financeira'])
  assert.deepEqual(vencidas({ aviso: '' }), [])
})
test('S11: com a frase e nenhuma marca lida, vale a data antes da emissão', () => {
  assert.deepEqual(vencidas({ estadual: 'Validade: 14/07/2026', qualificacao: '30/06/2027' }), ['Receita Estadual/Distrital'])
})
test('E5: "(Isento)" não vira aviso', () => {
  const { semData } = regras.certidoesVencidas(regras.lerCertidoes(pdf()).certidoes, '23/12/2026')
  assert.deepEqual(semData, [])
})

const EMPRESA = { cnpj: '11222333000181', nome: 'EMPRESA ALFA LTDA' }
const email = (outros = {}) => ({ assunto: 'Certidão vencida no SICAF', texto: 'CNPJ 11.222.333/0001-81', data: '23/12/2026', anexos: [], ...outros })
const avisa = outros => regras.emailSobreVencidas(email(outros), EMPRESA, '23/12/2026')

test('S11: e-mail sobre as certidões, à empresa, no dia do SICAF ou depois', () => {
  assert.equal(avisa(), true)
  assert.equal(avisa({ data: '02/01/2027' }), true)
  assert.equal(avisa({ data: '22/12/2026' }), false, 'um dia antes')
  assert.equal(avisa({ data: '' }), false)
  assert.equal(avisa({ assunto: 'Empenho 2026NE1', texto: 'CNPJ 11.222.333/0001-81 segue o empenho' }), false, 'outro assunto')
  assert.equal(avisa({ assunto: 'Aviso', texto: 'há certidões vencidas. CNPJ 11.222.333/0001-81' }), true)
  assert.equal(avisa({ texto: 'CNPJ 00.000.000/0001-91 EMPRESA ALFA LTDA' }), false, 'outra empresa')
  assert.equal(avisa({ texto: 'À EMPRESA ALFA LTDA' }), true, 'sem CNPJ: o nome inteiro')
  assert.equal(avisa({ texto: 'À firma Alfa Comércio' }), false)
})
test('S11: e-mail em PDF: data e assunto lidos do texto', () => {
  assert.deepEqual(regras.lerEmailEmPdf('Para: a@b.com\nAssunto: Certidão vencida\nData de Envio: 23/12/2026 10:00').data, '23/12/2026')
  assert.equal(regras.lerEmailEmPdf('Enviado em: qua., 23 de dez. de 2026\nAssunto: SICAF').data, '23/12/2026')
  assert.equal(regras.lerEmailEmPdf('Assunto: SICAF\nsem data').data, '')
  assert.equal(regras.lerEmailEmPdf('Assunto: Certidão vencida\n').assunto, 'Certidão vencida')
  assert.equal(regras.lerEmailEnviado('Para: a@b.com\nAssunto: SICAF vencido\nData de Envio : 23/12/2026').assunto, 'SICAF vencido')
})

// v0.66.0 (spec enviar-empenhos-fornecedores, etapa 9a): no SEI real o assunto vem na linha depois de "Assunto :".
test('e-mail enviado pelo SEI: o assunto na linha de baixo é lido', () => {
  const texto = 'Data de Envio :\n19/10/2026 14:58:49\nPara :\na@b.com\nAssunto :\nIFTO - Campus Palmas - Nota de empenho nº 2026NE181\nMensagem :\nPrezado'
  assert.equal(regras.lerEmailEnviado(texto).assunto, 'IFTO - Campus Palmas - Nota de empenho nº 2026NE181')
  assert.equal(regras.lerEmailEnviado('Para :\na@b.com\nAssunto :\nMensagem :\nPrezado').assunto, '', 'sem assunto')
})
