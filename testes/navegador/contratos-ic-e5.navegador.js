// Grupo E (spec testes-no-navegador): Instrumento de Cobrança, janelas de busca e quadros (T384, T442, T373, T464, T418, T392).
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')

// O Chromium do teste não dá as permissões opcionais: a cópia da extensão já vem com sites e "downloads" liberados.
// Precisa vir antes de ajudantes.js, que lê montarPasta ao carregar.
const empacotar = require('../../scripts/empacotar-chrome.js')
const montarOriginal = empacotar.montarPasta
empacotar.montarPasta = destino => {
  montarOriginal(destino)
  const arq = path.join(destino, 'manifest.json')
  const m = JSON.parse(fs.readFileSync(arq, 'utf8'))
  m.host_permissions = [...m.host_permissions, ...(m.optional_host_permissions || [])]
  m.permissions = [...m.permissions, ...(m.optional_permissions || [])]
  fs.writeFileSync(arq, JSON.stringify(m))
}
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, comConsola, esperar } = require('./ajudantes.js')

const botoesSei = pag => botoesDaBarra(pag)
const clicarNaBarra = async (pag, padrao) => {
  const ok = await pag.evaluate(fonte => {
    const re = new RegExp(fonte)
    const barra = document.querySelector('[data-extensao-ifto="barra"]')
    const b = barra && [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && re.test(b.textContent.replace(/\s+/g, ' ').trim()))
    if (b) b.click()
    return Boolean(b)
  }, padrao.source)
  assert.ok(ok, 'botão não encontrado na barra: ' + padrao)
}
// Texto, título e botões das janelas e quadros da extensão numa página.
const janelas = pag => pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].filter(q => q.shadowRoot && q.dataset.extensaoIfto !== 'barra').map(q => ({
  tipo: q.dataset.extensaoIfto,
  texto: [...q.shadowRoot.children].filter(n => n.nodeName !== 'STYLE').map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim(),
  botoes: [...q.shadowRoot.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim())
}))).catch(() => [])
const esperarJanelaComTexto = async (pag, padrao, vezes = 200) => {
  let achada = null
  await esperar(pag, async () => { achada = (await janelas(pag)).find(j => padrao.test(j.texto)); return achada }, vezes)
  return achada
}
const clicarNoX = (pag, tipo) => pag.evaluate(tipo => {
  const q = [...document.querySelectorAll(`[data-extensao-ifto="${tipo}"]`)].pop()
  const x = q && [...q.shadowRoot.querySelectorAll('button')].find(b => /^×$|fechar/i.test(b.textContent.trim() + (b.getAttribute('aria-label') || '') + (b.title || '')))
  if (x) x.click()
  return Boolean(x)
}, tipo)

// ---------- T384: × em "Procurando no Contratos.gov.br" ----------
const PROCESSO_IC = 'paginas-sei/SEI - 23236.010039_2022-91.html'
const NOTA_1238 = 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf'
const CONTRATO_SALVO = { id: '144270', processo: '23236.010039/2022-91', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2022', cnpj: '', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' }
test('T384 – × em "Procurando no Contratos.gov.br" fecha a janela e a aba da busca; a extensão não abre mais nada e o botão "Instrumento de Cobrança" volta a funcionar', { skip: faltam(PROCESSO_IC, NOTA_1238) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO_SALVO] })
    const pag = await abrirSei(r, PROCESSO_IC, { arquivos: { 'Nota fiscal n': NOTA_1238 } })
    const abas = []
    r.contexto.on('page', p => abas.push(p))
    await esperar(pag, async () => (await botoesSei(pag)).some(b => /^Instrumento de Cobrança$/.test(b)), 100)
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    assert.ok(await esperarJanelaComTexto(pag, /Procurando no Contratos\.gov\.br o Instrumento de Cobrança da nota 1238/), comConsola(r, await janelas(pag)))
    await esperar(pag, async () => abas.length > 0, 60)
    assert.ok(abas.length >= 1, comConsola(r, 'a aba da busca não abriu'))
    const janelasAntes = (await janelas(pag)).filter(j => j.tipo === 'janela').length
    assert.ok(await clicarNoX(pag, 'janela'), 'sem × na janela')
    await esperar(pag, async () => !(await janelas(pag)).some(j => /Procurando no Contratos/.test(j.texto)), 40)
    assert.ok(!(await janelas(pag)).some(j => /Procurando no Contratos/.test(j.texto)), 'a janela não fechou')
    await esperar(pag, async () => abas.every(a => a.isClosed()), 60)
    assert.ok(abas.every(a => a.isClosed()), 'a aba da busca continua aberta: ' + abas.map(a => a.url()).join(' , '))
    // Nada abre sozinho depois: nem janela nem aba nova.
    const antes = abas.length
    await pag.waitForTimeout(4000)
    assert.equal(abas.length, antes, 'abriu outra aba depois do ×')
    assert.ok((await janelas(pag)).filter(j => j.tipo === 'janela').length < janelasAntes, 'abriu outra janela depois do ×')
    // O botão do SEI funciona de novo.
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    assert.ok(await esperarJanelaComTexto(pag, /Procurando no Contratos\.gov\.br o Instrumento de Cobrança da nota 1238/, 100), comConsola(r, 'o botão não voltou a funcionar'))
  } finally { await r.fechar() }
})
