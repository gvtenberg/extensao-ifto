// Spec testes-fracos-corrigir: janela do CNPJ no processo 23236.021489/2026-32 (T463, T465).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, fingirPermissao, esperarJanela, responderAcao, seiFalso, SALVOS } = require('./ajudantes.js')
const { P021489, ATESTE_7679, NOTA_7679, corpoDaJanela, cnpjDoAteste7679, copiaDoProcesso7679 } = require('./ic-7679.js')

async function abrirJanelaDoCnpj (r) {
  await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'sicaf,simples,tcu,ic' })
  await fingirPermissao(r)
  const copia = copiaDoProcesso7679('e7')
  const pag = await abrirSei(r, copia.rel, { arquivos: { 'Nota fiscal 000.007.679': NOTA_7679, 'Ateste Fatura Materiais 3417412': ATESTE_7679 } })
  await pag.waitForTimeout(3000)
  await cnpjDoAteste7679(r)
  assert.ok(await esperarJanela(pag, x => x.botoes.some(b => b.texto === 'Incluir')), comConsola(r, 'a janela do CNPJ não abriu'))
  // A janela abre antes de a nota ser lida; com o computador ocupado a conferência demora: espera até 30 s.
  for (let i = 0; i < 150 && !/CNPJ conferido com a nota fiscal\./.test(await corpoDaJanela(pag)); i++) await pag.waitForTimeout(200)
  return { pag, copia }
}

const caixas = pag => pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); return [...h.shadowRoot.querySelectorAll('label')].map(l => l.textContent.replace(/\s+/g, ' ').trim()) })
const comJanelaDoCnpj = async fazer => {
  const r2 = await abrirNavegador()
  let copia
  try {
    const j = await abrirJanelaDoCnpj(r2)
    copia = j.copia
    await fazer(r2, j.pag)
  } finally { await r2.fechar(); if (copia) copia.apagar() }
}
const SKIP = { skip: faltam(P021489, ATESTE_7679, NOTA_7679) }

test('T463 – Janela do CNPJ: caixas dos documentos novos e a nota 7600 vai para o Anexo vazio 3400870 (processo 021489, ateste 3400591)', SKIP, async () => {
  await comJanelaDoCnpj(async (r, pag) => {
    const lista = await caixas(pag)
    for (const nome of ['SICAF', 'Simples Nacional', 'Consulta TCU']) assert.ok(lista.includes(nome + ' (novo documento externo)'), nome + ' sem "(novo documento externo)": ' + lista.join(' | '))
    assert.ok(lista.includes('Nota 7679 → vai para o Anexo vazio 3424905'), 'linha da nota 7679: ' + lista.join(' | '))
    assert.ok(lista.includes('Instrumento de Cobrança'), 'caixa do Instrumento de Cobrança: ' + lista.join(' | '))
    // v0.43.2: o aviso da conferência dos dígitos do CNPJ ficou só em "CNPJ conferido com a nota fiscal." (cartão desatualizado, spec cartoes-desatualizados).
    assert.match(await corpoDaJanela(pag), /CNPJ conferido com a nota fiscal\./, 'sem a conferência com a nota')
  })
})

test('T465 – Janela do CNPJ: "CNPJ conferido com a nota fiscal." e, com o CNPJ de outra empresa, o aviso vermelho "CNPJ diferente do da nota fiscal (06.144.922/0001-59)."', SKIP, async () => {
  await comJanelaDoCnpj(async (r, pag) => {
    assert.match(await corpoDaJanela(pag), /CNPJ conferido com a nota fiscal\./, 'sem a conferência com a nota')
    // Troca o número no campo da janela por um CNPJ válido de outra empresa.
    await pag.evaluate(() => {
      const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop()
      const campo = h.shadowRoot.querySelector('input[type="text"]')
      campo.value = '11.222.333/0001-81'
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await pag.waitForTimeout(1500)
    const corpo = await corpoDaJanela(pag)
    assert.match(corpo, /CNPJ diferente do da nota fiscal \(06\.144\.922\/0001-59\)\./, comConsola(r, corpo))
    assert.ok(!/CNPJ conferido com a nota fiscal/.test(corpo), 'ainda diz que conferiu: ' + corpo)
  })
})

// ---------- T468: processo 23236.021490/2026-67 (ateste 3400637, nota 4 da Associação dos Produtores Rurais) ----------
const { cnpjDoAteste } = require('./ic-7679.js')
const P021490 = 'paginas-sei/SEI - 23236.021490_2026-67.html'
const ATESTE_3400637 = 'paginas-sei/3400637.html'
const NOTA_4 = 'notas-fiscais/NOTA_4_ATUALIZADA-ateste-3400637.pdf'
// A pasta I vem do SEI quando abre (procedimento_paginar): a página salva dela está em controlador_data.
const PASTA_I = 'paginas-sei/SEI - 23236.021490_2026-67_files/controlador_data/controlador_002_i5oA.html'
const nosDaPasta = () => fs.readFileSync(path.join(SALVOS, PASTA_I), 'latin1').split('\n').filter(l => /^Nos\[/.test(l)).join('\n') + '\n'
test('T468 – Janela do CNPJ: "CNPJ conferido com a nota fiscal." sem aviso de diferença e a nota 4 vai para o Anexo vazio 3400884 (processo 021490, ateste 3400637; a parte do aviso de nome/valor diferente fica para teste manual)', { skip: faltam(P021490, ATESTE_3400637, NOTA_4, PASTA_I) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'sicaf,simples,tcu,ic' })
    await fingirPermissao(r)
    await seiFalso(r, { processo: 3636021 })
    await responderAcao(r, 'procedimento_paginar', nosDaPasta)
    const pag = await abrirSei(r, P021490, { arquivos: { 'Nota fiscal No. 4': NOTA_4, 'Ateste Fatura Materiais 3400637': ATESTE_3400637 } })
    await pag.waitForTimeout(3000)
    await cnpjDoAteste(r, '15.362.151/0001-67', ATESTE_3400637, '3679449') // o código acha o ateste pelo número interno do SEI, não pelo do protocolo
    assert.ok(await esperarJanela(pag, x => x.botoes.some(b => b.texto === 'Incluir')), comConsola(r, 'a janela do CNPJ não abriu'))
    for (let i = 0; i < 150 && !/CNPJ conferido com a nota fiscal\./.test(await corpoDaJanela(pag)); i++) await pag.waitForTimeout(200)
    const corpo = await corpoDaJanela(pag)
    const lista = await caixas(pag)
    assert.match(corpo, /CNPJ conferido com a nota fiscal\./, comConsola(r, corpo))
    // v0.43.2: o cartão dizia "(documento vazio 3400884)" e o nome diferente em amarelo; a nota salva já é a atualizada (mesmo nome do ateste) e a linha diz "vai para o Anexo vazio".
    assert.ok(lista.includes('Nota 4 → vai para o Anexo vazio 3400884'), 'linha da nota 4: ' + lista.join(' | '))
    assert.doesNotMatch(corpo, /nome da empresa|diferente/i, 'aviso de diferença com a nota certa: ' + corpo)
  } finally { await r.fechar() }
})
