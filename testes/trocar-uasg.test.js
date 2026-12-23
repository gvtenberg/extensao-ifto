const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const t = require('../comum/trocar-uasg.js')
const { PADROES } = require('../comum/configuracoes.js')

// v0.42.0 (spec trocar-uasg-contratos, etapa 1). A página salva fica em ferramentas-de-teste/ (fora do git):
// sem ela, os testes que a usam são pulados.
const PAGINA = path.join(__dirname, '..', 'ferramentas-de-teste', 'paginas-contratos-ic-2026-12', 'Contratos-mudar-ug.gov.br.html')
const temPagina = fs.existsSync(PAGINA)
const html = () => fs.readFileSync(PAGINA, 'utf8')

test('trocar UASG: começa com a lista vazia (usa a lista do site)', () => {
  assert.equal(PADROES.uasgsContratos, '')
})

test('trocar UASG: UASG do cabeçalho do site', () => {
  assert.equal(t.uasgDoCabecalho('<small><small>UG/UASG: <b>158131</b></small></small>'), '158131')
  assert.equal(t.uasgDoCabecalho('UG/UASG: 158336'), '158336')
  assert.equal(t.uasgDoCabecalho('<small>sem unidade</small>'), '')
  assert.equal(t.uasgDoCabecalho(''), '')
})

test('trocar UASG: campo das configurações aceita vírgula, espaço e linha; ignora o que não tem 6 números', () => {
  assert.deepEqual(t.lerUasgs('158131, 158336;158131\n 12345  abc 1583361 926119'), ['158131', '158336', '926119'])
  assert.deepEqual(t.lerUasgs(''), [])
  assert.deepEqual(t.lerUasgs(undefined), [])
  assert.equal(t.uasgsEmTexto(['158131', '158336']), '158131, 158336')
})

test('trocar UASG: opções, token e formulário da página "Mudar UG"', () => {
  const pagina = '<form><input name="_method" type="hidden" value="PUT"><input name="_token" type="hidden" value="ABC123"><select id="ug" name="ug"><option value="" selected="selected">Selecione</option><option value="9105">158131 - IF DO TOCANTINS</option><option value="9298">158336 - IFTO/CAMPUS PALMAS</option></select></form>'
  assert.deepEqual(t.lerOpcoesMudarUg(pagina), [{ valor: '9105', uasg: '158131', nome: 'IF DO TOCANTINS' }, { valor: '9298', uasg: '158336', nome: 'IFTO/CAMPUS PALMAS' }])
  assert.equal(t.lerTokenMudarUg(pagina), 'ABC123')
  assert.equal(t.lerTokenMudarUg('<p>sem formulário</p>'), '')
  assert.deepEqual(t.lerOpcoesMudarUg('<p>nada</p>'), [])
})

test('trocar UASG: lê a página salva do site (UASG em uso, token e as duas unidades)', { skip: !temPagina }, () => {
  assert.equal(t.uasgDoCabecalho(html()), '158131')
  assert.ok(t.lerTokenMudarUg(html()).length > 10)
  assert.deepEqual(t.lerOpcoesMudarUg(html()).map(o => [o.valor, o.uasg]), [['9105', '158131'], ['9298', '158336']])
  assert.deepEqual(t.opcoesParaTrocar(t.lerOpcoesMudarUg(html()), '158131').map(o => o.uasg), ['158336'])
})

test('trocar UASG: tira a UASG em uso das opções', () => {
  const ops = [{ valor: '1', uasg: '111111' }, { valor: '2', uasg: '222222' }]
  assert.deepEqual(t.opcoesParaTrocar(ops, '111111'), [ops[1]])
  assert.deepEqual(t.opcoesParaTrocar(ops, ''), ops)
})

test('trocar UASG: salvas primeiro, depois as outras do site; salva que o site não oferece vai em "ausentes"', () => {
  const ops = ['111111', '222222', '333333', '444444'].map((uasg, i) => ({ valor: String(i), uasg }))
  const r = t.ordenarOpcoes(ops, ['333333', '999999', '111111'])
  assert.deepEqual(r.opcoes.map(o => o.uasg), ['333333', '111111', '222222', '444444'])
  assert.deepEqual(r.ausentes, ['999999'])
  assert.deepEqual(t.ordenarOpcoes(ops, []).opcoes, ops)
})

test('trocar UASG: UASG escolhida entra na lista só se a lista não está vazia', () => {
  assert.equal(t.salvasComEscolhida('', '158336'), '')
  assert.equal(t.salvasComEscolhida('158131', '158336'), '158131, 158336')
  assert.equal(t.salvasComEscolhida('158131, 158336', '158336'), '158131, 158336')
  assert.equal(t.salvasComEscolhida('158131', 'abc'), '158131')
})

test('trocar UASG: endereços e corpo do formulário do site', () => {
  assert.equal(t.enderecoMudarUg('https://contratos.comprasnet.gov.br'), 'https://contratos.comprasnet.gov.br/mudar-ug')
  assert.equal(t.enderecoTrocaUg('https://contratos.sistema.gov.br'), 'https://contratos.sistema.gov.br/mudaug')
  assert.equal(t.corpoDaTroca('T/k+', '9298'), '_method=PUT&_token=T%2Fk%2B&ug=9298')
})

test('trocar UASG: nota da troca vale por 10 minutos', () => {
  const nota = t.notaDaTroca('158336', 'segundoplano', 1000)
  assert.deepEqual(nota, { uasg: '158336', modo: 'segundoplano', etapa: 'concluida', em: 1000 })
  assert.equal(t.notaDaTroca('158336', 'formulario', 1000).etapa, 'aberta')
  assert.equal(t.notaValida(nota, 1000 + 60000), true)
  assert.equal(t.notaValida(nota, 1000 + t.VALIDADE_NOTA_MS + 1), false)
  assert.equal(t.notaValida(nota, 500), false)
  assert.equal(t.notaValida({ uasg: 'x', em: 1000 }, 2000), false)
  assert.equal(t.notaValida(undefined), false)
})

test('trocar UASG: texto de "não encontrei contrato"', () => {
  assert.equal(t.textoSemContrato('13.019.295/0002-70', '158131'), 'Não encontrei contrato da empresa 13.019.295/0002-70 na UASG 158131, que o site está usando. O contrato pode ser de outra UASG: clique em "Trocar UG/UASG".')
  assert.match(t.textoSemContrato('13.019.295/0002-70', ''), /na UASG que o site está usando\./)
})
