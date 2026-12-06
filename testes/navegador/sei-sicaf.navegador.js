// Spec testes-no-navegador (etapa 3): SICAF, Simples e Instrumento de Cobrança no processo do SEI (páginas salvas).
// Os sites de fora (SICAF, Simples, TCU) ficam bloqueados: aqui só o lado do SEI (botão, janela, o que seria guardado).
/* global chrome, ExtensaoIFTO */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, itensDaExtensao, faltam, fingirPermissao } = require('./ajudantes.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
// O usuário salvou o processo com o ateste aberto: o documento em si é o quadro interno.
const ATESTE_FATURAS = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS_FATURAS = {
  'Ateste Fatura Serviços 3388648': ATESTE_FATURAS,
  'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf',
  'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf'
}

// Espera um botão da barra que combine com o padrão (a extensão lê a árvore, o ateste e as notas antes).
async function esperarBotao (pagina, padrao, tempo = 15000) {
  const fim = Date.now() + tempo
  let lista = []
  while (Date.now() < fim) {
    lista = await botoesDaBarra(pagina)
    const achado = lista.find(b => padrao.test(b))
    if (achado) return { achado, lista }
    await pagina.waitForTimeout(250)
  }
  return { achado: null, lista }
}

// Clica num botão da barra (dentro do shadow DOM) pelo texto.
async function clicarNaBarra (pagina, padrao) {
  const ok = await pagina.evaluate(fonte => {
    const re = new RegExp(fonte)
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    const b = barra && [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && re.test(b.textContent.replace(/\s+/g, ' ').trim()))
    if (b) b.click()
    return Boolean(b)
  }, padrao.source)
  assert.ok(ok, 'botão não encontrado na barra: ' + padrao)
}

// Janelas da extensão (shadow DOM) na página principal: título, textos, botões visíveis e caixas das notas.
async function janelasAbertas (pagina) {
  return pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')].map(q => {
    const raiz = q.shadowRoot || q
    const ler = n => n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' || n.hidden ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ')
    return {
      titulo: q.dataset.titulo || '',
      texto: ler(raiz).replace(/\s+/g, ' ').trim(),
      botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim()),
      campos: [...raiz.querySelectorAll('input[type="text"]')].map(c => c.value),
      caixas: [...raiz.querySelectorAll('label.escolha')].map(l => l.textContent.replace(/\s+/g, ' ').trim()),
      notas: [...raiz.querySelectorAll('.cartao')].map(c => ({ titulo: (c.querySelector('h2') || {}).textContent, marcada: Boolean((c.querySelector('input.marcar') || {}).checked) }))
    }
  }))
}

async function esperarJanela (pagina, padrao, tempo = 15000) {
  const fim = Date.now() + tempo
  let janelas = []
  while (Date.now() < fim) {
    janelas = await janelasAbertas(pagina)
    const j = janelas.find(j => padrao.test(j.texto))
    if (j) return { janela: j, janelas }
    await pagina.waitForTimeout(250)
  }
  return { janela: null, janelas }
}

// Clica num botão (ou na caixa de uma nota) de uma janela da extensão, pelo texto.
async function clicarNaJanela (pagina, texto) {
  const ok = await pagina.evaluate(texto => {
    for (const q of document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')) {
      const raiz = q.shadowRoot || q
      const b = [...raiz.querySelectorAll('button')].find(b => b.checkVisibility() && b.textContent.replace(/\s+/g, ' ').trim() === texto)
      if (b) { b.click(); return true }
    }
    return false
  }, texto)
  assert.ok(ok, 'botão "' + texto + '" não encontrado: ' + JSON.stringify(await janelasAbertas(pagina)))
}
async function desmarcarNota (pagina, numero) {
  const ok = await pagina.evaluate(numero => {
    for (const q of document.querySelectorAll('[data-extensao-ifto="janela"]')) {
      const cartao = [...q.shadowRoot.querySelectorAll('.cartao')].find(c => (c.querySelector('h2') || {}).textContent.startsWith('Nota ' + numero + ' '))
      if (cartao) { cartao.querySelector('input.marcar').click(); return true }
    }
    return false
  }, numero)
  assert.ok(ok, 'nota ' + numero + ' não encontrada na janela')
}

// Caixas "Incluir no processo:" da janela das notas: { 'SICAF': false, 'Instrumento de Cobrança': true }.
async function marcarCaixas (pagina, valores) {
  await pagina.evaluate(valores => {
    const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
    for (const l of raiz.querySelectorAll('label.escolha')) {
      const c = l.querySelector('input')
      const nome = l.textContent.trim()
      if (nome in valores && c.checked !== valores[nome]) c.click()
    }
  }, valores)
}

// Espera um item da extensão (em qualquer quadro) cujo texto combine com o padrão.
async function esperarEmTexto (pagina, padrao, tempo = 8000) {
  const fim = Date.now() + tempo
  while (Date.now() < fim) {
    const item = (await itensDaExtensao(pagina)).find(i => padrao.test(i.texto))
    if (item) return item
    await pagina.waitForTimeout(250)
  }
  return null
}

const tarefaDoSicaf = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('sicafTarefa')).sicafTarefa || null)

// Abre o processo das duas faturas, espera o botão das notas e abre a janela das notas.
async function abrirJanelaDasNotas (r) {
  const pagina = await abrirSei(r, DUAS_FATURAS, { arquivos: ARQUIVOS_FATURAS })
  const { achado, lista } = await esperarBotao(pagina, /^1 empresa .* – Buscar$/)
  assert.equal(achado, '1 empresa sem SICAF ou Simples (2 notas) – Buscar', 'texto do botão. Barra: ' + lista.join(', ') + ' Console: ' + r.consola.join(' | '))
  await clicarNaBarra(pagina, /– Buscar$/)
  const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
  assert.ok(janela, 'janela das notas não abriu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
  return { pagina, janela }
}

// Clica em buscar, aceita "Tentar assim mesmo" (os sites bloqueados não respondem) e devolve a tarefa guardada no fundo.
async function comecarBusca (r, pagina, botao) {
  await clicarNaJanela(pagina, botao)
  const { janela, janelas } = await esperarJanela(pagina, /não (está|estão) respondendo/)
  assert.ok(janela, 'sem a pergunta dos sites fora do ar: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
  await clicarNaJanela(pagina, 'Tentar assim mesmo')
  for (let i = 0; i < 40; i++) {
    const tarefa = await tarefaDoSicaf(r)
    if (tarefa) return tarefa
    await pagina.waitForTimeout(250)
  }
  assert.fail('a busca não guardou a tarefa. Janelas: ' + JSON.stringify(await janelasAbertas(pagina)) + ' Console: ' + r.consola.join(' | '))
}

const SEM_FATURAS = faltam(DUAS_FATURAS, ATESTE_FATURAS, ARQUIVOS_FATURAS['Fatura nº 2094'], ARQUIVOS_FATURAS['Fatura nº 2126'])

test('T306, T309 – Duas faturas da mesma empresa: botão e janela contam 1 empresa (2 notas); a busca faz 1 SICAF e 1 Simples', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    // Processo salvo na CGOC: "Automática" (padrão) já mostra o aviso das notas.
    const { pagina, janela } = await abrirJanelaDasNotas(r)
    assert.ok(janela.botoes.includes('Buscar SICAF e Simples de 1 empresa (2 notas)'), 'botão verde: ' + janela.botoes.join(', '))
    assert.deepEqual(janela.notas.map(n => n.titulo.split(' – ')[0]), ['Nota 2094', 'Nota 2126'], 'cartões das duas faturas')
    const tarefa = await comecarBusca(r, pagina, 'Buscar SICAF e Simples de 1 empresa (2 notas)')
    assert.deepEqual(tarefa.doSicaf, ['05929934000126'], 'um SICAF só, da empresa do ateste')
    assert.deepEqual(tarefa.doSimples, ['05929934000126'], 'uma Consulta do Simples só')
    // O site é bloqueado no teste: a aba aberta pela busca tentou o SICAF, nada mais.
    assert.ok(r.bloqueados.every(u => /compras\.gov\.br|gov\.br|receita|simples/i.test(u)), 'pedidos para fora: ' + r.bloqueados.join(', '))
  } finally { await r.fechar() }
})

test('T90 – "Cancelar e voltar" durante a busca: a busca para e a janela das notas volta com a mesma nota desmarcada', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const { pagina } = await abrirJanelaDasNotas(r)
    await desmarcarNota(pagina, '2126')
    const tarefa = await comecarBusca(r, pagina, 'Buscar SICAF e Simples de 1 empresa (1 nota)')
    assert.deepEqual(tarefa.doSicaf, ['05929934000126'], 'busca sem a nota desmarcada')
    await clicarNaJanela(pagina, 'Cancelar e voltar')
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(janela, 'a janela das notas não voltou: ' + JSON.stringify(janelas))
    assert.deepEqual(janela.notas.map(n => [n.titulo.split(' – ')[0], n.marcada]), [['Nota 2094', true], ['Nota 2126', false]], 'nota desmarcada não ficou desmarcada')
    for (let i = 0; i < 20 && await tarefaDoSicaf(r); i++) await pagina.waitForTimeout(250)
    assert.equal(await tarefaDoSicaf(r), null, 'a tarefa da busca ficou guardada no fundo')
    const abaAberta = () => r.fundo.evaluate(id => chrome.tabs.get(id).then(() => true, () => false), tarefa.idAbaSicaf)
    for (let i = 0; i < 20 && await abaAberta(); i++) await pagina.waitForTimeout(250)
    assert.equal(await abaAberta(), false, 'a aba do SICAF não fechou')
  } finally { await r.fechar() }
})

test('T306, T309 – Duas faturas da mesma empresa: um Instrumento de Cobrança (Anexo) por fatura na hora de incluir', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    // Só o Instrumento de Cobrança: não há busca nos sites e a janela do que incluir abre direto.
    const { pagina } = await abrirJanelaDasNotas(r)
    await marcarCaixas(pagina, { SICAF: false, 'Simples Nacional': false, 'Consulta TCU': false, 'Instrumento de Cobrança': true })
    await clicarNaJanela(pagina, 'Incluir Instrumento de Cobrança de 1 empresa (2 notas)')
    const { janela, janelas } = await esperarJanela(pagina, /Será incluído/)
    assert.ok(janela, 'janela do que incluir não abriu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
    const anexos = janela.texto.match(/Anexo Instrumento de Cobrança Fatura nº \d+/g) || []
    assert.deepEqual(anexos, ['Anexo Instrumento de Cobrança Fatura nº 2094', 'Anexo Instrumento de Cobrança Fatura nº 2126'], 'um Anexo por fatura: ' + janela.texto)
    assert.ok(janela.botoes.includes('Incluir no processo (2)'), 'botão de incluir: ' + janela.botoes.join(', '))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI sem a confirmação')
  } finally { await r.fechar() }
})

// v0.49.0 (spec ateste-valores, etapa 2, V1): cópia editada do ateste salvo, com um valor só para as 2 faturas.
test('T528 – Ateste com 2 notas e um valor só: aviso vermelho uma vez na janela das notas', { skip: SEM_FATURAS }, async () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const original = path.join(__dirname, '..', '..', 'ferramentas-de-teste', ATESTE_FATURAS)
  const copia = ATESTE_FATURAS.replace('controlador_VP6-.html', 'controlador_VP6-um-valor.html')
  const html = fs.readFileSync(original, 'latin1')
  const editado = html.replace(/(Número da FATURA:<\/strong>&nbsp;<strong>\s*&nbsp;2094&nbsp;<\/strong><\/p>)/, '$1<p>Valor: R$ 1.000,00</p>')
  assert.notEqual(editado, html, 'não achei onde pôr o valor no ateste salvo')
  fs.writeFileSync(path.join(__dirname, '..', '..', 'ferramentas-de-teste', copia), editado, 'latin1')
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, DUAS_FATURAS, { arquivos: { ...ARQUIVOS_FATURAS, 'Ateste Fatura Serviços 3388648': copia } })
    await esperarBotao(pagina, /– Buscar$/)
    await clicarNaBarra(pagina, /– Buscar$/)
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(janela, 'janela das notas não abriu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
    const avisos = janela.texto.match(/O ateste tem 2 notas e um valor só\. Peça para refazer o ateste com o valor de cada nota\./g) || []
    assert.equal(avisos.length, 1, 'o aviso deve aparecer uma vez: ' + janela.texto)
    assert.ok(janela.botoes.some(b => /Buscar SICAF e Simples/.test(b)), 'o aviso vermelho não bloqueia: ' + janela.botoes.join(', '))
  } finally {
    await r.fechar()
    fs.rmSync(path.join(__dirname, '..', '..', 'ferramentas-de-teste', copia), { force: true })
  }
})

// v0.49.0 (spec ateste-nao-confiavel, etapa 2): cópia do processo das duas faturas em que o documento "Ordem Bancária … NF 2059"
// da árvore passa a se chamar "Empenho 2026NE196" (o PDF dele é a nota de empenho salva) e o ateste cita o empenho 2026NE196
// para a fatura 2094. A fatura 2126 continua com o empenho 2026NE120, que não está no processo. Apagada no fim do teste.
const EMPENHO_PDF = 'paginas-sei/NE_158336_2026NE000196_v002_47363565000105_20261029164339.pdf'
const SEM_EMPENHO = faltam(DUAS_FATURAS, ATESTE_FATURAS, EMPENHO_PDF, ARQUIVOS_FATURAS['Fatura nº 2094'], ARQUIVOS_FATURAS['Fatura nº 2126'])
function processoComEmpenho (sufixo, { atesteCom = '2026NE000196' } = {}) {
  const fs = require('node:fs')
  const path = require('node:path')
  const salvos = path.join(__dirname, '..', '..', 'ferramentas-de-teste')
  const base = DUAS_FATURAS.replace(/\.html$/, '')
  const novo = `${base}-${sufixo}`
  const principal = fs.readFileSync(path.join(salvos, base + '.html'), 'latin1')
  fs.writeFileSync(path.join(salvos, novo + '.html'), principal.split(path.basename(base) + '_files').join(path.basename(novo) + '_files'), 'latin1')
  const copiarHtmls = (de, para) => {
    for (const item of fs.readdirSync(de, { withFileTypes: true })) {
      if (item.isDirectory()) { fs.mkdirSync(path.join(para, item.name), { recursive: true }); copiarHtmls(path.join(de, item.name), path.join(para, item.name)) } else if (/\.html?$/i.test(item.name)) fs.copyFileSync(path.join(de, item.name), path.join(para, item.name))
    }
  }
  fs.mkdirSync(path.join(salvos, novo + '_files'), { recursive: true })
  copiarHtmls(path.join(salvos, base + '_files'), path.join(salvos, novo + '_files'))
  const arvore = path.join(salvos, novo + '_files', 'controlador_b7R5.html')
  const html = fs.readFileSync(arvore, 'latin1')
  const editado = html.replace(/Ordem Banc.ria CORP TRAVEL - NF 2059 \(3365992\)/g, 'Empenho 2026NE196 (3365992)')
  assert.notEqual(editado, html, 'não achei o documento para virar o empenho')
  fs.writeFileSync(arvore, editado, 'latin1')
  const copiaAteste = ATESTE_FATURAS.replace('controlador_VP6-.html', `controlador_VP6-${sufixo}.html`)
  const ateste = fs.readFileSync(path.join(salvos, ATESTE_FATURAS), 'latin1')
  const atesteEditado = ateste.replace('1583362026NE000020', atesteCom).replace('1583362026NE000120', '2026NE000120')
  assert.notEqual(atesteEditado, ateste, 'não achei o empenho do ateste')
  fs.writeFileSync(path.join(salvos, copiaAteste), atesteEditado, 'latin1')
  return {
    rel: novo + '.html',
    arquivos: { ...ARQUIVOS_FATURAS, 'Ateste Fatura Serviços 3388648': copiaAteste, 'Empenho 2026NE196': EMPENHO_PDF },
    apagar: () => { for (const arq of [novo + '.html', novo + '_files', copiaAteste]) fs.rmSync(path.join(salvos, arq), { recursive: true, force: true }) }
  }
}

test('T531 – Nota de empenho no processo: achada pelo nome na árvore; a que falta mostra o aviso e o campo do número SEI', { skip: SEM_EMPENHO }, async () => {
  const copia = processoComEmpenho('empenho-a')
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, copia.rel, { arquivos: copia.arquivos })
    await esperarBotao(pagina, /– Buscar$/)
    await clicarNaBarra(pagina, /– Buscar$/)
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(janela, 'janela das notas não abriu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
    const avisos = janela.texto.match(/Não encontrei a nota de empenho no processo\./g) || []
    assert.equal(avisos.length, 1, 'o aviso só da fatura 2126 (o empenho dela não está no processo): ' + janela.texto + ' Console: ' + r.consola.filter(l => /empenho|PDF/i.test(l)).join(' / '))
    assert.ok(janela.texto.includes('Número SEI da nota de empenho'), 'campo do número SEI: ' + janela.texto)
    assert.ok(r.consola.some(linha => /nota de empenho: lida .*Empenho 2026NE196/.test(linha)), 'console sem a leitura do empenho: ' + r.consola.join(' | '))
    // Número que não está no processo: aviso amarelo; o fluxo segue.
    await pagina.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot
      const campo = raiz.querySelector('input[placeholder="Ex.: 3384844"]')
      campo.value = '1234567'
      ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Usar').click()
    })
    const outra = await esperarJanela(pagina, /Não encontrei este documento no processo\./)
    assert.ok(outra.janela, 'sem o aviso do número que não está no processo: ' + JSON.stringify(outra.janelas.map(j => j.texto)))
    assert.ok(outra.janela.botoes.some(b => /Buscar SICAF e Simples/.test(b)), 'o aviso não bloqueia: ' + outra.janela.botoes.join(', '))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI')
  } finally { await r.fechar(); copia.apagar() }
})

// v0.49.0 (spec ateste-nao-confiavel, etapa 3, D2): o CNPJ do PDF do empenho (L. DE NARDIN) difere do da fatura (CORP TRAVEL):
// vermelho com os dois CNPJs, o do empenho vem escolhido ("da nota de empenho") e a pessoa ainda pode escolher o da nota.
test('T533 – Janela das notas: CNPJ diferente da nota de empenho em vermelho, com o CNPJ do empenho escolhido e a escolha da pessoa', { skip: SEM_EMPENHO }, async () => {
  const copia = processoComEmpenho('empenho-c')
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, copia.rel, { arquivos: copia.arquivos })
    await esperarBotao(pagina, /– Buscar$/)
    await clicarNaBarra(pagina, /– Buscar$/)
    const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(janela, 'janela das notas não abriu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
    assert.match(janela.texto, /CNPJ diferente da nota de empenho: nota 05\.929\.934\/0001-26, empenho 47\.363\.565\/0001-05\./)
    assert.match(janela.texto, /47\.363\.565\/0001-05 \(da nota de empenho\)/)
    assert.match(janela.texto, /05\.929\.934\/0001-26 \(da nota\)/)
    // O CNPJ do empenho já vem escolhido; o vermelho pede confirmação antes de buscar.
    const escolhido = await pagina.evaluate(() => [...document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelectorAll('input[type="radio"]')].filter(c => c.checked).map(c => c.value))
    assert.ok(escolhido.length && escolhido.every(v => v === '47363565000105'), 'CNPJ escolhido: ' + escolhido.join(', '))
    await clicarNaJanela(pagina, janela.botoes.find(b => /^Buscar SICAF e Simples/.test(b)))
    const confirmar = await esperarJanela(pagina, /Há diferenças em vermelho/)
    assert.ok(confirmar.janela && confirmar.janela.botoes.includes('Continuar mesmo assim'), 'sem pedir confirmação: ' + JSON.stringify(confirmar.janelas.map(j => j.botoes)))
  } finally { await r.fechar(); copia.apagar() }
})

// Menu do botão direito "Incluir documentos deste CNPJ": o fundo leva o CNPJ para a aba do SEI (levarParaOSei,
// o mesmo caminho do clique no menu, que o teste não consegue abrir).
async function menuDoCnpj (r, texto, textoDoDocumento = '') {
  await r.fundo.evaluate(async ([texto, textoDoDocumento]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(texto)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    // eslint-disable-next-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto, origem: 'menu', endereco: aba.url, textoDoDocumento }, aba)
  }, [texto, textoDoDocumento])
}

test('T345 – Mesma janela no botão "Incluir SICAF" da barra e no menu do CNPJ: campo do CNPJ e caixas dos documentos', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { incluirSicaf: 'sempre', documentosCnpj: 'sicaf,simples' })
    const pagina = await abrirSei(r, DUAS_FATURAS)
    const { achado, lista } = await esperarBotao(pagina, /^Incluir SICAF$/)
    assert.ok(achado, 'sem "Incluir SICAF" com Sempre ligada: ' + lista.join(', '))
    await clicarNaBarra(pagina, /^Incluir SICAF$/)
    const barra = (await esperarJanela(pagina, /CNPJ da empresa/)).janela
    assert.ok(barra, 'a janela do CNPJ não abriu pela barra. Console: ' + r.consola.join(' | '))
    assert.equal(barra.campos.length, 1, 'campo do CNPJ')
    assert.deepEqual(barra.caixas.map(c => c.split(' – ')[0].replace(/ \(.*$/, '')), ['SICAF', 'Simples Nacional'], 'caixas dos documentos das configurações')
    await clicarNaJanela(pagina, 'Cancelar')
    await menuDoCnpj(r, '05.929.934/0001-26')
    const menu = (await esperarJanela(pagina, /CNPJ da empresa/)).janela
    assert.ok(menu, 'a janela do CNPJ não abriu pelo menu. Console: ' + r.consola.join(' | '))
    assert.deepEqual(menu.campos, ['05.929.934/0001-26'], 'campo do CNPJ com o CNPJ selecionado')
    assert.deepEqual(menu.caixas.map(c => c.split(' – ')[0].replace(/ \(.*$/, '')), ['SICAF', 'Simples Nacional'], 'as mesmas caixas da barra')
    await clicarNaJanela(pagina, 'Cancelar')
    // Um documento só nas configurações: só o campo, sem caixas.
    await configurar(r, { documentosCnpj: 'sicaf' })
    await pagina.waitForTimeout(500)
    await clicarNaBarra(pagina, /^Incluir SICAF$/)
    const so = (await esperarJanela(pagina, /CNPJ da empresa/)).janela
    assert.ok(so && so.campos.length === 1 && so.caixas.length === 0, 'um documento só: ' + JSON.stringify(so))
  } finally { await r.fechar() }
})

// v0.49.0 (spec ateste-nao-confiavel, etapa 2, D2): na janela do CNPJ, a nota de empenho (PDF) vale mais que a nota fiscal.
test('T532 – Janela do CNPJ: "CNPJ conferido com a nota de empenho." ou a diferença, com o CNPJ do PDF do empenho', { skip: SEM_EMPENHO }, async () => {
  const copia = processoComEmpenho('empenho-b')
  const r = await abrirNavegador()
  try {
    await configurar(r, { incluirSicaf: 'sempre', documentosCnpj: 'sicaf' })
    const pagina = await abrirSei(r, copia.rel, { arquivos: copia.arquivos })
    await esperarBotao(pagina, /^Incluir SICAF$/)
    const ateste = 'Empresa: CORP TRAVEL VIAGENS E TURISMO CORPORATIVO LTDA\nCNPJ: 05.929.934/0001-26\nNúmero da FATURA: 2094\nEmpenho nº 2026NE000196\n'
    await menuDoCnpj(r, '05.929.934/0001-26', ateste)
    const diferente = await esperarJanela(pagina, /CNPJ diferente da nota de empenho \(47\.363\.565\/0001-05\)\./)
    assert.ok(diferente.janela, 'sem a diferença com o empenho: ' + JSON.stringify(diferente.janelas.map(j => j.texto)) + ' Console: ' + r.consola.filter(l => /empenho|CNPJ/i.test(l)).join(' / '))
    // Digita o CNPJ do empenho: confere (verde).
    await pagina.evaluate(() => {
      const campo = document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelector('input[type="text"]')
      campo.value = '47.363.565/0001-05'
      campo.dispatchEvent(new Event('input'))
    })
    const igual = await esperarJanela(pagina, /CNPJ conferido com a nota de empenho\./)
    assert.ok(igual.janela, 'sem "CNPJ conferido com a nota de empenho.": ' + JSON.stringify(igual.janelas.map(j => j.texto)))
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI')
  } finally { await r.fechar(); copia.apagar() }
})

const CAPA_ERRADA = 'paginas-sei/SEI_IFTO - 3392584 - Capa de Processo.htm'
// O documento salvo abre sozinho, sem a barra do SEI em volta: o link "Editar Conteúdo" é posto na própria página
// (o script procura em window.parent, que aqui é a própria janela) e anota o clique.
const LINK_EDITAR = `document.addEventListener('DOMContentLoaded', () => {
  const a = document.createElement('a')
  a.setAttribute('onclick', 'window.editarConteudoClicado = true; editarConteudo()')
  a.textContent = 'Editar Conteúdo'
  window.editarConteudo = () => {}
  document.body.prepend(a)
})`

test('T133 – Aviso de processo errado na página do documento, com o botão que abre o editor; documento assinado sem aviso', { skip: faltam(CAPA_ERRADA, ATESTE_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await r.contexto.addInitScript(LINK_EDITAR)
    const pagina = await abrirSei(r, CAPA_ERRADA, { acao: 'documento_visualizar' })
    const achado = await esperarEmTexto(pagina, /O documento está no processo/)
    assert.ok(achado, 'sem o aviso do processo. Itens: ' + JSON.stringify(await itensDaExtensao(pagina)) + ' Console: ' + r.consola.join(' | '))
    assert.match(achado.texto, /O documento está no processo 23236\.023326\/2026-94, mas o texto diz 23236\.016968\/2026-37\./)
    const clicou = await pagina.evaluate(() => {
      const q = document.querySelector('[data-extensao-ifto="avisos"]')
      const b = [...q.shadowRoot.querySelectorAll('button')].find(b => /processo no editor/.test(b.textContent))
      if (!b) return 'sem botão'
      b.click()
      return window.editarConteudoClicado === true
    })
    assert.equal(clicou, true, 'o botão do aviso não abriu o editor ("Editar Conteúdo")')
    // Documento assinado: nada aparece.
    const assinado = await abrirSei(r, ATESTE_FATURAS, { acao: 'documento_visualizar' })
    await assinado.waitForTimeout(2000)
    const itens = await itensDaExtensao(assinado)
    assert.deepEqual(itens.filter(i => /processo/.test(i.texto)), [], 'aviso num documento assinado')
  } finally { await r.fechar() }
})

// Lista de assinaturas: cola o texto no painel e clica em "Conferir e começar"; devolve a lista guardada.
const listaGuardada = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('listaAssinaturas')).listaAssinaturas || null)
async function colarLista (r, pagina, texto) {
  await clicarNaBarra(pagina, /^Lista de assinaturas$/)
  await pagina.waitForTimeout(300)
  await pagina.evaluate(texto => {
    const raiz = document.querySelector('[data-extensao-ifto="lista-assinaturas"]').shadowRoot
    const caixa = raiz.querySelector('textarea')
    caixa.value = texto
    caixa.dispatchEvent(new Event('input'))
    ;[...raiz.querySelectorAll('button')].find(b => b.textContent === 'Conferir e começar').click()
  }, texto)
  for (let i = 0; i < 20 && !(await listaGuardada(r)); i++) await pagina.waitForTimeout(250)
  return listaGuardada(r)
}

// v0.43.2: "Ateste Fatura Serviços 3388648" (documento feito no SEI) não tem o número SEI entre parênteses na árvore.
test('T44 – Lista de assinaturas: documentos separados por vírgula (repetido conta uma vez) e intervalo "a" vira um item por documento', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { listaAssinaturas: 'sempre' })
    let pagina = await abrirSei(r, DUAS_FATURAS)
    await esperarBotao(pagina, /^Lista de assinaturas$/)
    const virgulas = await colarLista(r, pagina, '23236.022824/2026-10 - 3384598, 3384598, 3384645, 3384674')
    assert.deepEqual(virgulas.itens.map(i => i.documento), ['3384598', '3384645', '3384674'], 'itens da lista com vírgulas')
    await r.fundo.evaluate(() => chrome.storage.local.remove('listaAssinaturas'))
    pagina = await abrirSei(r, DUAS_FATURAS)
    await esperarBotao(pagina, /^Lista de assinaturas$/)
    await colarLista(r, pagina, '23236.000808/2025-95 - 3365992 a 3388648')
    // Ao abrir o processo do item, a extensão troca o intervalo pelos documentos feitos no SEI (externos ficam de fora).
    pagina = await abrirSei(r, DUAS_FATURAS)
    let lista = null
    for (let i = 0; i < 20; i++) { lista = await listaGuardada(r); if (lista && !lista.itens[0].ate) break; await pagina.waitForTimeout(250) }
    assert.deepEqual(lista.itens.map(i => i.documento), ['3388648'], 'intervalo não virou um item por documento: ' + JSON.stringify(lista.itens) + ' Console: ' + r.consola.join(' | '))
  } finally { await r.fechar() }
})
