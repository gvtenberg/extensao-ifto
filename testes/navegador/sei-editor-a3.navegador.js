// Spec testes-no-navegador (etapa 3 e 4, grupo A, parte 3): duplicar documento externo com a data de hoje (T367).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { SALVOS, abrirNavegador, abrirSei, configurar, faltam, hoje, comConsola, esperar, seiFalso, responderAcao, lerSalvo } = require('./ajudantes.js')

const ARVORE = 'paginas-sei/SEI - 23236.016496_2023-70-documento-externo-completo.html' // Parecer externo 2272249, data 08/08/2023
// A pasta 1 está fechada na árvore salva: o SEI devolve os nós dela (a página salva da pasta, só as linhas "Nos[...]").
const PASTA = 'paginas-sei/SEI - 23236.016496_2023-70-documento-externo-completo_files/controlador_data/controlador_002_eOoA.html'
const nosDaPasta = () => fs.readFileSync(path.join(SALVOS, PASTA), 'latin1').split('\n').filter(l => /^Nos\[/.test(l)).join('\n') + '\n'
const ALTERAR = 'paginas-sei/SEI - 23236.016496_2023-70-documento-externo-editor.html' // "Consultar/Alterar Documento Externo" dele

test('T367 – Duplicar documento externo: a cópia sai com o mesmo tipo e nome e com a data de hoje', { skip: faltam(ARVORE, ALTERAR) }, async () => {
  const r = await abrirNavegador()
  try {
    await seiFalso(r, { processo: 2272066 })
    await responderAcao(r, 'procedimento_paginar', nosDaPasta)
    await responderAcao(r, 'documento_alterar_recebido', () => lerSalvo(ALTERAR))
    const pagina = await abrirSei(r, ARVORE)
    await pagina.waitForTimeout(2500)
    const arvore = pagina.frames().find(q => /acao=procedimento_visualizar/.test(q.url()))
    await arvore.click('#anchorImg2272249')
    const escolha = arvore.locator('#serialtip a[data-extensao-ifto="duplicar-documento"]', { hasText: 'Duplicar documento' }).first()
    // A opção entra no menu depois que a extensão abre a pasta (pedido ao SEI); o clique vai direto no elemento.
    await escolha.waitFor({ state: 'attached', timeout: 15000 })
    await escolha.evaluate(e => e.click())
    await esperar(pagina, () => r.salvos.length > 0, 100)
    assert.equal(r.salvos.length, 1, 'a cópia não foi salva. ' + comConsola(r, ''))
    const copia = r.salvos[0]
    assert.equal(copia.hdnIdSerie, '371', 'tipo diferente do original (Parecer)')
    assert.equal(copia.txtDataElaboracao, hoje(), 'a data da cópia não é a de hoje')
    assert.notEqual(copia.txtDataElaboracao, '08/08/2023')
    const nomeOriginal = (/id="txtNomeArvore"[^>]*value="([^"]*)"/.exec(lerSalvo(ALTERAR)) || [])[1] || ''
    assert.equal(copia.txtNomeArvore || '', nomeOriginal, 'o nome na árvore mudou')
    assert.equal(copia.hdnAnexos || '', '', 'o arquivo do original foi junto')
  } finally { await r.fechar() }
})
