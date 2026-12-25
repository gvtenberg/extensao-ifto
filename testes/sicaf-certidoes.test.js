// v0.60.0 (spec certidoes-sicaf): leitura das certidões do PDF do SICAF (texto como o pdf.js entrega; dados inventados).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const regras = require('../comum/sicaf-certidoes.js')
const ajudas = require('../comum/ajudas.js')

const texto = ({ federal = '17/04/2027', fgts = '14/12/2026', estadual = '06/01/2027', municipal = '23/01/2027', qualificacao = '30/06/2027', nivel4 = true, nivel6 = true } = {}) => [
  'Dados do Fornecedor ', 'CNPJ:   11.222.333/0001-81 ', 'Razão Social:   EMPRESA EXEMPLO LTDA ',
  'Situação do Fornecedor:   Credenciado   Data de Vencimento do Cadastro:   01/01/2020 ',
  'III - Regularidade Fiscal e Trabalhista Federal ',
  `Receita Federal e PGFN   ${federal}   Automática `, `FGTS   ${fgts}   Automática `,
  'Trabalhista   Validade:   13/03/2027   Automática (http://www.tst.jus.br/certidao) ', 'Validade:', 'Validade: ',
  ...(nivel4 ? ['IV - Regularidade Fiscal Estadual/Distrital e Municipal ', `Receita Estadual/Distrital   Validade:   ${estadual} `, `Receita Municipal   Validade:   ${municipal}`] : []),
  ...(nivel6 ? ['VI - Qualificação Econômico-Financeira', `${qualificacao} Validade: `] : []),
  'Declaração ', 'Declaramos para os fins exigidos na legislação', 'Emitido em: 22/12/2026 13:07   de'
].join('\n')
const vencidas = (opcoes, hoje = '23/12/2026') => regras.certidoesVencidas(regras.lerCertidoes(texto(opcoes)).certidoes, hoje)
const nomes = lista => lista.map(certidao => certidao.nome)

test('lê as seis certidões e a data de emissão; o vencimento do cadastro não conta', () => {
  const lido = regras.lerCertidoes(texto())
  assert.equal(lido.emitidoEm, '22/12/2026')
  assert.deepEqual(lido.certidoes.map(c => c.validade), ['17/04/2027', '14/12/2026', '13/03/2027', '06/01/2027', '23/01/2027', '30/06/2027'])
  assert.deepEqual(vencidas(), { vencidas: [{ nome: 'FGTS', validade: '14/12/2026' }], semData: [] })
})
test('nenhuma, várias, vence hoje, sem os níveis IV e VI, nível VI vencido', () => {
  assert.deepEqual(vencidas({ fgts: '20/01/2027' }).vencidas, [])
  assert.deepEqual(nomes(vencidas({ municipal: '01/12/2026' }).vencidas), ['FGTS', 'Receita Municipal'])
  assert.deepEqual(vencidas({ fgts: '23/12/2026' }).vencidas, [])
  assert.equal(regras.lerCertidoes(texto({ nivel4: false, nivel6: false })).certidoes.length, 3)
  assert.deepEqual(nomes(vencidas({ fgts: '20/01/2027', qualificacao: '30/06/2026' }).vencidas), ['Qualificação Econômico-Financeira'])
})
test('nome sem data e PDF sem certidão: nunca contam como válidos', () => {
  assert.deepEqual(vencidas({ fgts: '' }).semData, ['FGTS'])
  assert.deepEqual(regras.certidoesVencidas([], '23/12/2026').semData, ['das certidões'])
})
test('textos dos avisos', () => {
  const avisos = regras.avisosDeCertidoes(vencidas({ municipal: '23/11/2026', estadual: '' }))
  assert.equal(avisos.vermelho, 'Certidão vencida: FGTS (14/12/2026), Receita Municipal (23/11/2026).')
  assert.equal(avisos.amarelo, 'Não consegui ler a validade: Receita Estadual/Distrital. Confira no PDF.')
  assert.deepEqual(regras.avisosDeCertidoes(vencidas({ fgts: '20/01/2027' })), { vermelho: '', amarelo: '' })
})

const EMPRESA = { cnpj: '11222333000181', nome: 'Empresa Exemplo Comércio Ltda' }
const marcados = lista => lista.filter(item => item.marcado).map(item => item.email)

test('documento: cada endereço é do último CNPJ escrito antes dele; o do IFTO e os e-mails do IFTO não contam', () => {
  const documento = 'CNPJ do IFTO 10.742.006/0003-50 dap@palmas.ifto.edu.br\nEmpresa: X - CNPJ: 11.222.333/0001-81 - E-mail: vendas@exemplo.com.br\nCNPJ : 45.723.174/0001-10\nContatos : E-mail: outra@terceira.com'
  const achados = regras.enderecosDoDocumento(documento, EMPRESA)
  assert.deepEqual(achados.map(item => [item.email, item.marcado, item.motivo]), [['vendas@exemplo.com.br', true, ''], ['outra@terceira.com', false, 'e-mail de outra empresa']])
})
test('documento sem CNPJ: só o nome não marca (v0.60.20)', () => {
  assert.deepEqual(regras.enderecosDoDocumento('Fornecedor: EMPRESA EXEMPLO COMERCIO LTDA\nE-mail: a@b.com', EMPRESA), [{ email: 'a@b.com', marcado: false, motivo: 'só o nome da empresa aparece' }])
  assert.equal(regras.enderecosDoDocumento('Assinado por Fulano Exemplo\nE-mail: a@b.com', EMPRESA)[0].motivo, 'o documento não cita esta empresa')
  assert.equal(regras.nomeCitado('Comércio Ltda', 'comercio'), false)
})
// v0.60.20 (revisão): só vem marcado o endereço escrito junto do CNPJ da empresa.
test('documento: endereço longe do CNPJ ou de um servidor não vem marcado', () => {
  const cnpj = 'Empresa: X - CNPJ: 11.222.333/0001-81\n'
  const motivo = texto => regras.enderecosDoDocumento(texto, EMPRESA).map(item => [item.marcado, item.motivo])
  assert.deepEqual(motivo(cnpj + 'Contatos : E-mail: a@b.com'), [[true, '']])
  assert.deepEqual(motivo('E-mail: a@b.com\n' + cnpj), [[true, '']])
  assert.deepEqual(motivo(cnpj + 'Fiscal do contrato: Fulano\nE-mail: a@b.com'), [[false, 'longe do CNPJ da empresa']])
  assert.deepEqual(motivo(cnpj + 'texto do termo '.repeat(40) + 'E-mail: a@b.com'), [[false, 'longe do CNPJ da empresa']])
})
test('CNPJ do anexo do empenho e data e hora que passam no dígito verificador', () => {
  assert.deepEqual(regras.cnpjsDoAnexo('Empenho_3339676_NE_158336_2026NE000171_v002_11222333000181_20260928105828.pdf'), ['11222333000181'])
  assert.deepEqual(regras.cnpjsDoAnexo('Empenho_20260928105828.pdf'), [])
})
const EMAIL = ({ cnpj = '', anexo = '', corpo = '' }) => [
  'SEI/IFTO - 3340623 - E-mail', 'IFTO <gise.palmas@ifto.edu.br>', 'Para :', 'vendas@exemplo.com.br', 'almoxarifado.palmas@ifto.edu.br', 'Assunto :',
  'Nota de Empenho ' + corpo, 'CNPJ: 10.742.006/0003-50' + cnpj, 'Anexos :', anexo
].join('\n')
test('e-mail enviado: CNPJ no anexo ou no texto, depois o nome; só o "Para", sem o IFTO', () => {
  const de = texto => regras.enderecosDoEmail(regras.lerEmailEnviado(texto), EMPRESA).enderecos
  assert.deepEqual(marcados(de(EMAIL({ anexo: 'Empenho_1_NE_158336_2026NE000171_v002_11222333000181_20260928105828.pdf' }))), ['vendas@exemplo.com.br'])
  assert.equal(de(EMAIL({ cnpj: ' 45.723.174/0001-10' }))[0].motivo, 'e-mail de outra empresa')
  assert.equal(de(EMAIL({ corpo: 'para a EMPRESA EXEMPLO COMERCIO LTDA' }))[0].motivo, 'só o nome da empresa aparece')
  // v0.60.20: e-mail para várias empresas: não se sabe de quem é cada endereço.
  assert.equal(de(EMAIL({ cnpj: ' 45.723.174/0001-10 11.222.333/0001-81' }))[0].motivo, 'o e-mail cita mais de uma empresa')
  assert.deepEqual(marcados(de(EMAIL({ cnpj: ' 11.222.333/0002-62 11.222.333/0001-81' }))), ['vendas@exemplo.com.br'])
  assert.equal(de(EMAIL({}))[0].motivo, 'o e-mail não cita esta empresa')
})
test('junta os endereços de vários lugares: marcado se um disser que é desta empresa', () => {
  const juntos = regras.juntarEnderecos([
    { origem: 'E-mail 1', enderecos: [{ email: 'a@b.com', marcado: false, motivo: 'o e-mail não cita esta empresa' }] },
    { origem: 'Solicitação 2', enderecos: [{ email: 'A@b.com', marcado: true, motivo: '' }] }
  ])
  assert.deepEqual(juntos, [{ email: 'a@b.com', marcado: true, motivo: '', origens: ['E-mail 1', 'Solicitação 2'] }])
})
test('um lugar diz que é de outra empresa: não vem marcado, com o motivo; o do SICAF vale sempre (v0.60.20)', () => {
  const outra = { origem: 'E-mail 1', enderecos: [{ email: 'a@b.com', marcado: false, motivo: 'e-mail de outra empresa' }] }
  const desta = { origem: 'Solicitação 2', enderecos: [{ email: 'a@b.com', marcado: true, motivo: '' }] }
  for (const origens of [[outra, desta], [desta, outra]]) assert.deepEqual(regras.juntarEnderecos(origens).map(item => [item.marcado, item.motivo]), [[false, 'e-mail de outra empresa']])
  assert.deepEqual(regras.juntarEnderecos([outra, { origem: 'SICAF', enderecos: regras.enderecosDoSicaf(['a@b.com']) }]).map(item => [item.marcado, item.motivo]), [[true, '']])
})
test('documentos onde procurar e-mail, conforme as configurações', () => {
  const opcoes = { emailDocsSolicitacao: true, emailDocsEnviados: true, emailDocsPedido: false, emailDocsAta: true }
  const quer = (rotulo, email = false) => regras.ehDocumentoComEmail({ rotulo, email }, opcoes)
  assert.ok(quer('Solicitação de nota de empenho 3396459'))
  assert.ok(quer('E-mail 3084901', true))
  assert.ok(!quer('E-mail 3084901'))
  assert.ok(!quer('Pedido de Aquisição 3000000'))
  assert.ok(quer('Ata_externa 2984837'))
})
test('Sicaf incluído: id novo, documento em branco ou o único novo com o nome; senão nenhum', () => {
  const item = { tipo: 'Sicaf', nomeArvore: 'EXEMPLO' }
  assert.equal(regras.idDoSicafIncluido(item, { id: '9' }, ['1'], []), '9')
  assert.equal(regras.idDoSicafIncluido({ ...item, emBranco: { id: '1' } }, { id: '1', alterado: true }, ['1'], []), '1')
  const arvore = [{ id: '1', rotulo: 'Sicaf OUTRA (1)' }, { id: '5', rotulo: 'Sicaf EXEMPLO (5)' }]
  assert.equal(regras.idDoSicafIncluido(item, { id: '1' }, ['1'], arvore), '5')
  assert.equal(regras.idDoSicafIncluido(item, { id: '1' }, ['1'], [...arvore, { id: '6', rotulo: 'Sicaf EXEMPLO (6)' }]), '')
  // v0.60.13: Sicaf antigo da mesma empresa, de uma pasta que abriu agora, não é o incluído.
  assert.equal(regras.idDoSicafIncluido(item, null, ['4'], [{ id: '2', rotulo: 'Sicaf EXEMPLO (2)' }, { id: '4', rotulo: 'Nota (4)' }]), '')
})
test('e-mail pronto: assunto, saudação pela hora, certidões, resposta e assinatura', () => {
  const dados = { empresa: 'Empresa Exemplo', cnpj: '11222333000181', data: '22/12/2026', vencidas: [{ nome: 'FGTS', validade: '14/12/2026' }], hora: 9, unidade: 'CGOC' }
  const { assunto, texto } = regras.montarEmail('', dados)
  assert.equal(assunto, 'SICAF com certidão vencida - Empresa Exemplo')
  assert.match(texto, /^Prezado fornecedor, bom dia\.\n/)
  assert.match(texto, /CNPJ 11\.222\.333\/0001-81/)
  assert.match(texto, /\n- FGTS: vencida em 14\/12\/2026\n/)
  // v0.60.11: sem e-mail do setor, nada de "responda a este e-mail" (o SEI envia por um endereço que não recebe).
  assert.doesNotMatch(texto, /responder|\{resposta\}/)
  assert.match(texto, /apresente defesa\.\n\nAtenciosamente/)
  assert.match(regras.montarEmail('', { ...dados, resposta: 'x@y.com' }).texto, /Favor responder para x@y\.com com o SICAF atualizado\./)
  assert.match(texto, /Atenciosamente,\nCGOC$/)
  const outro = regras.montarEmail('Assunto {empresa}\n\n{saudacao} {resposta} {assinatura} {nada}', { ...dados, hora: 20, resposta: 'x@y.com', assinatura: 'Fulano' })
  assert.equal(outro.texto, 'boa noite x@y.com Fulano {nada}')
  assert.deepEqual(regras.camposDesconhecidos('{empresa} {nada} {nada}'), ['nada'])
})

test('e-mail do setor: o do aviso vence o da unidade; vai em cópia, marcado e uma vez só', () => {
  assert.equal(regras.emailDoSetor('', { email: 'setor@exemplo.com' }), 'setor@exemplo.com')
  assert.equal(regras.emailDoSetor(' outro@exemplo.com ', { email: 'setor@exemplo.com' }), 'outro@exemplo.com')
  assert.equal(regras.emailDoSetor('', null), '')
  const lista = [{ email: 'Setor@exemplo.com', marcado: false, origens: ['X'], motivo: 'y' }, { email: 'vendas@exemplo.com.br', marcado: true, origens: ['SICAF'], motivo: '' }]
  assert.deepEqual(regras.comCopiaParaOSetor(lista, 'setor@exemplo.com').map(item => [item.email, item.marcado]), [['vendas@exemplo.com.br', true], ['setor@exemplo.com', true]])
  assert.equal(regras.comCopiaParaOSetor(lista, ''), lista)
})

test('empenho decide quando o e-mail não traz CNPJ: desta empresa, de outra ou de ninguém', () => {
  const email = regras.lerEmailEnviado(EMAIL({ anexo: 'Empenho_3339676_NE_158336_2026NE000171_v002.pdf' }))
  assert.deepEqual(regras.empenhosDoEmail(email), ['2026NE171'])
  const com = deQuem => regras.enderecosDoEmail(email, EMPRESA, [{ numero: '2026NE171', deQuem }])
  assert.deepEqual([marcados(com('desta').enderecos), com('desta').empenho], [['vendas@exemplo.com.br'], '2026NE171'])
  assert.equal(com('outra').enderecos[0].motivo, 'empenho de outra empresa')
  const dois = regras.enderecosDoEmail(email, EMPRESA, [{ numero: '2026NE171', deQuem: 'desta' }, { numero: '2026NE172', deQuem: 'outra' }])
  assert.equal(dois.enderecos[0].motivo, 'o e-mail cita mais de uma empresa')
  assert.equal(com('').enderecos[0].motivo, 'o e-mail não cita esta empresa')
})
test('dono do empenho: um CNPJ só decide; o mesmo número em duas empresas não diz nada', () => {
  assert.equal(regras.donoDoEmpenho(['11222333000262', ''], EMPRESA), 'desta')
  assert.equal(regras.donoDoEmpenho(['45723174000110'], EMPRESA), 'outra')
  assert.equal(regras.donoDoEmpenho(['11222333000181', '45723174000110'], EMPRESA), '')
  assert.equal(regras.donoDoEmpenho([], EMPRESA), '')
})
test('anexos do e-mail: endereço de cada um e o número SEI no nome', () => {
  const html = '<b>Anexos</b>:<br><a href="controlador.php?acao=documento_download_anexo&amp;id_anexo=1" target="_blank">Ata_externa_2984837_SEI_IFTO.pdf</a>'
  assert.deepEqual(regras.anexosDoHtml(html), [{ link: 'controlador.php?acao=documento_download_anexo&id_anexo=1', nome: 'Ata_externa_2984837_SEI_IFTO.pdf' }])
  assert.deepEqual(regras.numerosSeiDoAnexo('Ata_externa_2984837_SEI_IFTO.pdf'), ['2984837'])
})

const SALVOS = path.join(__dirname, '../ferramentas-de-teste/paginas-sei')
for (const nome of ['email-enviado-com-empenho.html', 'email-enviado-com-empenho2.html']) {
  const arquivo = path.join(SALVOS, nome)
  test(`e-mail salvo ${nome}: o CNPJ do anexo do empenho marca os destinatários de fora do IFTO`, { skip: !fs.existsSync(arquivo) && 'sem ferramentas-de-teste/' }, () => {
    const html = fs.readFileSync(arquivo, 'latin1')
    const email = regras.lerEmailEnviado(ajudas.textoDoHtml(html, { linhas: true }))
    const anexo = email.anexos.find(item => /^Empenho_/.test(item))
    assert.ok(anexo, JSON.stringify(email.anexos))
    const [cnpj] = regras.cnpjsDoAnexo(anexo)
    const { enderecos } = regras.enderecosDoEmail(email, { cnpj, nome: 'Empresa Qualquer' })
    assert.equal(enderecos.length, 1)
    assert.ok(enderecos[0].marcado)
    assert.equal(regras.anexosDoHtml(html).length, email.anexos.length)
    assert.equal(regras.empenhosDoEmail(email).length, 1)
  })
}
