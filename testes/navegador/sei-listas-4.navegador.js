// Spec testes-no-navegador (etapa 5): janela das notas sem SICAF/Simples, busca e inclusão no processo (lado do SEI).
// Os sites de fora ficam bloqueados: o resultado da busca é entregue pelo próprio teste (recado sicafPronto do fundo).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, botoesDaBarra, faltam, configurar, fingirPermissao, SALVOS, seiFalso, comConsola, hoje, documentoAberto } = require('./ajudantes.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ATESTE_FATURAS = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS_FATURAS = {
  'Ateste Fatura Serviços 3388648': ATESTE_FATURAS,
  'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf',
  'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf'
}
const SEM_FATURAS = faltam(DUAS_FATURAS, ATESTE_FATURAS, ARQUIVOS_FATURAS['Fatura nº 2094'], ARQUIVOS_FATURAS['Fatura nº 2126'])
const CNPJ = '05929934000126'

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
async function janelasAbertas (pagina) {
  return pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')].map(q => {
    const raiz = q.shadowRoot || q
    const ler = n => n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' || n.hidden ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ')
    return {
      titulo: q.dataset.titulo || '',
      texto: ler(raiz).replace(/\s+/g, ' ').trim(),
      botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim()),
      campos: [...raiz.querySelectorAll('input[type="text"]')].map(c => c.value),
      caixas: [...raiz.querySelectorAll('label.escolha')].map(l => ({ texto: l.textContent.replace(/\s+/g, ' ').trim(), marcada: l.querySelector('input').checked })),
      notas: [...raiz.querySelectorAll('.cartao')].map(c => ({ titulo: (c.querySelector('h2') || {}).textContent, marcada: Boolean((c.querySelector('input.marcar') || {}).checked), avisos: [...c.querySelectorAll('.aviso')].filter(a => !a.hidden).map(a => a.className.replace('aviso ', '') + ': ' + a.textContent.trim()), texto: c.textContent.replace(/\s+/g, ' ').trim() })),
      avisos: [...raiz.querySelectorAll('.aviso')].filter(a => !a.hidden).map(a => a.className.replace('aviso ', '') + ': ' + a.textContent.replace(/\s+/g, ' ').trim())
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
async function clicarNaJanela (pagina, texto) {
  const ok = await pagina.evaluate(texto => {
    for (const q of [...document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')].reverse()) {
      const raiz = q.shadowRoot || q
      const b = [...raiz.querySelectorAll('button')].find(b => b.checkVisibility() && b.textContent.replace(/\s+/g, ' ').trim() === texto)
      if (b) { b.click(); return true }
    }
    return false
  }, texto)
  assert.ok(ok, 'botão "' + texto + '" não encontrado: ' + JSON.stringify(await janelasAbertas(pagina)))
}

const tarefaDoSicaf = r => r.fundo.evaluate(async () => (await chrome.storage.local.get('sicafTarefa')).sicafTarefa || null)

// Texto do botão da barra (title = o que aparece ao parar o mouse).
const tituloDoBotao = (pagina, padrao) => pagina.evaluate(fonte => {
  const barra = document.querySelector('[data-extensao-ifto="barra"]')
  const b = [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => new RegExp(fonte).test(b.textContent.replace(/\s+/g, ' ').trim()))
  return b ? b.title : null
}, padrao.source)

async function abrirJanelaDasNotas (r, arquivo = DUAS_FATURAS, arquivos = ARQUIVOS_FATURAS) {
  const pagina = await abrirSei(r, arquivo, { arquivos })
  const { achado, lista } = await esperarBotao(pagina, /– Buscar$/)
  assert.ok(achado, 'sem o botão das notas. Barra: ' + lista.join(', ') + ' Console: ' + r.consola.join(' | '))
  const dica = await tituloDoBotao(pagina, /– Buscar$/)
  await clicarNaBarra(pagina, /– Buscar$/)
  const { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
  assert.ok(janela, 'janela das notas não abriu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
  return { pagina, janela, botao: achado, dica }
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
const base64 = rel => fs.readFileSync(path.join(SALVOS, rel)).toString('base64')
const PDF_SICAF = 'notas-fiscais/Fatura_2094.pdf' // qualquer PDF: o SICAF de verdade é bloqueado no teste
const PDF_SIMPLES = 'simples-nacional/ConsultaOptantes.pdf'
// O que o fundo entregaria à aba do SEI quando a busca termina (recado sicafPronto), um item por CNPJ.
// itens: { cnpj, sicaf: false (sem PDF) | 'ok', simples: false | 'ok', nome }.
async function entregar (r, itens, idAba) {
  const resultados = itens.map(i => ({
    cnpj: i.cnpj,
    nome: i.nome || 'EMPRESA TESTE LTDA',
    ...(i.sicaf === 'ok' ? { arquivo: base64(PDF_SICAF), nomeDoArquivo: 'Sicaf_' + i.cnpj + '.pdf' } : i.sicaf === 'sem' ? { semSicaf: true } : { erro: 'O SICAF não devolveu o PDF.' }),
    simples: i.simples === 'ok' ? { nome: i.nome || 'EMPRESA TESTE LTDA', situacao: 'optante', arquivo: base64(PDF_SIMPLES), nomeDoArquivo: 'Consulta_' + i.cnpj + '.pdf' } : i.simples === 'sem' ? null : { erro: 'A consulta do Simples Nacional não foi feita.' }
  }))
  await r.fundo.evaluate(async ({ resultados, idAba }) => {
    await chrome.storage.local.remove('sicafTarefa')
    await chrome.tabs.sendMessage(idAba, { tipo: 'sicafPronto', resultados })
  }, { resultados, idAba })
}

test('T47, T52 – Aviso das notas na barra (dica com a nota e a empresa) e janela com a nota, o CNPJ da nota e nenhum aviso vermelho', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const { janela, botao, dica } = await abrirJanelaDasNotas(r)
    assert.equal(botao, '1 empresa sem SICAF ou Simples (2 notas) – Buscar')
    assert.match(dica, /Nota 2094 – /, 'dica sem a nota 2094: ' + dica)
    assert.match(dica, /Nota 2126 – /, 'dica sem a nota 2126: ' + dica)
    assert.deepEqual(janela.notas.map(n => n.texto.includes('CNPJ: 05.929.934/0001-26')), [true, true], 'CNPJ da nota no cartão')
    assert.deepEqual(janela.avisos.filter(a => /^vermelho/.test(a)), [], 'aviso vermelho com nota e ateste iguais')
    // v0.49.0 (ateste-nao-confiavel): sem a nota de empenho na árvore, cada nota traz o aviso amarelo do empenho (D4).
    assert.deepEqual(janela.notas.map(n => n.avisos), [['amarelo: Não encontrei a nota de empenho no processo.'], ['amarelo: Não encontrei a nota de empenho no processo.']], 'avisos nos cartões')
  } finally { await r.fechar() }
})

// Janela das notas → busca → entrega do resultado (como o fundo faria) → janela "Incluir no processo".
async function ateAJanelaDeIncluir (r, pagina, botao, itens) {
  const tarefa = await comecarBusca(r, pagina, botao)
  await entregar(r, itens, tarefa.idAbaSei)
  const { janela, janelas } = await esperarJanela(pagina, /Será incluído/)
  assert.ok(janela, 'janela do que incluir não abriu: ' + JSON.stringify(janelas) + ' Console: ' + r.consola.join(' | '))
  return janela
}

test('T53 – Nota com CNPJ diferente do ateste: vermelho, e só o segundo clique continua; nome da empresa diferente só em amarelo', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    // Outra nota no lugar da 2094: CNPJ, número e nome diferentes dos do ateste.
    const { pagina, janela } = await abrirJanelaDasNotas(r, DUAS_FATURAS, { ...ARQUIVOS_FATURAS, 'Fatura nº 2094': 'notas-fiscais/NOTA_1.pdf' })
    const avisos = janela.notas[0].avisos
    assert.ok(avisos.some(a => /^vermelho: CNPJ diferente: nota 06\.144\.922\/0001-59, ateste 05\.929\.934\/0001-26/.test(a)), 'sem o CNPJ diferente em vermelho: ' + avisos.join(' | '))
    assert.ok(avisos.some(a => /^amarelo: Nome da empresa do ateste/.test(a)), 'nome diferente deveria ser amarelo: ' + avisos.join(' | '))
    assert.equal(avisos.filter(a => /^vermelho/.test(a) && /Nome da empresa/.test(a)).length, 0, 'nome da empresa em vermelho')
    const escolher = janela.botoes.find(b => /^Buscar SICAF e Simples/.test(b))
    // O CNPJ de cada nota é escolhido na janela (da nota ou do ateste).
    await pagina.evaluate(() => document.querySelector('[data-extensao-ifto="janela"]').shadowRoot.querySelector('input[type="radio"]').click())
    await clicarNaJanela(pagina, escolher)
    let j = (await janelasAbertas(pagina)).pop()
    assert.ok(j.botoes.includes('Continuar mesmo assim'), 'o primeiro clique deveria trocar o botão: ' + j.botoes.join(', '))
    assert.equal(await tarefaDoSicaf(r), null, 'a busca começou no primeiro clique')
    await clicarNaJanela(pagina, 'Continuar mesmo assim')
    j = (await janelasAbertas(pagina)).pop()
    assert.ok(j.botoes.includes('Sim, continuar mesmo assim'), 'CNPJ diferente pede uma segunda confirmação: ' + j.botoes.join(', '))
    assert.equal(await tarefaDoSicaf(r), null, 'a busca começou no segundo clique')
    await clicarNaJanela(pagina, 'Sim, continuar mesmo assim')
    const pergunta = await esperarJanela(pagina, /não (está|estão) respondendo/)
    assert.ok(pergunta.janela, 'o terceiro clique deveria começar a busca: ' + JSON.stringify(pergunta.janelas) + ' Console: ' + r.consola.join(' | '))
  } finally { await r.fechar() }
})

test('T54 – Nota escaneada (só imagem): aviso (vermelho sem nota de empenho) e campo para digitar o CNPJ', { skip: SEM_FATURAS || faltam('notas-fiscais/nfifto29_09.pdf') }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const { janela } = await abrirJanelaDasNotas(r, DUAS_FATURAS, { ...ARQUIVOS_FATURAS, 'Fatura nº 2094': 'notas-fiscais/nfifto29_09.pdf' })
    // v0.49.0 (ateste-nao-confiavel, D10): sem a nota de empenho no processo, a nota em imagem tem aviso vermelho.
    assert.deepEqual(janela.notas[0].avisos, ['vermelho: Nota em imagem e sem nota de empenho: CNPJ só do ateste.', 'amarelo: Não encontrei a nota de empenho no processo.'], comConsola(r, janela.notas[0]))
    assert.equal(janela.campos[0], '', 'campo "outro CNPJ" para digitar') // os outros campos são o do número SEI da nota de empenho (v0.49.0)
    assert.match(janela.notas[0].texto, /05\.929\.934\/0001-26 \(da nota\)/, 'CNPJ do ateste como opção')
  } finally { await r.fechar() }
})

test('T58, T59, T88 – Incluir Sicaf, Consulta e um Anexo por nota; a nota desmarcada não ganha nada', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await seiFalso(r)
    // T88: desmarcada, a 2126 fica de fora da busca e do que será incluído.
    let { pagina } = await abrirJanelaDasNotas(r)
    await desmarcarNota(pagina, '2126')
    let janela = await ateAJanelaDeIncluir(r, pagina, 'Buscar SICAF e Simples de 1 empresa (1 nota)', [{ cnpj: CNPJ, sicaf: 'ok', simples: 'ok' }])
    assert.deepEqual(janela.texto.match(/Anexo Instrumento de Cobrança Fatura nº \d+/g), ['Anexo Instrumento de Cobrança Fatura nº 2094'], 'só a nota marcada ganha Anexo: ' + janela.texto)
    await clicarNaJanela(pagina, 'Cancelar')
    // T58, T59: as duas notas da mesma empresa.
    await r.fundo.evaluate(() => chrome.storage.local.remove('sicafTarefa'))
    ;({ pagina } = await abrirJanelaDasNotas(r))
    janela = await ateAJanelaDeIncluir(r, pagina, 'Buscar SICAF e Simples de 1 empresa (2 notas)', [{ cnpj: CNPJ, sicaf: 'ok', simples: 'ok' }])
    assert.match(janela.texto, /Sicaf EMPRESA TESTE LTDA \(com o PDF\) Consulta Simples Nacional EMPRESA TESTE LTDA \(com o PDF\) Anexo Instrumento de Cobrança Fatura nº 2094 Anexo Instrumento de Cobrança Fatura nº 2126/, 'ordem e nomes: ' + janela.texto)
    assert.deepEqual(r.salvos, [], 'gravou no SEI antes do clique em Incluir')
    await clicarNaJanela(pagina, 'Incluir no processo (4)')
    const pronto = await esperarJanela(pagina, /Pronto\. Incluídos/)
    assert.ok(pronto.janela, 'sem o "Pronto": ' + JSON.stringify(pronto.janelas) + ' Console: ' + r.consola.join(' | '))
    // O SEI falso lê o formulário (iso-8859-1) como UTF-8: letras com acento viram o mesmo sinal nos dois lados.
    const semAcento = t => t.replace(/[^ -~]/g, '?')
    assert.deepEqual(r.salvos.map(s => semAcento(s.txtNomeArvore)), ['EMPRESA TESTE LTDA', 'Simples Nacional EMPRESA TESTE LTDA', semAcento('Instrumento de Cobrança Fatura nº 2094'), semAcento('Instrumento de Cobrança Fatura nº 2126')], 'nomes na árvore')
    assert.deepEqual(r.salvos.map(s => Boolean(s.hdnAnexos)), [true, true, false, false], 'PDF no Sicaf e na Consulta; Anexos em branco')
    for (const s of r.salvos) {
      assert.equal(s.txtDataElaboracao, hoje(), 'data de hoje')
      assert.equal(s.rdoFormato, 'N', 'Nato-digital')
      assert.equal(s.rdoNivelAcesso, '0', 'Público')
    }
  } finally { await r.fechar() }
})

// Lugar e altura da janela da extensão (shadow DOM) e onde fica o título (para arrastar).
const caixaDaJanela = pagina => pagina.evaluate(() => {
  const j = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('.janela')
  const b = j.getBoundingClientRect()
  const t = j.querySelector('.titulo').getBoundingClientRect()
  return { x: b.x, y: b.y, altura: b.height, tx: t.x + 10, ty: t.y + t.height / 2 }
})

test('T70 – Janela das notas não bloqueia o SEI: "Ver a nota" e a árvore abrem ao lado, a janela se move e o "–" a recolhe', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const { pagina } = await abrirJanelaDasNotas(r)
    assert.equal(documentoAberto(pagina), null, 'já havia documento aberto')
    await clicarNaJanela(pagina, 'Ver a nota')
    for (let i = 0; i < 40 && !documentoAberto(pagina); i++) await pagina.waitForTimeout(150)
    const nota = documentoAberto(pagina)
    assert.ok(nota, 'a nota não abriu ao lado da árvore. Console: ' + r.consola.join(' | '))
    // Um documento da árvore: o clique abre ao lado, com a janela ainda aberta.
    const outro = await pagina.evaluate(atual => {
      const doc = document.getElementById('ifrArvore').contentDocument
      const a = [...doc.querySelectorAll('a[id^="anchor"]')].find(a => /id_documento=\d+/.test(a.href) && !a.href.includes('id_documento=' + atual))
      if (!a) return null
      a.click()
      return /id_documento=(\d+)/.exec(a.href)[1]
    }, nota)
    assert.ok(outro, 'sem outro documento na árvore para clicar')
    for (let i = 0; i < 40 && documentoAberto(pagina) !== outro; i++) await pagina.waitForTimeout(150)
    assert.equal(documentoAberto(pagina), outro, 'o documento da árvore não abriu')
    assert.ok((await janelasAbertas(pagina)).length, 'a janela das notas fechou')
    // Arrastar pelo título.
    const antes = await caixaDaJanela(pagina)
    await pagina.mouse.move(antes.tx, antes.ty)
    await pagina.mouse.down()
    await pagina.mouse.move(antes.tx - 150, antes.ty + 60, { steps: 8 })
    await pagina.mouse.up()
    const depois = await caixaDaJanela(pagina)
    assert.ok(Math.abs(depois.x - antes.x) > 100 || Math.abs(depois.y - antes.y) > 40, `a janela não mudou de lugar: ${JSON.stringify([antes, depois])}`)
    // "–" recolhe até o título; outro clique abre.
    await clicarNaJanela(pagina, '–')
    const recolhida = await caixaDaJanela(pagina)
    assert.ok(recolhida.altura < depois.altura / 2, `o "–" não recolheu a janela: ${depois.altura} → ${recolhida.altura}`)
    await clicarNaJanela(pagina, '–')
    assert.ok((await caixaDaJanela(pagina)).altura > recolhida.altura * 2, 'o segundo clique não abriu a janela')
  } finally { await r.fechar() }
})

test('T92 – SICAF pulado: a janela lista o Sicaf sem PDF, a Consulta e os Anexos; o Sicaf vai primeiro, sem PDF', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await seiFalso(r)
    const { pagina } = await abrirJanelaDasNotas(r)
    const tarefa = await comecarBusca(r, pagina, 'Buscar SICAF e Simples de 1 empresa (2 notas)')
    await clicarNaJanela(pagina, 'Pular este site')
    let depois = null
    for (let i = 0; i < 40 && !(depois && depois.fase === 'simples'); i++) { await pagina.waitForTimeout(150); depois = await tarefaDoSicaf(r) }
    assert.equal(depois && depois.fase, 'simples', 'depois de pular o SICAF, a busca deveria seguir no Simples. Console: ' + r.consola.join(' | '))
    await entregar(r, [{ cnpj: CNPJ, sicaf: 'erro', simples: 'ok' }], tarefa.idAbaSei)
    const { janela, janelas } = await esperarJanela(pagina, /Será incluído/)
    assert.ok(janela, 'janela do que incluir não abriu: ' + JSON.stringify(janelas))
    assert.match(janela.texto, /Sicaf EMPRESA TESTE LTDA – sem PDF \(complete depois[^)]*\) Consulta Simples Nacional EMPRESA TESTE LTDA \(com o PDF\) Anexo Instrumento de Cobrança Fatura nº 2094 Anexo/, 'lista da janela: ' + janela.texto)
    await clicarNaJanela(pagina, 'Incluir no processo (4)')
    const pronto = await esperarJanela(pagina, /Pronto\. Incluídos/)
    assert.ok(pronto.janela, 'sem o "Pronto": ' + JSON.stringify(pronto.janelas))
    assert.deepEqual(r.salvos.map(s => [s.txtNomeArvore.slice(0, 18), Boolean(s.hdnAnexos)]), [['EMPRESA TESTE LTDA', false], ['Simples Nacional E', true], ['Instrumento de Cob', false], ['Instrumento de Cob', false]], 'ordem e PDFs')
  } finally { await r.fechar() }
})

// Escreve no campo do CNPJ da janela "Incluir SICAF" (a extensão põe a máscara e confere a cada letra).
const digitarCnpj = (pagina, texto) => pagina.evaluate(texto => {
  const campo = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('input[type="text"]')
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
}, texto)
const OUTRA_UNIDADE = "document.addEventListener('DOMContentLoaded', () => { const u = document.getElementById('lnkInfraUnidade'); if (u) u.textContent = 'PAL' }, { capture: true, once: true })"

test('T51, T61 – Incluir SICAF em outra unidade: CNPJ errado em vermelho, CNPJ certo busca e só o Sicaf com PDF é incluído', { skip: faltam(DUAS_FATURAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    await seiFalso(r)
    await r.contexto.addInitScript(OUTRA_UNIDADE)
    await configurar(r, { incluirSicaf: 'sempre', documentosCnpj: 'sicaf' })
    const pagina = await abrirSei(r, DUAS_FATURAS)
    const { achado, lista } = await esperarBotao(pagina, /^Incluir SICAF$/)
    assert.ok(achado, 'sem "Incluir SICAF": ' + lista.join(', '))
    assert.ok(!lista.some(b => /– Buscar$/.test(b)), 'o aviso das notas aparece fora da CGOC (T48): ' + lista.join(', '))
    await clicarNaBarra(pagina, /^Incluir SICAF$/)
    let { janela } = await esperarJanela(pagina, /CNPJ da empresa/)
    assert.ok(janela, 'a janela do CNPJ não abriu')
    await digitarCnpj(pagina, '05929934000127')
    janela = (await janelasAbertas(pagina)).pop()
    assert.ok(janela.avisos.some(a => /^vermelho: CNPJ com número errado/.test(a)), 'CNPJ errado: ' + janela.avisos.join(' | '))
    await digitarCnpj(pagina, '05929934000126')
    janela = (await janelasAbertas(pagina)).pop()
    assert.ok(janela.avisos.some(a => /^verde: CNPJ válido\./.test(a)), 'CNPJ certo: ' + janela.avisos.join(' | '))
    assert.deepEqual(janela.campos, ['05.929.934/0001-26'], 'máscara do CNPJ')
    const tarefa = await comecarBusca(r, pagina, 'Incluir')
    assert.deepEqual([tarefa.doSicaf, tarefa.doSimples.length], [[CNPJ], 0], 'busca só deste CNPJ')
    await entregar(r, [{ cnpj: CNPJ, sicaf: 'ok', simples: 'sem' }], tarefa.idAbaSei)
    const { janela: lista2, janelas } = await esperarJanela(pagina, /Será incluído/)
    assert.ok(lista2, 'janela do que incluir não abriu: ' + JSON.stringify(janelas))
    assert.match(lista2.texto, /Sicaf EMPRESA TESTE LTDA \(com o PDF\)/)
    assert.doesNotMatch(lista2.texto, /Consulta|Anexo/, 'só o Sicaf fora da CGOC: ' + lista2.texto)
    await clicarNaJanela(pagina, 'Incluir no processo (1)')
    for (let i = 0; i < 40 && !r.salvos.length; i++) await pagina.waitForTimeout(150)
    await pagina.waitForTimeout(500)
    assert.ok(r.salvos.length, 'nada gravado. Janelas: ' + JSON.stringify(await janelasAbertas(pagina)) + ' Console: ' + r.consola.join(' | '))
    assert.deepEqual(r.salvos.map(s => [s.txtNomeArvore, Boolean(s.hdnAnexos)]), [['EMPRESA TESTE LTDA', true]])
  } finally { await r.fechar() }
})

test('T48 – Sem aviso das notas fora da CGOC e em processo sem notas', { skip: faltam(DUAS_FATURAS, 'paginas-sei/SEI - 23236.005567_2026-51.html') }, async () => {
  const r = await abrirNavegador()
  try {
    // Fora da CGOC o aviso não aparece, mesmo com notas sem SICAF.
    await r.contexto.addInitScript(OUTRA_UNIDADE)
    await configurar(r, { incluirSicaf: 'sempre' })
    let pagina = await abrirSei(r, DUAS_FATURAS, { arquivos: ARQUIVOS_FATURAS })
    const { lista } = await esperarBotao(pagina, /^Incluir SICAF$/)
    await pagina.waitForTimeout(3000)
    assert.ok(lista.length && !(await botoesDaBarra(pagina)).some(b => /– Buscar$/.test(b)), 'aviso fora da CGOC')
    // Processo sem notas: nenhum aviso.
    pagina = await abrirSei(r, 'paginas-sei/SEI - 23236.005567_2026-51.html')
    await pagina.waitForTimeout(3000)
    assert.ok(!(await botoesDaBarra(pagina)).some(b => /– Buscar$/.test(b)), 'aviso em processo sem notas')
  } finally { await r.fechar() }
})
