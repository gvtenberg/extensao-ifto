// v0.66.5 (spec consultas-em-paralelo, R3): que aba fica na tela durante "Consultar habilitação".
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')

const SEI = ABA.id
async function comecada (ids) {
  const m = carregar()
  m.prazos = []
  Object.assign(m.contexto, { cnpj: CNPJ, aba: ABA, ids, setTimeout: (funcao, ms) => { m.prazos.push({ funcao, ms }); return m.prazos.length } })
  m.contexto.browser.tabs.remove = async id => { m.feito.fechadas.push(id) }
  m.rodar('buscarTcu = () => new Promise(() => {})')
  m.linha = id => m.rodar('trabalho.linhas').find(linha => linha.id === id)
  m.aba = site => m.feito.abas.filter(aba => aba.url.includes(site)).pop()
  m.espera = async (site, pessoa) => { Object.assign(m.contexto, { recado: { pessoa }, deQuem: { id: m.aba(site).id } }); m.rodar('habilitacaoEspera(recado, deQuem)'); await esperar() }
  m.pagina = async resultado => { m.contexto.recado = { resultado }; m.rodar('habilitacaoPaginaPronta(recado, { id: trabalho.passo.idAba })'); await esperar() }
  m.vinteSegundos = async () => { for (const prazo of m.prazos.filter(prazo => prazo.ms === 20000)) await prazo.funcao(); await esperar() }
  m.naVez = () => m.rodar('estadoDaHabilitacao(trabalho.numero)').naVez
  await m.rodar('iniciarHabilitacao({ cnpj, ids }, aba)')
  await esperar()
  return m
}

test('CGU, Receita e Simples abrem atrás; cada um só aparece quando precisa da pessoa', async () => {
  for (const [id, site] of [['cgu-cnpj', 'cgu'], ['receita', 'receita'], ['simples', 'receita']]) {
    const m = await comecada([id])
    assert.equal(m.aba(site).active, false, id)
    assert.deepEqual([m.feito.naTela, m.naVez()], [SEI, ''], id)
    await m.espera(site, true)
    assert.deepEqual([m.feito.naTela, m.naVez()], [m.aba(site).id, id])
    await m.rodar(`pularHabilitacao('${id}', trabalho.numero)`)
    await esperar()
    assert.equal(m.feito.naTela, SEI, id + ': volta ao SEI')
  }
})

test('pedido feito e nada em 20 segundos: a aba aparece', async () => {
  const m = await comecada(['cgu-cnpj'])
  await m.espera('cgu', false)
  assert.equal(m.feito.naTela, SEI)
  await m.vinteSegundos()
  assert.equal(m.feito.naTela, m.aba('cgu').id)
})

test('dois sites pedem a pessoa: o segundo espera atrás e vem depois do primeiro', async () => {
  const m = await comecada(['cgu-cnpj', 'simples'])
  const cgu = m.aba('cgu').id
  const doSimples = m.memoria.sicafTarefa.idAbaSicaf
  await m.espera('cgu', true)
  m.contexto.idDoSimples = doSimples
  m.rodar('habilitacaoEspera({ pessoa: true }, { id: idDoSimples })')
  await esperar()
  assert.deepEqual([m.feito.naTela, m.linha('simples').estado], [cgu, 'espera'])
  await m.pagina({ arquivo: 'JVBERg==' })
  assert.deepEqual([m.feito.naTela, m.linha('simples').estado, m.naVez()], [doSimples, 'andando', 'simples'])
})

test('resultado que chega sem a pessoa, com ela em outra aba: a tela não muda', async () => {
  const m = await comecada(['cgu-cnpj'])
  m.feito.naTela = 77
  await m.pagina({ arquivo: 'JVBERg==' })
  assert.equal(m.feito.naTela, 77)
})

test('a pessoa saiu da aba que pediu: acabada, a tela continua onde está', async () => {
  const m = await comecada(['cgu-cnpj'])
  await m.espera('cgu', true)
  m.feito.naTela = 77
  await m.pagina({ arquivo: 'JVBERg==' })
  assert.equal(m.feito.naTela, 77)
})

test('aba fechada pela pessoa conta como a da tela', async () => {
  const m = await comecada(['cgu-cnpj'])
  await m.espera('cgu', true)
  m.feito.naTela = 77
  await m.eventos.onRemoved.disparar(m.aba('cgu').id)
  await esperar()
  assert.equal(m.feito.naTela, SEI)
  assert.match(m.linha('cgu-cnpj').motivo, /fechada antes do fim/)
})

test('o Portal da Transparência nunca vem para a frente', async () => {
  const m = await comecada(['cgu-cnpj'])
  await m.pagina({ arquivo: 'JVBERg==', links: ['https://portaltransparencia.gov.br/sancoes/consulta?cpfCnpj=' + CNPJ] })
  assert.equal(m.aba('portaltransparencia').active, false)
  await m.pagina({ vazio: 'Nenhum registro' })
  assert.equal(m.feito.naTela, SEI)
})

test('o SICAF abre na frente; no fim, volta ao SEI, e os sites com captcha abrem atrás', async () => {
  const m = await comecada(['sicaf-situacao', 'cgu-cnpj'])
  const sicaf = m.memoria.sicafTarefa.idAbaSicaf
  assert.equal(m.feito.naTela, sicaf)
  await m.rodar("pularHabilitacao('sicaf-situacao', trabalho.numero)")
  await esperar()
  assert.deepEqual([m.feito.naTela, m.aba('cgu').active], [SEI, false])
})

test('× no aviso de um site: tudo fecha e a tela volta ao SEI', async () => {
  const m = await comecada(['cgu-cnpj'])
  await m.espera('cgu', true)
  await m.rodar('cancelarHabilitacao()')
  await esperar()
  assert.equal(m.feito.naTela, SEI)
  assert.ok(m.feito.fechadas.includes(m.aba('cgu').id))
})

// ---------- Etapa 4: captchas logo depois do login ----------
const doSicaf = (m, codigo) => { m.contexto.abaSicaf = { id: m.memoria.sicafTarefa.idAbaSicaf }; return Promise.resolve(m.rodar(codigo)).then(esperar) }

test('a CGU abre na primeira pesquisa do SICAF; o fim do SICAF não muda a tela', async () => {
  const m = await comecada(['sicaf-situacao', 'cgu-cnpj'])
  assert.equal(m.aba('cgu'), undefined)
  await doSicaf(m, 'marcarPesquisa(cnpj)')
  assert.equal(m.feito.naTela, SEI, 'nenhum captcha ainda: volta ao SEI')
  await m.espera('cgu', true)
  await doSicaf(m, "receberPdf({ cnpj, arquivo: 'JVBERg==' }, abaSicaf)")
  assert.equal(m.linha('sicaf-situacao').estado, 'salvo')
  assert.equal(m.feito.naTela, m.aba('cgu').id)
})

test('CGU por CPF só com os CPFs, e o Simples só depois do SICAF', async () => {
  const m = await comecada(['cgu-cnpj', 'cgu-cpf', 'receita', 'simples'])
  await doSicaf(m, 'marcarPesquisa(cnpj)')
  await m.pagina({ arquivo: 'JVBERg==' })
  assert.equal(m.linha('receita').estado, 'andando')
  await m.pagina({ secoes: [{ titulo: 'NOME EMPRESARIAL', linhas: ['EMPRESA'] }] })
  assert.equal(m.rodar('trabalho.passo'), null, 'sem o CPF, a CGU não abre')
  assert.equal(m.linha('simples').estado, 'espera')
  await doSicaf(m, "receberPdf({ cnpj, arquivo: 'JVBERg==' }, abaSicaf)")
  await doSicaf(m, "nivel1Resultado({ cpfs: ['111.444.777-35'] }, abaSicaf)")
  assert.deepEqual(['cgu-cpf', 'simples'].map(id => m.linha(id).estado), ['andando', 'andando'])
})

test('pular o SICAF antes do login libera a CGU', async () => {
  const m = await comecada(['sicaf-situacao', 'cgu-cnpj'])
  await m.rodar("pularHabilitacao('sicaf-situacao', trabalho.numero)")
  await esperar()
  assert.equal(m.linha('cgu-cnpj').estado, 'andando')
})
