// v0.60.0 (spec certidoes-sicaf, etapa 4): o e-mail da empresa lido no Nível I do SICAF, no clique de "Avisar a
// empresa". O SICAF do teste é a página salva do Nível I; a entrada é uma página vazia.
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { faltam, comConsola, liberarPermissoesOpcionais, SALVOS } = require('./ajudantes.js')
const { PROCESSO, avisar } = require('./certidoes-comum.js')

liberarPermissoesOpcionais() // o fundo põe os scripts na aba do SICAF
const NIVEL1 = 'habilitacao/SICAF - Consulta Nivel I Credenciamento depois de pesquisar cnpj.html'

test('E-mail do SICAF: lido no Nível I, com a origem "SICAF" e marcado', { skip: faltam(PROCESSO, NIVEL1) }, async () => {
  const salva = fs.readFileSync(path.join(SALVOS, NIVEL1), 'latin1')
  const email = /id="[^"]*:emailEmpresa"[^>]*value="([^"]+)"/.exec(salva)[1] // lido da página: não vai para o repositório
  const pedidos = []
  await avisar({
    nome: 'Despacho 3388648',
    html: '<!DOCTYPE html><html><body></body></html>',
    trocas: [[/Ateste Fatura Servi.os 3388648/g, 'Despacho 3388648']],
    preparar: r => r.contexto.route(/comprasnet\.gov\.br/, rota => {
      pedidos.push(new URL(rota.request().url()).pathname)
      const corpo = /consultarNivel1/.test(rota.request().url()) ? salva.replace(/<script[\s\S]*?<\/script>/gi, '') : '<!DOCTYPE html><html><body></body></html>'
      return rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: corpo })
    })
  }, ({ r, janela, caixas }) => {
    assert.ok(janela.texto.includes(email), 'sem o e-mail do SICAF. ' + comConsola(r, janela) + ' ' + pedidos.join(' '))
    assert.match(janela.texto, /SICAF/)
    assert.deepEqual(caixas.marcadas, [true])
    assert.ok(pedidos.some(p => /consultarNivel1/.test(p)))
  }, async r => assert.deepEqual(await r.fundo.evaluate(() => chrome.storage.local.get('sicafTarefa')), {}))
})
