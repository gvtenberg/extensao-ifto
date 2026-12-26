// v0.66.5 (spec consultas-em-paralelo, etapa 2): "Pular" em cada linha que está rodando.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')

const PULOU = 'Você pulou esta consulta.'
const SEM_CPF = 'Não consultado: o CPF vem do SICAF.'
const NIVEL1 = 'SICAF - Nível I.pdf'
const CPF = '111.444.777-35'

// Consulta começada; o TCU e o CNJ ficam presos até o teste soltar.
async function comecada (ids) {
  const m = carregar()
  Object.assign(m.contexto, { cnpj: CNPJ, aba: ABA, ids, soltarTcu: [], pedidosAoCnj: [] })
  m.rodar('consultarCnpjs = () => new Promise(resolver => soltarTcu.push(resolver))')
  m.rodar('buscarCnj = (documento, sinal) => new Promise(resolver => { pedidosAoCnj.push(documento); sinal.addEventListener("abort", () => resolver({ erro: "abortado", foraDoAr: true })) })')
  m.linha = id => JSON.parse(JSON.stringify(m.rodar('estadoDaHabilitacao(trabalho.numero)').linhas.find(linha => linha.id === id)))
  m.situacoes = () => Object.fromEntries(m.contexto.ids.map(id => [id, m.linha(id).estado]))
  m.pular = async id => { m.contexto.id = id; const r = m.rodar('pularHabilitacao(id, trabalho.numero)'); await esperar(); return r.ok }
  m.abaDoSicaf = () => ({ id: m.memoria.sicafTarefa.idAbaSicaf })
  m.receber = async recado => { Object.assign(m.contexto, { recado: { cnpj: CNPJ, ...recado }, abaSicaf: m.abaDoSicaf() }); await m.rodar('receberPdf(recado, abaSicaf)'); await esperar() }
  m.nivel1 = async recado => { Object.assign(m.contexto, { recado, abaSicaf: m.abaDoSicaf() }); await m.rodar('nivel1Resultado(recado, abaSicaf)'); await esperar() }
  m.pagina = async resultado => { m.contexto.resultado = { resultado }; m.rodar('habilitacaoPaginaPronta(resultado, { id: trabalho.passo.idAba })'); await esperar() }
  m.nomes = () => [...m.rodar('trabalho.arquivos.keys()')]
  m.numero = (await m.rodar('iniciarHabilitacao({ cnpj, ids }, aba)')).numero
  await esperar()
  return m
}

test('pular o TCU, a CGU e a Receita: só a linha pulada fica "Não feito" e as outras seguem', async () => {
  const m = await comecada(['tcu', 'cgu-cnpj', 'receita', 'simples'])
  assert.deepEqual(m.situacoes(), { tcu: 'andando', 'cgu-cnpj': 'andando', receita: 'espera', simples: 'andando' })
  assert.equal(m.linha('tcu').podePular, true)
  assert.equal(m.linha('receita').podePular, false)
  assert.equal(await m.pular('tcu'), true)
  assert.deepEqual([m.linha('tcu').motivo, m.linha('cgu-cnpj').estado], [PULOU, 'andando'])
  assert.equal(await m.pular('cgu-cnpj'), true)
  assert.deepEqual([m.linha('cgu-cnpj').motivo, m.linha('receita').estado], [PULOU, 'andando'])
  assert.equal(await m.pular('receita'), true)
  assert.equal(m.linha('simples').estado, 'andando')
  assert.equal(await m.pular('simples'), true)
  assert.equal(m.linha('simples').motivo, PULOU)
  assert.equal(m.memoria.sicafTarefa, undefined)
  assert.equal(m.rodar('trabalho.fim'), true)
  assert.equal(m.feito.fechadas.length, 3, 'CGU, Receita e Simples')
})

test('clique atrasado ou de outra consulta não pula nada', async () => {
  const m = await comecada(['cgu-cnpj', 'receita'])
  await m.pular('cgu-cnpj')
  assert.equal(await m.pular('cgu-cnpj'), false, 'a linha já acabou')
  assert.equal(m.rodar("pularHabilitacao('receita', 'outra')").ok, false)
  assert.equal(m.linha('receita').estado, 'andando')
})

test('pular uma linha do SICAF pula o SICAF inteiro; as do CPF dizem de onde ele vem', async () => {
  const m = await comecada(['sicaf-situacao', 'sicaf-ativas', 'cgu-cpf', 'cnj-cpf'])
  assert.equal(m.linha('cgu-cpf').estado, 'espera')
  await m.pular('sicaf-ativas')
  assert.deepEqual(['sicaf-situacao', 'sicaf-ativas', 'cgu-cpf', 'cnj-cpf'].map(id => m.linha(id).motivo), [PULOU, PULOU, SEM_CPF, SEM_CPF])
  assert.equal(m.memoria.sicafTarefa, undefined)
  assert.equal(m.rodar('trabalho.fim'), true)
})

test('só linhas do CPF marcadas: elas rodam desde o começo e pulam o SICAF', async () => {
  const m = await comecada(['cgu-cpf', 'cnj-cpf'])
  assert.deepEqual(m.situacoes(), { 'cgu-cpf': 'andando', 'cnj-cpf': 'andando' })
  await m.pular('cnj-cpf')
  assert.deepEqual([m.linha('cgu-cpf').motivo, m.linha('cnj-cpf').motivo], [SEM_CPF, PULOU])
})

test('no Nível I, com linhas do SICAF: os relatórios já ficam prontos e a linha do CPF pula o SICAF', async () => {
  const m = await comecada(['sicaf-situacao', 'sicaf-ativas', 'cgu-cpf', 'cnj-cpf'])
  await m.receber({ arquivo: 'JVBERg==', nome: 'EMPRESA', relatorios: { 'sicaf-ativas': { erro: 'falhou' } } })
  assert.deepEqual(m.situacoes(), { 'sicaf-situacao': 'salvo', 'sicaf-ativas': 'erro', 'cgu-cpf': 'andando', 'cnj-cpf': 'andando' })
  await m.pular('cgu-cpf')
  assert.deepEqual(['sicaf-situacao', 'sicaf-ativas', 'cgu-cpf', 'cnj-cpf'].map(id => m.linha(id).motivo), ['', 'falhou', PULOU, SEM_CPF])
  assert.deepEqual(m.nomes(), ['SICAF - Situação do Fornecedor.pdf'])
})

test('relatório que chega no meio do "Pular" não traz a busca de volta', async () => {
  const m = await comecada(['sicaf-situacao', 'simples'])
  Object.assign(m.contexto, { recado: { cnpj: CNPJ, arquivo: 'JVBERg==' }, abaSicaf: m.abaDoSicaf() })
  const antiga = JSON.parse(JSON.stringify(m.memoria.sicafTarefa))
  await m.pular('sicaf-situacao')
  m.contexto.antiga = antiga
  assert.equal(await m.rodar('gravarTarefa(antiga)'), false)
  await m.rodar('terminar(antiga)')
  assert.equal(m.linha('simples').estado, 'andando')
  assert.notEqual(m.memoria.sicafTarefa.chave, antiga.chave, 'a tarefa guardada é a do Simples')
})

test('janela fechada, e SICAF pulado, enquanto a aba abre: a aba fecha e nada fica guardado', async () => {
  for (const parar of ['cancelarHabilitacao()', "pularHabilitacao('sicaf-situacao', trabalho.numero)"]) {
    const m = carregar()
    Object.assign(m.contexto, { cnpj: CNPJ, aba: ABA })
    let abrir
    m.contexto.browser.tabs.create = () => new Promise(resolver => { abrir = () => resolver({ id: 101 }) })
    await m.rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao'] }, aba)")
    await esperar()
    await m.rodar(parar)
    await esperar()
    abrir()
    await esperar()
    assert.equal(m.memoria.sicafTarefa, undefined, parar)
    assert.deepEqual(m.feito.fechadas, [101], parar)
  }
})

test('o prazo de uma busca antiga não encerra a nova', async () => {
  const m = carregar()
  const prazos = []
  Object.assign(m.contexto, { cnpj: CNPJ, aba: ABA, setTimeout: funcao => { prazos.push(funcao); return prazos.length } })
  await m.rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao'] }, aba)")
  await esperar()
  await m.rodar('marcarPesquisa(cnpj)')
  await m.rodar("pularHabilitacao('sicaf-situacao', trabalho.numero)")
  await esperar()
  m.rodar("repetirHabilitacao(['sicaf-situacao'], trabalho.numero)")
  await esperar()
  await prazos[0]()
  await esperar()
  assert.equal(m.rodar('trabalho.linhas[0].estado'), 'andando')
  assert.ok(m.memoria.sicafTarefa)
})

test('pular o CNJ: os arquivos que vieram ficam e o site não é dado como fora do ar', async () => {
  const m = await comecada(['cgu-cpf', 'cnj-cpf'])
  await m.receber({ arquivo: 'JVBERg==' })
  await m.nivel1({ cpfs: [CPF, '529.982.247-25'], arquivo: 'JVBERg==' })
  assert.equal(m.linha('cnj-cpf').estado, 'andando')
  await m.pular('cnj-cpf')
  assert.equal(m.linha('cnj-cpf').motivo, PULOU)
  assert.equal(m.contexto.pedidosAoCnj.length, 1, 'os outros CPFs também são pulados')
  assert.equal(m.rodar('trabalho.cnjForaDoAr'), '')
})

test('pular o TCU enquanto ele pede a certidão ao CNJ: fica pronto, com o aviso do TCU', async () => {
  const m = await comecada(['tcu'])
  m.contexto.soltarTcu[0]({ resultados: { [CNPJ]: { arquivo: 'JVBERg==', avisos: [{ cnj: true, texto: 'CNJ indisponível' }] } } })
  await esperar()
  assert.equal(m.contexto.pedidosAoCnj.length, 1)
  await m.pular('tcu')
  assert.equal(m.linha('tcu').estado, 'salvo')
  assert.equal(m.rodar('trabalho.avisos[0].texto'), 'CNJ indisponível')
})

test('CGU e Portal: pular o Portal deixa a CGU seguir; pular a CGU para os dois', async () => {
  const linkDoPortal = 'https://portaltransparencia.gov.br/sancoes/consulta?cpfCnpj=' + CNPJ
  for (const [clique, cgu] of [['portal-' + CNPJ, 'salvo'], ['cgu-cnpj', 'erro']]) {
    const m = await comecada(['cgu-cnpj'])
    await m.pagina({ arquivo: 'JVBERg==', links: [linkDoPortal] })
    assert.equal(m.linha('portal-' + CNPJ).podePular, true)
    await m.pular(clique)
    assert.equal(m.linha('portal-' + CNPJ).motivo, PULOU)
    assert.equal(m.linha('cgu-cnpj').estado, cgu)
    assert.equal(m.rodar('trabalho.fim'), true)
  }
})

test('CGU por CPF pulada: "Tentar novamente" refaz só ela e o PDF do Nível I fica', async () => {
  const m = await comecada(['receita', 'cgu-cpf'])
  await m.receber({ arquivo: 'JVBERg==' })
  await m.nivel1({ cpfs: [CPF], arquivo: 'JVBERg==' })
  assert.equal(m.linha('cgu-cpf').estado, 'andando', 'a CGU vem antes da Receita na fila de hoje')
  await m.pular('cgu-cpf')
  await m.pagina({ secoes: [{ titulo: 'NOME EMPRESARIAL', linhas: ['EMPRESA'] }] })
  assert.equal(m.rodar('trabalho.fim'), true)
  m.rodar("repetirHabilitacao(['cgu-cpf'], trabalho.numero)")
  await esperar()
  assert.deepEqual([m.linha('receita').estado, m.linha('cgu-cpf').estado], ['salvo', 'andando'])
  assert.equal(m.memoria.sicafTarefa, undefined, 'os CPFs já foram lidos')
  await m.pagina({ arquivo: 'JVBERg==' })
  assert.ok(m.nomes().includes(NIVEL1), m.nomes().join())
  assert.equal(m.linha('cgu-cpf').estado, 'salvo')
})
