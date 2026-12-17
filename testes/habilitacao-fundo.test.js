const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// v0.55.1: falhas da consulta de habilitação e da busca no SICAF achadas na revisão. Carrega as partes de fundo
// de verdade num navegador de mentira (abas, memória e downloads guardados em listas).
const raiz = path.join(__dirname, '..')
const manifest = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8'))

function carregar () {
  const memoria = { configuracoes: { debug: true } } // v0.55.6: sem o debug o console fica calado
  const feito = { abas: [], fechadas: [], recados: [], downloads: [], linhas: [] }
  let proximaAba = 100
  const nada = { addListener () {} }
  const qualquer = new Proxy(function () {}, {
    get: (alvo, nome) => nome === 'then' ? undefined : (/^on[A-Z]/.test(String(nome)) ? nada : qualquer),
    apply: () => Promise.resolve({})
  })
  const com = partes => new Proxy(partes, { get: (alvo, nome) => nome in alvo ? alvo[nome] : qualquer[nome] })
  const area = com({
    get: async chave => chave in memoria ? { [chave]: structuredClone(memoria[chave]) } : {},
    set: async valores => { Object.assign(memoria, structuredClone(valores)) },
    remove: async chaves => { for (const chave of [].concat(chaves)) delete memoria[chave] }
  })
  const navegador = com({
    permissions: com({ contains: async () => true }),
    storage: com({ local: area }),
    tabs: com({
      create: async dados => { const aba = { id: ++proximaAba, ...dados }; feito.abas.push(aba); return aba },
      remove: async id => { feito.fechadas.push(id) },
      update: async () => ({}),
      sendMessage: async (id, recado) => { feito.recados.push(recado); return { recebido: true } }
    }),
    downloads: com({ download: async dados => { feito.downloads.push(dados); return 1 } })
  })
  const anotar = (...partes) => feito.linhas.push(partes.map(String).join(' '))
  const contexto = { console: { log: anotar, info: anotar, warn: anotar, error: anotar }, URL, Blob: globalThis.Blob, TextDecoder, TextEncoder, setTimeout: () => 0, clearTimeout () {}, setInterval: () => 0, clearInterval () {}, atob, btoa, structuredClone, fetch: () => Promise.reject(new Error('sem rede')) }
  contexto.globalThis = contexto
  contexto.browser = navegador
  vm.createContext(contexto)
  for (const arquivo of manifest.background.scripts.filter(nome => !/pdf-texto|zxing|tesseract/.test(nome))) {
    vm.runInContext(fs.readFileSync(path.join(raiz, arquivo), 'utf8'), contexto, { filename: arquivo })
  }
  const rodar = codigo => vm.runInContext(codigo, contexto)
  return { rodar, feito, memoria, contexto }
}
const CNPJ = '10742006000350'
const ABA = { id: 1, windowId: 1, index: 0 }
const esperar = async () => { for (let i = 0; i < 50; i++) await new Promise(resolver => setImmediate(resolver)) }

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
