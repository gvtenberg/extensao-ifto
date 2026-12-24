// v0.60.0 (spec certidoes-sicaf): peças dos testes do navegador das certidões. O PDF do SICAF é feito na hora, com
// dados inventados; a volta do SICAF é o mesmo recado que o fundo manda à aba do SEI.
/* global chrome */
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { abrirNavegador, abrirSei, comConsola, esperarJanela, naJanela, copiarProcesso, seiFalso, responderAcao, lerSalvo, SALVOS } = require('./ajudantes.js')
const { PDFDocument, StandardFonts } = require('../../bibliotecas/pdf-lib/pdf-lib.min.js')

const CNPJ = '11222333000181'
const EMPRESA = 'EMPRESA EXEMPLO COMERCIO LTDA'
const PROCESSO = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const linhasDoSicaf = ({ cnpj = '11.222.333/0001-81', fgts = '14/12/2020' } = {}) => [
  'Sistema de Cadastramento Unificado de Fornecedores - SICAF', `CNPJ:   ${cnpj}`, `Razão Social:   ${EMPRESA}`,
  'III - Regularidade Fiscal e Trabalhista Federal', 'Receita Federal e PGFN   17/04/2099   Automática', `FGTS   ${fgts}   Automática`,
  'Trabalhista   Validade:   13/03/2099', 'IV - Regularidade Fiscal Estadual/Distrital e Municipal',
  'Receita Estadual/Distrital   Validade:   06/01/2099', 'Receita Municipal   Validade:   23/01/2099', 'Emitido em: 22/12/2026 13:07'
]
const pdfDoSicaf = dados => pdfDeLinhas(linhasDoSicaf(dados))
// Nota de empenho inventada, desta empresa.
const pdfDoEmpenho = () => pdfDeLinhas(['Nota de Empenho', '2026 NE 18', `11.222.333/0001-81 ${EMPRESA}`])
async function pdfDeLinhas (linhas) {
  const documento = await PDFDocument.create()
  const fonte = await documento.embedFont(StandardFonts.Helvetica)
  const pagina = documento.addPage()
  linhas.forEach((linha, i) => pagina.drawText(linha, { x: 40, y: 780 - i * 18, size: 10, font: fonte }))
  return Buffer.from(await documento.save()).toString('base64')
}
// O SICAF devolveu os PDFs: entrega à aba do SEI.
async function voltarDoSicaf (r, resultados) {
  await r.fundo.evaluate(async resultados => {
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' })
    await chrome.tabs.sendMessage(aba.id, { tipo: 'sicafPronto', resultados }, { frameId: 0 })
  }, resultados)
}

const resultado = async dados => [{ cnpj: CNPJ, nome: EMPRESA, arquivo: await pdfDoSicaf(dados), nomeDoArquivo: 'sicaf.pdf', semSicaf: false, simples: null }]

// Documento inventado no lugar de um documento feito no SEI da árvore salva. trocas: como muda a linha dele na
// árvore; arquivos: o que o SEI falso serve para ele e para os anexos ({ nome do arquivo: conteúdo }).
// Inclui o Sicaf, abre "Avisar a empresa" e devolve a janela e as caixas a conferir().
// arvoreDepois(html): como a árvore volta do SEI depois da inclusão (v0.60.11).
async function avisar ({ nome, html, trocas, anexos = {}, preparar, arvoreDepois = html => html }, conferir, depois) {
  const gravados = []
  const gravar = (sufixo, conteudo, formato) => {
    const rel = `paginas-sei/_certidoes-${process.pid}-${sufixo}`
    fs.writeFileSync(path.join(SALVOS, rel), conteudo, formato)
    gravados.push(rel)
    return rel
  }
  const pagina1 = gravar('documento.html', html, 'latin1')
  const copia = copiarProcesso(PROCESSO, `certidoes-${process.pid}`, trocas)
  const r = await abrirNavegador()
  try {
    await seiFalso(r, { processo: '2855478' })
    if (preparar) await preparar(r)
    // Depois de salvar, o SEI recarrega a árvore: devolve a mesma árvore salva.
    const pasta = copia.rel.replace('.html', '_files')
    const arvore = fs.readdirSync(path.join(SALVOS, pasta)).map(arq => `${pasta}/${arq}`).find(rel => /\.html$/.test(rel) && lerSalvo(rel).includes('infraArvoreNo('))
    await responderAcao(r, 'procedimento_visualizar', () => r.salvos.length ? arvoreDepois(lerSalvo(arvore)) : lerSalvo(arvore))
    const pagina = await abrirSei(r, copia.rel, { arquivos: { [nome]: pagina1 } })
    for (const [id, pdf] of Object.entries(anexos)) r.arquivos.set(id, gravar(`anexo-${id}.pdf`, pdf, 'base64'))
    await pagina.waitForTimeout(2000)
    await voltarDoSicaf(r, await resultado())
    let janela = await esperarJanela(pagina, j => /^Incluir/.test(j.titulo))
    await naJanela(pagina, { clicar: 'Incluir no processo' })
    janela = await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Avisar a empresa'), 100)
    assert.ok(janela && janela.botoes.some(b => b.texto === 'Avisar a empresa'), 'sem o botão. ' + comConsola(r, janela))
    await naJanela(pagina, { clicar: 'Avisar a empresa' })
    janela = await esperarJanela(pagina, j => j.titulo === 'Avisar a empresa' && j.botoes.some(b => b.texto === 'Abrir e-mail no SEI'), 150)
    assert.ok(janela && janela.botoes.some(b => b.texto === 'Abrir e-mail no SEI'), 'sem a janela de aviso. ' + r.consola.filter(l => /avisar|árvore|SEI:/.test(l)).join(' | '))
    const caixas = await pagina.evaluate(() => {
      const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
      return { marcadas: [...raiz.querySelectorAll('input[type="checkbox"]')].map(c => c.checked), texto: raiz.querySelector('textarea').value }
    })
    conferir({ r, janela, caixas })
    if (depois) await depois(r, pagina)
  } finally {
    await r.fechar()
    copia.apagar()
    for (const rel of gravados) fs.rmSync(path.join(SALVOS, rel), { force: true })
  }
}

module.exports = { CNPJ, EMPRESA, PROCESSO, pdfDoEmpenho, resultado, voltarDoSicaf, avisar }
