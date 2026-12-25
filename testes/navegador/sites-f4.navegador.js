// Grupo F (spec testes-no-navegador): valores das notas e do empenho (T529–T539) na janela das notas e no Instrumento de Cobrança.
// Processo das duas faturas (copiado e editado, apagado no fim de cada teste); PDFs salvos de notas e de empenho.
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const assert = require('node:assert')
const DANFES = require('../dados/danfe-produtos.json')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, comConsola, copiarProcesso, SALVOS, lerSalvo, respostaHtml, esquecerLeituras } = require('./ajudantes.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ATESTE_FATURAS = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS_FATURAS = {
  'Ateste Fatura Serviços 3388648': ATESTE_FATURAS,
  'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf',
  'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf'
}
const EMPENHO_PDF = 'paginas-sei/NE_158336_2026NE000196_v002_47363565000105_20261029164339.pdf'
const SEM_EMPENHO = faltam(DUAS_FATURAS, ATESTE_FATURAS, EMPENHO_PDF, ARQUIVOS_FATURAS['Fatura nº 2094'], ARQUIVOS_FATURAS['Fatura nº 2126'])

// Cópia do processo em que o documento "Ordem Bancária … NF 2059" vira "Empenho 2026NE196" (PDF = nota de empenho salva) e o ateste
// cita o empenho 2026NE196 para a fatura 2094. "notas" troca os PDFs das faturas.
function processoComEmpenho (sufixo, { notas = {}, semEmpenho = false, numero = '196', pdf = EMPENHO_PDF, tambem = null } = {}) {
  const trocas = [[/Ordem Banc.ria CORP TRAVEL - NF 2059 \(3365992\)/g, `Empenho 2026NE${numero} (3365992)`]]
  // Segundo empenho no processo (o da nota, quando o ateste cita outro).
  if (tambem) trocas.push([/Ordem Banc.ria CORP TRAVEL - NF 2058 \(3365994\)/g, `Empenho 2026NE${tambem.numero} (3365994)`])
  const processo = copiarProcesso(DUAS_FATURAS, sufixo, trocas)
  const copiaAteste = ATESTE_FATURAS.replace('controlador_VP6-.html', `controlador_VP6-${sufixo}.html`)
  const ateste = fs.readFileSync(path.join(SALVOS, ATESTE_FATURAS), 'latin1')
  const editado = ateste.replace('1583362026NE000020', `2026NE000${numero}`).replace('1583362026NE000120', '2026NE000120')
  assert.notEqual(editado, ateste, 'não achei o empenho do ateste')
  fs.writeFileSync(path.join(SALVOS, copiaAteste), editado, 'latin1')
  const arquivos = { ...ARQUIVOS_FATURAS, ...notas, 'Ateste Fatura Serviços 3388648': copiaAteste }
  if (!semEmpenho) arquivos[`Empenho 2026NE${numero}`] = pdf
  if (tambem) arquivos[`Empenho 2026NE${tambem.numero}`] = tambem.pdf
  return { rel: processo.rel, arquivos, apagar: () => { processo.apagar(); fs.rmSync(path.join(SALVOS, copiaAteste), { force: true }) } }
}

// Abre o processo, a janela das notas e devolve a janela (texto, avisos vermelhos e amarelos).
async function janelaDasNotas (r, copia) {
  const pag = await abrirSei(r, copia.rel, { arquivos: copia.arquivos })
  const fim = Date.now() + 15000
  while (Date.now() < fim && !(await botoesDaBarra(pag)).some(b => /– Buscar$/.test(b))) await pag.waitForTimeout(250)
  await pag.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => /– Buscar$/.test(b.textContent)).click())
  let janela = null
  while (Date.now() < fim + 15000 && !janela) {
    janela = await pag.evaluate(() => {
      const q = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
      if (!q || !/Buscar SICAF e Simples/.test(q.shadowRoot.textContent)) return null
      const raiz = q.shadowRoot
      return { texto: raiz.textContent.replace(/\s+/g, ' ').trim(), vermelhos: [...raiz.querySelectorAll('.aviso.vermelho')].filter(a => !a.hidden).map(a => a.textContent.replace(/\s+/g, ' ').trim()), amarelos: [...raiz.querySelectorAll('.aviso.amarelo')].filter(a => !a.hidden).map(a => a.textContent.replace(/\s+/g, ' ').trim()) }
    })
    if (!janela) await pag.waitForTimeout(250)
  }
  assert.ok(janela, comConsola(r, 'janela das notas não abriu'))
  return { pag, janela }
}

const NOTA_IMAGEM = { 'Fatura nº 2094': 'notas-fiscais/Nota_Fiscal_Qualividros-img.pdf' }

test('T536 – Nota fiscal em imagem: com a nota de empenho, aviso amarelo usando o CNPJ dela; sem a nota de empenho, aviso vermelho com o CNPJ só do ateste', { skip: SEM_EMPENHO || faltam(NOTA_IMAGEM['Fatura nº 2094']) }, async () => {
  for (const [sufixo, semEmpenho] of [['f4a', false], ['f4b', true]]) {
    const copia = processoComEmpenho(sufixo, { notas: NOTA_IMAGEM, semEmpenho })
    const r = await abrirNavegador()
    try {
      const { janela } = await janelaDasNotas(r, copia)
      if (!semEmpenho) assert.ok(janela.amarelos.includes('Nota em imagem: usei o CNPJ da nota de empenho.'), 'com o empenho: ' + JSON.stringify(janela.amarelos))
      else {
        assert.ok(janela.vermelhos.includes('Nota em imagem e sem nota de empenho: CNPJ só do ateste.'), 'sem o empenho: ' + JSON.stringify([janela.vermelhos, janela.amarelos]))
        assert.ok(!janela.amarelos.includes('Nota em imagem: usei o CNPJ da nota de empenho.'), 'aviso do empenho sem ter o empenho')
      }
    } finally { await r.fechar(); copia.apagar() }
  }
})

// A nota (DANFE NotaFiscal.pdf, no lugar da fatura 2094) vale R$ 15.704,29, material (339030): o empenho 2026NE196 tem R$ 3.182,65 e o
// 2026NE103 tem R$ 24.868,02. Só há empenhos de material salvos: o amarelo "precisa de reforço" do serviço não dá para testar aqui.
const NOTA_DANFE = { 'Fatura nº 2094': 'notas-fiscais/NotaFiscal.pdf' }
const EMPENHO_103 = 'notas-fiscais/NE_158336_2026NE000103_v002_34386298000131_20260525175954.pdf'
test('T534 – Nota de valor maior que o empenho de material: aviso vermelho "acima do empenho"; valor menor ou igual: nenhum aviso', { skip: SEM_EMPENHO || faltam(NOTA_DANFE['Fatura nº 2094'], EMPENHO_103) }, async () => {
  const maior = processoComEmpenho('f4c', { notas: NOTA_DANFE })
  const menor = processoComEmpenho('f4d', { notas: NOTA_DANFE, numero: '103', pdf: EMPENHO_103 })
  const r = await abrirNavegador()
  try {
    const a = await janelaDasNotas(r, maior)
    assert.ok(a.janela.vermelhos.some(v => /^Nota 2094 \(R\$ 15\.704,29\) acima do empenho 2026NE196 \(R\$ 3\.182,65\)\.$/.test(v)), comConsola(r, [a.janela.vermelhos, a.janela.amarelos]))
    await a.pag.close()
    await esquecerLeituras(r) // o mesmo número SEI com outro PDF
    const b = await janelaDasNotas(r, menor)
    assert.ok(![...b.janela.vermelhos, ...b.janela.amarelos].some(v => /acima do empenho|reforço/.test(v)), 'aviso com valor menor: ' + JSON.stringify([b.janela.vermelhos, b.janela.amarelos]))
    assert.ok(r.consola.some(l => /lida Empenho 2026NE103.*valor: 24\.868,02/.test(l)), 'o empenho maior não foi lido')
  } finally { await r.fechar(); maior.apagar(); menor.apagar() }
})

// ---------- Notas com a conta errada (T529, T530) ----------
// PDF de uma página com cada trecho de texto na posição dada (x, y em pontos, Helvetica): refaz a tabela de produtos de uma DANFE
// real (testes/dados/danfe-produtos.json) e acrescenta o cabeçalho que a extensão lê (CNPJ, valor total). Salvo em ferramentas-de-teste
// durante o teste, com o nome pedido.
function pdfPosicionado (trechos) {
  const esc = t => t.replace(/[\\()]/g, c => '\\' + c).replace(/[^\x20-\x7e]/g, c => '\\' + c.charCodeAt(0).toString(8).padStart(3, '0'))
  const conteudo = trechos.map(t => `BT /F1 ${t.tam || 6} Tf ${t.x} ${t.y} Td (${esc(t.t)}) Tj ET`).join('\n')
  const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(conteudo, 'latin1')} >>\nstream\n${conteudo}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
  let pdf = '%PDF-1.4\n'
  const posicoes = objetos.map((o, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return p })
  const xref = pdf.length
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n` + posicoes.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}
// DANFE "cameras" (1 item: 7 × R$ 285,00 = R$ 1.995,00) com o total do item e o total da nota que a pessoa quiser.
function danfeDeCameras (nome, { totalItem = '1.995,00', totalNota = '1.995,00', empenho = '' } = {}) {
  const itens = DANFES.cameras.map(i => ({ ...i, t: i.t === '1.995,00' && i.x > 0 ? totalItem : i.t }))
  const trechos = itens.map(i => ({ t: i.t, x: i.x, y: i.y }))
  trechos.push({ t: 'DANFE', x: 20, y: 800, tam: 10 }, { t: 'CNPJ 05.929.934/0001-26', x: 20, y: 780 }, { t: 'VALOR TOTAL DA NOTA', x: 300, y: 300 }, { t: totalNota, x: 450, y: 300 })
  if (empenho) trechos.push({ t: 'Nota de Empenho: ' + empenho, x: 20, y: 760 })
  const rel = `notas-fiscais/${nome}.pdf`
  fs.writeFileSync(path.join(SALVOS, rel), pdfPosicionado(trechos))
  return { rel, apagar: () => fs.rmSync(path.join(SALVOS, rel), { force: true }) }
}

test('T529 – Nota com a conta dos itens errada: aviso vermelho com o item e com a soma, "Peça à empresa outra nota fiscal."; nota certa não mostra nada novo; dá para continuar', { skip: SEM_EMPENHO }, async () => {
  const contas = /Peça à empresa outra nota fiscal\./
  const errada = danfeDeCameras('f4-danfe-conta', { totalItem: '2.095,00', totalNota: '2.095,00' })
  const soma = danfeDeCameras('f4-danfe-soma', { totalNota: '2.195,00' })
  const certa = danfeDeCameras('f4-danfe-certa')
  const procs = [['f4e', errada], ['f4f', soma], ['f4g', certa]].map(([suf, nota]) => processoComEmpenho(suf, { notas: { 'Fatura nº 2094': nota.rel }, semEmpenho: true }))
  const r = await abrirNavegador()
  try {
    const um = await janelaDasNotas(r, procs[0])
    assert.ok(um.janela.vermelhos.includes('Item 1: 7 × R$ 285,00 = R$ 1.995,00, mas a nota diz R$ 2.095,00. Peça à empresa outra nota fiscal.'), comConsola(r, um.janela.vermelhos))
    assert.ok(/Buscar SICAF e Simples/.test(um.janela.texto), 'não dá para continuar')
    await um.pag.close()
    await esquecerLeituras(r) // o mesmo número SEI com outro PDF
    const dois = await janelaDasNotas(r, procs[1])
    assert.ok(dois.janela.vermelhos.includes('Os itens somam R$ 1.995,00, mas a nota é R$ 2.195,00. Peça à empresa outra nota fiscal.'), comConsola(r, dois.janela.vermelhos))
    await dois.pag.close()
    await esquecerLeituras(r)
    const tres = await janelaDasNotas(r, procs[2])
    assert.ok(![...tres.janela.vermelhos, ...tres.janela.amarelos].some(v => contas.test(v) || /itens somam|Item \d+:/.test(v)), 'aviso de conta numa nota certa: ' + JSON.stringify(tres.janela.vermelhos))
  } finally { await r.fechar(); procs.forEach(p => p.apagar()); [errada, soma, certa].forEach(n => n.apagar()) }
})

// Ateste 2094 cita o empenho 2026NE196 e a nota fiscal cita o 2026NE195 (os dois PDFs de empenho estão no processo).
test('T535 – Empenhos diferentes no ateste e na nota: aviso "Empenho diferente" e a escolha entre os dois, com o que confere com o valor marcado', { skip: SEM_EMPENHO || faltam('notas-fiscais/empenho-2026NE195.pdf') }, async () => {
  const nota = danfeDeCameras('f4-danfe-emp', { empenho: '2026NE000195' })
  const copia = processoComEmpenho('f4h', { notas: { 'Fatura nº 2094': nota.rel }, tambem: { numero: '195', pdf: 'notas-fiscais/empenho-2026NE195.pdf' } })
  const r = await abrirNavegador()
  try {
    const { pag, janela } = await janelaDasNotas(r, copia)
    assert.ok(janela.vermelhos.includes('Empenho diferente: nota 2026NE195, ateste 2026NE196, 2026NE120.'), 'aviso nota x ateste: ' + JSON.stringify(janela.vermelhos))
    assert.ok(janela.vermelhos.includes('Empenho diferente: nota 2026NE195, nota de empenho 2026NE196.'), 'aviso nota x nota de empenho: ' + JSON.stringify(janela.vermelhos))
    assert.ok(janela.amarelos.some(a => /^Empenhos achados: 2026NE196, 2026NE195\. O 2026NE196 confere com o valor\. Marque os que valem para a NF 2094:$/.test(a)), 'sem a escolha: ' + JSON.stringify(janela.amarelos))
    const opcoes = await pag.evaluate(() => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('input[type="radio"], input[type="checkbox"]')].filter(i => i.closest('label')).map(i => ({ texto: i.closest('label').textContent.replace(/\s+/g, ' ').trim(), marcada: i.checked })))
    assert.deepEqual(opcoes.filter(o => /^2026NE/.test(o.texto)), [{ texto: '2026NE196 – R$ 3.182,65', marcada: true }, { texto: '2026NE195 – R$ 1.894,53', marcada: false }], JSON.stringify(opcoes))
  } finally { await r.fechar(); copia.apagar(); nota.apagar() }
})

// ---------- Instrumento de Cobrança no SEI (T537, parte) ----------
const CONTRATO_SALVO = { id: '144271', processo: '23236.000808/2025-95', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2025', cnpj: '', fornecedor: 'CORP TRAVEL VIAGENS E TURISMO CORPORATIVO LTDA' }
async function janelaDoIc (r, copia, config = {}) {
  await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO_SALVO], ...config })
  const pag = await abrirSei(r, copia.rel, { arquivos: copia.arquivos })
  const fim = Date.now() + 15000
  while (Date.now() < fim && !(await botoesDaBarra(pag)).includes('Instrumento de Cobrança')) await pag.waitForTimeout(250)
  await pag.evaluate(() => [...document.querySelector('[data-extensao-ifto="barra"]').shadowRoot.querySelectorAll('.botoes button')].find(b => b.textContent.trim() === 'Instrumento de Cobrança').click())
  let janela = null
  while (Date.now() < fim + 20000 && !janela) {
    janela = await pag.evaluate(() => {
      const q = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
      if (!q || !/Instrumento de Cobran/.test(q.dataset.titulo || q.shadowRoot.textContent)) return null
      const raiz = q.shadowRoot
      return { titulo: q.dataset.titulo, texto: (raiz.querySelector('.corpo') || raiz).textContent.replace(/\s+/g, ' ').trim(), vermelhos: [...raiz.querySelectorAll('.aviso.vermelho')].map(a => a.textContent.replace(/\s+/g, ' ').trim()), amarelos: [...raiz.querySelectorAll('.aviso.amarelo')].map(a => a.textContent.replace(/\s+/g, ' ').trim()), botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()) }
    })
    if (janela && /Lendo as notas|Procurando/.test(janela.texto) && Date.now() < fim + 15000) janela = null
    if (!janela) await pag.waitForTimeout(300)
  }
  return { pag, janela }
}
// Escolhe a nota (o processo tem duas) e devolve a janela do Instrumento de Cobrança com os avisos dela.
async function icDaNota (r, copia, nota) {
  const { pag, janela } = await janelaDoIc(r, copia)
  assert.ok(janela && janela.botoes.some(b => b.startsWith('Nota ' + nota)), comConsola(r, janela))
  await pag.evaluate(n => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('Nota ' + n)).click(), nota)
  let lida = null
  for (let i = 0; i < 60 && !lida; i++) {
    await pag.waitForTimeout(250)
    lida = await pag.evaluate(n => {
      const q = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
      const corpo = q && q.shadowRoot.querySelector('.corpo').textContent.replace(/\s+/g, ' ').trim()
      if (!corpo || !corpo.startsWith('Nota ' + n + ' – Contrato')) return null
      return { texto: corpo, vermelhos: [...q.shadowRoot.querySelectorAll('.aviso.vermelho')].map(a => a.textContent.replace(/\s+/g, ' ').trim()), amarelos: [...q.shadowRoot.querySelectorAll('.aviso.amarelo')].map(a => a.textContent.replace(/\s+/g, ' ').trim()) }
    }, nota)
  }
  assert.ok(lida, comConsola(r, 'a janela do Instrumento de Cobrança não mostrou a nota'))
  return lida
}

// Só o lado do SEI: a janela do Instrumento de Cobrança traz os avisos do empenho. O cadastro preenchido no Contratos.gov.br
// (empenho do PDF) fica para o teste manual.
test('Instrumento de Cobrança com a nota de empenho no processo: a janela mostra os avisos do empenho (parte do T537, lado do SEI)', { skip: SEM_EMPENHO }, async () => {
  const copia = processoComEmpenho('f4i')
  const r = await abrirNavegador()
  try {
    const ic = await icDaNota(r, copia, '2094')
    assert.ok(ic.vermelhos.includes('CNPJ diferente da nota de empenho: ateste 05.929.934/0001-26, empenho 47.363.565/0001-05.'), JSON.stringify(ic.vermelhos))
    assert.ok(r.consola.some(l => /lida Empenho 2026NE196/.test(l)), 'o empenho não foi lido')
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI')
  } finally { await r.fechar(); copia.apagar() }
})

test('Instrumento de Cobrança com a conta dos itens errada: a janela traz o aviso vermelho da nota (parte do T530, lado do SEI)', { skip: SEM_EMPENHO }, async () => {
  const nota = danfeDeCameras('f4-danfe-ic', { totalItem: '2.095,00', totalNota: '2.095,00' })
  const copia = processoComEmpenho('f4j', { notas: { 'Fatura nº 2094': nota.rel }, semEmpenho: true })
  const r = await abrirNavegador()
  try {
    const ic = await icDaNota(r, copia, '2094')
    assert.ok(ic.vermelhos.some(v => /Item 1: 7 × R\$ 285,00 = R\$ 1\.995,00, mas a nota diz R\$ 2\.095,00\./.test(v)), 'sem o aviso da conta: ' + JSON.stringify(ic.vermelhos))
  } finally { await r.fechar(); copia.apagar(); nota.apagar() }
})

// ---------- T539: Tipo Lista sugerido para nota de material (lado do site) ----------
// O recado que o SEI guarda ao abrir a lista de contratos de uma nota de material traz material: true (sicaf-ic.js); aqui ele é
// guardado como o SEI faz e a tela de cadastro do Contratos.gov.br decide o "Tipo Lista" da caixa "Salvar este contrato?".
const CADASTRO = 'paginas-contratos-instrumento-cobranca/Adicionar Instrumentos de cobrança __ Contratos.gov.br.html'
async function tipoListaNoCadastro (r, material) {
  await r.fundo.evaluate(m => chrome.storage.local.set({ icProcessoPendente: { quando: Date.now(), processo: '23236.010039/2022-91', material: m } }), material)
  const site = await r.contexto.newPage()
  site.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  await site.goto('https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca/create', { waitUntil: 'load' })
  let tipo = null
  for (let i = 0; i < 60 && tipo === null; i++) {
    await site.waitForTimeout(250)
    tipo = await site.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="salvar-contrato"]'); const sel = h && h.shadowRoot.querySelector('select'); return sel ? { valor: sel.value, trocavel: !sel.disabled, opcoes: sel.options.length } : null })
  }
  assert.ok(tipo, comConsola(r, 'a caixa "Salvar este contrato?" não apareceu'))
  await site.close()
  return tipo
}
test('Tipo Lista da caixa "Salvar este contrato?": FORNECIMENTO DE BENS para nota de material, "Escolha…" para as outras (parte do T539, lado do site)', { skip: faltam(CADASTRO) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), rota => {
      if (/\/instrumento-cobranca\/create$/.test(new URL(rota.request().url()).pathname)) return rota.fulfill(respostaHtml(lerSalvo(CADASTRO)))
      return rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body></body></html>' })
    })
    const material = await tipoListaNoCadastro(r, true)
    assert.equal(material.valor, 'FORNECIMENTO DE BENS', 'nota de material')
    assert.ok(material.trocavel && material.opcoes > 2, 'dá para trocar: ' + JSON.stringify(material))
    assert.ok(r.consola.some(l => /Tipo Lista sugerido \(nota de material\): FORNECIMENTO DE BENS/.test(l)), comConsola(r, 'linha do console'))
    assert.equal((await tipoListaNoCadastro(r, false)).valor, '', 'nota que não é de material')
  } finally { await r.fechar() }
})

test('T800 – Nota lida uma vez: ao reabrir o processo vale o que ficou guardado; "Ler novamente" lê outra vez', { skip: SEM_EMPENHO }, async () => {
  const copia = processoComEmpenho('leituras')
  const r = await abrirNavegador()
  const lidas = () => r.consola.filter(l => /leituras guardadas: .*lido agora/.test(l)).length
  const guardadas = () => r.consola.filter(l => /leituras guardadas: .*usando|leituras guardadas: .*uso o que ficou guardado/.test(l)).length
  try {
    const a = await janelaDasNotas(r, copia)
    assert.ok(lidas() > 0, comConsola(r, 'nada lido'))
    assert.equal(guardadas(), 0, comConsola(r, 'usou leitura guardada na primeira vez'))
    await a.pag.close()
    r.consola.length = 0
    const b = await janelaDasNotas(r, copia)
    assert.equal(lidas(), 0, comConsola(r, 'leu de novo'))
    assert.ok(guardadas() > 0, comConsola(r, 'não usou o guardado'))
    assert.deepEqual(b.janela.vermelhos, a.janela.vermelhos, 'os avisos vermelhos mudaram com o guardado')
    assert.deepEqual(b.janela.amarelos, a.janela.amarelos, 'os avisos amarelos mudaram com o guardado')
    await b.pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('button.ler-novamente').click())
    for (let i = 0; i < 60 && !lidas(); i++) await b.pag.waitForTimeout(250)
    assert.ok(lidas() > 0, comConsola(r, '"Ler novamente" não leu'))
  } finally { await r.fechar(); copia.apagar() }
})
