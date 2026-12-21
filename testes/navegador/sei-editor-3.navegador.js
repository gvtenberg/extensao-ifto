// Spec testes-no-navegador, etapa 4 (editor do SEI, parte 3): avisos com (?), data, cabeçalho, linhas em branco.
// O editor salvo (CKEditor 5) roda de verdade: o carregador do SEI pede os arquivos do editor pelos endereços
// /infra_js/editor/…, servidos aqui da pasta _files da página salva.
/* global getComputedStyle */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, configurar, faltam, SALVOS, SEI, comConsola, esperar, hoje, cicloDeCorrigir, exigirCiclo } = require('./ajudantes.js')

const DESPACHO = 'paginas-sei/Despacho-3392797-editor.html'
const SOLICITACAO = 'paginas-sei/SEI_IFTO - 3399442 - Solicitação de nota de empenho.htm'
const UNIDADE = '110001'

// Abre o editor salvo. Sem os <script> salvos (o carregador do SEI os põe de novo: em dobro o CKEditor quebra).
// trocar: [[texto, novo]] no HTML salvo (ex.: a data do documento). A unidade aberta é a CGOC (Campus Palmas).
async function abrirEditor (r, rel, { trocar = [] } = {}) {
  const pasta = rel.replace(/\.html?$/i, '_files')
  const arquivos = fs.readdirSync(path.join(SALVOS, pasta))
  await r.contexto.route(u => /^\/(infra_js|infra_css)\/editor\/|\/editor\/ck5\/dist\//.test(u.pathname), rota => {
    const nome = path.basename(new URL(rota.request().url()).pathname)
    // Chrome salva "ckeditor5.umd_XB2z.js"; Firefox, "ckeditor5.umd.js.download" ou o nome igual.
    const achado = arquivos.find(f => f === nome || f === nome + '.download' || f.startsWith(nome.replace(/\.(js|css)$/, '') + '_'))
    if (!achado) return rota.fulfill({ status: 404, body: '' })
    return rota.fulfill({ status: 200, contentType: nome.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(SALVOS, pasta, achado)) })
  })
  await r.contexto.route(u => u.searchParams.get('acao') === 'editor_montar', rota => {
    let html = fs.readFileSync(path.join(SALVOS, rel), 'latin1')
    html = html.replace(/<script[^>]*src="[^"]*_files\/[^"]*"[^>]*>\s*<\/script>/g, '')
    html = html.replace(/(src|href)="([^"]*_files\/[^"]*)"/g, (t, a, v) => `${a}="/__salvo/${path.posix.dirname(rel)}/${v.split('/').map(encodeURIComponent).join('/')}"`)
    for (const [de, para] of trocar) html = html.split(de).join(para)
    return rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(html, 'latin1') })
  })
  await r.fundo.evaluate(u => chrome.storage.local.set({ unidadesSei: { [u]: 'CGOC/GAC/DAP/PAL/REI/IFTO' } }), UNIDADE) // eslint-disable-line no-undef
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  const id = (rel.match(/(\d{7})/) || [])[1] || '1'
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&id_documento=${id}&infra_unidade_atual=${UNIDADE}`, { waitUntil: 'load' })
  return pagina
}

// Avisos da janela do editor: nome, texto, botão principal e se a explicação está à vista.
const lerAvisos = pagina => pagina.evaluate(() => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  if (!h) return []
  return [...h.shadowRoot.querySelectorAll('.aviso-item')].map(i => ({
    nome: i.dataset.nome,
    texto: i.querySelector('.corpo').textContent,
    botao: (i.querySelector('.principal') || {}).textContent,
    cinza: Boolean(i.querySelector('.principal.neutro')),
    estado: (i.querySelector('.estado') || {}).textContent,
    fraseVisivel: i.querySelector('.estado') ? i.querySelector('.estado').checkVisibility() : null,
    resolvido: Boolean(i.dataset.resolvido),
    // v0.56.4: a frase "✓ …" (.estado) fica sempre à vista; a explicação é o primeiro outro parágrafo.
    explicacao: i.querySelector('.corpo p:not(.estado)') ? i.querySelector('.corpo p:not(.estado)').checkVisibility() : null
  }))
})
const esperarAviso = async (pagina, nome, vezes = 120) => {
  let avisos = []
  await esperar(pagina, async () => (avisos = await lerAvisos(pagina)).some(a => a.nome === nome), vezes)
  return avisos
}
const clicarNoAviso = (pagina, nome, seletor = '.principal') => pagina.evaluate(({ nome, seletor }) => {
  const h = document.querySelector('[data-extensao-ifto="avisos"]')
  h.shadowRoot.querySelector(`.aviso-item[data-nome="${nome}"] ${seletor}`).click()
}, { nome, seletor })
// Texto de uma seção do editor (div txaEditor_… com aria-label).
const textoDaSecao = (pagina, rotulo) => pagina.evaluate(r => [...document.querySelectorAll('.ck-editor__editable')].filter(e => e.getAttribute('aria-label') === r).map(e => e.innerText).join('\n'), rotulo)

// Data por extenso como o SEI escreve ("05 de dezembro de 2026"); dia: outro número de dia, se dado.
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const porExtenso = (dia = hoje().slice(0, 2)) => { const [, mes, ano] = hoje().split('/'); return `${dia} de ${MESES[mes - 1]} de ${ano}` }
// Texto posto no HTML salvo (lido como latin1): fora do ASCII vai como entidade HTML ("março").
const emHtml = texto => texto.replace(/[^\x20-\x7e]/g, c => `&#${c.charCodeAt(0)};`)
const DATA_SALVA = 'Palmas, 19 de novembro de 2026.'
// Espera os avisos que sempre aparecem neste Despacho (espaçamento) e mais um pouco para os outros.
async function avisosProntos (pagina) {
  const avisos = await esperarAviso(pagina, 'espacamento')
  await pagina.waitForTimeout(1500)
  return avisos.length ? lerAvisos(pagina) : avisos
}

test('T409, T452, T286 – avisos curtos com (?), botões verde-claros e nenhum aviso de caixas no Despacho comum', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    // Processo do alto errado (…-91), para ter também o aviso "Corrigir processo para …".
    const pagina = await abrirEditor(r, DESPACHO, { trocar: [['23236.023277/2026-90</strong>', '23236.023277/2026-91</strong>']] })
    await esperarAviso(pagina, 'conferir-processo')
    const avisos = await avisosProntos(pagina)
    const botoes = avisos.map(a => a.botao)
    assert.ok(botoes.includes(`Corrigir data para ${porExtenso()}`), comConsola(r, botoes))
    assert.ok(botoes.includes('Corrigir processo para 23236.023277/2026-90'), comConsola(r, botoes))
    assert.ok(avisos.some(a => a.nome === 'espacamento' && a.botao === 'Desfazer' && a.cinza && a.estado === '✓ Espaço entre seções ajustado.'), comConsola(r, avisos))
    // T409: explicações escondidas; o (?) mostra e, no segundo clique, esconde.
    assert.ok(avisos.every(a => a.explicacao === false), comConsola(r, avisos))
    await clicarNoAviso(pagina, 'data-documento', '.ajuda')
    assert.equal((await lerAvisos(pagina)).find(a => a.nome === 'data-documento').explicacao, true)
    await clicarNoAviso(pagina, 'data-documento', '.ajuda')
    assert.equal((await lerAvisos(pagina)).find(a => a.nome === 'data-documento').explicacao, false)
    const visual = await pagina.evaluate(() => {
      const raiz = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot
      const caixa = raiz.querySelector('.caixa')
      const botoes = [...raiz.querySelectorAll('.principal:not(.neutro)')].filter(b => b.checkVisibility())
      return {
        largura: caixa.getBoundingClientRect().width,
        linhas: botoes.map(b => Math.round(b.getBoundingClientRect().height / parseFloat(getComputedStyle(b).lineHeight))),
        cores: botoes.map(b => { const s = getComputedStyle(b); return { fundo: s.backgroundColor, borda: s.borderTopColor, texto: s.color } })
      }
    })
    assert.ok(visual.largura <= 310, 'janela estreita: ' + visual.largura)
    // T452: fundo claro (verde-claro), contorno verde = cor do texto; nenhum verde escuro cheio.
    const claro = cor => { const [r, g, b] = cor.match(/\d+/g).map(Number); return g >= r && g >= b && (r + g + b) / 3 > 200 }
    for (const c of visual.cores) {
      assert.ok(claro(c.fundo), 'fundo verde-claro: ' + JSON.stringify(c))
      assert.equal(c.borda, c.texto, 'contorno verde: ' + JSON.stringify(c))
      assert.ok(!claro(c.borda), 'contorno escuro: ' + JSON.stringify(c))
    }
    // v0.56.4 (D1): o "Desfazer" é branco com contorno cinza, nunca verde.
    const cinza = await pagina.evaluate(() => { const b = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelector('.principal.neutro'); const s = getComputedStyle(b); return { fundo: s.backgroundColor, borda: s.borderTopColor } })
    assert.deepEqual(cinza, { fundo: 'rgb(255, 255, 255)', borda: cinza.borda }, JSON.stringify(cinza))
    const [rr, gg, bb] = cinza.borda.match(/\d+/g).map(Number)
    assert.ok(Math.max(rr, gg, bb) - Math.min(rr, gg, bb) < 40, 'contorno cinza: ' + cinza.borda)
    // T286: num Despacho comum, nenhum aviso de caixas escondidas, números digitados nem formatação da AGU.
    const nomes = avisos.map(a => a.nome)
    for (const novo of ['numeracao-caixas', 'numeracao-digitada', 'formatacao-agu']) assert.ok(!nomes.includes(novo), comConsola(r, nomes))
  } finally { await r.fechar() }
})

test('T408 – data de hoje com e sem zero é aceita; outro dia mostra "Corrigir data para …" e corrige', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const dia = hoje().slice(0, 2)
    for (const escrito of [dia, String(Number(dia))]) {
      const pagina = await abrirEditor(r, DESPACHO, { trocar: [[DATA_SALVA, emHtml(`Palmas, ${porExtenso(escrito)}.`)]] })
      const avisos = await avisosProntos(pagina)
      assert.ok(avisos.length && !avisos.some(a => a.nome === 'data-documento'), comConsola(r, { escrito, avisos: avisos.map(a => a.botao) }))
      await pagina.close()
    }
    const outro = dia === '02' ? '3' : '2'
    const pagina = await abrirEditor(r, DESPACHO, { trocar: [[DATA_SALVA, emHtml(`Palmas, ${porExtenso(outro)}.`)]] })
    const avisos = await esperarAviso(pagina, 'data-documento')
    assert.ok(avisos.some(a => a.botao === `Corrigir data para ${porExtenso()}`), comConsola(r, avisos.map(a => a.botao)))
    await clicarNoAviso(pagina, 'data-documento')
    let data = ''
    await esperar(pagina, async () => (data = await textoDaSecao(pagina, 'Data')).includes(porExtenso()))
    assert.equal(data.trim(), `Palmas, ${porExtenso()}.`, comConsola(r, data))
  } finally { await r.fechar() }
})

const MINUTA_EDITAL = 'paginas-sei/SEI_IFTO - 3384558 - Minuta de Edital.html'
// Cabeçalho do editor: linhas (parágrafos IFTO_Cabeçalho…), quantas em branco e se o brasão (imagem) está lá.
const lerCabecalho = pagina => pagina.evaluate(() => {
  const secao = [...document.querySelectorAll('.ck-editor__editable')].find(e => e.getAttribute('aria-label') === 'Cabeçalho')
  const linhas = [...secao.querySelectorAll('p')].filter(p => /Cabe/.test(p.className))
  const vazio = html => !/<img/i.test(html) && !html.replace(/<[^>]*>|&nbsp;|[\s\u00a0\u200b\u2060]/g, '')
  // Linha em branco: parágrafo vazio ou pedaço vazio antes/entre <br> ("<br>Secretaria…" nesta Minuta).
  const vazias = linhas.reduce((n, p) => n + (vazio(p.innerHTML) ? 1 : p.innerHTML.split(/<br[^>]*>/i).filter(vazio).length), 0)
  return { brasao: Boolean(secao.querySelector('img')), vazias }
})

// Abre a Minuta e espera a remoção automática; devolve quantas linhas saíram.
async function abrirComVazias (r) {
  const pagina = await abrirEditor(r, MINUTA_EDITAL)
  const avisos = await esperarAviso(pagina, 'cabecalho-vazias')
  const aviso = avisos.find(a => a.nome === 'cabecalho-vazias')
  assert.ok(aviso && aviso.botao === 'Desfazer' && aviso.cinza, comConsola(r, avisos.map(a => a.botao)))
  // Esta Minuta salva tem 2 linhas em branco no cabeçalho (o teste manual põe 1).
  const tiradas = Number((r.consola.join(' ').match(/linhas em branco tiradas do cabeçalho: (\d+)/) || [])[1])
  assert.ok(tiradas >= 1, comConsola(r, tiradas))
  return { pagina, tiradas }
}
// Clica em "Desfazer…" e confere que as linhas voltaram, sem gravar nada no SEI.
async function desfazerVazias (r, pagina, tiradas) {
  // Como a pessoa: clica depois que a conferência terminou (aviso do cabeçalho na janela).
  await esperar(pagina, async () => (await lerAvisos(pagina)).some(a => /guardar-unidade|conferir-cabecalho|linhas-em-branco/.test(a.nome)), 80)
  await pagina.waitForTimeout(500)
  await clicarNoAviso(pagina, 'cabecalho-vazias')
  let voltou = {}
  await esperar(pagina, async () => (voltou = await lerCabecalho(pagina)).vazias === tiradas, 40)
  assert.deepEqual(voltou, { brasao: true, vazias: tiradas }, comConsola(r, voltou))
  const fim = (await lerAvisos(pagina)).find(a => a.nome === 'cabecalho-vazias')
  assert.match(fim.texto, /de volta/, comConsola(r, fim))
  assert.ok(r.consola.some(l => /desfazer linhas em branco do cabeçalho: feito/.test(l)), comConsola(r, ''))
  assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST').map(p => p.url), [])
}

test('T410 – linhas em branco do cabeçalho saem sozinhas; brasão e espaçamento continuam', { skip: faltam(MINUTA_EDITAL) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina } = await abrirComVazias(r)
    const depois = await lerCabecalho(pagina)
    assert.deepEqual(depois, { brasao: true, vazias: 0 }, comConsola(r, depois))
    assert.ok((await esperarAviso(pagina, 'espacamento')).some(a => a.nome === 'espacamento'), comConsola(r, ''))
  } finally { await r.fechar() }
})

test('T411 – "Desfazer remoção de linhas em branco no cabeçalho" devolve as linhas, sem salvar', { skip: faltam(MINUTA_EDITAL) }, async () => {
  const r = await abrirNavegador()
  try {
    // Espaçamento desligado: ele também mexe no cabeçalho (ver o teste seguinte).
    await configurar(r, { espacamentoDocumento: false })
    const { pagina, tiradas } = await abrirComVazias(r)
    await desfazerVazias(r, pagina, tiradas)
  } finally { await r.fechar() }
})

test('T411 – "Desfazer" com o espaçamento automático ligado (documento com espaçamento antigo)', { skip: faltam(MINUTA_EDITAL) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, tiradas } = await abrirComVazias(r)
    await esperarAviso(pagina, 'espacamento')
    await desfazerVazias(r, pagina, tiradas)
  } finally { await r.fechar() }
})

// Seção de quem assina: parágrafos (texto, '' = em branco).
const linhasDaSecao = (pagina, rotulo) => pagina.evaluate(r => [...document.querySelectorAll('.ck-editor__editable')].filter(e => e.getAttribute('aria-label') === r).flatMap(e => [...e.querySelectorAll('p')].map(p => p.textContent.replace(/[\s\u00a0]+/g, ' ').trim())), rotulo)

test('T295 – linha em branco antes do primeiro nome e depois de quem assina por último, sem espaço duplo', { skip: faltam(SOLICITACAO, DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    // Solicitação de nota de empenho: duas pessoas assinam; falta a linha depois de "Ordenador de despesa".
    for (const [rel, secao] of [[SOLICITACAO, 'Nome_requisitante'], [DESPACHO, 'Identificação']]) {
      const pagina = await abrirEditor(r, rel)
      await esperarAviso(pagina, 'linhas-em-branco')
      await clicarNoAviso(pagina, 'linhas-em-branco')
      let linhas = []
      await esperar(pagina, async () => { linhas = await linhasDaSecao(pagina, secao); return linhas[0] === '' && linhas[linhas.length - 1] === '' })
      assert.equal(linhas[0], '', comConsola(r, { rel, linhas }))
      assert.equal(linhas[linhas.length - 1], '', comConsola(r, { rel, linhas }))
      // Nenhum lugar com duas linhas em branco seguidas.
      assert.ok(!linhas.some((l, i) => l === '' && linhas[i + 1] === ''), comConsola(r, { rel, linhas }))
      await pagina.close()
    }
  } finally { await r.fechar() }
})

// Espera a extensão preparar o editor (o aviso do espaçamento vem depois dos ajustes de digitação).
async function editorPronto (r, rel) {
  const pagina = await abrirEditor(r, rel)
  await esperarAviso(pagina, 'espacamento')
  await pagina.waitForTimeout(1000)
  // Os ajustes de digitação da extensão estão na página do editor (senão o teste veria só o SEI).
  assert.ok(await pagina.evaluate(() => Boolean(window.ExtensaoIFTO && window.ExtensaoIFTO.editorDigitacao)), comConsola(r, 'editorDigitacao ausente'))
  return pagina
}

test('T317 – "R$" (valor por extenso) mantém o negrito do valor; sem negrito fica sem', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await editorPronto(r, DESPACHO)
    // Valor num parágrafo novo do Corpo, selecionado, e o comando do botão "R$" do SEI.
    const feito = await pagina.evaluate(async () => {
      const editor = window.infraEditor.editor
      const raiz = editor.model.document.getRoot('txaEditor_839')
      const saida = {}
      for (const negrito of [true, false]) {
        editor.model.change(w => {
          const p = w.createElement('paragraph')
          w.insertText('1.234,56', negrito ? { bold: true } : {}, p)
          w.insert(p, raiz, 'end')
          w.setSelection(w.createRange(w.createPositionAt(p, 0), w.createPositionAt(p, 'end')))
        })
        editor.execute('valorExtenso')
        await new Promise(resolve => setTimeout(resolve, 500))
        saida[negrito ? 'negrito' : 'normal'] = [...document.querySelectorAll('#txaEditor_839 p')].pop().innerHTML
      }
      return saida
    })
    assert.match(feito.negrito, /^<strong>1\.234,56 \(mil duzentos e trinta e quatro reais e cinquenta e seis centavos\)<\/strong>$/, comConsola(r, feito))
    assert.match(feito.normal, /^1\.234,56 \(mil duzentos[^<]*\)$/, comConsola(r, feito))
  } finally { await r.fechar() }
})

// Enter duas vezes no fim do parágrafo n da seção (ou da célula): classes do parágrafo e das duas linhas novas.
const enterDuasVezes = (pagina, seletor) => pagina.evaluate(async seletor => {
  const editor = window.infraEditor.editor
  const alvo = document.querySelector(seletor)
  const visao = editor.editing.view.domConverter.domToView(alvo)
  const modelo = editor.editing.mapper.toModelElement(visao)
  editor.model.change(w => w.setSelection(w.createPositionAt(modelo, 'end')))
  editor.execute('enter')
  editor.execute('enter')
  await new Promise(resolve => setTimeout(resolve, 300))
  const novo = editor.editing.view.domConverter.mapViewToDom(editor.editing.mapper.toViewElement(modelo))
  return [novo, novo.nextElementSibling, novo.nextElementSibling && novo.nextElementSibling.nextElementSibling].map(p => p ? p.className + (p.querySelector('strong') ? ' +negrito' : '') : null)
}, seletor)

test('T318 – Enter duas vezes: as duas linhas novas mantêm o estilo, também na célula de tabela', { skip: faltam(DESPACHO, SOLICITACAO) }, async () => {
  const r = await abrirNavegador()
  try {
    let pagina = await editorPronto(r, DESPACHO)
    const corpo = await enterDuasVezes(pagina, '#txaEditor_839 p.IFTO_Item_Nvl_1')
    assert.ok(corpo[0] && corpo[1] === corpo[0].replace(' +negrito', '') && corpo[2] === corpo[1], comConsola(r, corpo))
    await pagina.close()
    pagina = await editorPronto(r, SOLICITACAO)
    const celula = await enterDuasVezes(pagina, 'td p.IFTO_Tabela_Texto_Justificado')
    assert.ok(celula[0] && celula[1] === celula[0].replace(' +negrito', '') && celula[2] === celula[1], comConsola(r, celula))
  } finally { await r.fechar() }
})

test('T612 – várias linhas em branco seguidas mantêm o estilo da linha de cima (não voltam ao padrão da seção)', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await editorPronto(r, DESPACHO)
    const estilos = await pagina.evaluate(() => {
      const editor = window.infraEditor.editor
      const raiz = editor.model.document.getRoot('txaEditor_839')
      // Parágrafo num estilo que não é o padrão da seção.
      let p
      editor.model.change(w => {
        p = w.createElement('paragraph', { estilo: 'IFTO_Item_Nvl_2' })
        w.insertText('Texto', p)
        w.insert(p, raiz, 'end')
        w.setSelection(w.createPositionAt(p, 'end'))
      })
      for (let i = 0; i < 4; i++) editor.execute('enter')
      return [...raiz.getChildren()].slice(-5).map(b => b.getAttribute('estilo'))
    })
    assert.deepEqual(estilos, Array(5).fill('IFTO_Item_Nvl_2'), comConsola(r, estilos))
  } finally { await r.fechar() }
})

test('T319 – lista de estilos abre rolada até o estilo em uso, com ele marcado', { skip: faltam(MINUTA_EDITAL) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await editorPronto(r, MINUTA_EDITAL)
    // Cursor no título de item do Edital (estilo do fim da lista).
    const estilo = await pagina.evaluate(() => {
      const editor = window.infraEditor.editor
      const alvo = document.querySelector('p.Item_nivel_1_Edital_titulo')
      const modelo = editor.editing.mapper.toModelElement(editor.editing.view.domConverter.domToView(alvo))
      editor.model.change(w => w.setSelection(w.createPositionAt(modelo, 0)))
      editor.editing.view.focus()
      return modelo.getAttribute('estilo')
    })
    await pagina.locator('.ck-dropdown__button', { hasText: estilo }).filter({ visible: true }).first().click()
    let lista = null
    await esperar(pagina, async () => {
      lista = await pagina.evaluate(() => {
        const painel = document.querySelector('.ck-dropdown__panel.ck-dropdown__panel-visible')
        const marcado = painel && painel.querySelector('.ck-list__item .ck-button.ck-on')
        if (!marcado) return null
        const botoes = [...painel.querySelectorAll('.ck-list__item .ck-button')]
        const caixa = (marcado.closest('.ck-list') || painel).getBoundingClientRect()
        const lugar = marcado.getBoundingClientRect()
        return { marcado: marcado.textContent.trim(), posicao: botoes.indexOf(marcado), total: botoes.length, aVista: lugar.top >= caixa.top && lugar.bottom <= caixa.bottom }
      })
      return lista
    }, 20)
    assert.ok(lista, comConsola(r, 'nenhum estilo marcado na lista'))
    assert.equal(lista.marcado.replace(/^★\s*/, ''), estilo, comConsola(r, lista))
    assert.ok(lista.posicao > 10 && lista.aVista, comConsola(r, lista))
  } finally { await r.fechar() }
})

// ---------- v0.56.4 (spec desfazer-refazer-correcao-automatica, etapa 1): Desfazer e Refazer das 2 correções automáticas ----------
// Os títulos "Tx…" ganham o número de cartão (Tnnn) na hora do merge.
const temEspaco = pagina => pagina.evaluate(() => { const e = window.infraEditor.editor; return e.model.document.getRootNames().some(n => e.getData({ rootName: n }).includes('extensao-ifto: espacamento')) })
const esperarEstado = async (pagina, nome, frase, vezes = 100) => {
  let achado = null
  await esperar(pagina, async () => (achado = (await lerAvisos(pagina)).find(a => a.nome === nome && a.estado === frase)), vezes)
  return achado
}
const ESPACO = { feito: '✓ Espaço entre seções ajustado.', desfeito: 'Espaço entre seções desfeito.' }
const VAZIAS = { feito: '✓ Linhas em branco tiradas do cabeçalho.', desfeito: 'Linhas em branco de volta ao cabeçalho.' }
// Estado de um aviso agora: botão, cor e se conta no número do ícone.
const estadoDe = async (pagina, nome) => {
  const a = (await lerAvisos(pagina)).find(x => x.nome === nome)
  return a && { estado: a.estado, botao: a.botao, cinza: a.cinza, resolvido: a.resolvido, frase: a.fraseVisivel }
}

test('T638 – espaço entre seções: Desfazer, Refazer e Desfazer de novo, o texto do editor confere a cada vez', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirEditor(r, DESPACHO)
    await avisosProntos(pagina)
    assert.deepEqual(await estadoDe(pagina, 'espacamento'), { estado: ESPACO.feito, botao: 'Desfazer', cinza: true, resolvido: true, frase: true }, comConsola(r, await lerAvisos(pagina)))
    assert.equal(await temEspaco(pagina), true)
    for (let volta = 0; volta < 2; volta++) {
      await clicarNoAviso(pagina, 'espacamento')
      await esperarEstado(pagina, 'espacamento', ESPACO.desfeito)
      assert.deepEqual(await estadoDe(pagina, 'espacamento'), { estado: ESPACO.desfeito, botao: 'Refazer', cinza: false, resolvido: true, frase: true }, comConsola(r, await lerAvisos(pagina)))
      assert.equal(await temEspaco(pagina), false, 'o espaço continua no texto depois de Desfazer')
      await clicarNoAviso(pagina, 'espacamento')
      await esperarEstado(pagina, 'espacamento', ESPACO.feito)
      assert.equal(await temEspaco(pagina), true, 'o espaço não voltou depois de Refazer')
    }
    // D3: feito ou desfeito, o aviso não conta no número do ícone.
    await pagina.evaluate(() => { const raiz = document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot; for (const i of raiz.querySelectorAll('.aviso-item')) if (i.dataset.nome !== 'espacamento') i.remove(); raiz.querySelector('.topo .fechar').click() })
    assert.equal(await pagina.evaluate(() => document.querySelector('[data-extensao-ifto="avisos"]').shadowRoot.querySelectorAll('.icone .numero').length), 0, 'o aviso feito conta no número do ícone')
  } finally { await r.fechar() }
})

test('T639 – espaço entre seções: Refazer mantém o que a pessoa digitou; Ctrl+Z antes do Refazer dá "Nada a corrigir."', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirEditor(r, DESPACHO)
    await avisosProntos(pagina)
    await clicarNoAviso(pagina, 'espacamento')
    await esperarEstado(pagina, 'espacamento', ESPACO.desfeito)
    // D5: texto digitado depois do Desfazer continua depois do Refazer.
    await pagina.evaluate(() => {
      const editor = window.infraEditor.editor
      const raiz = editor.model.document.getRoot('txaEditor_839')
      editor.model.change(w => { const p = w.createElement('paragraph'); w.insertText('Texto digitado depois', p); w.insert(p, raiz, 'end') })
    })
    await clicarNoAviso(pagina, 'espacamento')
    await esperarEstado(pagina, 'espacamento', ESPACO.feito)
    assert.equal(await temEspaco(pagina), true)
    assert.ok(Object.values(await secoesHtml(pagina)).some(h => h.includes('Texto digitado depois')), 'o texto digitado sumiu depois do Refazer')
    // D6: a pessoa desfaz o "Desfazer" pelo Ctrl+Z; o Refazer não tem o que corrigir.
    await clicarNoAviso(pagina, 'espacamento')
    await esperarEstado(pagina, 'espacamento', ESPACO.desfeito)
    await pagina.evaluate(() => window.infraEditor.editor.execute('undo'))
    assert.equal(await temEspaco(pagina), true, 'Ctrl+Z não trouxe o espaço de volta')
    await clicarNoAviso(pagina, 'espacamento')
    const fim = await esperarEstado(pagina, 'espacamento', 'Nada a corrigir.')
    assert.ok(fim && fim.botao === undefined, comConsola(r, await lerAvisos(pagina)))
    assert.equal(await temEspaco(pagina), true)
  } finally { await r.fechar() }
})

// Texto de cada seção do editor (o que o SEI salvaria).
const secoesHtml = pagina => pagina.evaluate(() => { const e = window.infraEditor.editor; return Object.fromEntries(e.model.document.getRootNames().map(n => [n, e.getData({ rootName: n })])) })

test('T640 – espaço entre seções: falha ao desfazer mostra o motivo e mantém o botão para tentar de novo', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirEditor(r, DESPACHO)
    await avisosProntos(pagina)
    await pagina.evaluate(() => { const d = window.infraEditor.editor.data; d.__set = d.set; d.set = () => { throw new Error('falha de teste') } })
    await clicarNoAviso(pagina, 'espacamento')
    let aviso = null
    await esperar(pagina, async () => (aviso = (await lerAvisos(pagina)).find(a => a.nome === 'espacamento' && /^Não consegui desfazer\./.test(a.estado || ''))))
    assert.ok(aviso && /falha de teste/.test(aviso.estado) && aviso.botao === 'Desfazer', comConsola(r, await lerAvisos(pagina)))
    assert.equal(await temEspaco(pagina), true)
    await pagina.evaluate(() => { const d = window.infraEditor.editor.data; d.set = d.__set })
    await clicarNoAviso(pagina, 'espacamento')
    await esperarEstado(pagina, 'espacamento', ESPACO.desfeito)
    assert.equal(await temEspaco(pagina), false)
  } finally { await r.fechar() }
})

test('T641 – espaço entre seções: Desfazer logo depois de uma mudança de estilo não deixa a conferência pôr o espaço de volta', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirEditor(r, DESPACHO)
    await avisosProntos(pagina)
    await pagina.evaluate(() => document.dispatchEvent(new CustomEvent('extensao-ifto:estilos-mudaram')))
    await pagina.waitForTimeout(210)
    await clicarNoAviso(pagina, 'espacamento')
    await esperarEstado(pagina, 'espacamento', ESPACO.desfeito)
    await pagina.waitForTimeout(1500)
    assert.equal(await temEspaco(pagina), false, 'a conferência pôs o espaço de volta')
    assert.equal((await estadoDe(pagina, 'espacamento')).estado, ESPACO.desfeito)
  } finally { await r.fechar() }
})

// Pede o clique de um aviso e espera a frase do estado novo.
async function virar (pagina, nome, frase) {
  await clicarNoAviso(pagina, nome)
  const aviso = await esperarEstado(pagina, nome, frase)
  assert.ok(aviso, `${nome}: esperava "${frase}": ` + JSON.stringify(await lerAvisos(pagina)))
}

for (const [titulo, ordem] of [['T642 – Minuta: as duas correções desfeitas e refeitas, espaço primeiro', ['espaco', 'vazias']], ['T643 – Minuta: as duas correções desfeitas e refeitas, cabeçalho primeiro', ['vazias', 'espaco']]]) {
  test(titulo, { skip: faltam(MINUTA_EDITAL) }, async () => {
    const r = await abrirNavegador()
    try {
      const { pagina, tiradas } = await abrirComVazias(r)
      await esperarAviso(pagina, 'espacamento')
      await esperar(pagina, async () => (await lerAvisos(pagina)).some(a => /guardar-unidade|conferir-cabecalho|linhas-em-branco/.test(a.nome)), 80)
      await pagina.waitForTimeout(500)
      const frases = { espaco: ['espacamento', ESPACO], vazias: ['cabecalho-vazias', VAZIAS] }
      // espaço: no texto; vazias: as linhas em branco estão no cabeçalho (só depois do "Desfazer" delas).
      const agora = { espaco: true, vazias: false }
      const confere = async onde => {
        assert.equal(await temEspaco(pagina), agora.espaco, `${onde}: espaço no texto`)
        assert.equal((await lerCabecalho(pagina)).vazias, agora.vazias ? tiradas : 0, `${onde}: linhas em branco`)
      }
      await confere('ao abrir')
      for (const quem of [...ordem, ...ordem]) {
        const [nome, textos] = frases[quem]
        const desfazendo = quem === 'espaco' ? agora.espaco : !agora.vazias
        await virar(pagina, nome, desfazendo ? textos.desfeito : textos.feito)
        agora[quem] = quem === 'espaco' ? !agora.espaco : !agora.vazias
        await confere(`${quem} ${desfazendo ? 'desfeito' : 'refeito'}`)
      }
    } finally { await r.fechar() }
  })
}

test('T644 – cabeçalho: se a pessoa mexeu no cabeçalho, o Desfazer explica o motivo e mantém o botão', { skip: faltam(MINUTA_EDITAL) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { espacamentoDocumento: false })
    const { pagina, tiradas } = await abrirComVazias(r)
    await esperar(pagina, async () => (await lerAvisos(pagina)).some(a => /guardar-unidade|conferir-cabecalho|linhas-em-branco/.test(a.nome)), 80)
    await pagina.waitForTimeout(500)
    // A pessoa escreve no cabeçalho depois da correção.
    await pagina.evaluate(() => {
      const editor = window.infraEditor.editor
      const nome = editor.model.document.getRootNames().find(n => /<img/i.test(editor.getData({ rootName: n }))) // o cabeçalho tem o brasão
      const raiz = editor.model.document.getRoot(nome)
      editor.model.change(w => { const p = w.createElement('paragraph'); w.insertText('Texto digitado', p); w.insert(p, raiz, 'end') })
    })
    await clicarNoAviso(pagina, 'cabecalho-vazias')
    let aviso = null
    await esperar(pagina, async () => (aviso = (await lerAvisos(pagina)).find(a => a.nome === 'cabecalho-vazias' && /^Não consegui desfazer\./.test(a.estado || ''))), 60)
    assert.ok(aviso && /alterado depois/.test(aviso.estado) && aviso.botao === 'Desfazer', comConsola(r, await lerAvisos(pagina)))
    assert.equal((await lerCabecalho(pagina)).vazias, 0)
    assert.ok(tiradas >= 1)
  } finally { await r.fechar() }
})

test('T653 – data do documento: Corrigir data, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(DESPACHO) }, async () => {
  const r = await abrirNavegador()
  try {
    const dia = hoje().slice(0, 2)
    const pagina = await abrirEditor(r, DESPACHO, { trocar: [[DATA_SALVA, emHtml(`Palmas, ${porExtenso(dia === '02' ? '3' : '2')}.`)]] })
    await esperarAviso(pagina, 'data-documento')
    const c = await cicloDeCorrigir(pagina, 'data-documento')
    exigirCiclo(c, await lerAvisos(pagina))
    assert.ok(JSON.stringify(c.feito.partes).includes(porExtenso()) && !JSON.stringify(c.desfeito.partes).includes(porExtenso()), 'a data de hoje não entrou ou não saiu')
  } finally { await r.fechar() }
})
