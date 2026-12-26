// v0.66.5 (spec consultas-em-paralelo, R13 a R16): o TCU consultado junto com o SICAF e o Simples, na janela das notas e do CNPJ.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const raiz = path.join(__dirname, '..')
const manifest = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8'))
const A = '10742006000350'
const B = '06003551000195'
const esperar = async () => { for (let i = 0; i < 20; i++) await new Promise(resolver => setImmediate(resolver)) }

// documentos: a árvore; sicaf: a resposta ao pedido da busca; m.tcu[n].responder() entrega o TCU.
function carregar ({ documentos = [], sicaf = { ok: true } } = {}) {
  const contexto = { console: { log () {}, info () {}, warn () {}, error () {} }, URL, Blob, TextDecoder, TextEncoder, atob, btoa, setTimeout: () => 0, clearTimeout () {}, clearInterval () {}, structuredClone }
  contexto.globalThis = contexto
  const m = { recados: [], janelas: [], resultado: null, vigia: null, tcu: [] }
  contexto.setInterval = funcao => { m.vigia = funcao; return 1 }
  vm.createContext(contexto)
  const doSei = manifest.content_scripts.flatMap(grupo => grupo.js).filter((nome, i, todos) => todos.indexOf(nome) === i)
  for (const nome of [...doSei.filter(nome => /^comum\//.test(nome) && !/pdf-texto|zxing|tesseract/.test(nome)), 'sites/sei/sicaf-busca.js']) vm.runInContext(fs.readFileSync(path.join(raiz, nome), 'utf8'), contexto, { filename: nome })
  const { ExtensaoIFTO } = contexto
  const criar = (tag, dados = {}, filhos = []) => ({ tag, ...dados, filhos })
  const abrir = dados => {
    const aberta = { ...dados, corpo: { isConnected: true }, cancelada: false, fechada: false, botoes: (dados.botoes || []).map(botao => ({ ...botao })) }
    aberta.fechar = () => { aberta.fechada = true }
    aberta.cancelar = () => { aberta.cancelada = true; aberta.fechada = true; if (aberta.aoCancelar) aberta.aoCancelar() }
    aberta.trocarConteudo = conteudo => { aberta.conteudo = conteudo }
    aberta.trocarBotoes = botoes => { aberta.botoes = botoes.map(botao => ({ ...botao })) }
    m.janelas.push(aberta)
    return aberta
  }
  const pedirAoFundo = async recado => {
    m.recados.push(recado)
    if (recado.tipo === 'sicafPermissao') return { permitido: true }
    if (recado.tipo === 'sicafBuscar') return sicaf
    // Parado, o fundo responde sem resultado.
    if (/^tcu(Pular|Cancelar)$/.test(recado.tipo)) { const alvo = m.tcu.find(outro => outro.id === recado.id); if (alvo) alvo.entregar({ resultados: {} }) }
    if (recado.tipo !== 'tcuBuscar') return {}
    return new Promise(entregar => m.tcu.push({
      ...recado,
      entregar,
      responder: () => { entregar({ resultados: Object.fromEntries(recado.cnpjs.map(cnpj => [cnpj, { arquivo: 'JVBERg==', razaoSocial: 'EMPRESA' }])) }); return esperar() }
    }))
  }
  m.regras = ExtensaoIFTO.sicaf
  m.busca = ExtensaoIFTO.sicafBusca.criar({
    regras: m.regras, simplesNacional: ExtensaoIFTO.simplesNacional, pdfTexto: {}, janela: { abrir }, criar, BUSCAR: { tudo: 'Buscar' }, arvoreDoTrecho: async () => ({ documentos }),
    partes: { inclusao: { mostrarResultadoDoSicaf: (fornecedores, pedido) => { m.resultado = { fornecedores, pedido } } } },
    pedirAoFundo
  })
  m.tipos = tipo => m.recados.filter(recado => recado.tipo === tipo)
  m.buscar = async (cnpjs, oQue = {}) => {
    m.janela = abrir({ botoes: [] })
    await m.busca.buscarNoSicaf(cnpjs.map(cnpj => ({ cnpj, nome: cnpj === A ? 'EMPRESA ALFA LTDA' : 'EMPRESA BETA LTDA', notas: [], precisaSicaf: true })), null, m.janela, 'sicaf', null, { sicaf: true, tcu: true, ...oQue })
    await esperar()
  }
  m.linha = () => m.janela.conteudo.find(parte => /^TCU:/.test(parte.textContent || ''))
  m.chegou = async cnpjs => { await m.busca.aoChegarDoSicaf(cnpjs.map(cnpj => ({ cnpj, erro: 'sem PDF' }))); await esperar() }
  m.consultar = fornecedores => m.busca.consultarTcu(fornecedores || m.resultado.fornecedores, m.resultado.pedido.tcuJunto)
  m.janelaTcu = () => m.janelas.filter(aberta => aberta.titulo === 'Consultando o TCU').pop()
  return m
}

test('o TCU começa junto com o SICAF; pronto antes do fim, não abre a janela dele nem pergunta outra vez', async () => {
  const m = carregar()
  await m.buscar([A])
  assert.deepEqual([m.tipos('sicafBuscar').length, m.tcu.length], [1, 1])
  assert.deepEqual([m.linha().hidden, m.linha().textContent], [false, 'TCU: consultando…'])
  await m.tcu[0].responder()
  assert.equal(m.linha().textContent, 'TCU: pronto')
  await m.chegou([A])
  await m.consultar()
  assert.equal(m.janelaTcu(), undefined)
  assert.equal(m.tcu.length, 1)
  assert.equal(m.resultado.fornecedores[0].temTcu, true)
})

test('SICAF acabou antes: a janela do TCU espera a mesma consulta', async () => {
  const m = carregar()
  await m.buscar([A])
  await m.chegou([A])
  const fim = m.consultar()
  await esperar()
  assert.equal(m.janelaTcu().fechada, false)
  await m.tcu[0].responder()
  await fim
  assert.deepEqual([m.janelaTcu().fechada, m.tcu.length, m.resultado.fornecedores[0].temTcu], [true, 1, true])
})

test('"Pular o TCU" e × na janela dele param a consulta que correu junto', async () => {
  for (const [parar, tipo, volta] of [[j => j.botoes[0].aoClicar(j), 'tcuPular', undefined], [j => j.cancelar(), 'tcuCancelar', 'cancelado']]) {
    const m = carregar()
    await m.buscar([A])
    await m.chegou([A])
    const fim = m.consultar()
    await esperar()
    parar(m.janelaTcu())
    assert.equal(await fim, volta)
    assert.equal(m.tipos(tipo)[0].id, m.tcu[0].id)
    if (!volta) assert.equal(m.resultado.fornecedores[0].tcuErro, 'Você pulou esta consulta.')
  }
})

test('empresa com TCU no processo fica fora; marcada para buscar assim mesmo, entra', async () => {
  const documentos = [{ id: '1', rotulo: 'Consulta Consolidada TCU EMPRESA ALFA LTDA (0123456)', temArquivo: true }]
  const m = carregar({ documentos })
  assert.ok(m.regras.tcuNoTrecho(documentos, ['EMPRESA ALFA LTDA']), 'a árvore do teste tem o TCU')
  await m.buscar([A, B])
  assert.deepEqual([...m.tcu[0].cnpjs], [B])
  const forcado = carregar({ documentos })
  await forcado.buscar([A], { forcarTcu: true })
  assert.deepEqual([...forcado.tcu[0].cnpjs], [A])
  const soAlfa = carregar({ documentos })
  await soAlfa.buscar([A])
  assert.deepEqual([soAlfa.tcu.length, soAlfa.linha().hidden], [0, true])
})

test('no fim: a que faltou na primeira é consultada; a que não precisa é descartada', async () => {
  const documentos = [{ id: '1', rotulo: 'Consulta Consolidada TCU EMPRESA ALFA LTDA (0123456)', temArquivo: true }]
  const m = carregar({ documentos })
  await m.buscar([A, B])
  await m.tcu[0].responder()
  await m.chegou([A, B])
  const fim = m.consultar()
  await esperar()
  assert.deepEqual([...m.tcu[1].cnpjs], [A])
  await m.tcu[1].responder()
  await fim
  assert.ok(m.resultado.fornecedores.every(fornecedor => fornecedor.temTcu))

  const outraUnidade = carregar()
  await outraUnidade.buscar([A])
  await outraUnidade.chegou([A])
  await outraUnidade.consultar([])
  assert.equal(outraUnidade.tipos('tcuCancelar').length, 1)
  assert.equal(outraUnidade.janelaTcu(), undefined)
})

test('saída sem resultado para o TCU: ×, "Cancelar", ocupado e busca parada; "Pular este site" não', async () => {
  const cancelar = carregar()
  await cancelar.buscar([A])
  cancelar.janela.botoes[1].aoClicar(cancelar.janela)
  assert.equal(cancelar.tipos('tcuCancelar').length + cancelar.tipos('tcuPular').length, 0)
  cancelar.janela.botoes[0].aoClicar(cancelar.janela)
  assert.equal(cancelar.tipos('tcuCancelar')[0].id, cancelar.tcu[0].id)

  const fechar = carregar()
  await fechar.buscar([A])
  fechar.janela.cancelar()
  assert.equal(fechar.tipos('tcuCancelar').length, 1)

  const ocupado = carregar({ sicaf: { ocupado: true } })
  await ocupado.buscar([A])
  assert.equal(ocupado.tipos('tcuCancelar').length, 1)

  const parou = carregar()
  await parou.buscar([A])
  for (let vez = 0; vez < 4; vez++) await parou.vigia()
  assert.equal(parou.tipos('tcuCancelar').length, 1)
})

test('sem TCU marcado, e na busca da matriz, nada é pedido ao TCU', async () => {
  const m = carregar()
  await m.buscar([A], { tcu: false })
  assert.equal(m.tcu.length, 0)
  await m.busca.buscarNoSicaf([{ cnpj: A, nome: '', notas: [], precisaSicaf: true }], null, m.janela, 'sicaf', null, null, { matrizDe: {} })
  assert.equal(m.tcu.length, 0)
})

test('"Consultar o TCU novamente" pede outra consulta', async () => {
  const m = carregar()
  await m.buscar([A])
  await m.tcu[0].responder()
  await m.chegou([A])
  m.busca.consultarTcu(m.resultado.fornecedores)
  await esperar()
  assert.equal(m.tcu.length, 2)
})
