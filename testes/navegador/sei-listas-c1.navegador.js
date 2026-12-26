// Grupo C (etapa 5, parte 2): Instrumento de Cobrança e janela das notas no SEI (faturas), CNPJ no ateste, aviso na barra.
// Páginas salvas abertas com a extensão no Chromium; nada sai do navegador (sites de fora bloqueados).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, faltam, comConsola, fingirPermissao, SALVOS } = require('./ajudantes.js')
const { janelasAbertas, esperarJanela, clicarNaJanela, esperarBotao, clicarNaBarra, abrirProcesso, documentoADireita, selecionarCnpj } = require('./pecas-grupo-c.js')
const { nomeDaCopia, gravarCopia, apagarCopia } = require('./copias.js')

// ---------- Processo das duas faturas da CORP TRAVEL (23236.000808/2025-95) ----------
const FATURAS = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const ATESTE = 'paginas-sei/ateste-SEI - 23236.000808_2025-95_files/controlador_data/controlador_VP6-.html'
const ARQUIVOS = { 'Ateste Fatura Serviços 3388648': ATESTE, 'Fatura nº 2094': 'notas-fiscais/Fatura_2094.pdf', 'Fatura nº 2126': 'notas-fiscais/Fatura_2126.pdf' }
const SEM_FATURAS = faltam(FATURAS, ATESTE, ARQUIVOS['Fatura nº 2094'], ARQUIVOS['Fatura nº 2126'])
const CONTRATO = { processo: '23236.000808/2025-95', id: '144270', contrato: '61/2025', fornecedor: 'CORP TRAVEL', cnpj: '05.929.934/0001-26', tipoLista: 'Passagens' }

// Abre o processo com a função do Instrumento de Cobrança e o contrato salvo; clica em "Instrumento de Cobrança" na barra.
async function abrirInstrumento (r, arquivos = ARQUIVOS) {
  await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO] })
  const pagina = await abrirSei(r, FATURAS, { arquivos })
  const barra = await esperarBotao(pagina, /^Instrumento de Cobrança$/, 15000)
  assert.ok(barra.includes('Instrumento de Cobrança'), comConsola(r, barra))
  await clicarNaBarra(pagina, /^Instrumento de Cobrança$/)
  return pagina
}

test('T400, T401 – Faturas da CORP TRAVEL: lista "Nota 2094" e "Nota 2126" sem aviso de número; valor é o "Bruto s/imp." (4.455,65 e 3.259,44)', { skip: SEM_FATURAS }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirInstrumento(r)
    let { janela, janelas } = await esperarJanela(pagina, /Escolha a nota do Instrumento de Cobrança/)
    assert.ok(janela, comConsola(r, janelas))
    // T400: o nome no SEI parece um ano ("Fatura nº 2094"), mas a lista mostra o número certo.
    assert.deepEqual(janela.botoes.filter(b => /^Nota /.test(b.texto)).map(b => b.texto.split(' – ')[0]), ['Nota 2094', 'Nota 2126'], janela.texto)
    assert.ok(!/Nota 1\b/.test(janela.texto), 'apareceu "Nota 1": ' + janela.texto)
    for (const [nota, valor, bruto] of [['2094', '4.455,65', '4.299,28'], ['2126', '3.259,44', '3.145,02']]) {
      await clicarNaJanela(pagina, janela.botoes.find(b => b.texto.startsWith('Nota ' + nota)).texto)
      ;({ janela, janelas } = await esperarJanela(pagina, new RegExp('Nota ' + nota + ' – Contrato'), 20000))
      assert.ok(janela, comConsola(r, janelas))
      // T400: sem aviso amarelo de número diferente do nome no SEI.
      assert.ok(!/número diferente|nome dela no SEI|outro número/i.test(janela.texto), 'aviso de número: ' + janela.texto)
      assert.match(janela.texto, new RegExp('Número: ' + nota + ' '), janela.texto)
      // T401: o valor da tela e o do console são o "Bruto s/imp."; o líquido não é usado.
      assert.match(janela.texto, new RegExp('Valor: R\\$ ' + valor.replace('.', '\\.')), janela.texto)
      assert.ok(!janela.texto.includes(bruto), 'valor líquido na janela')
      assert.ok(r.consola.some(l => l.includes(`valor da nota ${nota} - rótulo: Bruto s/imp.`) && l.includes('valor lido: ' + valor)), comConsola(r, 'linha do valor bruto da nota ' + nota))
      await clicarNaJanela(pagina, 'Cancelar')
      await clicarNaBarra(pagina, /^Instrumento de Cobrança$/)
      ;({ janela } = await esperarJanela(pagina, /Escolha a nota do Instrumento de Cobrança/))
    }
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && !/arvore_processar_html|procedimento_paginar/.test(p.acao)), [], 'gravou no SEI')
  } finally { await r.fechar() }
})

// Cópia do ateste das duas faturas com troca de texto (apagada no fim), como em sei-sicaf.navegador.js (T528).
function atesteCom (sufixo, trocas) {
  const copia = nomeDaCopia(ATESTE.replace('controlador_VP6-.html', `controlador_VP6-${sufixo}.html`))
  const html = fs.readFileSync(path.join(SALVOS, ATESTE), 'latin1')
  const editado = trocas.reduce((t, [de, para]) => t.replace(de, para), html)
  assert.notEqual(editado, html, 'não achei onde trocar no ateste salvo')
  gravarCopia(copia, editado, 'latin1')
  return { copia, apagar: () => apagarCopia(copia) }
}
const CNPJ_DO_ATESTE = '05.929.934/0001-26'
const OUTRO_CNPJ = '06.144.922/0001-59'

test('T338 – CNPJ diferente da nota: "Buscar SICAF e Simples" pede duas confirmações ("Continuar mesmo assim", "Sim, continuar mesmo assim"); só o 3º clique segue', { skip: SEM_FATURAS }, async () => {
  const ateste = atesteCom('cnpj-outro', [[CNPJ_DO_ATESTE, OUTRO_CNPJ]])
  const r = await abrirNavegador()
  try {
    await fingirPermissao(r)
    const pagina = await abrirSei(r, FATURAS, { arquivos: { ...ARQUIVOS, 'Ateste Fatura Serviços 3388648': ateste.copia } })
    await esperarBotao(pagina, /– Buscar$/, 15000)
    await clicarNaBarra(pagina, /– Buscar$/)
    let { janela, janelas } = await esperarJanela(pagina, /Buscar SICAF e Simples/)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /CNPJ diferente: nota 05\.929\.934\/0001-26, ateste 06\.144\.922\/0001-59/, 'aviso vermelho com os dois CNPJs: ' + janela.texto)
    const botao = j => j.botoes.at(-1).texto
    await clicarNaJanela(pagina, botao(janela))
    ;({ janela } = await esperarJanela(pagina, /Há diferenças em vermelho/))
    assert.ok(janela, '1º clique sem o aviso vermelho')
    assert.equal(botao(janela), 'Continuar mesmo assim')
    await clicarNaJanela(pagina, 'Continuar mesmo assim')
    ;({ janela } = await esperarJanela(pagina, /Confirme de novo/))
    assert.ok(janela, '2º clique sem o aviso de novo')
    assert.match(janela.texto, /Confirme de novo: CNPJ ou valor diferente.*CNPJ diferente: nota 05\.929\.934\/0001-26, ateste 06\.144\.922\/0001-59/, 'diferenças no 2º aviso: ' + janela.texto)
    assert.equal(botao(janela), 'Sim, continuar mesmo assim')
    // Antes do 3º clique nada foi buscado: não há aba nem pergunta dos sites.
    assert.ok(!/não (está|estão) respondendo/.test(janela.texto), 'seguiu antes do 3º clique')
    await clicarNaJanela(pagina, 'Sim, continuar mesmo assim')
    const seguiu = await esperarJanela(pagina, /não (está|estão) respondendo|Buscando|Buscar o SICAF/i, 10000)
    assert.ok(seguiu.janela || (await r.fundo.evaluate(async () => (await chrome.storage.local.get('sicafTarefa')).sicafTarefa)), '3º clique não seguiu: ' + JSON.stringify(seguiu.janelas.map(j => j.texto)))
  } finally { await r.fechar(); ateste.apagar() }
})

test('T338 – CNPJ diferente no Instrumento de Cobrança: "Abrir o cadastro" pede duas confirmações; só o 3º clique abre o cadastro', { skip: SEM_FATURAS }, async () => {
  const ateste = atesteCom('cnpj-outro-ic', [[CNPJ_DO_ATESTE, OUTRO_CNPJ]])
  const r = await abrirNavegador()
  try {
    const pagina = await abrirInstrumento(r, { ...ARQUIVOS, 'Ateste Fatura Serviços 3388648': ateste.copia })
    let { janela, janelas } = await esperarJanela(pagina, /Escolha a nota do Instrumento de Cobrança/)
    assert.ok(janela, comConsola(r, janelas))
    await clicarNaJanela(pagina, janela.botoes.find(b => b.texto.startsWith('Nota 2094')).texto)
    ;({ janela, janelas } = await esperarJanela(pagina, /Nota 2094 – Contrato/, 20000))
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /CNPJ diferente/, janela.texto)
    await clicarNaJanela(pagina, 'Abrir o cadastro')
    ;({ janela } = await esperarJanela(pagina, /Há diferenças em vermelho/))
    assert.ok(janela, '1º clique sem o aviso')
    assert.equal(janela.botoes.at(-1).texto, 'Continuar mesmo assim')
    await clicarNaJanela(pagina, 'Continuar mesmo assim')
    ;({ janela } = await esperarJanela(pagina, /Confirme de novo/))
    assert.ok(janela, '2º clique sem o aviso de novo')
    assert.match(janela.texto, /CNPJ diferente/, 'o 2º aviso traz as diferenças: ' + janela.texto)
    assert.equal(janela.botoes.at(-1).texto, 'Sim, continuar mesmo assim')
    const aba = r.contexto.waitForEvent('page', { timeout: 8000 }).catch(() => null)
    await clicarNaJanela(pagina, 'Sim, continuar mesmo assim')
    const aberta = await aba
    assert.ok(aberta, comConsola(r, 'o 3º clique não abriu o cadastro'))
    // O site é bloqueado no teste: a aba tentou abrir o Contratos.gov.br e ficou em branco.
    await aberta.waitForTimeout(1500)
    assert.ok(r.bloqueados.some(u => /contratos\.(sistema|comprasnet)\.gov\.br/.test(u)), 'a aba não tentou o Contratos.gov.br: ' + r.bloqueados.join(', '))
  } finally { await r.fechar(); ateste.apagar() }
})

// ---------- CNPJ no ateste de material (23236.023830/2025-11) ----------
const MATERIAIS = 'paginas-sei/SEI - 23236.023830_2025-11.html'
const ATESTE_3388446 = 'paginas-sei/ateste-sei-3388446.html'
test('T419 – CNPJ selecionado no ateste 3388446: reconhece Sicaf e Consulta com o nome abreviado (A A ROCHA), na janela e no console', { skip: faltam(MATERIAIS, ATESTE_3388446) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,tcu' })
    const pagina = await abrirProcesso(r, MATERIAIS, { arquivos: { 'Ateste Fatura Materiais 3388446': ATESTE_3388446 } })
    await documentoADireita(pagina, ATESTE_3388446, '3666571')
    await selecionarCnpj(r, pagina, /29\.524\.989\/0001-14/)
    const { janela, janelas } = await esperarJanela(pagina, /Incluir no processo/, 20000)
    assert.ok(janela, comConsola(r, janelas))
    assert.deepEqual(janela.caixas.map(c => [c.texto, c.marcada]), [
      ['SICAF – já tem: Sicaf A A ROCHA LTDA (3400023)', false],
      ['Simples Nacional – já tem: Consulta Simples Nacional A A ROCHA LTDA (3400024)', false],
      ['Consulta TCU (novo documento externo)', true],
      ['Folha de Encaminhamento', false]
    ], comConsola(r, janela.caixas))
    assert.ok(r.consola.some(l => /CNPJ selecionado: documento Ateste Fatura Materiais 3388446 · .* · empresa ARNOU ARAUJO ROCHA · .* · Sicaf: Sicaf A A ROCHA LTDA \(3400023\) · Consulta do Simples: Consulta Simples Nacional A A ROCHA LTDA \(3400024\)/.test(l)), comConsola(r, 'linha "CNPJ selecionado"'))
  } finally { await r.fechar() }
})

// ---------- Aviso das notas sem SICAF com "Sempre ligada" (23236.010366/2024-12) ----------
const BRIGHT = 'paginas-sei/SEI - 23236.010366_2024-12.html'
// Ateste e notas dos dois últimos meses (a nota 798 usa o PDF da 965: a mesma empresa; só importa a empresa).
const ARQUIVOS_BRIGHT = {
  'Ateste Fatura Serviços 3403068': 'paginas-sei/ateste-3403068.html', 'Ateste Fatura Serviços 3403056': 'paginas-sei/ateste-3403068.html',
  'Nota fiscal 965': 'notas-fiscais/nota-965.pdf', 'Nota fiscal 798': 'notas-fiscais/nota-965.pdf'
}
const SEM_BRIGHT = faltam(BRIGHT, ARQUIVOS_BRIGHT['Ateste Fatura Serviços 3403068'], ARQUIVOS_BRIGHT['Nota fiscal 965'])
test('T368 – Aviso das notas sem SICAF na CGOC (v0.55.0: sem o botão "Incluir SICAF" da barra); em outra unidade, nenhum dos dois', { skip: SEM_BRIGHT }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { incluirSicaf: 'automatica' })
    let pagina = await abrirProcesso(r, BRIGHT, { arquivos: ARQUIVOS_BRIGHT })
    const barra = await esperarBotao(pagina, /– Buscar$/, 20000)
    assert.ok(barra.includes('1 empresa sem SICAF ou Simples (2 notas) – Buscar'), comConsola(r, barra))
    assert.ok(!barra.includes('Incluir SICAF'), comConsola(r, barra))
    await pagina.close()
    // Outra unidade: o nome da unidade aberta é trocado antes de a extensão ler (como em sei-arvore.navegador.js).
    await r.contexto.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      const campo = window.top === window && [...document.querySelectorAll('a')].find(a => /CGOC\/GAC\/DAP\/PAL\/REI\/IFTO/.test(a.textContent) && a.getAttribute('title'))
      if (campo) campo.textContent = 'DAP/PAL/REI/IFTO'
    }, { once: true }))
    pagina = await abrirProcesso(r, BRIGHT, { arquivos: ARQUIVOS_BRIGHT })
    await pagina.waitForTimeout(5000)
    assert.ok(await pagina.evaluate(() => [...document.querySelectorAll('a')].some(a => a.textContent.trim() === 'DAP/PAL/REI/IFTO')), 'a unidade não foi trocada no teste')
    const fora = await botoesDaBarra(pagina)
    assert.ok(!fora.includes('Incluir SICAF'), comConsola(r, fora))
    assert.ok(!fora.some(b => /– Buscar$/.test(b)), 'aviso das notas fora da CGOC: ' + fora.join(', '))
  } finally { await r.fechar() }
})
