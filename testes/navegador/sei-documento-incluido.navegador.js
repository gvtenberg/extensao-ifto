// Spec testes-no-navegador (etapa 3): documento incluído ou anexado pela extensão abre à direita (também numa pasta
// fechada, sem a árvore rolar para o lado) e avisos amarelos do "Incluir Documento". Páginas do SEI salvas, com a
// extensão no Chromium; o SEI de mentira (seiFalso) responde à inclusão sem nada sair do navegador.
/* global getComputedStyle */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const {
  abrirNavegador, abrirSei, configurar, faltam, SALVOS, comConsola, esperar, lerSalvo, seiFalso, ESCOLHER, NOVO_EXTERNO: NOVO,
  ALTERAR_EXTERNO: EXISTENTE, soltar, documentoAberto, esperarJanela, naJanela
} = require('./ajudantes.js')

const BRANCO = 'paginas-sei/documento-externo-branco.html' // processo aberto na CGOC, com Anexos em branco
const ARVORE = 'paginas-sei/documento-externo-branco_files/controlador_KJlu.html' // a árvore desse processo
const PROCESSO = '3669881'
const EM_BRANCO = '3670301' // "Minuta Termo de Convênio", externo em branco (não é o último da árvore)
const PAGINAS = [BRANCO, ARVORE, EXISTENTE, NOVO, ESCOLHER]
const AMARELO = 'rgb(255, 241, 214)'
const VERMELHO = 'rgb(253, 231, 228)'

// Árvore do processo depois da inclusão (o SEI a monta de novo): a mesma árvore salva, com o documento em branco
// numa pasta fechada (pasta: true) ou com documentos novos no fim (novos: ids)..
// O "Abrir pasta" do SEI (procedimento_paginar) devolve o nó do documento, como o SEI faz.
function arvoreNova ({ pasta = false, novos = [] }) {
  let texto = lerSalvo(ARVORE)
  const pastaDoArquivo = path.posix.dirname(ARVORE)
  // Arquivos da página (scripts, CSS) servidos pelo teste, como em ajudantes.js.
  texto = texto.replace(/\b(src|href)=(["'])([^"'<>:#]+)\2/gi, (tudo, attr, aspas, valor) => {
    if (/controlador(_ajax)?\.php/.test(valor)) return tudo
    const alvo = path.posix.join(pastaDoArquivo, valor.split('?')[0])
    return fs.existsSync(path.join(SALVOS, alvo)) ? `${attr}=${aspas}https://sei.ifto.edu.br/__salvo/${alvo.split('/').map(encodeURIComponent).join('/')}${aspas}` : tudo
  })
  const construtor = new RegExp(`Nos\\[(\\d+)\\] = new infraArvoreNo\\("DOCUMENTO","${EM_BRANCO}","${PROCESSO}",([^\\n]*)\\);`)
  const [, indice, resto] = texto.match(construtor)
  const src = (texto.match(new RegExp(`Nos\\[${indice}\\]\\.src = '([^']*)';`)) || [])[1]
  const extras = []
  if (pasta) {
    // O nó do documento vira a pasta 1 (fechada, com o "Aguarde..." do SEI); o resto dele sai da árvore.
    texto = texto.replace(construtor, `Nos[$1] = new infraArvoreNo("PASTA","PASTA1","${PROCESSO}","javascript:abrirFecharPasta('PASTA1');",null,"I","Pasta I (1)",null,"svg/processo_aberto.svg?25","svg/processo_fechado.svg?25",false,true,null,null,null); Nos[$1].carregado = false;`)
    texto = texto.replace(new RegExp(`Nos\\[${indice}\\]\\.(acoes|src|html) = '(?:[^'\\\\]|\\\\.)*';`, 'g'), '')
    texto = texto.replace(new RegExp(`(NosAcoes\\[\\d+\\] = new infraArvoreAcao\\("[^"]*","[^"]*",)"${EM_BRANCO}"`, 'g'), `$1"${PROCESSO}"`)
    texto = texto.replace('var Pastas = Array();', `var Pastas = Array(); Pastas[1] = []; Pastas[1]['link'] = 'controlador.php?acao=procedimento_paginar&id_procedimento=${PROCESSO}&no_pai=PASTA1'; Pastas[1]['protocolos'] = '${EM_BRANCO}';`)
    extras.push('Nos.push(new infraArvoreNo("AGUARDE","AGUARDE1","PASTA1",null,null,"Aguarde...","Aguarde...","/infra_css/svg/aguarde.svg",null,null,false,true,null,null,null));')
    // Links "Abrir/Fechar todas as pastas" que o SEI põe em processos com pastas.
    texto = texto.replace('<iframe id="ifrPasta"', `<a id="anchorAP${PROCESSO}" href="#"></a><a id="anchorFP${PROCESSO}" href="#" style="display:none"></a><iframe id="ifrPasta"`)
  }
  for (const id of novos) {
    extras.push(`Nos.push(new infraArvoreNo("DOCUMENTO","${id}","${PROCESSO}",${resto.split(EM_BRANCO).join(id).split('Minuta Termo de Convênio (3391978)').join('Nota fiscal ' + id)}));`)
  }
  // A página salva já traz a árvore desenhada; o SEI desenha de novo (acrescenta): começa do zero, como no SEI.
  texto = texto.replace('objArvore = new infraArvore(', "document.getElementById('divArvore').innerHTML = ''; " + extras.join(' ') + ' objArvore = new infraArvore(')
  const doPasta = `OK\nNos[0] = new infraArvoreNo("DOCUMENTO","${EM_BRANCO}","PASTA1",${resto});\nNos[0].src = '${src}';\n`
  return { texto, doPasta }
}

// A 1ª carga da árvore é a salva; as seguintes (depois de incluir) são arvoreNova(opcoes).
async function trocarArvoreDepois (r, opcoes) {
  const { texto, doPasta } = arvoreNova(opcoes)
  r.cargasArvore = 0
  r.pastasPedidas = 0
  await r.contexto.route(u => u.searchParams.get('salvo') === ARVORE || (u.searchParams.get('acao') === 'procedimento_visualizar' && u.searchParams.get('id_documento') && !u.searchParams.get('salvo')), rota => {
    if (r.cargasArvore++ === 0) return rota.fallback()
    return rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(texto, 'latin1') })
  })
  await r.contexto.route(u => u.searchParams.get('acao') === 'procedimento_paginar', rota => { r.pastasPedidas++; return rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from(doPasta, 'latin1') }) })
}

const quadroArvore = pagina => pagina.frame('ifrArvore') || pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))

// Processo aberto com o documento em branco à direita (o mesmo clique da pessoa na árvore).
async function abrirBranco (r) {
  await seiFalso(r, { processo: PROCESSO })
  const pagina = await abrirSei(r, BRANCO)
  await pagina.waitForTimeout(2000)
  await quadroArvore(pagina).click('#anchor' + EM_BRANCO)
  await pagina.waitForTimeout(1500)
  return pagina
}

// Solta um PDF no documento em branco aberto e confirma "Anexar".
async function anexarNoBranco (r, pagina) {
  await soltar(pagina.frame('ifrConteudoVisualizacao'), ['nota.pdf'])
  const janela = await esperarJanela(pagina, j => j.titulo === 'Anexar arquivo ao documento')
  assert.ok(janela, 'a janela de anexar não abriu: ' + comConsola(r, janela))
  await naJanela(pagina, { clicar: 'Anexar' })
  await esperar(pagina, () => r.salvos.length === 1)
  assert.deepEqual(r.enviados, ['nota.pdf'], comConsola(r, r.enviados))
}

// Clicar na pasta: no Chromium o clique da extensão no link "javascript:abrirFecharPasta(...)" do SEI é barrado pela
// regra de segurança da extensão (console: "Running the JavaScript URL violates the following Content Security Policy").
test('T427 e T554 – Anexo em branco numa pasta fechada: a extensão abre a pasta e mostra o Anexo à direita, e a árvore não anda para o lado (rolagem igual antes e depois; nome comprido não simulado)', { skip: faltam(...PAGINAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await trocarArvoreDepois(r, { pasta: true })
    const pagina = await abrirBranco(r)
    assert.equal(documentoAberto(pagina), EM_BRANCO, 'o documento em branco não abriu antes de anexar')
    const ladoAntes = await pagina.frame('ifrArvore').evaluate(() => Math.max(window.scrollX, document.scrollingElement.scrollLeft)) // v0.53.0 (R5)
    await anexarNoBranco(r, pagina)
    await esperar(pagina, () => r.consola.some(l => /abrir o documento incluído: \d+ (aberto|não encontrei)/.test(l)), 150)
    assert.ok(r.cargasArvore >= 2, 'a árvore não recarregou: ' + comConsola(r, r.cargasArvore))
    assert.ok(r.consola.some(l => l.includes(`o documento ${EM_BRANCO} não está na árvore aberta; está na pasta 1, que vou abrir`)), 'sem "está na pasta 1, que vou abrir". Console: ' + r.consola.join(' | '))
    assert.equal(r.pastasPedidas, 1, 'a pasta não foi aberta. Console: ' + r.consola.join(' | '))
    assert.ok(r.consola.some(l => l.includes(`abrir o documento incluído: ${EM_BRANCO} aberto pelo link da árvore`)), 'Console: ' + r.consola.join(' | '))
    await esperar(pagina, () => documentoAberto(pagina) === EM_BRANCO && /arvore_visualizar/.test(pagina.frame('ifrConteudoVisualizacao').url()))
    assert.equal(documentoAberto(pagina), EM_BRANCO, 'outro documento aberto à direita')
    // v0.53.0 (spec documentos-vazios-ic, R5): a árvore não anda para o lado; o console diz a posição antes e depois do clique.
    await esperar(pagina, () => r.consola.some(l => /posição para o lado 3000 ms depois do clique/.test(l)), 80)
    assert.ok(r.consola.some(l => l.includes('árvore: posição para o lado antes de abrir o documento ' + EM_BRANCO)), comConsola(r, 'sem a linha da posição antes'))
    assert.ok(r.consola.some(l => /posição para o lado 0 ms depois do clique/.test(l)), comConsola(r, 'sem a linha da posição depois'))
    const lado = await pagina.frame('ifrArvore').evaluate(() => Math.max(window.scrollX, document.scrollingElement.scrollLeft))
    assert.equal(lado, ladoAntes, comConsola(r, 'a árvore andou para o lado: ' + ladoAntes + ' → ' + lado))
  } finally { await r.fechar() }
})

test('T427 – Dois arquivos arrastados para a árvore: abre à direita o primeiro incluído (não o último)', { skip: faltam(...PAGINAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await trocarArvoreDepois(r, { novos: ['900001', '900002'] })
    await seiFalso(r, { processo: PROCESSO })
    const pagina = await abrirSei(r, BRANCO)
    await pagina.waitForTimeout(2000)
    await soltar(quadroArvore(pagina), ['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf'])
    const janela = await esperarJanela(pagina, j => /Nota Fiscal 12/.test(j.texto))
    assert.ok(janela, 'a lista dos arquivos não abriu: ' + comConsola(r, janela))
    await naJanela(pagina, { clicar: 'Incluir' })
    await esperar(pagina, () => r.salvos.length === 2)
    assert.deepEqual(r.enviados, ['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf'], comConsola(r, r.enviados))
    await esperar(pagina, () => r.consola.some(l => /abrir o documento incluído: \d+ (aberto|não encontrei)/.test(l)), 150)
    assert.ok(r.consola.some(l => l.includes('abrir o documento incluído: 900001 aberto pelo link da árvore')), 'Console: ' + r.consola.join(' | '))
    await esperar(pagina, () => documentoAberto(pagina) === '900001')
    assert.equal(documentoAberto(pagina), '900001', 'à direita não está o primeiro incluído')
  } finally { await r.fechar() }
})

// Inclui arquivos arrastados com o SEI de mentira e espera o fim (o primeiro documento aberto à direita).
async function arrastarEIncluir (r, nomes, novos, opcoes) {
  await trocarArvoreDepois(r, { novos })
  if (opcoes) await configurar(r, opcoes)
  await seiFalso(r, { processo: PROCESSO })
  const pagina = await abrirSei(r, BRANCO)
  await pagina.waitForTimeout(2000)
  await soltar(quadroArvore(pagina), nomes)
  const janela = await esperarJanela(pagina, j => /Incluir/.test(j.texto))
  assert.ok(janela, 'a lista dos arquivos não abriu: ' + comConsola(r, janela))
  await naJanela(pagina, { clicar: 'Incluir' })
  await esperar(pagina, () => r.salvos.length === nomes.length)
  await esperar(pagina, () => r.consola.some(l => /abrir o documento incluído: \d+ (aberto|não encontrei)/.test(l)), 150)
  return pagina
}
const TITULO_CONFERIR = 'Conferir os documentos incluídos'
const botaoDaConferencia = (pagina, texto) => pagina.evaluate(({ titulo, texto }) => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].find(j => j.dataset.titulo === titulo)
  const b = h && [...h.shadowRoot.querySelectorAll('button')].find(x => x.textContent.trim().includes(texto))
  return b ? { apagado: b.disabled } : null
}, { titulo: TITULO_CONFERIR, texto })
const textoDaConferencia = pagina => pagina.evaluate(titulo => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].find(j => j.dataset.titulo === titulo); return h ? h.shadowRoot.textContent : null }, TITULO_CONFERIR)

test('T500 – Dois arquivos arrastados: janela "Conferir os documentos incluídos" com Anterior, Próximo e Fechar', { skip: faltam(...PAGINAS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await arrastarEIncluir(r, ['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf'], ['900001', '900002'])
    await esperar(pagina, async () => (await textoDaConferencia(pagina)) !== null, 60)
    assert.match(await textoDaConferencia(pagina), /1 de 2/, 'Console: ' + r.consola.join(' | '))
    assert.equal(documentoAberto(pagina), '900001')
    await esperar(pagina, async () => (await botaoDaConferencia(pagina, 'Próximo'))?.apagado === false, 60)
    assert.equal((await botaoDaConferencia(pagina, 'Anterior')).apagado, true, 'Anterior deveria estar apagado no 1º')
    await pagina.evaluate(titulo => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].find(j => j.dataset.titulo === titulo).shadowRoot.querySelectorAll('button')].find(b => b.textContent.includes('Próximo')).click(), TITULO_CONFERIR)
    await esperar(pagina, async () => /2 de 2/.test(await textoDaConferencia(pagina)) && documentoAberto(pagina) === '900002', 150)
    await esperar(pagina, async () => (await botaoDaConferencia(pagina, 'Fechar'))?.apagado === false, 60)
    assert.ok(await botaoDaConferencia(pagina, 'Fechar'), 'no último, "Próximo" devia virar "Fechar"')
    assert.equal(await botaoDaConferencia(pagina, 'Próximo'), null)
    await pagina.evaluate(titulo => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].find(j => j.dataset.titulo === titulo).shadowRoot.querySelectorAll('button')].find(b => b.textContent.includes('Fechar')).click(), TITULO_CONFERIR)
    assert.equal(await textoDaConferencia(pagina), null, 'a janela não fechou')
  } finally { await r.fechar() }
})

// v0.60.13: a árvore nova traz também um documento antigo (100001), de uma pasta que estava fechada.
for (const [nomes, novos] of [[['Nota Fiscal 11.pdf'], ['900001']], [['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf', 'Nota Fiscal 13.pdf'], ['900001', '900002', '900003']]]) {
  test(`T721 – ${novos.length} incluído(s) e um antigo que aparece: abre o primeiro incluído`, { skip: faltam(...PAGINAS) }, async () => {
    const r = await abrirNavegador()
    try {
      const pagina = await arrastarEIncluir(r, nomes, ['100001', ...novos])
      await esperar(pagina, () => documentoAberto(pagina) === '900001')
      await pagina.waitForTimeout(2000)
      assert.equal(documentoAberto(pagina), '900001', comConsola(r, null))
      const texto = await textoDaConferencia(pagina)
      if (novos.length === 1) assert.equal(texto, null, comConsola(r, texto))
      else assert.match(texto, /1 de 3/, comConsola(r, texto))
    } finally { await r.fechar() }
  })
}

test('T503 – Um arquivo só: abre o documento e não mostra a janela de conferência', { skip: faltam(...PAGINAS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await arrastarEIncluir(r, ['Nota Fiscal 11.pdf'], ['900001'])
    await esperar(pagina, () => documentoAberto(pagina) === '900001')
    await pagina.waitForTimeout(1500)
    assert.equal(await textoDaConferencia(pagina), null, 'a janela de conferência apareceu com um documento só')
  } finally { await r.fechar() }
})

test('T504 – Opção "Conferir os documentos incluídos" desligada: abre só o primeiro, sem janela', { skip: faltam(...PAGINAS) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await arrastarEIncluir(r, ['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf'], ['900001', '900002'], { conferirIncluidos: false })
    await esperar(pagina, () => documentoAberto(pagina) === '900001')
    await pagina.waitForTimeout(1500)
    assert.equal(await textoDaConferencia(pagina), null, 'a janela apareceu com a opção desligada')
    assert.ok(r.consola.some(l => l.includes('conferir incluídos: desligado nas configurações')), 'Console: ' + r.consola.join(' | '))
  } finally { await r.fechar() }
})

// Etiqueta "IFTO": cor, letra e cantos.
const estiloMarca = e => { const s = getComputedStyle(e); return [s.backgroundColor, s.color, s.fontSize, s.fontWeight, s.borderRadius, s.padding].join(' ') }
// achar(arg) roda no quadro e devolve o elemento da etiqueta (ou null).
async function marcaDe (quadro, achar, arg) {
  const el = (await quadro.evaluateHandle(achar, arg)).asElement()
  return el ? el.evaluate(estiloMarca) : null
}

test('T446 – Avisos do "Incluir Documento": o que a extensão fez em amarelo, erro em vermelho; etiqueta IFTO igual na barra, no menu do documento e nas janelas', { skip: faltam(...PAGINAS) }, async () => {
  const r = await abrirNavegador()
  try {
    // Formulário do externo novo: avisos no alto dele.
    const form = await abrirSei(r, NOVO, { acao: 'documento_receber' })
    await form.evaluate(() => { window.objUpload = { executar () {} } })
    await form.waitForTimeout(1500)
    const avisos = () => form.evaluate(() => [...document.querySelectorAll('#frmDocumentoCadastro > [data-extensao-ifto]')].map(a => ({ texto: a.textContent, fundo: getComputedStyle(a).backgroundColor })))
    const feitos = await avisos()
    assert.ok(feitos.length && feitos.every(a => a.fundo === AMARELO), 'aviso do que a extensão fez não é amarelo: ' + comConsola(r, feitos))
    await form.setInputFiles('#filArquivo', { name: 'grande.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(10600000, 37) })
    await form.waitForTimeout(300)
    const erro = (await avisos()).find(a => /só aceita até 10 MB/.test(a.texto))
    assert.ok(erro && erro.fundo === VERMELHO, 'aviso de erro não é vermelho: ' + comConsola(r, erro))
    await form.close()

    // Barra (com uma função ligada), menu do ícone do documento e uma janela (lista dos arquivos arrastados).
    await configurar(r, { listaAssinaturas: 'sempre' })
    await seiFalso(r, { processo: PROCESSO })
    const pagina = await abrirSei(r, BRANCO)
    await pagina.waitForTimeout(2500)
    const barra = await marcaDe(pagina, () => { const m = document.querySelector('[data-extensao-ifto="barra"]')?.shadowRoot?.querySelector('.marca'); return m && m.checkVisibility() ? m : null })
    assert.ok(barra, 'sem a etiqueta IFTO na barra: ' + r.consola.join(' | '))
    const arvore = quadroArvore(pagina)
    await arvore.dispatchEvent('#anchorImg' + EM_BRANCO, 'mousedown')
    await arvore.click('#anchorImg' + EM_BRANCO)
    let menu = null
    for (let i = 0; i < 30 && !menu; i++) {
      await pagina.waitForTimeout(150)
      menu = await marcaDe(arvore, id => document.querySelector(`#popover-contentanchorImg${id} [data-extensao-ifto] span`), EM_BRANCO)
    }
    assert.ok(menu, 'sem o item IFTO no menu do documento: ' + r.consola.join(' | '))
    await soltar(arvore, ['qualquer.pdf'])
    const janela = await esperarJanela(pagina, j => /qualquer/.test(j.texto))
    assert.ok(janela, 'a janela não abriu: ' + comConsola(r, janela))
    const daJanela = await marcaDe(pagina, () => [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelector('.marca'))
    assert.equal(barra, daJanela, 'etiqueta da barra diferente da janela')
    assert.equal(menu, daJanela, 'etiqueta do menu do documento diferente da janela')
  } finally { await r.fechar() }
})
