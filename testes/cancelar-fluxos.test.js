const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// v0.42.1 (usuário, 03/12/2026): fechar a janela (×, Esc) de um fluxo o interrompe. Todo recado "…Cancelar" que as
// janelas mandam ao fundo precisa ter quem o trate em fundo/fundo.js, e cada fluxo com tarefa no fundo tem o seu.
const raiz = path.join(__dirname, '..')
const ler = arquivo => fs.readFileSync(path.join(raiz, arquivo), 'utf8')
const arquivos = pasta => fs.readdirSync(path.join(raiz, pasta)).filter(nome => nome.endsWith('.js')).map(nome => pasta + '/' + nome)

test('todo recado de cancelamento enviado pelas páginas tem tratamento no fundo', () => {
  const fundo = ler('fundo/fundo.js')
  const usados = new Set()
  for (const arquivo of [...arquivos('sites/sei'), ...arquivos('sites/contratos')]) {
    for (const achado of ler(arquivo).matchAll(/tipo: '(\w+Cancelar)'/g)) usados.add(achado[1])
  }
  for (const esperado of ['sicafCancelar', 'tcuCancelar', 'comprasCancelar', 'icCancelar']) assert.ok(usados.has(esperado), 'nenhuma janela envia ' + esperado)
  for (const tipo of usados) assert.ok(fundo.includes(`case '${tipo}'`), 'fundo sem tratamento para ' + tipo)
})

// v0.66.6: o clique com a aba do site ainda abrindo não se perde. TCU, habilitação e Portal da NF-e cuidam disso no próprio arquivo.
test('todo "…Cancelar" e "…Pular" espera a aba que está abrindo', () => {
  const casos = [...ler('fundo/fundo.js').matchAll(/case '(\w+(?:Cancelar|Pular))': return (\w+)/g)].filter(([, tipo]) => !/^(tcu|habilitacao|portal)/.test(tipo))
  assert.ok(casos.length >= 6)
  for (const [, tipo, funcao] of casos) assert.equal(funcao, 'depoisDeAbrir', tipo)
})

test('a janela comum oferece aoCancelar e cancelada, e × e Esc passam por cancelar()', () => {
  // v0.43.0: × e Esc ficam no quadro único (comum/quadro.js), que a janela do SEI usa.
  const janela = ler('sites/sei/sicaf-janela.js')
  assert.match(janela, /criarQuadro\(\{[^}]*aoCancelar/)
  assert.match(janela, /get cancelada \(\)/)
  const quadro = ler('comum/quadro.js')
  assert.match(quadro, /cancelada: false/)
  assert.match(quadro, /botaoFechar\.addEventListener\('click', \(\) => api\.cancelar\(\)\)/)
  assert.match(quadro, /Escape'[^}]*api\.cancelar\(\)/)
})
