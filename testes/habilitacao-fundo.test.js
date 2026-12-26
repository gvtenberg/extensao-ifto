const { test } = require('node:test')
const assert = require('node:assert/strict')

// v0.55.1: falhas da consulta de habilitação e da busca no SICAF achadas na revisão.
const { carregar, CNPJ, ABA, esperar } = require('./fundo-de-mentira.js')

test('busca no SICAF não passa por cima da consulta de habilitação em andamento', async () => {
  const { rodar, memoria, contexto } = carregar()
  contexto.cnpj = CNPJ; contexto.aba = ABA
  await rodar('iniciarBusca([cnpj], aba, [], null, { habilitacao: { relatorios: [], resultados: {} } })')
  const segunda = await rodar('iniciarBusca([cnpj], { id: 2, windowId: 1, index: 0 })')
  assert.equal(segunda.ocupado, true)
  assert.equal(memoria.sicafTarefa.idAbaSei, 1)
})

test('fechar o aviso do site cancela a consulta de habilitação inteira', async () => {
  const { rodar, contexto } = carregar()
  contexto.cnpj = CNPJ; contexto.aba = ABA
  await rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao'] }, aba)")
  await esperar()
  await rodar('cancelarBuscaPelaPessoa()')
  await esperar()
  assert.equal(rodar('trabalho'), null)
})

test('prazo do SICAF: os relatórios que já vieram são aproveitados', async () => {
  const { rodar, contexto } = carregar()
  contexto.cnpj = CNPJ; contexto.aba = ABA
  await rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao'] }, aba)")
  await esperar()
  await rodar("lerTarefa().then(t => { t.pdfs[cnpj] = { arquivo: 'JVBERg==', nome: 'EMPRESA' }; return gravarTarefa(t) })")
  await rodar('pararBusca(trabalho.busca, "prazo")')
  await esperar()
  assert.equal(rodar('trabalho.linhas[0].estado'), 'salvo')
})

test('sem o CPF no SICAF, a linha da CGU por CPF fica com o motivo, sem arquivo', async () => {
  const { rodar, contexto } = carregar()
  contexto.cnpj = CNPJ; contexto.aba = ABA
  rodar("trabalho = novoTrabalho({ cnpj, ids: ['cgu-cpf'] }, aba)")
  rodar("aplicarSicaf(trabalho, [], true, { tarefa: { habilitacao: { nivel1Resultado: { cpfs: [], arquivo: 'JVBERg==' } } } })")
  await rodar("passoCgu(trabalho, ['cgu-cpf'])")
  assert.equal(rodar('trabalho.linhas[0].estado'), 'erro')
  assert.match(rodar('trabalho.linhas[0].motivo'), /CPF/)
  assert.equal(rodar('trabalho.arquivos.size'), 0)
})

test('"Tentar novamente" com falha só no Portal refaz o Portal e não mexe na CGU', async () => {
  const { rodar, feito, contexto } = carregar()
  contexto.cnpj = CNPJ; contexto.aba = ABA
  rodar("trabalho = novoTrabalho({ cnpj, ids: ['cgu-cnpj'] }, aba)")
  rodar("Object.assign(trabalho, { fim: true }); Object.assign(trabalho.linhas[0], { estado: 'salvo' })")
  rodar("trabalho.linhas.push({ id: 'portal-' + cnpj, rotulo: 'Portal', estado: 'erro', motivo: 'x', arquivos: [], origem: 'cgu-cnpj', sancao: { documento: cnpj, endereco: 'https://portaldatransparencia.gov.br/x' } })")
  const resposta = rodar("repetirHabilitacao(['portal-' + cnpj])")
  await esperar()
  assert.equal(resposta.ok, true)
  assert.equal(rodar('trabalho.linhas[0].estado'), 'salvo')
  assert.equal(feito.abas.length, 1)
  assert.match(feito.abas[0].url, /portaldatransparencia/)
})

test('nova consulta não entrega arquivos à janela da consulta anterior', async () => {
  const { rodar, contexto } = carregar()
  contexto.cnpj = CNPJ; contexto.aba = ABA
  const primeira = await rodar("iniciarHabilitacao({ cnpj, ids: ['receita'] }, aba)")
  await esperar()
  rodar('trabalho.fim = true')
  await rodar("iniciarHabilitacao({ cnpj, ids: ['receita'] }, aba)")
  contexto.numero = primeira.numero
  assert.equal(rodar("arquivosDaHabilitacao(['a.pdf'], numero)").substituida, true)
})

test('o CPF nunca aparece nas mensagens ao salvar em Downloads (D15)', async () => {
  const { rodar, feito } = carregar()
  await rodar("salvarEmDownloads('JVBERg==', 'Habilitacao/CGU - CPF 111.444.777-35.pdf')")
  assert.equal(feito.downloads.length, 1)
  assert.ok(feito.linhas.some(linha => linha.includes('111.***.***-35')))
  assert.ok(!feito.linhas.some(linha => linha.includes('111.444.777-35')))
})

// v0.60.16: o Firefox desliga o fundo em 30 s sem uso; o que ele guarda ou espera sozinho se perdia.
function comRelogios () {
  const mundo = carregar()
  const prazos = []
  const ligados = new Set()
  let proximo = 0
  Object.assign(mundo.contexto, {
    cnpj: CNPJ,
    aba: ABA,
    setTimeout: (funcao, ms) => { prazos.push({ funcao, ms }); return ++proximo },
    setInterval: (funcao, ms) => { ligados.add(++proximo); return proximo },
    clearInterval: id => ligados.delete(id)
  })
  return { ...mundo, prazos, ligados }
}
test('consulta de habilitação: o fundo fica ligado até a janela fechar (os PDFs estão só na memória)', async () => {
  const { rodar, ligados } = comRelogios()
  await rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao'] }, aba)")
  await esperar()
  await rodar('pararBusca(trabalho.busca, "prazo")')
  await esperar()
  assert.equal(rodar('trabalho.fim'), true)
  assert.equal(ligados.size, 1)
  await rodar('cancelarHabilitacao()')
  await esperar()
  assert.equal(ligados.size, 0)
})
// v0.66.5 (spec consultas-em-paralelo, R9): só o trabalho da página tem limite; esperando a pessoa, não.
test('CGU, Receita e Simples Nacional: 2 minutos para a página, sem limite para a pessoa', async () => {
  for (const id of ['cgu-cnpj', 'receita', 'simples']) {
    for (const chegou of [false, true]) {
      const mundo = comRelogios()
      const { rodar, contexto, prazos, memoria } = mundo
      const parados = new Set()
      Object.assign(contexto, { id, clearTimeout: numero => parados.add(numero), setTimeout: (funcao, ms) => { prazos.push({ funcao, ms }); return 'prazo ' + prazos.length } })
      await rodar('iniciarHabilitacao({ cnpj, ids: [id] }, aba)')
      await esperar()
      assert.deepEqual(prazos.map(prazo => prazo.ms), [120000], id)
      if (chegou) await rodar(id === 'simples' ? 'simplesPesquisei(cnpj)' : 'habilitacaoEspera({ pessoa: true }, { id: trabalho.passo.idAba })')
      if (!parados.has('prazo 1')) await prazos[0].funcao()
      await esperar()
      assert.equal(rodar('trabalho.linhas[0].estado'), chegou ? 'andando' : 'erro', id)
      assert.equal(Boolean(memoria.sicafTarefa), chegou && id === 'simples')
    }
  }
})
test('SICAF: o prazo só começa com o login feito, também quando a pesquisa falha', async () => {
  for (const entrar of ['marcarPesquisa(cnpj)', "receberPdf({ cnpj, erro: 'não abriu', semConsulta: true }, { id: trabalho.busca && idDaAba })"]) {
    const { rodar, contexto, prazos, memoria } = comRelogios()
    await rodar("iniciarHabilitacao({ cnpj, ids: ['sicaf-situacao', 'cgu-cpf'] }, aba)")
    await esperar()
    assert.equal(prazos.length, 0)
    contexto.idDaAba = memoria.sicafTarefa.idAbaSicaf
    await rodar(entrar)
    await esperar()
    assert.deepEqual(prazos.map(prazo => prazo.ms), [15 * 60 * 1000])
    await prazos[0].funcao()
    await esperar()
    assert.equal(rodar("linhaDe(trabalho, 'cgu-cpf').motivo"), 'Não consultado: o CPF vem do SICAF.')
  }
})
test('prazos do e-mail no SICAF e do editor do Compras: o fundo fica ligado até o prazo tocar', async () => {
  const { rodar, ligados, prazos, feito } = comRelogios()
  await rodar("buscarEmailNoSicaf({ cnpj, id: 'a' }, aba)")
  await rodar("abrirEditor({ urlEditor: 'https://sei.ifto.edu.br/sei/controlador.php?acao=editor_montar', idDocumento: '1', html: '<p>x</p>' }, aba)")
  assert.equal(ligados.size, 2)
  for (const prazo of prazos.splice(0)) prazo.funcao()
  await esperar()
  assert.equal(ligados.size, 0)
  assert.match(feito.recados.find(recado => recado.tipo === 'emailSicafPronto').erro, /não respondeu a tempo/)
})

// v0.65.1 (etapa 9a): CNJ pelo CPF do responsável legal, com o site do CNJ de mentira. CPFs inventados.
const CPF_A = '111.444.777-35'
const CPF_B = '529.982.247-25'
const VAZIA = "+:var res = ''; res;"
const COM_REGISTRO = "+:var res = '1'; res;"
const PDF = '%PDF-1.4 certidao'
// responder(documento, tipo) devolve o texto da contagem ou o conteúdo da certidão; { status, texto } muda o status.
function comCnj (contexto, responder) {
  const pedidos = []
  contexto.fetch = async (endereco, opcoes = {}) => {
    const url = new URL(endereco)
    const certidao = url.pathname.endsWith('/certidao.php')
    const documento = certidao ? url.searchParams.get('cpfCnpj') : new URLSearchParams(opcoes.body).getAll('rsargs[]')[0]
    pedidos.push({ certidao, documento, tipo: url.searchParams.get('tipoCertidao'), opcoes })
    const resposta = await responder(documento, certidao ? 'certidao' : 'contagem', opcoes)
    const { status = 200, texto } = typeof resposta === 'string' ? { texto: resposta } : resposta
    return new Response(texto, { status })
  }
  return pedidos
}
const soDigitos = texto => texto.replace(/\D/g, '')
// Consulta só do CNJ, com os CPFs já lidos no SICAF.
async function consultarCnj (responder, cpfs = [CPF_A]) {
  const mundo = carregar()
  mundo.contexto.cnpj = CNPJ; mundo.contexto.aba = ABA; mundo.contexto.cpfs = cpfs
  const pedidos = comCnj(mundo.contexto, responder)
  mundo.rodar("trabalho = novoTrabalho({ cnpj, ids: ['cnj-cpf'] }, aba); trabalho.cpfs = cpfs")
  await mundo.rodar("rodarFila(trabalho, ['cnj-cpf'])")
  return { ...mundo, pedidos, linha: mundo.rodar('trabalho.linhas[0]'), nomes: [...mundo.rodar('trabalho.arquivos.keys()')], avisos: mundo.rodar('trabalho.avisos') }
}
const semCpfNoConsole = linhas => {
  for (const cpf of [CPF_A, CPF_B]) assert.ok(!linhas.some(linha => linha.includes(cpf) || linha.includes(soDigitos(cpf))), 'CPF inteiro no console: ' + linhas.join('\n'))
}

test('CNJ: sem registro, pede a certidão negativa de cada CPF e guarda um PDF por CPF', async () => {
  const r = await consultarCnj((documento, tipo) => tipo === 'contagem' ? VAZIA : PDF, [CPF_A, CPF_B])
  assert.equal(r.linha.estado, 'salvo', r.linha.motivo)
  assert.deepEqual(r.nomes, [`CNJ - CPF ${CPF_A}.pdf`, `CNJ - CPF ${CPF_B}.pdf`])
  assert.deepEqual(r.pedidos.map(p => [p.certidao, p.tipo]), [[false, null], [true, 'N'], [false, null], [true, 'N']])
  assert.ok(r.pedidos.every(p => p.opcoes.credentials === 'omit' && p.opcoes.signal))
  assert.equal(r.pedidos[0].opcoes.method, 'POST')
  assert.equal(r.avisos.length, 0)
  semCpfNoConsole(r.feito.linhas)
})

test('CNJ: um CPF falha e o outro segue; a linha diz qual, sem o número inteiro', async () => {
  const r = await consultarCnj((documento, tipo) => tipo === 'certidao' ? PDF : documento === soDigitos(CPF_A) ? { status: 403, texto: 'não' } : VAZIA, [CPF_A, CPF_B])
  assert.equal(r.linha.estado, 'erro')
  assert.match(r.linha.motivo, /^111\.\*\*\*\.\*\*\*-35: .*403/)
  assert.deepEqual(r.nomes, [`CNJ - CPF ${CPF_B}.pdf`])
  semCpfNoConsole(r.feito.linhas)
})

test('CNJ: com registro, pede a certidão positiva e avisa com o link do site (C4)', async () => {
  const r = await consultarCnj((documento, tipo) => tipo === 'contagem' ? COM_REGISTRO : PDF)
  assert.equal(r.linha.estado, 'salvo')
  assert.equal(r.pedidos[1].tipo, 'P')
  assert.equal(r.avisos.length, 1)
  assert.equal(r.avisos[0].texto, `CNJ: há registro de condenação para o CPF ${CPF_A}. Confira a certidão.`)
  assert.match(r.avisos[0].link, /^https:\/\/www\.cnj\.jus\.br\//)
  semCpfNoConsole(r.feito.linhas)
})

test('CNJ: resposta estranha, nenhuma certidão é pedida (C2)', async () => {
  for (const estranha of ['<html>erro</html>', '', "+:var res = '0'; res;", `erro ao consultar ${soDigitos(CPF_A)} e ${CPF_A}`]) {
    const r = await consultarCnj(() => estranha)
    assert.equal(r.linha.estado, 'erro', JSON.stringify(estranha))
    assert.equal(r.pedidos.length, 1, 'pediu a certidão: ' + JSON.stringify(estranha))
    assert.equal(r.nomes.length, 0)
    semCpfNoConsole(r.feito.linhas)
  }
})

test('CNJ: certidão que não é PDF, ou com erro, não é guardada (C3)', async () => {
  for (const certidao of ['<html>erro</html>', { status: 500, texto: PDF }]) {
    const r = await consultarCnj((documento, tipo) => tipo === 'contagem' ? VAZIA : certidao)
    assert.equal(r.linha.estado, 'erro')
    assert.equal(r.nomes.length, 0)
  }
})

test('CNJ: site que não responde deixa a linha "Não feito" com o motivo', async () => {
  const r = await consultarCnj(() => { throw new TypeError(`NetworkError ${CPF_A}`) })
  assert.equal(r.linha.estado, 'erro')
  assert.match(r.linha.motivo, /não respondeu/)
  semCpfNoConsole(r.feito.linhas)
})

test('CNJ: "Tentar novamente" não repete o aviso da linha (C7)', async () => {
  let falhar = true
  const r = await consultarCnj((documento, tipo) => tipo === 'certidao' ? PDF : documento === soDigitos(CPF_B) && falhar ? '' : COM_REGISTRO, [CPF_A, CPF_B])
  assert.equal(r.linha.estado, 'erro')
  r.rodar("trabalho.avisos.push({ texto: 'de outra linha', idDaLinha: 'tcu' })")
  falhar = false
  const antes = r.pedidos.length
  r.rodar("repetirHabilitacao(['cnj-cpf'])")
  await esperar()
  assert.equal(r.rodar('trabalho.linhas[0].estado'), 'salvo')
  // O certificado do primeiro CPF já tinha vindo: só o que faltou é pedido.
  assert.deepEqual(r.pedidos.slice(antes).map(p => p.documento), [soDigitos(CPF_B), soDigitos(CPF_B)])
  assert.deepEqual([...r.rodar("trabalho.avisos.map(a => a.idDaLinha)")], ['cnj-cpf', 'tcu', 'cnj-cpf'])
})

test('CNJ: fechar a janela no meio aborta o pedido e não pede mais nada (C9)', async () => {
  const mundo = carregar()
  mundo.contexto.cnpj = CNPJ; mundo.contexto.aba = ABA; mundo.contexto.cpfs = [CPF_A, CPF_B]
  let abortado = false
  const pedidos = comCnj(mundo.contexto, (documento, tipo, opcoes) => new Promise((resolve, reject) => {
    opcoes.signal.addEventListener('abort', () => { abortado = true; reject(new Error('abortado')) })
  }))
  mundo.rodar("trabalho = novoTrabalho({ cnpj, ids: ['cnj-cpf'] }, aba); trabalho.cpfs = cpfs; rodarFila(trabalho, ['cnj-cpf'])")
  await esperar()
  assert.equal(pedidos.length, 1)
  await mundo.rodar('cancelarHabilitacao()')
  await esperar()
  assert.equal(abortado, true)
  assert.equal(pedidos.length, 1)
  assert.equal(mundo.rodar('trabalho'), null)
})

test('CNJ: sem o CPF no SICAF, a linha fica com o motivo e nada é pedido', async () => {
  const mundo = carregar()
  mundo.contexto.cnpj = CNPJ; mundo.contexto.aba = ABA
  const pedidos = comCnj(mundo.contexto, () => VAZIA)
  mundo.rodar("trabalho = novoTrabalho({ cnpj, ids: ['cnj-cpf'] }, aba)")
  mundo.rodar('aplicarSicaf(trabalho, [], true, { tarefa: { habilitacao: { nivel1Resultado: { cpfs: [] } } } })')
  await mundo.rodar("passoCnj(trabalho, ['cnj-cpf'])")
  assert.equal(mundo.rodar('trabalho.linhas[0].estado'), 'erro')
  assert.match(mundo.rodar('trabalho.linhas[0].motivo'), /CPF/)
  assert.equal(pedidos.length, 0)
})

// ---------- C10: o site do CNJ cai várias vezes ao dia; a consulta não pode travar ----------
// Relógio de mentira: os limites dos pedidos ficam parados até o teste mandar estourar.
function comPrazosDeMentira (contexto) {
  const prazos = []
  contexto.AbortSignal = {
    any: sinais => AbortSignal.any(sinais),
    timeout: ms => {
      const controle = new AbortController()
      prazos.push({ ms, estourar: () => controle.abort(new DOMException('passou do tempo', 'TimeoutError')) })
      return controle.signal
    }
  }
  return prazos
}
const PARADA = () => new Promise(() => {}) // não responde nunca e nem liga para o cancelamento
async function consultaPresa (responder, cpfs = [CPF_A, CPF_B]) {
  const mundo = carregar()
  mundo.contexto.cnpj = CNPJ; mundo.contexto.aba = ABA; mundo.contexto.cpfs = cpfs
  const prazos = comPrazosDeMentira(mundo.contexto)
  const pedidos = comCnj(mundo.contexto, responder)
  mundo.rodar("trabalho = novoTrabalho({ cnpj, ids: ['cnj-cpf'] }, aba); trabalho.cpfs = cpfs; rodarFila(trabalho, ['cnj-cpf'])")
  await esperar()
  return { ...mundo, prazos, pedidos, linha: () => mundo.rodar('trabalho.linhas[0]') }
}
const semResposta = linha => {
  assert.equal(linha.estado, 'erro')
  assert.equal(linha.motivo, '111.***.***-35 e 529.***.***-25: O site do CNJ não respondeu.')
  assert.match(linha.link, /^https:\/\/www\.cnj\.jus\.br\//)
}

test('CNJ fora do ar: pedido que nunca responde acaba no limite e o outro CPF não é pedido (C10)', async () => {
  const r = await consultaPresa(PARADA)
  assert.equal(r.linha().estado, 'andando')
  assert.equal(r.prazos[0].ms, 20000)
  r.prazos[0].estourar()
  await esperar()
  semResposta(r.linha())
  assert.equal(r.pedidos.length, 1)
  assert.equal(r.rodar('trabalho.fim'), true)
})

test('CNJ fora do ar: corpo que para no meio também acaba no limite, na contagem e na certidão', async () => {
  const meio = () => ({ texto: new ReadableStream({ start: c => c.enqueue(new TextEncoder().encode('%PDF')) }) })
  for (const emQual of ['contagem', 'certidao']) {
    const r = await consultaPresa((documento, tipo) => tipo === emQual ? meio() : VAZIA)
    const prazo = r.prazos[r.prazos.length - 1]
    assert.equal(prazo.ms, emQual === 'contagem' ? 20000 : 30000)
    prazo.estourar()
    await esperar()
    semResposta(r.linha())
    assert.equal(r.rodar('trabalho.arquivos.size'), 0)
    assert.equal(r.pedidos.length, emQual === 'contagem' ? 1 : 2)
  }
})

test('CNJ fora do ar: 503, erro de rede e página de manutenção com status 200, só um pedido para dois CPFs', async () => {
  const casos = [
    () => ({ status: 503, texto: 'fora' }),
    () => { throw new TypeError('NetworkError') },
    () => '<!DOCTYPE html><html><body>Sistema em manutenção</body></html>'
  ]
  for (const caso of casos) {
    const r = await consultaPresa(caso)
    assert.equal(r.linha().estado, 'erro', r.linha().motivo)
    assert.match(r.linha().motivo, /^111\.\*\*\*\.\*\*\*-35 e 529\.\*\*\*\.\*\*\*-25: O site do CNJ /)
    assert.ok(r.linha().link)
    assert.equal(r.pedidos.length, 1)
    semCpfNoConsole(r.feito.linhas)
  }
})

test('CNJ: erro de um documento só não para os outros (C5)', async () => {
  const r = await consultaPresa((documento, tipo) => tipo === 'certidao' ? PDF : documento === soDigitos(CPF_A) ? "+:var res = { 0: '<span>CPF inválido</span>' }; res;" : VAZIA)
  assert.equal(r.linha().estado, 'erro')
  assert.match(r.linha().motivo, /^111\.\*\*\*\.\*\*\*-35: /)
  assert.deepEqual([...r.rodar('trabalho.arquivos.keys()')], [`CNJ - CPF ${CPF_B}.pdf`])
})

test('CNJ: "Tentar novamente" com o site de volta consulta os CPFs e tira o link (C10)', async () => {
  let fora = true
  const r = await consultaPresa((documento, tipo) => fora ? { status: 503, texto: '' } : tipo === 'contagem' ? VAZIA : PDF)
  fora = false
  const antes = r.pedidos.length
  r.rodar("repetirHabilitacao(['cnj-cpf'])")
  await esperar()
  assert.equal(r.linha().estado, 'salvo', r.linha().motivo)
  assert.equal(r.linha().link, '')
  assert.equal(r.pedidos.length - antes, 4)
})

test('CNJ: fechar a janela com o pedido preso cancela na hora (C9)', async () => {
  const r = await consultaPresa(PARADA)
  const trabalho = r.rodar('trabalho')
  await r.rodar('cancelarHabilitacao()')
  await esperar()
  assert.equal(trabalho.fim, true)
  assert.equal(r.pedidos.length, 1)
})

test('CNJ fora do ar: os arquivos dos outros sites são salvos (C10)', async () => {
  const r = await consultaPresa(() => ({ status: 503, texto: '' }))
  r.rodar("guardarArquivo(trabalho, 'tcu', 'TCU - CNPJ.pdf', 'JVBERg==')")
  const salvo = await r.rodar('salvarHabilitacao()')
  assert.equal(salvo.salvos, 1)
  assert.equal(r.feito.downloads.length, 1)
})

// ---------- Etapa 9b: CNJ pelo CNPJ quando o TCU não consegue consultar o CNJ (D11, C6) ----------
const AVISO_CNJ = { nivel: 'amarelo', cnj: true, texto: 'Consulta do TCU: CNJ com sistema indisponível. Confira no PDF ou consulte à mão.', link: 'https://www.cnj.jus.br/x' }
const TROCA = 'O TCU não conseguiu consultar o CNJ. A certidão foi tirada no site do CNJ.'
// TCU de mentira (buscarTcu) e CNJ de mentira; ids são as linhas marcadas.
async function consultarTcu (responder, { avisos = [AVISO_CNJ], ids = ['tcu'], cpfs = [CPF_A] } = {}) {
  const mundo = carregar()
  Object.assign(mundo.contexto, { cnpj: CNPJ, aba: ABA, cpfs, ids, avisosDoTcu: avisos })
  const pedidos = comCnj(mundo.contexto, responder)
  mundo.rodar("buscarTcu = async ([c]) => ({ resultados: { [c]: { razaoSocial: 'EMPRESA', avisos: avisosDoTcu, arquivo: 'JVBERg==' } } })")
  mundo.rodar('trabalho = novoTrabalho({ cnpj, ids }, aba); trabalho.cpfs = cpfs')
  await mundo.rodar('rodarFila(trabalho, ids)')
  return { ...mundo, pedidos, linha: id => mundo.rodar('trabalho.linhas').find(l => l.id === id), nomes: [...mundo.rodar('trabalho.arquivos.keys()')], textos: [...mundo.rodar('trabalho.avisos.map(a => a.texto)')] }
}

test('CNJ pelo CNPJ: TCU sem problema no CNJ não pede nada ao CNJ', async () => {
  const r = await consultarTcu(() => VAZIA, { avisos: [{ nivel: 'amarelo', texto: 'Consulta do TCU: CEIS com sistema indisponível.' }] })
  assert.equal(r.pedidos.length, 0)
  assert.deepEqual(r.nomes, ['TCU - CNPJ.pdf'])
})

test('CNJ pelo CNPJ: com o CNJ indisponível no TCU, guarda "CNJ - CNPJ.pdf" na linha do TCU e troca o aviso (C6)', async () => {
  const r = await consultarTcu((documento, tipo) => tipo === 'contagem' ? VAZIA : PDF)
  assert.deepEqual(r.nomes, ['TCU - CNPJ.pdf', 'CNJ - CNPJ.pdf'])
  assert.deepEqual([...r.linha('tcu').arquivos], ['TCU - CNPJ.pdf', 'CNJ - CNPJ.pdf'])
  assert.equal(r.linha('tcu').estado, 'salvo')
  assert.deepEqual(r.pedidos.map(p => [p.documento, p.tipo]), [[CNPJ, null], [CNPJ, 'N']])
  assert.deepEqual(r.textos, [TROCA])
})

test('CNJ pelo CNPJ: com registro, certidão positiva e o aviso para o CNPJ (C4)', async () => {
  const r = await consultarTcu((documento, tipo) => tipo === 'contagem' ? COM_REGISTRO : PDF)
  assert.equal(r.pedidos[1].tipo, 'P')
  assert.deepEqual(r.textos, [TROCA, 'CNJ: há registro de condenação para o CNPJ. Confira a certidão.'])
})

test('CNJ pelo CNPJ: CNJ fora do ar, a linha do TCU continua "Pronto" com o aviso e o link, e os CPFs não são pedidos (C10)', async () => {
  const r = await consultarTcu(() => ({ status: 503, texto: '' }), { ids: ['tcu', 'cnj-cpf'] })
  assert.equal(r.linha('tcu').estado, 'salvo')
  assert.deepEqual(r.nomes, ['TCU - CNPJ.pdf'])
  assert.deepEqual(r.textos, [AVISO_CNJ.texto])
  assert.equal(r.pedidos.length, 1)
  assert.equal(r.linha('cnj-cpf').estado, 'erro')
  assert.match(r.linha('cnj-cpf').motivo, /^111\.\*\*\*\.\*\*\*-35: O site do CNJ respondeu com erro \(503\)\./)
})

test('CNJ pelo CNPJ: resposta estranha não pede certidão e o aviso do TCU fica (C2)', async () => {
  const r = await consultarTcu(() => "+:var res = '0'; res;")
  assert.equal(r.linha('tcu').estado, 'salvo')
  assert.equal(r.pedidos.length, 1)
  assert.deepEqual(r.textos, [AVISO_CNJ.texto])
})

// v0.66.3: no Firefox a aba recém-criada já vem "complete", ainda em branco (sem endereço), e não aceita o script.
test('CGU e Receita: a aba em branco do Firefox não é dada como falta de permissão', async () => {
  for (const id of ['cgu-cnpj', 'receita']) {
    const { rodar, contexto } = carregar()
    Object.assign(contexto, { cnpj: CNPJ, aba: ABA, id })
    contexto.browser.tabs.create = async () => ({ id: 101, status: 'complete' })
    contexto.browser.scripting = { executeScript: async () => { throw new Error('Missing host permission for the tab') } }
    await rodar('iniciarHabilitacao({ cnpj, ids: [id] }, aba)')
    await esperar()
    assert.equal(rodar('trabalho.linhas[0].estado'), 'andando', id + ': ' + rodar('trabalho.linhas[0].motivo'))
    await rodar('cancelarHabilitacao()')
  }
})

// v0.66.3: o navegador pode salvar fora de "Downloads"; a janela mostra a pasta onde o arquivo ficou de verdade.
test('salvar mostra a pasta real do navegador', async () => {
  const { rodar, contexto, disco } = carregar()
  Object.assign(contexto, { cnpj: CNPJ, aba: ABA })
  disco.aoGravar = item => { item.filename = '/casa/Área de Trabalho/Habilitação/10.742.006 X/TCU - CNPJ.pdf' }
  rodar("trabalho = novoTrabalho({ cnpj, ids: ['tcu'] }, aba); guardarArquivo(trabalho, 'tcu', 'TCU - CNPJ.pdf', 'JVBERg=='); trabalho.fim = true")
  const salvo = await rodar('salvarHabilitacao()')
  assert.equal(salvo.onde, '/casa/Área de Trabalho/Habilitação/10.742.006 X')
})
// v0.66.7 (revisão de segurança): a página onde a janela está pode ler o texto.
test('a pasta mostrada não leva o nome de usuário do computador', () => {
  const { rodar, contexto } = carregar()
  const pasta = filename => { contexto.item = { filename }; return rodar('pastaDoItem(item)') }
  assert.equal(pasta('/home/fulano/Downloads/Habilitação/X/TCU.pdf'), 'Downloads/Habilitação/X')
  assert.equal(pasta('/Users/fulano/Downloads/X/TCU.pdf'), 'Downloads/X')
  assert.equal(pasta('C:\\Users\\fulano\\Downloads\\X\\TCU.pdf'), 'Downloads\\X')
  assert.equal(pasta('/run/media/fulano/Disco/X/TCU.pdf'), 'Disco/X')
  assert.equal(pasta('D:\\Licitação\\X\\TCU.pdf'), 'D:\\Licitação\\X')
})
