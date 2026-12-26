const { test } = require('node:test')
const assert = require('node:assert/strict')

// v0.66.5 (spec consultas-em-paralelo): as três linhas de trabalho de "Consultar habilitação".
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')

// TCU de mentira no lugar do site: cada pedido fica preso até o teste soltar.
function mundoComTcu () {
  const mundo = carregar()
  Object.assign(mundo.contexto, { cnpj: CNPJ, aba: ABA, soltar: [] })
  mundo.rodar("consultarCnpjs = () => new Promise(resolver => soltar.push(() => resolver({ resultados: { [cnpj]: { razaoSocial: 'EMPRESA', avisos: [{ texto: 'aviso do TCU' }], arquivo: 'JVBERg==' } } })))")
  return { ...mundo, linha: id => mundo.rodar('trabalho.linhas').find(l => l.id === id) }
}

test('o TCU termina enquanto o SICAF espera o login', async () => {
  const r = mundoComTcu()
  await r.rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao', 'tcu'] }, aba)")
  await esperar()
  r.contexto.soltar.shift()()
  await esperar()
  assert.equal(r.linha('tcu').estado, 'salvo')
  assert.equal(r.linha('sicaf-situacao').estado, 'andando')
  assert.equal(r.rodar('trabalho.fim'), false)
  await r.rodar('cancelarHabilitacao()')
})

test('uma parte da fila quebra: só as linhas dela ficam com erro e o fim vem depois das outras', async () => {
  const r = mundoComTcu()
  r.rodar("passoSicaf = async () => { throw new Error('quebrou') }")
  r.rodar("passoReceita = async t => marcarLinha(t, 'receita', 'salvo')")
  await r.rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao', 'tcu', 'receita'] }, aba)")
  await esperar()
  assert.equal(r.linha('sicaf-situacao').estado, 'erro')
  assert.equal(r.linha('receita').estado, 'salvo')
  assert.equal(r.rodar('trabalho.fim'), false, 'o TCU ainda não acabou')
  r.contexto.soltar.shift()()
  await esperar()
  assert.equal(r.linha('tcu').estado, 'salvo')
  assert.equal(r.rodar('trabalho.fim'), true)
})

test('arquivos e avisos saem na ordem da lista, seja qual for a ordem de chegada', async () => {
  const r = carregar()
  r.contexto.cnpj = CNPJ; r.contexto.aba = ABA
  r.rodar("trabalho = novoTrabalho({ cnpj, ids: ['sicaf-situacao', 'tcu', 'cgu-cnpj', 'receita'] }, aba)")
  r.rodar("trabalho.linhas.push({ id: 'portal-1', origem: 'cgu-cnpj', arquivos: [] })")
  for (const [linha, nome] of [['receita', 'r.pdf'], ['portal-1', 'p.pdf'], ['tcu', 't.pdf'], ['cgu-cnpj', 'c.pdf'], ['sicaf-situacao', 's.pdf']]) {
    r.rodar(`guardarArquivo(trabalho, '${linha}', '${nome}', 'JVBERg=='); trabalho.avisos.push({ idDaLinha: '${linha}', texto: '${nome}' })`)
  }
  const esperado = ['s.pdf', 't.pdf', 'c.pdf', 'p.pdf', 'r.pdf']
  const estado = r.rodar('estadoDaHabilitacao(trabalho.numero)')
  assert.deepEqual([...estado.arquivos].map(a => a.nome), esperado)
  assert.deepEqual([...estado.avisos].map(a => a.texto), esperado)
  r.rodar('trabalho.fim = true')
  await r.rodar('salvarHabilitacao()')
  assert.deepEqual(r.feito.downloads.map(d => d.filename.split('/').pop()), esperado)
})

test('fechar a janela para tudo: a consulta do TCU e a busca do SICAF', async () => {
  const r = mundoComTcu()
  await r.rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao', 'tcu'] }, aba)")
  await esperar()
  await r.rodar('cancelarHabilitacao()')
  await esperar()
  assert.equal(r.rodar('trabalho'), null)
  assert.equal(r.memoria.sicafTarefa, undefined)
  r.contexto.soltar.shift()()
  await esperar()
})

test('duas consultas do TCU não se misturam; a cancelada na fila nunca abre aba', async () => {
  const r = carregar()
  Object.assign(r.contexto, { cnpj: CNPJ, chamadas: [], soltar: [], comecou: [] })
  r.rodar('consultarCnpjs = consulta => new Promise(resolver => { chamadas.push(consulta); soltar.push(resolver) })')
  const primeira = r.rodar("buscarTcu([cnpj], 'a', () => comecou.push('a'))")
  const segunda = r.rodar("buscarTcu([cnpj], 'b', () => comecou.push('b'))")
  const terceira = r.rodar("buscarTcu([cnpj], 'c', () => comecou.push('c'))")
  await esperar()
  assert.deepEqual([...r.contexto.comecou], ['a'])
  r.rodar("cancelarTcu('b')")
  r.contexto.soltar[0]({ resultados: {} })
  await primeira
  assert.deepEqual({ ...(await segunda).resultados }, {})
  await esperar()
  assert.deepEqual([...r.contexto.comecou], ['a', 'c'])
  assert.equal(r.contexto.chamadas.length, 2)
  assert.equal(r.contexto.chamadas[1].cancelada, false, 'cancelar "b" não mexeu na "c"')
  r.contexto.soltar[1]({ resultados: {} })
  await terceira
})

test('arquivos repetidos que chegam fora de ordem: a pergunta e "Incluir no processo" seguem a lista', async () => {
  const r = carregar()
  r.contexto.cnpj = CNPJ; r.contexto.aba = ABA
  r.rodar("trabalho = novoTrabalho({ cnpj, ids: ['sicaf-situacao', 'tcu', 'receita'] }, aba); trabalho.nomes.receita = 'EMPRESA'")
  for (const [linha, nome] of [['receita', 'r.pdf'], ['tcu', 't.pdf'], ['sicaf-situacao', 's.pdf']]) {
    r.rodar(`guardarArquivo(trabalho, '${linha}', '${nome}', 'JVBERg==')`)
    r.disco.por('Habilitação/10.742.006 EMPRESA/' + nome)
  }
  r.rodar('trabalho.fim = true')
  assert.deepEqual([...(await r.rodar('salvarHabilitacao()')).conflitos], ['s.pdf', 't.pdf', 'r.pdf'])
  const pedidos = r.rodar("arquivosDaHabilitacao(['r.pdf', 's.pdf', 't.pdf'], trabalho.numero)").arquivos
  assert.deepEqual([...pedidos].map(arquivo => arquivo.nome), ['s.pdf', 't.pdf', 'r.pdf'])
})

test('SICAF ocupado por outra busca: as linhas dele falham e o TCU segue', async () => {
  const r = mundoComTcu()
  await r.rodar('iniciarBusca([cnpj], aba, [], null, { habilitacao: { relatorios: [], resultados: {} } })')
  await r.rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao', 'tcu', 'cgu-cpf'] }, aba)")
  await esperar()
  r.contexto.soltar.shift()()
  await esperar()
  assert.equal(r.linha('tcu').estado, 'salvo')
  for (const id of ['sicaf-situacao', 'cgu-cpf']) assert.match(r.linha(id).motivo, /outra busca no SICAF/)
  assert.equal(r.rodar('trabalho.fim'), true)
  assert.ok(r.memoria.sicafTarefa, 'a outra busca continua')
})

test('aba do SICAF fechada pela pessoa: só as linhas dele falham', async () => {
  const r = mundoComTcu()
  await r.rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao', 'tcu'] }, aba)")
  await esperar()
  await r.eventos.onRemoved.disparar(r.memoria.sicafTarefa.idAbaSicaf)
  await esperar()
  assert.match(r.linha('sicaf-situacao').motivo, /fechada antes do fim/)
  assert.equal(r.rodar('trabalho.fim'), false)
  r.contexto.soltar.shift()()
  await esperar()
  assert.equal(r.linha('tcu').estado, 'salvo')
  assert.equal(r.rodar('trabalho.fim'), true)
})
