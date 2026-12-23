// v0.60.0 (spec certidoes-sicaf): peças dos testes do navegador das certidões. O PDF do SICAF é feito na hora, com
// dados inventados; a volta do SICAF é o mesmo recado que o fundo manda à aba do SEI.
/* global chrome */
const { PDFDocument, StandardFonts } = require('../../bibliotecas/pdf-lib/pdf-lib.min.js')

const CNPJ = '11222333000181'
const EMPRESA = 'EMPRESA EXEMPLO COMERCIO LTDA'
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

module.exports = { CNPJ, EMPRESA, pdfDoSicaf, pdfDoEmpenho, voltarDoSicaf }
