const { test } = require('node:test')
const assert = require('node:assert/strict')
const cnj = require('../comum/cnj.js')

// v0.65.1 (spec consulta-habilitacao-licitacao, etapa 9a): consulta do CNJ. CPF inventado (número de teste).
const CPF = '111.444.777-35'
const CNPJ = '10742006000350'
const VAZIA = "+:var res = ''; res;"

test('só a resposta exatamente vazia da contagem dá certidão negativa (C2)', () => {
  assert.equal(cnj.lerContagem(200, VAZIA).resultado, 'negativa')
  assert.equal(cnj.lerContagem(200, `\n  ${VAZIA}\r\n`).resultado, 'negativa')
})

test('número maior que zero dá certidão positiva (C2)', () => {
  assert.equal(cnj.lerContagem(200, "+:var res = '2'; res;").resultado, 'positiva')
  assert.equal(cnj.lerContagem(200, '+:var res = 15; res;').resultado, 'positiva')
})

test('qualquer outra resposta é erro, nunca certidão negativa (C2)', () => {
  const estranhas = [
    "+:var res = '0'; res;",
    '+:var res = 0; res;',
    "+:var res = ' '; res;",
    "+:var res = '-1'; res;",
    "+:var res = 'abc'; res;",
    "+:var res = '2.5'; res;",
    "+:var res = '2'; res; var x = 1",
    '+:var res = ""; res;',
    "+:var res = { 0: '<span class=\"x\">CNPJ inválido, favor verificar.</span>' }; res;",
    "-:var res = ''; res;",
    "Warning: mysql\n+:var res = ''; res;",
    "+:var res = ''; res;<br>Fatal error",
    '+:',
    '',
    '   ',
    '<!DOCTYPE html><html><body>Requisição rejeitada</body></html>',
    "var res = ''; res;",
    null,
    undefined
  ]
  for (const texto of estranhas) {
    const lido = cnj.lerContagem(200, texto)
    assert.equal(lido.resultado, undefined, JSON.stringify(texto))
    assert.match(lido.erro, /CNJ/, JSON.stringify(texto))
  }
})

test('status diferente de 200 é erro, mesmo com a resposta vazia (C2)', () => {
  for (const status of [201, 204, 302, 403, 500, 503, undefined]) {
    const lido = cnj.lerContagem(status, VAZIA)
    assert.equal(lido.resultado, undefined, String(status))
    assert.match(lido.erro, /CNJ/)
  }
})

test('corpo da contagem: os seis argumentos da página, com F para CPF e J para CNPJ', () => {
  const corpo = new URLSearchParams(cnj.corpoDaContagem(CPF, 123))
  assert.equal(corpo.get('rs'), 'verificaRequeridoPossuiCertidao')
  assert.equal(corpo.get('rst'), '')
  assert.equal(corpo.get('rsrnd'), '123')
  assert.deepEqual(corpo.getAll('rsargs[]'), ['11144477735', '', 'F', 'I', 'POSICAO_INICIAL_PAGINACAO_PHP0', 'QUANTIDADE_REGISTROS_PAGINACAO15'])
  assert.deepEqual(new URLSearchParams(cnj.corpoDaContagem(CNPJ, 1)).getAll('rsargs[]').slice(0, 3), [CNPJ, '', 'J'])
})

test('endereços da contagem e da certidão', () => {
  assert.equal(cnj.ENDERECO_CONTAGEM, 'https://www.cnj.jus.br/improbidade_adm/consultar_requerido.php?validar=form')
  assert.equal(cnj.enderecoCertidaoCnj(CPF, 'negativa'), 'https://www.cnj.jus.br/improbidade_adm/certidao.php?tipoCertidao=N&cpfCnpj=11144477735&tipoPessoa=F')
  assert.equal(cnj.enderecoCertidaoCnj(CNPJ, 'positiva'), 'https://www.cnj.jus.br/improbidade_adm/certidao.php?tipoCertidao=P&cpfCnpj=10742006000350&tipoPessoa=J')
})

test('sem "negativa" nem "positiva" não há endereço de certidão (C2)', () => {
  for (const resultado of ['', undefined, 'N', 'outra']) assert.throws(() => cnj.enderecoCertidaoCnj(CPF, resultado))
})

test('documento que não é CPF nem CNPJ não é consultado', () => {
  for (const documento of ['', '123', '123456789012']) assert.throws(() => cnj.corpoDaContagem(documento, 1))
})

test('site fora do ar: erro 5xx e página de manutenção valem para a consulta toda; o resto, só para o documento (C10)', () => {
  for (const status of [500, 502, 503, 504]) assert.equal(cnj.lerContagem(status, VAZIA).foraDoAr, true, String(status))
  for (const pagina of ['<!DOCTYPE html><html>Em manutenção</html>', '\n <html><body>Voltamos já</body></html>']) {
    const lido = cnj.lerContagem(200, pagina)
    assert.equal(lido.foraDoAr, true)
    assert.equal(lido.resultado, undefined)
  }
  for (const [status, texto] of [[403, ''], [404, VAZIA], [200, ''], [200, "+:var res = '0'; res;"], [200, "+:var res = { 0: '<span>CPF inválido</span>' }; res;"]]) assert.equal(cnj.lerContagem(status, texto).foraDoAr, undefined, `${status} ${texto}`)
})

test('limites de cada pedido: 20 s na contagem e 30 s na certidão (C1)', () => {
  assert.equal(cnj.LIMITE_CONTAGEM_MS, 20000)
  assert.equal(cnj.LIMITE_CERTIDAO_MS, 30000)
})
