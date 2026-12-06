// Grupo B (testes no navegador): peças copiadas dos outros arquivos (barra, janelas, busca do SICAF, resultado entregue).
// Não é um arquivo de teste (sem ".navegador"); vale mover para ajudantes.js quando o grupo B for unido.
/* global chrome, ExtensaoIFTO */
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { botoesDaBarra, SALVOS } = require('./ajudantes.js')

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
      notas: [...raiz.querySelectorAll('.cartao')].map(c => ({ titulo: (c.querySelector('h2') || {}).textContent, marcada: Boolean((c.querySelector('input.marcar') || {}).checked), texto: c.textContent.replace(/\s+/g, ' ').trim() })),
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

// Clica em buscar, aceita "Tentar assim mesmo" (os sites bloqueados não respondem) e devolve a tarefa guardada no fundo.
async function comecarBusca (r, pagina, botao) {
  if (botao) await clicarNaJanela(pagina, botao)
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
// O que o fundo entregaria à aba do SEI quando a busca termina (recado sicafPronto). itens: { cnpj, sicaf: 'ok'|'sem'|erro, simples: 'ok'|'sem'|erro, nome }.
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
// Seleciona um texto posto na página principal; devolve o texto do botão que a extensão mostra (ou '').
async function selecionar (pagina, texto) {
  await pagina.evaluate(texto => {
    let s = document.getElementById('teste-selecao')
    if (!s) { s = document.createElement('p'); s.id = 'teste-selecao'; Object.assign(s.style, { position: 'fixed', top: '300px', left: '300px', background: '#fff', zIndex: 5 }); document.body.append(s) }
    s.textContent = texto
    const faixa = document.createRange()
    faixa.selectNodeContents(s)
    window.getSelection().removeAllRanges()
    window.getSelection().addRange(faixa)
  }, texto)
  await pagina.waitForTimeout(800)
  return pagina.evaluate(() => { const h = document.querySelector('[data-extensao-ifto="cnpj-selecionado"]'); return h ? h.shadowRoot.textContent.replace(/\s+/g, ' ').trim() : '' })
}
// Clica no botão que a extensão mostra ao lado do CNPJ selecionado.
const clicarNoBotaoDoCnpj = pagina => pagina.evaluate(() => document.querySelector('[data-extensao-ifto="cnpj-selecionado"]').shadowRoot.querySelector('button').click())
// Menu do botão direito "Incluir documentos deste CNPJ": o mesmo caminho do fundo (o teste não abre o menu do navegador).
async function menuDoCnpj (r, texto, textoDoDocumento = '') {
  await r.fundo.evaluate(async ([texto, textoDoDocumento]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(texto)
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    // eslint-disable-next-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto, origem: 'menu', endereco: aba.url, textoDoDocumento }, aba)
  }, [texto, textoDoDocumento])
}
const OUTRA_UNIDADE = "document.addEventListener('DOMContentLoaded', () => { const u = document.getElementById('lnkInfraUnidade'); if (u) u.textContent = 'PAL' }, { capture: true, once: true })"

module.exports = { esperarBotao, clicarNaBarra, janelasAbertas, esperarJanela, clicarNaJanela, tarefaDoSicaf, comecarBusca, entregar, selecionar, clicarNoBotaoDoCnpj, menuDoCnpj, OUTRA_UNIDADE }
