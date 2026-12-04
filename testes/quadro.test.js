// v0.43.0 (spec quadro-unico-e-cores): uma só lista de cores e um só quadro de janela.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { CORES, ESTILO, criarQuadro } = require('../comum/quadro.js')

const raiz = path.join(__dirname, '..')

test('comum/estilo.css tem a mesma lista de cores de comum/quadro.js', () => {
  const css = fs.readFileSync(path.join(raiz, 'comum/estilo.css'), 'utf8')
  const bloco = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')))
  const doCss = Object.fromEntries([...bloco.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{3,6})/g)].map(([, nome, valor]) => [nome, valor.toUpperCase()]))
  const doQuadro = Object.fromEntries(Object.entries(CORES).map(([nome, valor]) => [nome, valor.toUpperCase()]))
  assert.deepStrictEqual(doCss, doQuadro)
})

test('o quadro tem as peças combinadas (etiqueta, –, ×, foco visível, botões, desativado)', () => {
  for (const peca of ['.topo', '.marca', '.titulo', 'button.icone', '.corpo', '.botoes', 'button.acao.principal', 'button.acao.perigo', ':focus-visible', ':disabled', '.recolhida', 'var(--erro)']) {
    assert.ok(ESTILO.includes(peca), 'falta ' + peca)
  }
  assert.match(ESTILO, /border: 1px solid var\(--marca\); border-radius: 8px/)
  assert.match(ESTILO, /min-height: 32px/)
  assert.match(ESTILO, /width: 28px; height: 28px/)
  assert.strictEqual(typeof criarQuadro, 'function')
})

test('a fonte IBM Plex Sans fica só nas páginas da extensão (nenhum site a vê)', () => {
  const css = fs.readFileSync(path.join(raiz, 'comum/estilo.css'), 'utf8')
  assert.match(css, /@font-face/)
  for (const arquivo of ['ibm-plex-sans-latin-400-normal.woff2', 'ibm-plex-sans-latin-600-normal.woff2', 'OFL.txt']) {
    assert.ok(fs.existsSync(path.join(raiz, 'fontes', arquivo)), 'falta fontes/' + arquivo)
  }
  const manifesto = fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8')
  assert.ok(!/web_accessible_resources[\s\S]*fontes\//.test(manifesto), 'a fonte não pode ser acessível pelos sites')
  assert.ok(!ESTILO.includes('IBM Plex'), 'janelas sobre os sites usam a fonte do sistema')
})

// v0.43.0 (etapa 6): o npm test falha com qualquer cor escrita fora da lista (npm run conferir-cores mostra onde).
test('nenhuma cor fora da lista única (npm run conferir-cores)', () => {
  const { conferir } = require('../scripts/conferir-cores.js')
  assert.deepStrictEqual(conferir(), [])
})
