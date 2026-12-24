// v0.43.0 (spec quadro-unico-e-cores): uma só lista de cores e um só quadro de janela.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { CORES, ESTILO, criarQuadro } = require('../comum/quadro.js')

const raiz = path.join(__dirname, '..')

test('janela alta usa a faixa livre abaixo da barra sem passar da tela', () => {
  const { lugarLivre } = require('../comum/quadro.js')
  const barra = { left: 210, right: 312, top: 8, bottom: 48 }
  const janela = { left: 12, top: 72, width: 300, height: 600 }
  assert.deepEqual(lugarLivre(janela, [barra], 320, 400, 100), { x: 12, y: 56, altura: 336 })
})

test('janela curta mantém sua posição quando cabe', () => {
  const { lugarLivre } = require('../comum/quadro.js')
  const janela = { left: 150, top: 80, width: 230, height: 110 }
  assert.deepEqual(lugarLivre(janela, [], 400, 250, 70), { x: 150, y: 80, altura: 110 })
  assert.deepEqual(lugarLivre(janela, [], 400, 160, 70), { x: 150, y: 42, altura: 110 })
})

test('duas janelas altas dividem a faixa livre sem se sobrepor', () => {
  const { distribuirJanelas } = require('../comum/quadro.js')
  const barra = { left: 200, right: 312, top: 8, bottom: 48 }
  const caixa = { left: 12, top: 72, width: 300, height: 330, minimo: 90 }
  const lados = distribuirJanelas([caixa, caixa], [barra], 320, 400)
  assert.ok(lados.every(Boolean))
  assert.ok(lados[0].y >= barra.bottom + 8)
  assert.ok(lados[1].y >= lados[0].y + lados[0].altura + 8)
})

test('janela grande se ajusta quando a barra de botões aumenta', () => {
  const { distribuirJanelas } = require('../comum/quadro.js')
  const caixa = { left: 12, top: 60, width: 300, height: 280, minimo: 90 }
  const barra = { left: 200, right: 312, top: 8, bottom: 44 }
  assert.deepEqual(distribuirJanelas([caixa], [barra], 320, 360), [{ x: 12, y: 60, altura: 280 }])
  barra.bottom = 108
  assert.deepEqual(distribuirJanelas([caixa], [barra], 320, 360), [{ x: 12, y: 116, altura: 236 }])
})

test('sem espaço para os dois conjuntos de botões, só uma janela é posicionada', () => {
  const { distribuirJanelas } = require('../comum/quadro.js')
  const caixa = { left: 12, top: 8, width: 300, height: 130, minimo: 100 }
  const lados = distribuirJanelas([caixa, caixa], [], 320, 160)
  assert.deepEqual(lados, [{ x: 12, y: 8, altura: 130 }, null])
})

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

test('janela nova fica à direita, sob a barra, quando a altura que sobra já serve (não vai para a esquerda)', () => {
  const { lugarLivre } = require('../comum/quadro.js')
  // tela 612x710; janela 418x618 na direita; barra no canto (510-596, 62-88)
  const janela = { left: 186, top: 74, width: 418, height: 618 }
  const barra = { left: 510, top: 62, right: 596, bottom: 88 }
  const lugar = lugarLivre(janela, [barra], 612, 710, 100)
  assert.equal(lugar.x, 186)
})

// v0.60.11: uma janela da extensão por vez.
test('só a última janela aberta fica na tela; a de apoio só aparece sem outra; avisos não contam', () => {
  const { janelaDaFrente } = require('../comum/quadro.js')
  const inclusao = { ordem: 1, umaPorVez: true, soSozinha: false }
  const conferir = { ordem: 2, umaPorVez: true, soSozinha: true }
  const avisar = { ordem: 3, umaPorVez: true, soSozinha: false }
  const mensagem = { ordem: 4, umaPorVez: false, soSozinha: false }
  assert.equal(janelaDaFrente([inclusao, conferir, avisar, mensagem]), avisar)
  assert.equal(janelaDaFrente([inclusao, conferir]), inclusao)
  assert.equal(janelaDaFrente([conferir, mensagem]), conferir)
  assert.equal(janelaDaFrente([mensagem]), null)
})
