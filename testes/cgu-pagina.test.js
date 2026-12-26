const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// v0.66.3: o site da CGU manda para a tela de login quando recusa o pedido; a extensão não pode ficar esperando.
// Página da CGU de mentira: no site nada vem marcado, e o campo do CNPJ só existe depois de escolher "Ente Privado".
async function rodarCgu ({ aoConsultar, escondidos = [] }) {
  const passos = []
  const entregues = []
  const pagina = { tela: 'inicio', ente: false, esperas: 0, marcada: false }
  const esperar = async () => { if (++pagina.esperas > 60) throw new Error('fim do teste') }
  const esperarAte = async teste => { for (let vez = 0; vez < 20; vez++) { const achado = await teste(); if (achado) return achado; await esperar() } return null }
  const botao = (nome, fazer) => ({ click () { passos.push(nome); if (fazer) fazer() } })
  const contexto = {
    console: { log () {}, info () {}, warn () {}, error () {} },
    Event: class {},
    location: { pathname: '/' },
    window: { addEventListener () {} },
    document: {
      querySelector (seletor) {
        if (seletor.startsWith('a[href="/consulta-certidao"]')) return pagina.tela === 'inicio' ? botao('entes', () => { pagina.tela = 'form' }) : null
        if (seletor === 'a[href="/"]') return botao('início', () => { pagina.tela = 'inicio'; pagina.ente = false; contexto.location.pathname = '/' })
        return null
      },
      querySelectorAll (seletor) {
        if (seletor === '*') return escondidos
        if (pagina.tela !== 'form') return []
        if (seletor.includes('radio')) return [{ checked: pagina.ente, labels: [{ textContent: 'Ente Privado (Ex.: Uso em licitações)' }], click () { passos.push('ente privado'); pagina.ente = true } }]
        if (seletor.includes('checkbox')) return pagina.ente && pagina.esperas >= 5 ? [{ checked: pagina.marcada, click () { passos.push('certidão'); pagina.marcada = true } }] : []
        return []
      },
      getElementById: id => pagina.tela !== 'form' || !pagina.ente ? null : id === 'cpfCnpj' ? {} : id === 'consultar' ? botao('consultar', () => aoConsultar(contexto)) : null
    },
    ExtensaoIFTO: {
      habilitacao: { formatarCpf: texto => texto, cpfParaConsole: texto => texto },
      ajudas: { esperar, esperarAte, soDigitos: texto => texto.replace(/\D/g, ''), escreverNoCampo: () => passos.push('cnpj') },
      regrasSicafCnpj: { formatarCnpj: texto => texto },
      habilitacaoPagina: { comecarPagina: async () => ({ log: Object.assign(() => {}, { erro () {} }), pedido: { documento: '10742006000350' } }) },
      avisoDoSite: { criarAviso: () => ({}) },
      recadoFundo: { entregarPagina: resultado => entregues.push(resultado), avisar: recado => passos.push(recado.tipo) }
    }
  }
  contexto.globalThis = contexto
  vm.createContext(contexto)
  await vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sites', 'cgu', 'certidao.js'), 'utf8'), contexto).catch(erro => { if (erro.message !== 'fim do teste') throw erro })
  return { passos, entregues }
}
const INICIO = ['entes', 'ente privado', 'certidão', 'cnpj', 'consultar', 'habilitacaoEspera']

test('CGU: entra pela página inicial, marca "Ente Privado" e a certidão, digita e consulta', async () => {
  const { passos } = await rodarCgu({ aoConsultar () {} })
  assert.deepEqual(passos, INICIO)
})

test('CGU: mandada ao login, volta à página inicial uma vez; na segunda, encerra com o motivo', async () => {
  const { passos, entregues } = await rodarCgu({ aoConsultar: contexto => { contexto.location.pathname = '/signin' } })
  assert.deepEqual(passos, [...INICIO, 'início', 'entes', 'ente privado', 'cnpj', 'consultar', 'habilitacaoEspera'])
  assert.equal(entregues.length, 1)
  assert.match(entregues[0].erro, /login/)
})

test('CGU: o captcha em outro idioma é mudado para português, mesmo dentro de um quadro escondido da página', async () => {
  let aplicou = 0
  const lista = { value: 'en', dispatchEvent () {} }
  const quadro = { querySelector: seletor => seletor.includes('lang-select') ? lista : { click () { aplicou++ } }, querySelectorAll: () => [] }
  await rodarCgu({ aoConsultar () {}, escondidos: [{ openOrClosedShadowRoot: quadro }] })
  assert.equal(lista.value, 'pt')
  assert.equal(aplicou, 1, 'aplica uma vez só')
})
