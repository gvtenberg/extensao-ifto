// Ajudantes das janelas e da barra da extensão (shadow DOM) nos testes do navegador. Ficaram aqui (e não em
// ajudantes.js, que passaria de 800 linhas): barra (clicarNaBarra, esperarBotao), janelas lidas por texto
// (esperarJanelaComTexto, clicarNaJanelaComTexto), marcarCaixas e janelasDosSites.
// esperarJanela de ajudantes.js é outra: espera por título ou por condição (lerJanela). Estas esperam por texto/regex
// e recebem a função que lê as janelas (cada arquivo de teste lê campos diferentes).
const assert = require('node:assert')
const { botoesDaBarra } = require('./ajudantes.js')

// Espera um botão da barra que combine com o padrão (a extensão lê a árvore, o ateste e as notas antes).
async function esperarBotao (pagina, padrao, tempo = 15000, { tudo = false } = {}) {
  const fim = Date.now() + tempo
  let lista = []
  while (Date.now() < fim) {
    lista = await botoesDaBarra(pagina, { tudo })
    const achado = lista.find(b => padrao.test(b))
    if (achado) return { achado, lista }
    await pagina.waitForTimeout(250)
  }
  return { achado: null, lista }
}

// Clica num botão da barra (dentro do shadow DOM) pelo texto.
// "tudo": também os botões da barra recolhida (ela se recolhe sozinha enquanto há janela da extensão aberta, v0.55.5).
async function clicarNaBarra (pagina, padrao, { tudo = false } = {}) {
  const ok = await pagina.evaluate(([fonte, tudo]) => {
    const re = new RegExp(fonte)
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    const b = barra && [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => (tudo || b.checkVisibility()) && re.test(b.textContent.replace(/\s+/g, ' ').trim()))
    if (b) b.click()
    return Boolean(b)
  }, [padrao.source, tudo])
  assert.ok(ok, 'botão não encontrado na barra: ' + padrao)
}

// Janelas e avisos da extensão numa página (SEI ou site de fora): tipo, título, texto, botões, itens, avisos e PDFs.
async function janelasDosSites (pagina) {
  return pagina.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].filter(q => q.shadowRoot && q.dataset.extensaoIfto !== 'barra').map(q => {
    const raiz = q.shadowRoot
    const ler = n => n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' || n.hidden ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ')
    return {
      tipo: q.dataset.extensaoIfto,
      titulo: q.dataset.titulo || '',
      texto: ler(raiz).replace(/\s+/g, ' ').trim(),
      botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim()),
      itens: [...raiz.querySelectorAll('li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()),
      vermelhos: [...raiz.querySelectorAll('.aviso.vermelho')].filter(a => !a.hidden).map(a => a.textContent.trim()),
      amarelos: [...raiz.querySelectorAll('.aviso.amarelo')].filter(a => !a.hidden).map(a => a.textContent.trim()),
      pdfs: [...raiz.querySelectorAll('a')].filter(a => a.textContent === 'Ver o PDF').map(a => a.href)
    }
  })).catch(() => [])
}

// Espera uma janela cujo texto combine com o padrão. lerJanelas: a função do arquivo que devolve as janelas abertas.
async function esperarJanelaComTexto (pagina, padrao, tempo, lerJanelas) {
  const fim = Date.now() + tempo
  let janelas = []
  while (Date.now() < fim) {
    // Um clique pode levar a página a outro endereço no meio da leitura: lê de novo na página nova.
    janelas = await lerJanelas(pagina).catch(erro => { if (!/context was destroyed|because of a navigation/i.test(erro.message)) throw erro; return [] })
    const j = janelas.find(j => padrao.test(j.texto))
    if (j) return { janela: j, janelas }
    await pagina.waitForTimeout(250)
  }
  return { janela: null, janelas }
}

// Clica num botão de janela da extensão pelo texto exato (o × do topo: '×'). daUltima: procura da janela mais nova para a mais antiga.
async function clicarNaJanelaComTexto (pagina, texto, lerJanelas, daUltima = false) {
  const ok = await pagina.evaluate(({ texto, daUltima }) => {
    const todas = [...document.querySelectorAll('[data-extensao-ifto="janela"], [data-extensao-ifto="quadro"]')]
    for (const q of daUltima ? todas.reverse() : todas) {
      const raiz = q.shadowRoot || q
      const b = [...raiz.querySelectorAll('button')].find(b => b.checkVisibility() && b.textContent.replace(/\s+/g, ' ').trim() === texto)
      if (b) { b.click(); return true }
    }
    return false
  }, { texto, daUltima })
  // Só lê as janelas na falha: depois de um clique que deu certo a página pode já estar navegando.
  if (!ok) assert.fail('botão "' + texto + '" não encontrado: ' + JSON.stringify(await lerJanelas(pagina)))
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

module.exports = { esperarBotao, clicarNaBarra, janelasDosSites, esperarJanelaComTexto, clicarNaJanelaComTexto, marcarCaixas }
