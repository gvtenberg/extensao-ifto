const { test } = require('node:test')
const assert = require('node:assert/strict')
const { montarPdf, secoesDeTabela, dataEHora, textoEscrevivel, quebrarEmLinhas } = require('../comum/pdf-relatorio.js')
const { PDFDocument, StandardFonts } = require('../bibliotecas/pdf-lib/pdf-lib.min.js')

// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 3, D13)

const AGORA = new Date(2026, 11, 10, 13, 5, 9)

test('data e hora do alto da folha', () => {
  assert.equal(dataEHora(AGORA), '10/12/2026 13:05:09')
})

test('o PDF sai válido, com o endereço e a data no alto', async () => {
  const bytes = await montarPdf({ titulo: 'Comprovante de Inscrição', endereco: 'https://exemplo.gov.br/pagina?x=1', quando: AGORA, secoes: [{ titulo: 'NOME EMPRESARIAL', linhas: ['EMPRESA EXEMPLO LTDA'] }] })
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), '%PDF-')
  const lido = await PDFDocument.load(bytes)
  assert.equal(lido.getPageCount(), 1)
})

test('textos com muitas linhas passam para outras folhas, e cada folha leva o alto', async () => {
  const linhas = Array.from({ length: 160 }, (_, i) => `Linha ${i + 1} da atividade econômica secundária com acentuação: ção, é, ü`)
  const bytes = await montarPdf({ titulo: 'Teste', endereco: 'https://exemplo.gov.br/', quando: AGORA, secoes: [{ titulo: 'Atividades', linhas }] })
  const lido = await PDFDocument.load(bytes)
  assert.ok(lido.getPageCount() >= 3, 'folhas: ' + lido.getPageCount())
})

test('acentos do português ficam; letras fora do alfabeto latino viram "?"', async () => {
  const documento = await PDFDocument.create()
  const fonte = await documento.embedFont(StandardFonts.Helvetica)
  assert.equal(textoEscrevivel(fonte, 'Situação cadastral – ATIVA'), 'Situação cadastral – ATIVA')
  assert.equal(textoEscrevivel(fonte, 'Ação 日本'), 'Ação ??')
  assert.equal(textoEscrevivel(fonte, 'a b\tc'), 'a b c')
})

test('linhas quebram na largura e palavra comprida é cortada', async () => {
  const documento = await PDFDocument.create()
  const fonte = await documento.embedFont(StandardFonts.Helvetica)
  const linhas = quebrarEmLinhas(fonte, 'um texto bem comprido para quebrar em várias linhas curtas', 10, 80)
  assert.ok(linhas.length > 3)
  assert.ok(linhas.every(linha => fonte.widthOfTextAtSize(linha, 10) <= 80))
  const cortada = quebrarEmLinhas(fonte, 'A'.repeat(100), 10, 80)
  assert.ok(cortada.length >= 2 && cortada.join('') === 'A'.repeat(100))
})

test('tabela vira uma seção por registro, sem coluna de botão nem linha vazia', () => {
  const secoes = secoesDeTabela(['Detalhar', 'Cadastro', 'Nome'], [['', 'CEIS', 'EMPRESA X'], ['', '', '']], 'Sanção')
  assert.deepEqual(secoes, [{ titulo: 'Sanção 1', linhas: ['Cadastro: CEIS', 'Nome: EMPRESA X'] }])
})
