// Peças comuns dos testes das notas com empenho e das notas com a conta errada (sites-f4 e contratos-ic-avisos). Não é teste.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert')
const DANFES = require('../dados/danfe-produtos.json')
const { faltam, copiarProcesso, SALVOS } = require('./ajudantes.js')
const { nomeDaCopia, gravarCopia, apagarCopia } = require('./copias.js')

const DUAS_FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ATESTE_FATURAS = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS_FATURAS = {
  'Ateste Fatura Serviços 3388648': ATESTE_FATURAS,
  'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf',
  'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf'
}
const EMPENHO_PDF = 'paginas-sei/NE_158336_2026NE000196_v002_47363565000105_20261029164339.pdf'
const SEM_EMPENHO = faltam(DUAS_FATURAS, ATESTE_FATURAS, EMPENHO_PDF, ARQUIVOS_FATURAS['Fatura nº 2094'], ARQUIVOS_FATURAS['Fatura nº 2126'])

// Cópia do processo em que o documento "Ordem Bancária … NF 2059" vira "Empenho 2026NE196" (PDF = nota de empenho salva) e o ateste
// cita o empenho 2026NE196 para a fatura 2094. "notas" troca os PDFs das faturas; "material": o ateste passa a ser de materiais.
function processoComEmpenho (sufixo, { notas = {}, semEmpenho = false, numero = '196', pdf = EMPENHO_PDF, tambem = null, material = false } = {}) {
  const trocas = [[/Ordem Banc.ria CORP TRAVEL - NF 2059 \(3365992\)/g, `Empenho 2026NE${numero} (3365992)`]]
  // Segundo empenho no processo (o da nota, quando o ateste cita outro).
  if (tambem) trocas.push([/Ordem Banc.ria CORP TRAVEL - NF 2058 \(3365994\)/g, `Empenho 2026NE${tambem.numero} (3365994)`])
  if (material) trocas.push([/Ateste Fatura Servi.os 3388648/g, 'Ateste Fatura Materiais 3388648'])
  const processo = copiarProcesso(DUAS_FATURAS, sufixo, trocas)
  const copiaAteste = nomeDaCopia(ATESTE_FATURAS.replace('controlador_VP6-.html', `controlador_VP6-${sufixo}.html`))
  const ateste = fs.readFileSync(path.join(SALVOS, ATESTE_FATURAS), 'latin1')
  const editado = ateste.replace('1583362026NE000020', `2026NE000${numero}`).replace('1583362026NE000120', '2026NE000120')
  assert.notEqual(editado, ateste, 'não achei o empenho do ateste')
  gravarCopia(copiaAteste, editado, 'latin1')
  const { 'Ateste Fatura Serviços 3388648': _, ...faturas } = ARQUIVOS_FATURAS
  const arquivos = { ...faturas, ...notas, [`Ateste Fatura ${material ? 'Materiais' : 'Serviços'} 3388648`]: copiaAteste }
  if (!semEmpenho) arquivos[`Empenho 2026NE${numero}`] = pdf
  if (tambem) arquivos[`Empenho 2026NE${tambem.numero}`] = tambem.pdf
  return { rel: processo.rel, arquivos, apagar: () => { processo.apagar(); apagarCopia(copiaAteste) } }
}

// PDF de uma página com cada trecho de texto na posição dada (x, y em pontos, Helvetica): refaz a tabela de produtos de uma DANFE
// real (testes/dados/danfe-produtos.json) e acrescenta o cabeçalho que a extensão lê (CNPJ, valor total). Salvo em ferramentas-de-teste
// durante o teste, com o nome pedido.
function pdfPosicionado (trechos) {
  const esc = t => t.replace(/[\\()]/g, c => '\\' + c).replace(/[^\x20-\x7e]/g, c => '\\' + c.charCodeAt(0).toString(8).padStart(3, '0'))
  const conteudo = trechos.map(t => `BT /F1 ${t.tam || 6} Tf ${t.x} ${t.y} Td (${esc(t.t)}) Tj ET`).join('\n')
  const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(conteudo, 'latin1')} >>\nstream\n${conteudo}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
  let pdf = '%PDF-1.4\n'
  const posicoes = objetos.map((o, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return p })
  const xref = pdf.length
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n` + posicoes.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}
// DANFE com os itens salvos em testes/dados, o cabeçalho que a extensão lê e o total da nota pedido. trocar: o total de um item.
function danfeDe (nome, itens, totalNota, { trocar = {}, empenho = '' } = {}) {
  const trechos = itens.map(i => ({ t: trocar[i.t] || i.t, x: i.x, y: i.y, tam: i.h }))
  trechos.push({ t: 'DANFE', x: 20, y: 800, tam: 10 }, { t: 'CNPJ 05.929.934/0001-26', x: 20, y: 780 }, { t: 'VALOR TOTAL DA NOTA', x: 300, y: 300 }, { t: totalNota, x: 450, y: 300 })
  if (empenho) trechos.push({ t: 'Nota de Empenho: ' + empenho, x: 20, y: 760 })
  const rel = nomeDaCopia(`notas-fiscais/${nome}.pdf`)
  gravarCopia(rel, pdfPosicionado(trechos))
  return { rel, apagar: () => apagarCopia(rel) }
}
// Um item: 7 × R$ 285,00 = R$ 1.995,00.
const danfeDeCameras = (nome, { totalItem = '1.995,00', totalNota = '1.995,00', empenho } = {}) => danfeDe(nome, DANFES.cameras, totalNota, { trocar: { '1.995,00': totalItem }, empenho })
// Dois itens: 2.859 × R$ 20,05 = R$ 57.322,95 e 7.210 × R$ 12,05 = R$ 86.880,50 (soma R$ 144.203,45).
const danfeDeRefeicoes = (nome, { totalItem2 = '86.880,50', totalNota = '144.203,45', empenho } = {}) => danfeDe(nome, DANFES.refeicoes, totalNota, { trocar: { '86.880,50': totalItem2 }, empenho })

module.exports = { DUAS_FATURAS, ARQUIVOS_FATURAS, EMPENHO_PDF, SEM_EMPENHO, processoComEmpenho, danfeDeCameras, danfeDeRefeicoes }
