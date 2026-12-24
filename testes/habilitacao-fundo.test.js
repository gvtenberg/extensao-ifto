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
  await rodar('encerrarBuscaNoPrazo()')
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

test('"Tentar de novo" com falha só no Portal refaz o Portal e não mexe na CGU', async () => {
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
  await rodar('encerrarBuscaNoPrazo()')
  await esperar()
  assert.equal(rodar('trabalho.fim'), true)
  assert.equal(ligados.size, 1)
  await rodar('cancelarHabilitacao()')
  await esperar()
  assert.equal(ligados.size, 0)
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
