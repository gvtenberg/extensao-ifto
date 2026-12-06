// Peças comuns dos testes do grupo C (janelas, CNPJ selecionado, Ordens Bancárias). Copiadas de sei-listas-3 para não mexer
// em ajudantes.js; valeria mover para lá.
/* global getSelection */
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirSei, botoesDaBarra, comConsola, SALVOS, SEI } = require('./ajudantes.js')

// Janelas da extensão na página principal (shadow DOM): título, texto, botões visíveis (apagado?), caixas e lugar.
async function janelasAbertas (pagina) {
  // A página pode recarregar no meio (o SEI abre o processo): vale a leitura seguinte.
  return pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')].map(q => {
    const raiz = q.shadowRoot || q
    const ler = n => n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' || n.hidden ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ')
    const caixa = (raiz.querySelector('.janela') || raiz).getBoundingClientRect()
    return {
      titulo: q.dataset.titulo || '',
      texto: ler(raiz).replace(/\s+/g, ' ').trim(),
      botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => ({ texto: b.textContent.replace(/\s+/g, ' ').trim(), apagado: b.disabled })),
      caixas: [...raiz.querySelectorAll('label.escolha')].map(l => ({ texto: l.textContent.replace(/\s+/g, ' ').trim(), marcada: l.querySelector('input').checked })),
      lugar: { x: caixa.x, y: caixa.y, largura: caixa.width, altura: caixa.height }
    }
  })).catch(() => [])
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
// Clica num botão de janela da extensão pelo texto exato (o × do topo: '×').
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
async function esperarBotao (pagina, padrao, tempo = 10000) {
  const fim = Date.now() + tempo
  let lista = []
  while (Date.now() < fim) {
    lista = await botoesDaBarra(pagina)
    if (lista.some(b => padrao.test(b))) return lista
    await pagina.waitForTimeout(250)
  }
  return lista
}
async function clicarNaBarra (pagina, padrao) {
  const ok = await pagina.evaluate(fonte => {
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    const b = barra && [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && new RegExp(fonte).test(b.textContent.replace(/\s+/g, ' ').trim()))
    if (b) b.click()
    return Boolean(b)
  }, padrao.source)
  assert.ok(ok, 'botão não encontrado na barra: ' + padrao)
}

// As páginas salvas trazem várias árvores com a mesma "acao": a da unidade (pastas fechadas, com "Incluir Documento" etc.)
// e a "aberta" (todas as pastas, sem as ações). O SEI, com a pessoa tendo aberto as pastas, devolve as duas coisas juntas:
// aqui a árvore aberta recebe as ações (.acoes) dos nós que a da unidade também tem, pelo número do documento.
function arvoreMesclada (lista) {
  const lido = q => fs.readFileSync(path.join(SALVOS, q), 'latin1')
  const fechada = lista.find(q => /AGUARDE/.test(lido(q)) && /Incluir Documento/.test(lido(q)))
  const abertas = lista.filter(q => !/AGUARDE/.test(lido(q))).sort((a, b) => lido(b).length - lido(a).length)
  if (!abertas.length) return null
  if (!fechada) return lido(abertas[0])
  const textoFechada = lido(fechada)
  const idDoNo = {}
  for (const m of textoFechada.matchAll(/^Nos\[(\d+)\] = new infraArvoreNo\("[A-Z]+","([^"]*)"/gm)) idDoNo[m[1]] = m[2]
  const acoes = {}
  for (const m of textoFechada.matchAll(/^Nos\[(\d+)\]\.acoes = .*$/gm)) acoes[idDoNo[m[1]]] = m[0].replace(/^Nos\[\d+\]/, '')
  const textoAberta = lido(abertas[0])
  const idAberta = {}
  for (const m of textoAberta.matchAll(/^Nos\[(\d+)\] = new infraArvoreNo\("[A-Z]+","([^"]*)"/gm)) idAberta[m[1]] = m[2]
  return textoAberta.replace(/^Nos\[(\d+)\]\.acoes = .*$/gm, (linha, n) => acoes[idAberta[n]] ? `Nos[${n}]` + acoes[idAberta[n]] : linha)
}
// trocas: [[texto, novo], …] aplicadas na árvore servida (nomes que a página salva tem diferentes do dia do teste).
async function abrirProcesso (r, rel, { trocas = [], ...opcoes } = {}) {
  let mesclada
  await r.contexto.route(u => new URL(u).searchParams.get('acao') === 'procedimento_visualizar' && !new URL(u).searchParams.get('salvo'), async rota => {
    if (mesclada === undefined) mesclada = arvoreMesclada(r.soltos.get('procedimento_visualizar') || [])
    if (!mesclada) return rota.fallback()
    const corpo = trocas.reduce((t, [de, para]) => t.split(de).join(para), mesclada)
    await rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from(corpo, 'latin1') })
  })
  return abrirSei(r, rel, opcoes)
}

// O documento salvo é posto à direita, no endereço que o SEI usaria (a árvore recarrega a direita ao abrir).
async function documentoADireita (pagina, rel, idDocumento) {
  await pagina.waitForTimeout(1500)
  await pagina.evaluate(u => {
    const direita = document.getElementById('ifrConteudoVisualizacao').contentDocument
    const quadro = direita.getElementById('ifrVisualizacao') || direita.body.appendChild(direita.createElement('iframe'))
    quadro.src = u
  }, `${SEI}/sei/controlador.php?acao=documento_visualizar&id_documento=${idDocumento}&salvo=${encodeURIComponent(rel)}`)
  await pagina.waitForTimeout(1000)
}

// Seleciona o texto pedido (padrão) no quadro do documento aberto; com clicar, aperta o botão da extensão ao lado.
async function selecionarCnpj (r, pagina, quer = /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/, clicar = true) {
  const fim = Date.now() + 15000
  let quadro = null
  while (!quadro && Date.now() < fim) {
    for (const q of pagina.frames()) if (await q.evaluate(f => new RegExp(f).test(document.body ? document.body.innerText : ''), quer.source).catch(() => false) && !(await q.$('#ifrVisualizacao').catch(() => null))) quadro = q
    if (!quadro) await pagina.waitForTimeout(250)
  }
  assert.ok(quadro, 'documento com CNPJ não encontrado')
  const cnpj = await quadro.evaluate(fonte => {
    const re = new RegExp(fonte)
    const andar = document.createTreeWalker(document.body, 4)
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const m = re.exec(n.data)
      if (!m) continue
      const faixa = document.createRange()
      faixa.setStart(n, m.index)
      faixa.setEnd(n, m.index + m[0].length)
      getSelection().removeAllRanges()
      getSelection().addRange(faixa)
      return m[0]
    }
    return null
  }, quer.source)
  assert.ok(cnpj, 'CNPJ não encontrado no texto do documento')
  if (!clicar) return { cnpj, quadro }
  let clicou = false
  for (let i = 0; i < 40 && !clicou; i++) {
    clicou = await quadro.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="cnpj-selecionado"]'); const b = h && h.shadowRoot.querySelector('button'); if (b) b.click(); return b ? b.textContent : false })
    if (!clicou) await pagina.waitForTimeout(150)
  }
  assert.ok(clicou, comConsola(r, 'sem o botão ao lado do CNPJ ' + cnpj))
  return { cnpj, botao: clicou, quadro }
}

module.exports = { janelasAbertas, esperarJanela, clicarNaJanela, esperarBotao, clicarNaBarra, abrirProcesso, documentoADireita, selecionarCnpj }
