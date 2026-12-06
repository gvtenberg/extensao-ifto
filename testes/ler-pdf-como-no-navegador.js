// Lê um PDF com o pdf.js como em sites/sei/pdf-texto.js (texto e pedaços com a posição). Usado pelos testes das notas reais.
// A pasta ferramentas-de-teste não vai para o git; em worktree, também procura na pasta principal.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

function pastaDasNotas () {
  const candidatas = [path.join(__dirname, '../ferramentas-de-teste/notas-fiscais'), path.join(__dirname, '../../../../ferramentas-de-teste/notas-fiscais')]
  return candidatas.find(pasta => fs.existsSync(pasta)) || ''
}
let pdfjs = null
async function lerPdf (arquivo, pasta = pastaDasNotas()) {
  if (!pdfjs) {
    globalThis.pdfjsWorker = await import(pathToFileURL(path.join(__dirname, '../bibliotecas/pdfjs/pdf.worker.min.mjs')).href)
    pdfjs = await import(pathToFileURL(path.join(__dirname, '../bibliotecas/pdfjs/pdf.min.mjs')).href)
  }
  const documento = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(pasta, arquivo))), isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise
  let texto = ''
  const itens = []
  for (let numero = 1; numero <= documento.numPages; numero++) {
    const conteudo = await (await documento.getPage(numero)).getTextContent()
    texto += conteudo.items.map(item => (item.str || '') + (item.hasEOL ? '\n' : ' ')).join('') + '\n'
    for (const item of conteudo.items) if (String(item.str || '').trim() && item.transform) itens.push({ t: item.str, x: item.transform[4], y: item.transform[5], w: item.width || 0, h: item.height || Math.abs(item.transform[3]) || 0, p: numero })
  }
  return { texto, itens }
}
module.exports = { lerPdf, pastaDasNotas }
