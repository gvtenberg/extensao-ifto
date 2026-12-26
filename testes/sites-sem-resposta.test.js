// v0.66.2: sites que não respondem não travam a extensão: a parte do fundo (TCU e site oficial da nota).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')

const OUTRO = '05929934000126'
const CHAVE = '43260919444651000107550010000098521356314140'

test('TCU: depois da primeira falha do site, as outras empresas não esperam', async () => {
  const { rodar, contexto } = carregar()
  contexto.consultados = []
  rodar("consultarNaAba = async (consulta, cnpj) => { consultados.push(cnpj); return { semResposta: true, motivo: 'teste' } }")
  const { resultados } = await rodar(`buscarTcu(['${CNPJ}', '${OUTRO}'])`)
  assert.deepEqual([...contexto.consultados], [CNPJ])
  assert.equal(resultados[CNPJ].erro, 'O site do TCU não respondeu.')
  assert.equal(resultados[OUTRO].erro, 'Não consultado: o site do TCU falhou na empresa anterior.')
})

test('TCU: resposta ruim de uma empresa só não impede as outras', async () => {
  const { rodar, contexto } = carregar()
  contexto.consultados = []
  rodar('consultarNaAba = async (consulta, cnpj) => { consultados.push(cnpj); return { status: 404, json: {} } }')
  await rodar(`buscarTcu(['${CNPJ}', '${OUTRO}'])`)
  assert.deepEqual([...contexto.consultados], [CNPJ, OUTRO])
})

test('TCU: "Pular" para a fila, sem erro para a empresa que estava na vez', async () => {
  const { rodar, contexto } = carregar()
  contexto.consultados = []
  rodar("consultarNaAba = async (consulta, cnpj) => { consultados.push(cnpj); cancelarTcu('a', true); return { semResposta: true, motivo: 'aba fechada' } }")
  const { resultados } = await rodar(`buscarTcu(['${CNPJ}', '${OUTRO}'], 'a')`)
  assert.deepEqual([...contexto.consultados], [CNPJ])
  assert.deepEqual(Object.keys(resultados), [])
})

test('site da nota: "Seguir sem conferir" vale da janela do SEI, não abre o meudanfe; outra aba não interfere', async () => {
  const { rodar, contexto, feito } = carregar()
  contexto.pedido = null
  rodar(`pedido = conferirNoPortalNaAba('${CHAVE}', ${JSON.stringify(ABA)}, 'aba')`)
  await esperar()
  assert.equal(feito.abas.length, 1)
  assert.deepEqual({ ...rodar("receberDoPortal({ tipo: 'portalPular' }, { id: 999 })") }, { fim: true })
  assert.deepEqual({ ...rodar(`receberDoPortal({ tipo: 'portalLido', portal: {} }, { id: ${ABA.id} })`) }, { fim: true }, 'só a aba do site entrega a nota')
  assert.deepEqual({ ...rodar(`receberDoPortal({ tipo: 'portalPular' }, { id: ${ABA.id} })`) }, { ok: true })
  const resposta = await contexto.pedido
  assert.equal(resposta.pulado, true)
  assert.equal(feito.abas.length, 1, 'abriu o meudanfe depois de a pessoa seguir')
  assert.deepEqual(feito.fechadas, [feito.abas[0].id])
})

test('meudanfe: PDF que não chega em 20 segundos fica vazio; o que chega continua indo junto', async () => {
  const { rodar, contexto, feito } = carregar()
  const limites = []
  contexto.AbortSignal = { timeout: ms => { limites.push(ms); const controle = new AbortController(); setTimeout(() => controle.abort(), 20); return controle.signal } }
  contexto.fetch = () => new Promise(() => {})
  assert.equal(await rodar("baixarPdfMeudanfe('codigo')"), '')
  assert.deepEqual(limites, [20000])
  assert.ok(feito.linhas.some(linha => /não baixei o PDF: O meudanfe não respondeu\./.test(linha)), feito.linhas.join(' | '))
  contexto.fetch = async () => new Response(JSON.stringify({ data: 'JVBERi0x' }))
  assert.equal(await rodar("baixarPdfMeudanfe('codigo')"), 'JVBERi0x')
})

// v0.66.2: nenhum limite de tempo fecha o site com a pessoa resolvendo o desafio ou digitando o login.
test('site da nota: com o desafio na tela o limite para; antes dele, vale', async () => {
  const { rodar, contexto, feito } = carregar()
  const relogios = new Map()
  contexto.setTimeout = (funcao, ms) => { relogios.set(relogios.size + 1, { funcao, ms }); return relogios.size }
  contexto.clearTimeout = id => relogios.delete(id)
  const doLimite = () => [...relogios.values()].filter(relogio => relogio.ms === 120000)
  rodar(`pedido = conferirNoPortalNaAba('${CHAVE}', ${JSON.stringify(ABA)}, 'aba')`)
  await esperar()
  assert.equal(doLimite().length, 1)
  rodar(`receberDoPortal({ tipo: 'portalEsperando' }, { id: ${feito.abas[0].id} })`)
  assert.equal(doLimite().length, 0)
  assert.deepEqual(feito.fechadas, [], 'o site continua aberto')
  rodar(`receberDoPortal({ tipo: 'portalLido', portal: { numero: '1' } }, { id: ${feito.abas[0].id} })`)
  assert.equal((await rodar('pedido')).portal.numero, '1')
})

test('e-mail no SICAF: o limite dá tempo para o login', async () => {
  const { rodar, contexto } = carregar()
  const prazos = []
  contexto.setTimeout = (funcao, ms) => { prazos.push(ms); return 0 }
  contexto.cnpj = CNPJ; contexto.aba = ABA
  await rodar("buscarEmailNoSicaf({ cnpj, id: 'a' }, aba)")
  assert.ok(prazos.includes(15 * 60 * 1000), prazos.join(', '))
  assert.ok(!prazos.includes(2 * 60 * 1000), prazos.join(', '))
})
