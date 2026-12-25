const { test } = require('node:test')
const assert = require('node:assert/strict')
const a = require('../comum/arquivo-baixado.js')

const bytes = texto => Uint8Array.from(texto, letra => letra.charCodeAt(0))

test('nome e extensão pelo Content-Disposition; sem ele, pelo tipo; desconhecido, nenhuma', () => {
  assert.equal(a.nomeDaResposta('attachment; filename="Planilha de custos.XLSX"'), 'Planilha de custos.XLSX')
  assert.equal(a.nomeDaResposta("inline; filename*=UTF-8''Of%C3%ADcio.pdf"), 'Ofício.pdf')
  assert.equal(a.nomeDaResposta('attachment; filename=a.csv'), 'a.csv')
  assert.equal(a.extensaoDe('attachment; filename="x.XLSX"', 'application/pdf'), 'xlsx')
  assert.equal(a.extensaoDe('attachment; filename="sem extensao"', 'application/pdf; charset=x'), 'pdf')
  assert.equal(a.extensaoDe('', 'application/x-estranho'), '')
})

test('arquivo externo: aceita anexo ou início conhecido; recusa página de erro, sessão terminada e mais de 40 MB', () => {
  assert.deepEqual(a.conferirExterno({ bytes: bytes('%PDF-1.7'), disposicao: '', tipo: 'application/pdf', endereco: '' }), { extensao: 'pdf', tipo: 'application/pdf' })
  assert.deepEqual(a.conferirExterno({ bytes: bytes('PK\x03\x04x'), disposicao: '', tipo: '', endereco: '' }), { extensao: 'zip', tipo: 'application/octet-stream' })
  assert.equal(a.conferirExterno({ bytes: bytes('<html>um arquivo html</html>'), disposicao: 'attachment; filename="p.html"', tipo: 'text/html', endereco: '' }).extensao, 'html')
  assert.throws(() => a.conferirExterno({ bytes: bytes('<html>Erro</html>'), disposicao: '', tipo: 'text/html', endereco: '' }), /não devolveu o arquivo/)
  for (const resposta of [{ bytes: bytes('<input id="pwdSenha">'), endereco: '' }, { bytes: bytes('<html></html>'), endereco: 'https://sei.ifto.edu.br/sip/login.php' }]) {
    assert.throws(() => a.conferirExterno({ ...resposta, disposicao: '', tipo: 'text/html' }), erro => erro.pararTudo && /sessão do SEI/.test(erro.message))
  }
  const grande = new Uint8Array(a.LIMITE + 1)
  grande.set(bytes('%PDF'))
  assert.throws(() => a.conferirExterno({ bytes: grande, disposicao: '', tipo: '', endereco: '' }), /40 MB/)
})
