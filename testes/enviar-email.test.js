const { test } = require('node:test')
const assert = require('node:assert/strict')
const { extrairEmails } = require('../comum/ajudas.js')
const { listaParaCopiar, unidadeSemEmail } = require('../comum/enviar-email.js')

// v0.56.3: lista colada na janela de enviar e-mail do SEI.
test('lista separada por ";" com ou sem espaço, vírgula e quebra de linha', () => {
  const esperado = ['gise.palmas@ifto.edu.br', 'contratos.palmas@ifto.edu.br', 'palmas@ifto.edu.br']
  assert.deepEqual(extrairEmails('gise.palmas@ifto.edu.br; contratos.palmas@ifto.edu.br; palmas@ifto.edu.br'), esperado)
  assert.deepEqual(extrairEmails('gise.palmas@ifto.edu.br;contratos.palmas@ifto.edu.br;palmas@ifto.edu.br'), esperado)
  assert.deepEqual(extrairEmails('gise.palmas@ifto.edu.br,\ncontratos.palmas@ifto.edu.br ;  palmas@ifto.edu.br;'), esperado)
})
test('linha "Para :" de um e-mail enviado: só os endereços, sem repetir', () => {
  const linha = 'Para : <fulano.junior@ifto.edu.br> Beltrana Exemplo <beltrana@ifto.edu.br> Ciclano <ciclanosantos@ifto.edu.br> Outro <Beltrana@ifto.edu.br>'
  assert.deepEqual(extrairEmails(linha), ['fulano.junior@ifto.edu.br', 'beltrana@ifto.edu.br', 'ciclanosantos@ifto.edu.br'])
})
test('texto sem e-mail não vira lista', () => {
  assert.deepEqual(extrairEmails('gise palmas'), [])
  assert.deepEqual(extrairEmails(null), [])
})
test('lista para copiar usa "; "', () => {
  assert.equal(listaParaCopiar(['a@x.br', 'b@x.br']), 'a@x.br; b@x.br')
})
test('unidade sem e-mail: Remetente só com a opção vazia', () => {
  assert.equal(unidadeSemEmail(['null']), true)
  assert.equal(unidadeSemEmail([]), true)
  assert.equal(unidadeSemEmail(['null', 'IFTO/Contratos <contratos.palmas@ifto.edu.br>']), false)
})

// v0.56.3: esconder o ícone de e-mail nas unidades sem e-mail.
const { linkDoEmail, semEmailNaPagina } = require('../comum/enviar-email.js')
const fs = require('node:fs')
const PAGINAS = 'ferramentas-de-teste/paginas-sei/'
const salva = nome => fs.readFileSync(PAGINAS + nome, 'latin1')
const existe = nome => fs.existsSync(PAGINAS + nome)

test('link do e-mail do processo, como o SEI escreve na página da árvore', () => {
  const html = "var linkProcedimentoEnviarEmail = 'controlador.php?acao=procedimento_enviar_email&acao_origem=arvore_visualizar&id_procedimento=3237278&arvore=1&infra_hash=abc';"
  assert.equal(linkDoEmail(html, 'procedimento_enviar_email'), 'controlador.php?acao=procedimento_enviar_email&acao_origem=arvore_visualizar&id_procedimento=3237278&arvore=1&infra_hash=abc')
  assert.equal(linkDoEmail('<html></html>', 'procedimento_enviar_email'), '')
})
test('Remetente: sem endereço = sem e-mail; com endereço = com e-mail; sem o campo = não sei', () => {
  assert.equal(semEmailNaPagina('<select id="selDe" name="selDe"><option value="null" selected="selected">&nbsp;</option></select>'), true)
  assert.equal(semEmailNaPagina('<select id="selDe" name="selDe"><option value="null">&nbsp;</option><option value="IFTO/X &lt;x@ifto.edu.br&gt;" selected>IFTO/X</option></select>'), false)
  assert.equal(semEmailNaPagina('<html>Sessão expirada</html>'), null)
})
test('janelas salvas do SEI: unidade com e-mail e unidade sem e-mail', { skip: !existe('SEI - Enviar Documento por Correio Eletrônico-unidade-sem-email-cadastrado.html') && 'sem ferramentas-de-teste/' }, () => {
  assert.equal(semEmailNaPagina(salva('SEI - Enviar Documento por Correio Eletrônico-unidade-sem-email-cadastrado.html')), true)
  assert.equal(semEmailNaPagina(salva('SEI - Enviar Documento por Correio Eletrônico-emails-selecionados.html')), false)
  assert.equal(semEmailNaPagina(salva('SEI - Enviar Processo Correspondência Eletrônica.html')), true)
})
