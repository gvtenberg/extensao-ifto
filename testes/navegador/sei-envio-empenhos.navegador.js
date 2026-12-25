// v0.62.0 (spec enviar-empenhos-fornecedores): botão, pastas, leitura, janela, preços e configurações de "Enviar empenhos".
/* global chrome */
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const sei = require('../../comum/sei.js')
const { faltam, comConsola, botoesDaBarra, abrirNavegador, configurar, SALVOS } = require('./ajudantes.js')
const comum = require('./envio-comum.js')
const { no, noDeEmail, paginaDoEmail, ARQUIVOS, LOGIN, PASTA_I, abrirProcesso, abrirJanela, esperarEnvio, clicarNoEnvio, mudarNoEnvio, texto } = comum

const pular = { skip: faltam(...ARQUIVOS) }
const temBotao = async pagina => (await botoesDaBarra(pagina)).some(t => t === 'Enviar empenhos')
const SEM_GRAVAR = r => assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [])

test('T770 – botão só no almoxarifado e em processo de execução financeira; "Sempre" em qualquer unidade', pular, async () => {
  const casos = [
    [{}, true],
    [{ unidade: 'CGOC/GAC/DAP/PAL/REI/IFTO' }, false],
    // v0.65.2 (E2a): fora da execução financeira ele aparece quando há empenho na árvore ou pasta fechada.
    [{ trocas: [[/Finan.as: Execu..o Financeira/g, 'Pessoal: Férias']] }, true],
    [{ unidade: 'CGOC/GAC/DAP/PAL/REI/IFTO', configuracoes: { enviarEmpenhos: 'sempre' } }, true],
    [{ configuracoes: { enviarEmpenhos: 'desligada' } }, false]
  ]
  for (const [opcoes, esperado] of casos) {
    const { r, pagina } = await abrirProcesso(opcoes)
    try {
      await pagina.waitForTimeout(2500)
      assert.equal(await temBotao(pagina), esperado, comConsola(r, JSON.stringify(opcoes) + ' esperado ' + esperado))
    } finally { await r.fechar() }
  }
})

test('T771 – pasta I fechada: quatro empresas, atas, pregão, prazo e pastas pesquisadas', pular, async () => {
  const { r, pagina } = await abrirProcesso()
  try {
    await abrirJanela(r, pagina)
    const j = await esperarEnvio(r, pagina)
    assert.equal(j.campos.pregao, '124/2026', comConsola(r, j))
    assert.match(j.campos.prazo, /^30 \(trinta\) dias, contados do recebimento deste e-mail, em remessa única, conforme o item 5\.1/)
    for (const empresa of ['NEW LINE', 'E. TRIPODE', 'TECNO2000', 'C2X']) assert.ok(j.texto.includes(empresa), empresa + ' ' + comConsola(r, j))
    assert.match(j.texto, /2026NE234[^]*2026NE235[^]*Ata 12\/2026[^]*Ata 19\/2026/)
    assert.match(j.texto, /Pesquisei as pastas 1 e 2 de 2\./)
    assert.ok(!j.botoes.includes('Pesquisar em todo o processo'))
    assert.doesNotMatch(j.texto, /Não encontrei (o|a ata|empenhos)|Não consegui/)
    SEM_GRAVAR(r)
  } finally { await r.fechar() }
})

// Árvore de 4 pastas: a 4 é a que veio aberta (empenhos), a 1 é a dos documentos da licitação; a 3 e a 2 fechadas.
const QUATRO_PASTAS = [
  [/PASTA2/g, 'PASTA4'],
  [/(Pastas\[2\] = \[\];[\s\S]*?Pastas\[2\]\['protocolos'\] = '[^']*';)/, bloco => [2, 3, 4].map(n => bloco.replace(/Pastas\[2\]/g, `Pastas[${n}]`)).join('\n')]
]
const resposta = (...nos) => nos.join('')
// Uma ata 13 antiga (texto do SEI, assinada em 2025: vence antes do empenho).
const ATA_ANTIGA = '<!DOCTYPE html><html><body><p>ATA DE REGISTRO DE PREÇOS Nº 13/2026</p><p>especificado(s) no(s) item(ns) 24 do Termo de Referência, do Pregão Eletrônico SRP nº 124/2026</p><p>Fornecedor: NEW LINE, CNPJ nº 31.731.853/0001-27</p><p>R$ 775,00</p><p>Documento assinado eletronicamente por X, em 17/12/2025</p></body></html>'

test('T772 – ata vencida na pasta I: abre as pastas do meio e usa a ata mais nova', pular, async () => {
  const ata13 = sei.lerArvore(texto(PASTA_I).replace(/\r/g, '') + '\n').documentos.find(doc => doc.rotulo.includes('13/2026'))
  const idAta = /id_anexo=(\d+)/.exec(ata13.link)[1]
  const pdfDaAta = `${comum.DOCUMENTOS}/${comum.arquivoDoNumero('3433279')}`
  const arquivosDaAtaNova = { 990002: pdfDaAta }
  const pastaI = texto(PASTA_I)
    .replace(new RegExp(`(\\.src = ')[^']*id_anexo=${idAta}[^']*'`), `$1controlador.php?acao=documento_visualizar&id_documento=${ata13.id}'`)
    .replace(new RegExp(`(infraArvoreNo\\("DOCUMENTO","${ata13.id}",[^\\n]*?)documento_pdf`), '$1documento_interno')
  const { r, pagina } = await abrirProcesso({
    trocas: QUATRO_PASTAS,
    arquivos: { [ata13.id]: 'teste-envio-ata-antiga.html', ...arquivosDaAtaNova },
    pastas: {
      1: pastaI,
      2: resposta(no(2, '990002', 'Anexo - Ata Registro de Preços nº 13/2026 (3433279)')),
      3: resposta(no(3, '990003', 'Extrato 3400000 (3400000)'))
    }
  })
  const antiga = path.join(SALVOS, 'teste-envio-ata-antiga.html')
  try {
    fs.writeFileSync(antiga, ATA_ANTIGA)
    await abrirJanela(r, pagina)
    const j = await esperarEnvio(r, pagina)
    assert.match(j.texto, /Pesquisei as pastas 1, 2, 3 e 4 de 4\./, comConsola(r, j))
    assert.match(j.texto, /NEW LINE[^]*Ata 13\/2026/)
    assert.doesNotMatch(j.texto, /vencida/)
  } finally { await r.fechar(); fs.rmSync(antiga, { force: true }) }
})

test('T773 – pasta que não abre, documento que não abre e sessão terminada', pular, async () => {
  const quebrado = 'teste-envio-nao-e-pdf.html'
  const caminho = path.join(SALVOS, quebrado)
  fs.writeFileSync(caminho, '<html><body>erro</body></html>')
  const termo = sei.lerArvore(texto(PASTA_I).replace(/\r/g, '') + '\n').documentos.find(doc => doc.rotulo.startsWith('Termo de Referência'))
  const idTermo = /id_anexo=(\d+)/.exec(termo.link)[1]
  try {
    let { r, pagina } = await abrirProcesso({ trocas: QUATRO_PASTAS, pastas: { 1: texto(PASTA_I), 2: resposta(no(2, '990002', 'Extrato (3400000)')), 3: '<html></html>' }, arquivos: { [idTermo]: quebrado } })
    try {
      await abrirJanela(r, pagina)
      const j = await esperarEnvio(r, pagina)
      assert.match(j.texto, /Não consegui abrir a pasta 3\./, comConsola(r, j))
      assert.match(j.texto, /Não consegui ler Termo de Referência[^:]*: o SEI não devolveu um PDF\./)
      assert.match(j.texto, /Pesquisei as pastas 1 e 4 de 4\./)
      assert.match(j.texto, /Não encontrei o Termo de Referência|Não consegui ler Termo/)
      assert.ok(j.botoes.includes('Pesquisar em todo o processo'), comConsola(r, j))
      await clicarNoEnvio(pagina, 'Pesquisar em todo o processo')
      const depois = await esperarEnvio(r, pagina, x => x.botoes.includes('Fechar') && /pastas 1, 2 e 4/.test(x.texto))
      assert.match(depois.texto, /Não consegui abrir a pasta 3\./)
    } finally { await r.fechar() }

    ;({ r, pagina } = await abrirProcesso({ pastas: { 1: LOGIN } }))
    try {
      await pagina.waitForTimeout(2000)
      await r.contexto.route(url => /controlador_VHvd|salvo=.*controlador/.test(url.toString()) && /procedimento_visualizar/.test(url.toString()), rota => rota.fulfill({ status: 200, contentType: 'text/html', body: LOGIN }))
      await abrirJanela(r, pagina)
      const j = await esperarEnvio(r, pagina)
      assert.match(j.texto, /A sessão do SEI terminou\. Entre novamente\./, comConsola(r, j))
    } finally { await r.fechar() }
  } finally { fs.rmSync(caminho, { force: true }) }
})

test('T774 – "Parar" fica com o que já foi lido', pular, async () => {
  const { r, pagina } = await abrirProcesso({
    trocas: QUATRO_PASTAS,
    pastas: {
      1: async () => { await new Promise(resolve => setTimeout(resolve, 2500)); return texto(PASTA_I) },
      2: resposta(no(2, '990002', 'Extrato (3400000)')),
      3: resposta(no(3, '990003', 'Extrato (3400001)'))
    }
  })
  try {
    await abrirJanela(r, pagina)
    await esperarEnvio(r, pagina, j => /Abrindo a pasta 1/.test(j.texto))
    await clicarNoEnvio(pagina, 'Parar')
    const j = await esperarEnvio(r, pagina)
    assert.match(j.texto, /2026NE231/, comConsola(r, j))
    assert.match(j.texto, /Não encontrei o Edital\./)
  } finally { await r.fechar() }
})

const NEW_LINE = '31731853000127'
const TRIPODE = '22228425000195'
const enderecosDe = (j, cnpj) => Object.entries(j.campos).filter(([chave]) => chave.startsWith(`endereco:${cnpj}:`))

test('T775 – janela: marcas, endereços, área, cópias, e-mail digitado e área guardada', pular, async () => {
  const { r, pagina } = await abrirProcesso({ configuracoes: { unidades: [{ sigla: comum.UNIDADE, email: 'setor@ifto.edu.br' }] } })
  try {
    await abrirJanela(r, pagina)
    let j = await esperarEnvio(r, pagina)
    assert.equal(j.campos[`empresa:${NEW_LINE}`], true, comConsola(r, j))
    assert.equal(j.campos[`empenho:${NEW_LINE}:2026NE231`], true)
    assert.ok(enderecosDe(j, NEW_LINE).length >= 1 && enderecosDe(j, NEW_LINE).some(([, marcado]) => marcado), comConsola(r, j))
    assert.equal(j.campos[`copia:${NEW_LINE}:almoxarifado.palmas@ifto.edu.br`], true)
    assert.equal(j.campos[`copia:${NEW_LINE}:setor@ifto.edu.br`], true)
    assert.ok(!('digitado:' + NEW_LINE in j.campos))
    assert.equal(Object.keys(j.campos).filter(chave => chave.startsWith('edital:') || chave.startsWith('termo:')).length, 2)
    // Sem endereço marcado aparece o campo para digitar.
    for (const [chave, marcado] of enderecosDe(j, NEW_LINE)) if (marcado) await mudarNoEnvio(pagina, chave, false)
    j = await esperarEnvio(r, pagina, x => 'digitado:' + NEW_LINE in x.campos)
    // Desmarcar o empenho desmarca as atas sem itens dele.
    await mudarNoEnvio(pagina, `empenho:${NEW_LINE}:2026NE231`, false)
    j = await esperarEnvio(r, pagina, x => x.campos[`empenho:${NEW_LINE}:2026NE231`] === false)
    assert.equal(j.campos[`empresa:${NEW_LINE}`], false, comConsola(r, j))
    // O e-mail da área fica guardado nas configurações.
    const area = Object.keys(j.campos).find(chave => chave.startsWith('area:'))
    assert.ok(area, comConsola(r, j))
    await mudarNoEnvio(pagina, area, 'area@ifto.edu.br')
    await esperarEnvio(r, pagina, x => Object.keys(x.campos).some(chave => chave.endsWith(':area@ifto.edu.br')))
    const guardadas = await r.fundo.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes.empenhoAreas)
    assert.deepEqual(guardadas.map(item => item.emails), [['area@ifto.edu.br']], comConsola(r, guardadas))
    SEM_GRAVAR(r)
  } finally { await r.fechar() }
})

test('T776 – e-mails já enviados: enviado, só interno e que não abre', pular, async () => {
  const emails = {
    'teste-envio-email-1.html': paginaDoEmail('vendas@newline.com.br', ['Empenho_3339676_NE_158336_2026NE000231_v002_31731853000127_20260928105828.pdf'], '28/09/2026'),
    'teste-envio-email-2.html': paginaDoEmail('almoxarifado.palmas@ifto.edu.br', ['Empenho_2_2026NE000232.pdf'], '29/09/2026')
  }
  for (const [nome, corpo] of Object.entries(emails)) fs.writeFileSync(path.join(SALVOS, nome), corpo)
  const pastas = {
    1: () => texto(PASTA_I),
    2: resposta(no(2, '990002', 'Extrato (3400000)')),
    3: resposta(noDeEmail(3, '990011', 'E-mail 1 (3400011)'), noDeEmail(3, '990012', 'E-mail 2 (3400012)'))
  }
  try {
    let { r, pagina } = await abrirProcesso({ trocas: QUATRO_PASTAS, pastas, arquivos: { 990011: 'teste-envio-email-1.html', 990012: 'teste-envio-email-2.html' } })
    try {
      await abrirJanela(r, pagina)
      const j = await esperarEnvio(r, pagina)
      assert.match(j.texto, /31\.731\.853\/0001-27 · Enviado/, comConsola(r, j))
      assert.match(j.texto, /Enviado em 28\/09\/2026/)
      assert.equal(j.campos[`empenho:${NEW_LINE}:2026NE231`], false)
      assert.equal(j.campos[`empresa:${NEW_LINE}`], false)
      assert.match(j.texto, /22\.228\.425\/0001-95 · A enviar/)
      assert.equal(j.campos[`empresa:${TRIPODE}`], true)
    } finally { await r.fechar() }
    pastas[3] = resposta(noDeEmail(3, '990013', 'E-mail 3 (3400013)'))
    ;({ r, pagina } = await abrirProcesso({ trocas: QUATRO_PASTAS, pastas }))
    try {
      await r.contexto.route(url => url.toString().includes('id_documento=990013'), rota => rota.fulfill({ status: 500, body: 'erro' }))
      await abrirJanela(r, pagina)
      const j = await esperarEnvio(r, pagina)
      assert.match(j.texto, /Não consegui ler um e-mail do processo/, comConsola(r, j))
      assert.match(j.texto, /31\.731\.853\/0001-27 · Não consegui conferir o envio/)
    } finally { await r.fechar() }
  } finally { for (const nome of Object.keys(emails)) fs.rmSync(path.join(SALVOS, nome), { force: true }) }
})

test('T779 – preço: só o item 26 do 2026NE232 avisa', pular, async () => {
  const { r, pagina } = await abrirProcesso()
  try {
    await abrirJanela(r, pagina)
    const j = await esperarEnvio(r, pagina)
    assert.equal((j.texto.match(/não encontrei este valor/g) || []).length, 1, comConsola(r, j))
    assert.match(j.texto, /2026NE232, item 26: R\$ 1\.469,69 no empenho; não encontrei este valor na ata 14\/2026\. No Pedido de Aquisição: R\$ 1\.461,61\./)
    assert.doesNotMatch(j.texto, /Não consegui conferir os valores|Não conferi os valores/)
  } finally { await r.fechar() }
})

test('Configurações: Almoxarifado mostra o modelo, avisa campo desconhecido e apaga o e-mail de uma área', async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { empenhoAreas: [{ area: 'Gerência A', emails: ['a@ifto.edu.br'] }] })
    const pagina = await r.contexto.newPage()
    await pagina.goto(`chrome-extension://${r.extensaoId}/configuracoes/index.html#almoxarifado`, { waitUntil: 'load' })
    await pagina.waitForTimeout(800)
    const modelo = pagina.locator('[data-config="empenhoEmailModelo"]')
    assert.match(await modelo.inputValue(), /^IFTO - Campus Palmas - \{empenhos\}/)
    await modelo.fill('Aviso {empresa}\n\n{cnpj}')
    await modelo.blur()
    assert.equal(await pagina.locator('#camposDoEmpenho').textContent(), 'Campo desconhecido no modelo: {cnpj}.')
    await pagina.locator('#modeloDoEmpenhoOriginal').click()
    assert.match(await modelo.inputValue(), /Prezado fornecedor/)
    await pagina.locator('#listaAreas button').click()
    await pagina.waitForTimeout(500)
    assert.equal(await pagina.locator('#semAreas').isVisible(), true)
    const guardado = await pagina.evaluate(async () => (await chrome.storage.local.get('configuracoes')).configuracoes)
    assert.deepEqual([guardado.empenhoAreas, guardado.empenhoEmailModelo], [[], ''])
  } finally { await r.fechar() }
})

// ---------- v0.65.2 (etapa 10): empenho de dispensa ----------
const pularDispensa = { skip: faltam(...comum.DISPENSA.arquivos) }
const DA_DISPENSA = { processo: comum.DISPENSA }
const FORNECEDOR = '68022608000150'
const SEM_EMPENHO = [/Empenho N.{1,3}2026NE181[^"<]*\(3356474\)/g, 'Extrato 1 (3356474)']
const PASTA_FECHADA = [/(Pastas\[4\]\['protocolos'\] = '[^']*';)/, "$1\n  Pastas[5] = [];\n  Pastas[5]['link'] = 'controlador.php?acao=procedimento_paginar';\n  Pastas[5]['protocolos'] = '1';"]
const campo = (j, prefixo) => Object.entries(j.campos).filter(([chave]) => chave.startsWith(prefixo)).map(([, valor]) => valor)

test('T910 – botão em processo de ensino: com empenho na árvore ou pasta fechada; sem os dois, não', pularDispensa, async () => {
  const casos = [
    [{}, true],
    [{ trocas: [SEM_EMPENHO, PASTA_FECHADA] }, true],
    [{ trocas: [SEM_EMPENHO] }, false],
    [{ unidade: 'CGOC/GAC/DAP/PAL/REI/IFTO' }, false]
  ]
  for (const [opcoes, esperado] of casos) {
    const { r, pagina } = await abrirProcesso({ ...DA_DISPENSA, ...opcoes })
    try {
      await pagina.waitForTimeout(2500)
      assert.equal(await temBotao(pagina), esperado, comConsola(r, JSON.stringify(opcoes.unidade || opcoes.trocas?.map(String)) + ' esperado ' + esperado))
    } finally { await r.fechar() }
  }
})

test('T911 – processo de dispensa: número, empenho marcado sem ata, proposta, Termo mais novo, área e prazo', pularDispensa, async () => {
  const { r, pagina } = await abrirProcesso(DA_DISPENSA)
  try {
    await comum.servirTelaDoEmail(r)
    await abrirJanela(r, pagina)
    const j = await esperarEnvio(r, pagina)
    assert.match(j.texto, /Dispensa Eletrônica/, comConsola(r, j))
    assert.equal(j.campos.pregao, '108/2026')
    assert.match(j.campos.prazo, /^15 dias, contados do recebimento deste e-mail, em remessa única, conforme o item 5\.1/)
    assert.equal(j.campos[`empresa:${FORNECEDOR}`], true)
    assert.equal(j.campos[`empenho:${FORNECEDOR}:2026NE181`], true)
    assert.deepEqual(campo(j, `proposta:${FORNECEDOR}:`), [true])
    assert.deepEqual(campo(j, 'termo:'), [false, true])
    assert.deepEqual(campo(j, 'aviso:'), [false])
    assert.match(j.texto, /há um mais novo[^]*marque para anexar/)
    assert.ok(Object.keys(j.campos).some(chave => chave.startsWith('area:núcleo docente estruturante') || chave.startsWith('area:nucleo docente estruturante')), comConsola(r, j))
    assert.ok(Object.entries(j.campos).some(([chave, marcado]) => chave.startsWith(`endereco:${FORNECEDOR}:`) && marcado))
    assert.doesNotMatch(j.texto, /Não encontrei|Não consegui|sem ata|Atas|Pregão/)
    // Sem a proposta marcada não há com o que conferir os valores.
    const proposta = Object.keys(j.campos).find(chave => chave.startsWith('proposta:'))
    await mudarNoEnvio(pagina, proposta, false)
    await esperarEnvio(r, pagina, x => /Não consegui conferir os valores\./.test(x.texto))
    // Sem o número, o rodapé pede a dispensa.
    await mudarNoEnvio(pagina, 'pregao', '')
    await esperarEnvio(r, pagina, x => /Digite a dispensa\./.test(x.texto))
    SEM_GRAVAR(r)
  } finally { await r.fechar() }
})
