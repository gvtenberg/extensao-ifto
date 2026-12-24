// v0.60.5: nota de material com contrato do tipo Empenho que já existe: a extensão procura o Instrumento de Cobrança da
// nota nesse contrato antes de abrir o cadastro (peças em ic-e4-comum.js).
const test = require('node:test')
const assert = require('node:assert')
const { listaFalsa, limpar, LISTA_TODOS, VISUALIZAR_1238, clicarNaJanela, esperarJanela } = require('./ic-d-comum.js')
const { SEM_UG, materialNaLista, esperarFim, abrirNavegador, faltam, lerSalvo, comConsola, esperar, SALVOS, fs, path } = require('./ic-e4-comum.js')

const CONTRATO = '1086787' // 2026NE000174 da HM na lista de contratos salva
const LISTA_IC = `/meus-contratos/${CONTRATO}/instrumento-cobranca`
const SEM = SEM_UG.skip || faltam(LISTA_TODOS, VISUALIZAR_1238)
const urls = r => r.contexto.pages().map(p => p.url())
const abriuCadastro = r => urls(r).some(url => /\/create/.test(url))

// A lista salva do contrato 144270 no lugar da lista do contrato do empenho: a nota 1238 dela vira a nota 3626.
const listaComANota = () => listaFalsa('').replace(/144270/g, CONTRATO).replace(/\b1238\b/g, '3626')

async function comMaterial (paginas, usar) {
  const r = await abrirNavegador()
  let ateste
  try {
    const aberto = await materialNaLista(r, { preparar: () => Object.assign(r.estado.paginas, paginas) })
    ateste = aberto.ateste
    await usar({ r, ...aberto })
    assert.deepEqual(r.enviados.filter(e => e.metodo === 'POST'), [], 'gravou no site')
  } finally {
    await r.fechar()
    if (ateste) fs.rmSync(path.join(SALVOS, ateste), { force: true })
  }
}

test('T712 – Nota de material que já tem Instrumento de Cobrança no contrato do tipo Empenho: o cadastro não abre e o PDF vai para o Anexo', { skip: SEM }, async () => {
  await comMaterial({ [LISTA_IC]: listaComANota, [LISTA_IC + '/2532566/show']: () => limpar(lerSalvo(VISUALIZAR_1238)) }, async ({ r, sei }) => {
    const { janela, janelas } = await esperarJanela(sei, /Nota 3626: Instrumento de Cobrança nº \S+.* já estava cadastrado no Contratos\.gov\.br/, 90000)
    assert.ok(janela, comConsola(r, { janelas, abas: urls(r) }))
    assert.ok(!abriuCadastro(r), 'abriu o cadastro de uma nota que já tem Instrumento de Cobrança')
    assert.ok(!janelas.some(j => j.botoes.includes('Abrir Contratos.gov.br')), 'o aviso antigo continuou na janela')
    assert.ok(janela.pdfs.length, 'sem o link do PDF: ' + JSON.stringify(janela))
  })
})

test('T712 – Sem Instrumento de Cobrança no contrato do tipo Empenho: a mesma aba procura a nota e depois vira o cadastro', { skip: SEM }, async () => {
  await comMaterial({ [LISTA_IC]: () => listaFalsa('') }, async ({ r, aba, sei }) => {
    await esperar(sei, async () => /\/create/.test(aba.url()), 400)
    assert.match(aba.url(), /\/create/, comConsola(r, urls(r)))
    assert.ok(r.consola.some(l => /nota 3626 sem Instrumento de Cobrança/.test(l)), comConsola(r, 'não procurou antes de abrir'))
    assert.equal(urls(r).filter(url => /contratos\./.test(url)).length, 1, 'abriu outra aba do Contratos.gov.br')
    const q = await esperarFim(aba, 300)
    assert.match(q && q.texto, /Cadastro preenchido \(não salvo\)/, comConsola(r, q))
  })
})

test('T712 – Procura pulada pela pessoa: a extensão não abre o cadastro sozinha, avisa e deixa a pessoa decidir', { skip: SEM }, async () => {
  // Lista que nunca termina de carregar: a tabela do site fica "processando".
  const parada = () => '<!DOCTYPE html><html><body><div id="crudTable_processing" style="display:block">Processando</div><table id="crudTable"><tbody></tbody></table></body></html>'
  await comMaterial({ [LISTA_IC]: parada }, async ({ r, sei }) => {
    const { janela, janelas } = await esperarJanela(sei, /Pular o Contratos\.gov\.br/, 90000)
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanela(sei, 'Pular o Contratos.gov.br')
    const aviso = await esperarJanela(sei, /Nota 3626: não consegui conferir se já tem Instrumento de Cobrança/, 30000)
    assert.ok(aviso.janela, comConsola(r, aviso.janelas))
    assert.ok(aviso.janela.botoes.includes('Cadastrar no Contratos.gov.br'), JSON.stringify(aviso.janela.botoes))
    assert.ok(!abriuCadastro(r), 'abriu o cadastro sem conferir')
  })
})
