// v0.65.0 (spec folha-encaminhamento-material, etapa 6): o link do relatório do SUAP e a coluna "Comprovante SUAP" na
// Folha nova (F1 a F4, F14). Folha inventada, no formato das do SEI.
const test = require('node:test')
const assert = require('node:assert')
const f = require('../comum/folha-encaminhamento.js')

const p = texto => `<p class="IFTO_Tabela_Texto_Centralizado"><strong>${texto}</strong></p>`
const linha = celulas => `<tr>${celulas.map(c => `<td>${p(c)}</td>`).join('')}</tr>`
const folha = titulos => `<table border="1"><tbody>${linha(titulos)}${linha(titulos.map(t => ({ Empresa: 'ALFA LTDA', 'Competência da Fatura': 'Outubro/2026', 'Número da Fatura': '50' }[t] || '&nbsp;')))}<tr><td colspan="${titulos.length}">${p('ASSINATURA')}</td></tr></tbody></table>`
const SEM = ['Empresa', 'Número da Fatura', 'Competência da Fatura', 'Ateste / Liquidação', 'SICAF', 'SIMPLES NACIONAL', 'N° do Empenho']
const COM = [...SEM.slice(0, 4), 'Comprovante SUAP', ...SEM.slice(4)]
const nota = extra => ({ numero: '51', empresa: 'ALFA LTDA', emissao: '26/11/2026', ateste: { id: '2', numero: '3400002' }, sicaf: { id: '3', numero: '3400003' }, consulta: null, empenho: '2026NE1', empenhoSei: null, material: false, permanente: false, consumoImediato: false, suap: null, ...extra })
const montar = (titulos, notas) => f.montarFolha(folha(titulos), { notas }).html
const titulosDe = html => f.lerFolha(html).colunas.map(c => c.titulo)
const celulas = (html, i = 1) => [...[...html.matchAll(/<tr\b[\s\S]*?<\/tr>/g)][i][0].matchAll(/<td\b[\s\S]*?<\/td>/g)].map(m => m[0])
const SUAP = { id: '3338771', numero: '3079998' }

test('o relatório vai na coluna, como link do SEI', () => {
  const coluna = celulas(montar(COM, [nota({ material: true, suap: SUAP })]))[4]
  assert.match(coluna, /<a class="ancora_sei" id="lnkSei3338771"[^>]*>3079998<\/a>/)
})
test('consumo imediato sem relatório: "Consumo Imediato" em amarelo; com relatório, vai o relatório', () => {
  assert.match(celulas(montar(COM, [nota({ material: true, consumoImediato: true })]))[4], /rgb\(255,255,0\).*Consumo Imediato/)
  const coluna = celulas(montar(COM, [nota({ material: true, consumoImediato: true, suap: SUAP })]))[4]
  assert.match(coluna, /3079998/)
  assert.doesNotMatch(coluna, /Consumo/)
})
test('serviço, permanente sem relatório e consumo sem relatório: célula vazia', () => {
  for (const extra of [{}, { material: true, permanente: true, consumoImediato: true }, { material: true }]) {
    assert.match(celulas(montar(COM, [nota(extra)]))[4], /&nbsp;<\/p><\/td>$/, JSON.stringify(extra))
  }
})
test('F14: sem a coluna e com nota de material, ela é criada entre o ateste e o SICAF, e a assinatura acompanha', () => {
  const html = montar(SEM, [nota({ material: true, suap: SUAP }), nota({ numero: '52' })])
  assert.deepEqual(titulosDe(html), ['Empresa', 'Número da Fatura', 'Competência da Fatura', 'Ateste / Liquidação', 'Comprovante SUAP', 'SICAF', 'SIMPLES NACIONAL', 'N° do Empenho'])
  assert.match(celulas(html, 1)[4], /3079998/)
  assert.match(celulas(html, 1)[5], /lnkSei3"/, 'o SICAF continua na coluna dele')
  assert.match(celulas(html, 2)[4], /&nbsp;<\/p><\/td>$/)
  assert.match(html, /<td colspan="8">/)
  assert.equal(f.lerFolha(html).linhas.length, 2)
})
test('só com serviço, a Folha sai como hoje: sem coluna nova, e a coluna que existe fica vazia', () => {
  const html = montar(SEM, [nota()])
  assert.deepEqual(titulosDe(html), SEM)
  assert.match(html, /<td colspan="7">/)
  assert.deepEqual(titulosDe(montar(COM, [nota()])), COM)
})
test('tarefa sem os campos novos (nota lida por outra parte): "Consumo Imediato" do ateste continua valendo', () => {
  const antiga = nota({ consumoImediato: true })
  delete antiga.material
  delete antiga.suap
  assert.match(celulas(montar(COM, [antiga]))[4], /Consumo Imediato/)
})
