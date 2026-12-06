// Spec testes-no-navegador (etapa 3, grupo A, parte 4): janela das notas só com o que falta (T333). Páginas do SEI salvas.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola } = require('./ajudantes.js')
const { esperarBotao, esperarJanelaComTexto } = require('./ajudantes-janelas.js')

const PROCESSO_IC = 'paginas-sei/SEI - 23236.010039_2022-91.html' // CGOC: nota 1238 com Sicaf e Consulta, Anexo sem PDF
const NOTA = 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf'

const clicarNaBarra = (pag, padrao) => pag.evaluate(fonte => {
  const re = new RegExp(fonte)
  const barra = document.querySelector('[data-extensao-ifto="barra"]')
  const b = barra && [...barra.shadowRoot.querySelectorAll('.botoes button')].find(b => b.checkVisibility() && re.test(b.textContent.replace(/\s+/g, ' ').trim()))
  if (b) b.click()
  return Boolean(b)
}, padrao.source)
const janelasAbertas = pag => pag.evaluate(() => [...document.querySelectorAll('[data-extensao-ifto]')].filter(q => q.shadowRoot && q.dataset.extensaoIfto !== 'barra').map(q => {
  const raiz = q.shadowRoot
  const ler = n => n.nodeType === 3 ? n.data : n.nodeName === 'STYLE' || n.hidden ? '' : [...(n.shadowRoot || n).childNodes].map(ler).join(' ')
  return {
    titulo: q.dataset.titulo || '',
    texto: ler(raiz).replace(/\s+/g, ' ').trim(),
    botoes: [...raiz.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.replace(/\s+/g, ' ').trim()),
    caixas: [...raiz.querySelectorAll('label.escolha')].map(l => ({ nome: l.textContent.replace(/\s+/g, ' ').trim(), marcada: l.querySelector('input').checked }))
  }
})).catch(() => [])
function esperarJanela (pag, padrao, tempo = 30000) { return esperarJanelaComTexto(pag, padrao, tempo, janelasAbertas) }

const SICAF = 'notas-fiscais/sicaf-3400098.pdf'
const CONSULTA = 'notas-fiscais/consulta-3400099.pdf'

test('T333 – Notas com Sicaf e Consulta: só "Instrumento de Cobrança" vem marcada; o botão diz "Buscar Instrumento de Cobrança de 1 empresa (1 nota)"', { skip: faltam(PROCESSO_IC, NOTA, SICAF, CONSULTA) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    const pag = await abrirSei(r, PROCESSO_IC, { arquivos: { 'Nota fiscal n': NOTA, 'Sicaf RG SEGURANCA E VIGILANCIA LTDA (3400098)': SICAF, 'Consulta Simples Nacional RG SEGURANCA E VIGILANCIA LTDA (3400099)': CONSULTA } })
    const { achado, lista } = await esperarBotao(pag, /^1 nota sem Instrumento de Cobrança – Buscar$/)
    assert.ok(achado, comConsola(r, lista))
    assert.ok(await clicarNaBarra(pag, /sem Instrumento de Cobrança – Buscar/), 'o aviso da barra não foi clicado')
    const { janela, janelas } = await esperarJanela(pag, /Incluir no processo/, 20000)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(janela.caixas, [{ nome: 'SICAF', marcada: false }, { nome: 'Simples Nacional', marcada: false }, { nome: 'Consulta TCU', marcada: false }, { nome: 'Instrumento de Cobrança', marcada: true }], comConsola(r, janela.caixas))
    assert.ok(janela.botoes.includes('Buscar Instrumento de Cobrança de 1 empresa (1 nota)'), janela.botoes.join(' | '))
  } finally { await r.fechar() }
})
