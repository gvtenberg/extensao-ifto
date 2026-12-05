// Spec testes-no-navegador (etapa 3): documento incluído ou anexado pela extensão abre à direita (também numa pasta
// fechada, sem a árvore rolar para o lado) e avisos amarelos do "Incluir Documento". Páginas do SEI salvas, com a
// extensão no Chromium; o SEI de mentira (seiFalso) responde à inclusão sem nada sair do navegador.
/* global getComputedStyle, DataTransfer, DragEvent */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { isUtf8 } = require('buffer')
const { abrirNavegador, abrirSei, configurar, faltam, SALVOS } = require('./ajudantes.js')

const NOVO = 'paginas-sei/SEI-registrar-documento-externo.html' // Incluir Documento › Externo (formulário novo)
const EXISTENTE = 'paginas-sei/pagina-consultar-alterar-documento-externo.html' // Alterar Documento Externo
const ESCOLHER = 'paginas-sei/SEI-gerar-documento.html' // Incluir Documento (lista de tipos)
const BRANCO = 'paginas-sei/documento-externo-branco.html' // processo aberto na CGOC, com Anexos em branco
const ARVORE = 'paginas-sei/documento-externo-branco_files/controlador_KJlu.html' // a árvore desse processo
const PROCESSO = '3669881'
const EM_BRANCO = '3670301' // "Minuta Termo de Convênio", externo em branco (não é o último da árvore)
const PAGINAS = [BRANCO, ARVORE, EXISTENTE, NOVO, ESCOLHER]
const AMARELO = 'rgb(255, 241, 214)'
const VERMELHO = 'rgb(253, 231, 228)'

const hoje = () => { const d = new Date(); const dois = n => String(n).padStart(2, '0'); return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}` }
const comConsola = (r, x) => JSON.stringify(x) + ' Console: ' + r.consola.join(' | ')
const esperar = async (pagina, condicao, vezes = 60) => { for (let i = 0; i < vezes && !(await condicao()); i++) await pagina.waitForTimeout(150) }
const lerSalvo = rel => fs.readFileSync(path.join(SALVOS, rel), 'latin1')
// Páginas salvas pelo Firefox vêm em UTF-8 (o meta diz ISO-8859-1): o charset da resposta segue os bytes.
const html = texto => { const body = Buffer.from(texto, 'latin1'); return { status: 200, contentType: 'text/html; charset=' + (isUtf8(body) ? 'utf-8' : 'iso-8859-1'), body } }

// SEI de mentira para a inclusão (copiado de sei-documento-externo.navegador.js): "Incluir Documento", formulário
// do externo, envio do arquivo e Salvar. r.salvos recebe os campos de cada Salvar; r.enviados, o nome de cada arquivo.
async function seiFalso (r) {
  r.salvos = []
  r.enviados = []
  await r.contexto.route(u => /acao=(documento_escolher_tipo|documento_receber|documento_alterar_recebido|documento_upload_anexo)/.test(u.search) && !u.searchParams.get('salvo'), async rota => {
    const pedido = rota.request()
    const acao = new URL(pedido.url()).searchParams.get('acao')
    if (acao === 'documento_escolher_tipo') return rota.fulfill(html(lerSalvo(pedido.method() === 'GET' ? ESCOLHER : NOVO)))
    if (acao === 'documento_alterar_recebido' && pedido.method() === 'GET') return rota.fulfill(html(lerSalvo(EXISTENTE).replace(/(id="hdnAnexos"[^>]*value=")[^"]*/, '$1')))
    if (acao === 'documento_upload_anexo') {
      const nome = Buffer.from((pedido.postDataBuffer().toString('latin1').match(/filename="([^"]*)"/) || [])[1] || '', 'latin1').toString('utf8')
      r.enviados.push(nome)
      return rota.fulfill(html(`up${r.enviados.length}.pdf#${nome}#application/pdf#2000#${hoje()} 10:00:00`))
    }
    const campos = new URLSearchParams(pedido.postData() || '')
    if (campos.get('hdnFlagDocumentoCadastro') === '2') {
      r.salvos.push(Object.fromEntries(campos))
      return rota.fulfill(html(`<a href="controlador.php?acao=procedimento_visualizar&id_procedimento=${PROCESSO}&id_documento=${900000 + r.salvos.length}">ok</a>`))
    }
    return rota.fulfill(html(lerSalvo(NOVO).replace(/(id="hdnIdSerie"[^>]*value=")[^"]*/, '$1' + campos.get('selSerie'))))
  })
}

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

// Janela da extensão aberta (shadow DOM): título, texto e botões.
const lerJanela = pagina => pagina.evaluate(() => {
  const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
  return h ? { titulo: h.dataset.titulo, texto: h.shadowRoot.textContent, botoes: [...h.shadowRoot.querySelectorAll('button')].map(b => b.textContent.trim()) } : null
})
const clicarNaJanela = (pagina, texto) => pagina.evaluate(t => [...[...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(t)).click(), texto)
const esperarJanela = async (pagina, condicao) => { let j = null; for (let i = 0; i < 40 && !(j && condicao(j)); i++) { await pagina.waitForTimeout(150); j = await lerJanela(pagina) } return j }

// Solta arquivos no documento de um quadro, como o navegador faz ao arrastar do computador.
const soltar = (quadro, nomes) => quadro.evaluate(lista => {
  const dados = new DataTransfer()
  for (const nome of lista) dados.items.add(new File([new Uint8Array(2000)], nome, { type: 'application/pdf' }))
  document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: dados, bubbles: true, cancelable: true }))
  document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dados, bubbles: true, cancelable: true }))
}, nomes)

const quadroArvore = pagina => pagina.frame('ifrArvore') || pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
// Pelo texto do endereço: o nó da pasta aberta traz "&amp;" no link, e searchParams não acharia o id.
const aberto = pagina => { try { return (/[?&;]id_documento=(\d+)/.exec(pagina.frame('ifrConteudoVisualizacao').url()) || [])[1] || null } catch (e) { return null } }

// Processo aberto com o documento em branco à direita (o mesmo clique da pessoa na árvore).
async function abrirBranco (r) {
  await seiFalso(r)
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
  await clicarNaJanela(pagina, 'Anexar')
  await esperar(pagina, () => r.salvos.length === 1)
  assert.deepEqual(r.enviados, ['nota.pdf'], comConsola(r, r.enviados))
}

// Clicar na pasta: no Chromium o clique da extensão no link "javascript:abrirFecharPasta(...)" do SEI é barrado pela
// regra de segurança da extensão (console: "Running the JavaScript URL violates the following Content Security Policy").
test('T427 – Anexo em branco numa pasta fechada: a extensão abre a pasta e mostra o Anexo à direita', { skip: faltam(...PAGINAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await trocarArvoreDepois(r, { pasta: true })
    const pagina = await abrirBranco(r)
    assert.equal(aberto(pagina), EM_BRANCO, 'o documento em branco não abriu antes de anexar')
    await anexarNoBranco(r, pagina)
    await esperar(pagina, () => r.consola.some(l => /abrir o documento incluído: \d+ (aberto|não encontrei)/.test(l)), 150)
    assert.ok(r.cargasArvore >= 2, 'a árvore não recarregou: ' + comConsola(r, r.cargasArvore))
    assert.ok(r.consola.some(l => l.includes(`o documento ${EM_BRANCO} não está na árvore aberta; está na pasta 1, que vou abrir`)), 'sem "está na pasta 1, que vou abrir". Console: ' + r.consola.join(' | '))
    assert.equal(r.pastasPedidas, 1, 'a pasta não foi aberta. Console: ' + r.consola.join(' | '))
    assert.ok(r.consola.some(l => l.includes(`abrir o documento incluído: ${EM_BRANCO} aberto pelo link da árvore`)), 'Console: ' + r.consola.join(' | '))
    await esperar(pagina, () => aberto(pagina) === EM_BRANCO && /arvore_visualizar/.test(pagina.frame('ifrConteudoVisualizacao').url()))
    assert.equal(aberto(pagina), EM_BRANCO, 'outro documento aberto à direita')
  } finally { await r.fechar() }
})

test('T427 – Dois arquivos arrastados para a árvore: abre à direita o primeiro incluído (não o último)', { skip: faltam(...PAGINAS) }, async () => {
  const r = await abrirNavegador()
  try {
    await trocarArvoreDepois(r, { novos: ['900001', '900002'] })
    await seiFalso(r)
    const pagina = await abrirSei(r, BRANCO)
    await pagina.waitForTimeout(2000)
    await soltar(quadroArvore(pagina), ['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf'])
    const janela = await esperarJanela(pagina, j => /Nota Fiscal 12/.test(j.texto))
    assert.ok(janela, 'a lista dos arquivos não abriu: ' + comConsola(r, janela))
    await clicarNaJanela(pagina, 'Incluir')
    await esperar(pagina, () => r.salvos.length === 2)
    assert.deepEqual(r.enviados, ['Nota Fiscal 11.pdf', 'Nota Fiscal 12.pdf'], comConsola(r, r.enviados))
    await esperar(pagina, () => r.consola.some(l => /abrir o documento incluído: \d+ (aberto|não encontrei)/.test(l)), 150)
    assert.ok(r.consola.some(l => l.includes('abrir o documento incluído: 900001 aberto pelo link da árvore')), 'Console: ' + r.consola.join(' | '))
    await esperar(pagina, () => aberto(pagina) === '900001')
    assert.equal(aberto(pagina), '900001', 'à direita não está o primeiro incluído')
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
    await seiFalso(r)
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
