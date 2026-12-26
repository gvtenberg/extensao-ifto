// Spec salvar-habilitacao: "Consultar habilitação" olha o disco, e não o histórico, para saber o que já está na pasta.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')
const habilitacao = require('../comum/habilitacao.js')

const PASTA = 'Habilitação/10.742.006 EMPRESA/'
const TCU = 'TCU - CNPJ.pdf'
const RECEITA = 'Receita - Comprovante de Inscrição.pdf'
const CGU = 'CGU - CPF 111.444.777-35.pdf'
const NIVEL1 = 'SICAF - Nível I.pdf'

// Consulta terminada, com os arquivos na memória ([linha, nome]); antigos = o que já está na pasta.
function terminada ({ arquivos = [['tcu', TCU], ['receita', RECEITA]], antigos = [], opcoes } = {}) {
  const mundo = carregar(opcoes)
  Object.assign(mundo.contexto, { cnpj: CNPJ, aba: ABA, ids: [...new Set(arquivos.map(([id]) => id))] })
  mundo.rodar("trabalho = novoTrabalho({ cnpj, ids }, aba); trabalho.nomes.receita = 'Empresa'; trabalho.fim = true")
  mundo.guardar = (id, nome) => { Object.assign(mundo.contexto, { id, nome }); mundo.rodar("guardarArquivo(trabalho, id, nome, 'JVBERg=='); marcarLinha(trabalho, id, 'salvo')") }
  for (const [id, nome] of arquivos) mundo.guardar(id, nome)
  for (const nome of antigos) mundo.disco.por(PASTA + nome)
  mundo.salvar = acao => { mundo.contexto.acao = acao; return mundo.rodar('salvarHabilitacao(acao, trabalho.numero)').then(resposta => JSON.parse(JSON.stringify(resposta))) }
  mundo.estado = () => JSON.parse(JSON.stringify(mundo.rodar('estadoDaHabilitacao(trabalho.numero)')))
  return mundo
}
// O prazo de gravar (relógio de mentira) passa na hora.
const semEspera = mundo => { mundo.contexto.setTimeout = funcao => { setImmediate(funcao); return 0 } }

for (const [navegador, opcoes] of [['Firefox', {}], ['Chrome', { espaco: ' ' }]]) {
  test(`histórico apagado e arquivo na pasta: pergunta e não deixa cópia (${navegador})`, async () => {
    const m = terminada({ antigos: [TCU], opcoes })
    const r = await m.salvar()
    assert.deepEqual(r.conflitos, [TCU])
    assert.deepEqual(m.disco.nomes(), [RECEITA, TCU].sort(), 'o que não se repete já está salvo, sem "(1)"')
    assert.equal(m.disco.arquivos.get('/casa/Downloads/' + PASTA + TCU), 'antigo')
    assert.equal(m.disco.itens.length, 1, 'só o item da cópia sai do histórico')
  })
}

test('arquivo apagado que o histórico ainda mostra: salva sem perguntar', async () => {
  const m = terminada({ arquivos: [['tcu', TCU]] })
  m.disco.itens.push({ id: 900, filename: '/casa/Downloads/' + PASTA + TCU, state: 'complete', exists: true })
  const r = await m.salvar()
  assert.equal(r.conflitos, undefined)
  assert.equal(r.salvos, 1)
  assert.deepEqual(m.disco.nomes(), [TCU])
})

test('"Manter os dois" e "Substituir" valem para os repetidos', async () => {
  const dois = terminada({ antigos: [TCU] })
  await dois.salvar()
  const r = await dois.salvar('manter')
  assert.deepEqual([r.conflitos, r.salvos, r.falhas], [undefined, 2, []])
  assert.deepEqual(dois.disco.nomes(), [RECEITA, 'TCU - CNPJ(1).pdf', TCU].sort())
  const troca = terminada({ antigos: [TCU] })
  await troca.salvar()
  await troca.salvar('substituir')
  assert.deepEqual(troca.disco.nomes(), [RECEITA, TCU].sort())
  assert.notEqual(troca.disco.arquivos.get('/casa/Downloads/' + PASTA + TCU), 'antigo')
})

test('"Substituir" não toca no arquivo que falhou e não foi mostrado; a falha continua na resposta', async () => {
  const m = terminada({ antigos: [TCU, RECEITA] })
  m.disco.falhar = nome => nome.endsWith(RECEITA) ? 'erro' : ''
  assert.deepEqual((await m.salvar()).conflitos, [TCU])
  m.disco.falhar = () => ''
  const r = await m.salvar('substituir')
  assert.equal(m.disco.arquivos.get('/casa/Downloads/' + PASTA + RECEITA), 'antigo')
  assert.deepEqual([r.salvos, r.falhas], [1, [RECEITA]])
  assert.deepEqual(m.feito.downloads.filter(d => d.conflictAction === 'overwrite').map(d => d.filename), [PASTA + TCU])
})

test('"Cancelar": o antigo fica, o novo é marcado e não é perguntado novamente até a consulta ser refeita', async () => {
  const m = terminada({ antigos: [TCU] })
  await m.salvar()
  const r = await m.salvar('cancelar')
  assert.deepEqual([r.conflitos, r.salvos], [undefined, 1])
  assert.deepEqual(m.estado().arquivos.map(a => [a.nome, a.salvo, a.deixado]), [[TCU, false, true], [RECEITA, true, false]])
  const antes = m.feito.downloads.length
  assert.equal((await m.salvar()).conflitos, undefined)
  assert.equal(m.feito.downloads.length, antes)
  m.guardar('tcu', TCU)
  assert.deepEqual((await m.salvar()).conflitos, [TCU])
})

test('linha com um PDF salvo e outro deixado de fora (D10)', async () => {
  const m = terminada({ arquivos: [['cgu-cpf', NIVEL1], ['cgu-cpf', CGU]], antigos: [NIVEL1] })
  await m.salvar()
  await m.salvar('cancelar')
  const { linhas, arquivos } = m.estado()
  assert.equal(habilitacao.situacaoDaLinha(linhas[0], arquivos), 'Não salvo')
  m.rodar("marcarLinha(trabalho, 'cgu-cpf', 'erro', 'motivo')")
  assert.equal(habilitacao.situacaoDaLinha(m.estado().linhas[0], arquivos), 'Não feito')
})

test('situação da linha: esperando, pronta e salva', () => {
  const linha = { estado: 'salvo', arquivos: ['a', 'b'] }
  assert.equal(habilitacao.situacaoDaLinha({ estado: 'espera', arquivos: [] }, []), 'Esperando')
  assert.equal(habilitacao.situacaoDaLinha(linha, [{ nome: 'a', salvo: true }, { nome: 'b', salvo: false }]), 'Pronto')
  assert.equal(habilitacao.situacaoDaLinha(linha, [{ nome: 'a', salvo: true }, { nome: 'b', salvo: true }]), 'Salvo')
})

test('fechar com a pergunta aberta não deixa cópia', async () => {
  const m = terminada({ antigos: [TCU] })
  await m.salvar()
  await m.rodar('cancelarHabilitacao(trabalho.numero)')
  assert.deepEqual(m.disco.nomes(), [RECEITA, TCU].sort())
})

test('fechar durante a primeira gravação: a cópia sai e os outros não são salvos', async () => {
  const m = terminada({ antigos: [TCU] })
  m.disco.aoGravar = () => m.rodar('cancelarHabilitacao(trabalho.numero)')
  const r = await m.salvar()
  assert.match(r.erro, /substituída/)
  assert.deepEqual(m.disco.nomes(), [TCU])
})

test('fechar durante "Manter os dois": a cópia pedida fica e a próxima não é salva', async () => {
  const m = terminada({ antigos: [TCU, RECEITA] })
  await m.salvar()
  m.disco.aoGravar = () => m.rodar('cancelarHabilitacao(trabalho.numero)')
  await m.salvar('manter')
  assert.deepEqual(m.disco.nomes(), [RECEITA, 'TCU - CNPJ(1).pdf', TCU].sort())
})

test('outra consulta começada durante a gravação: a janela antiga recebe o aviso', async () => {
  const m = terminada()
  m.disco.aoGravar = () => { m.disco.aoGravar = () => {}; return m.rodar("iniciarHabilitacao({ cnpj, ids: ['receita'] }, aba)") }
  const r = await m.salvar()
  await esperar()
  assert.match(r.erro, /substituída por outra/)
  assert.deepEqual(m.disco.nomes(), [TCU])
})

test('gravação que falha ou não termina: cancelada, fora do histórico e contada como falha; a nova tentativa a tira', async () => {
  for (const tipo of ['erro', 'parado']) {
    const m = terminada({ arquivos: [['tcu', TCU]] })
    semEspera(m)
    m.disco.falhar = () => tipo
    assert.deepEqual((await m.salvar()).falhas, [TCU], tipo)
    assert.deepEqual([m.disco.cancelados.length, m.disco.itens.length, m.disco.nomes()], [1, 0, []], tipo)
    m.disco.falhar = () => ''
    const r = await m.salvar()
    assert.deepEqual([r.salvos, r.falhas], [1, []], tipo)
  }
})

test('gravação que termina logo antes do cancelamento: vale o nome que ficou', async () => {
  for (const antigos of [[], [TCU]]) {
    const m = terminada({ arquivos: [['tcu', TCU]], antigos })
    semEspera(m)
    m.disco.falhar = () => 'parado'
    const { search } = m.contexto.browser.downloads
    let vezes = 0
    m.contexto.browser.downloads.search = async filtro => {
      if (++vezes === 601) { const item = m.disco.itens[0]; item.state = 'complete'; m.disco.arquivos.set(item.filename, item.id) }
      return search(filtro)
    }
    const r = await m.salvar()
    assert.deepEqual([r.falhas, m.disco.cancelados, m.disco.nomes()], [[], [], [TCU]])
    assert.deepEqual(r.conflitos, antigos.length ? [TCU] : undefined)
  }
})

test('item que sumiu do histórico: conta como salvo', async () => {
  const m = terminada({ arquivos: [['tcu', TCU]] })
  m.disco.aoGravar = () => { m.disco.itens = [] }
  assert.equal((await m.salvar()).salvos, 1)
})

test('cópia que o navegador não apaga é avisada na pergunta e no fim, sem CPF no console', async () => {
  const m = terminada({ arquivos: [['cgu-cpf', CGU]], antigos: [CGU] })
  m.disco.naoApagar = true
  const copia = 'CGU - CPF 111.444.777-35(1).pdf'
  const r = await m.salvar()
  assert.deepEqual([r.conflitos, r.copias], [[CGU], [copia]])
  assert.deepEqual((await m.salvar('cancelar')).copias, [copia])
  assert.ok(m.feito.linhas.some(linha => linha.includes('arquivo em uso')))
  assert.ok(!m.feito.linhas.some(linha => linha.includes('111.444.777-35')))
})

test('a pasta do primeiro arquivo vale até o fim, mesmo com outro nome da empresa', async () => {
  const m = terminada({ arquivos: [['tcu', TCU]] })
  await m.salvar()
  m.rodar("trabalho.nomes.sicaf = 'Empresa ME'")
  m.guardar('receita', RECEITA)
  await m.salvar()
  assert.deepEqual(m.feito.downloads.map(d => d.filename), [PASTA + TCU, PASTA + RECEITA])
})

test('nome mudado pelo navegador: só o mesmo nome com um número', () => {
  const { nomeMudado } = habilitacao
  assert.equal(nomeMudado('p/TCU - CNPJ.pdf', '/x/TCU - CNPJ(1).pdf'), 'TCU - CNPJ(1).pdf')
  assert.equal(nomeMudado('p/TCU - CNPJ.pdf', 'C:\\x\\TCU - CNPJ (12).pdf'), 'TCU - CNPJ (12).pdf')
  assert.equal(nomeMudado('p/TCU - CNPJ.pdf', '/outra (1)/TCU - CNPJ.pdf'), '')
  assert.equal(nomeMudado('p/Nota (2).pdf', '/x/Nota (2).pdf'), '')
  assert.equal(nomeMudado('p/Nota (2).pdf', '/x/Nota (2)(1).pdf'), 'Nota (2)(1).pdf')
  assert.equal(nomeMudado('p/TCU - CNPJ.pdf', ''), '')
})

test('"Baixar vários documentos" continua igual: não cancela nem mexe no histórico', async () => {
  const m = carregar()
  m.disco.falhar = () => 'erro'
  const r = await m.rodar("gravarEmDownloads('JVBERg==', '1/a.pdf', { esperar: true })")
  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'FILE_FAILED')
  assert.deepEqual([m.disco.cancelados, m.disco.itens.length], [[], 1])
})
