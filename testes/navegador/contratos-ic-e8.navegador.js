// Spec testes-fracos-corrigir: janela do CNPJ no processo 23236.021969/2024-31 (T364).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, fingirPermissao, esperarJanela, processoAberto, copiarProcesso, seiFalso, esperar, naJanela, documentoAberto, SALVOS } = require('./ajudantes.js')
const { corpoDaJanela, cnpjDoAteste } = require('./ic-7600.js')

const P1800 = 'paginas-sei/SEI - 23236.021969_2024-31.html'
const ATESTE_1800 = 'paginas-sei/ateste-nota-fiscal-servico-2026-1800.html'
const NOTA_1800 = 'notas-fiscais/16___2026000001800___IFTO_PALMAS.pdf'
const caixas = pag => pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); return [...h.shadowRoot.querySelectorAll('label')].map(l => l.textContent.replace(/\s+/g, ' ').trim()) })

test('T364 – Ateste numa pasta anterior, nota que começa com o ano (2026-1800): a janela do CNPJ lista uma só nota, "Nota 1800", sem pedir o número SEI da nota e sem "Nota 2026"', { skip: faltam(P1800, ATESTE_1800, NOTA_1800) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, documentosCnpj: 'sicaf,simples,tcu,ic' })
    await fingirPermissao(r)
    const pag = await abrirSei(r, processoAberto(P1800), { arquivos: { '2026-1800 Outubro': NOTA_1800, 3398465: ATESTE_1800 } })
    await pag.waitForTimeout(3000)
    await cnpjDoAteste(r, '04.795.101/0001-57', ATESTE_1800, '3677179')
    assert.ok(await esperarJanela(pag, x => x.botoes.some(b => b.texto === 'Incluir')), comConsola(r, 'a janela do CNPJ não abriu'))
    const lista = await caixas(pag)
    const notas = lista.filter(c => /^Nota /.test(c))
    assert.equal(notas.length, 1, 'uma nota só: ' + lista.join(' | '))
    assert.match(notas[0], /^Nota 1800 /, notas[0])
    assert.ok(!/Nota 2026/.test(lista.join(' ')), 'apareceu "Nota 2026": ' + lista.join(' | '))
    assert.ok(!/Número SEI da nota ou fatura/.test(await corpoDaJanela(pag)), 'pediu o número SEI da nota')
  } finally { await r.fechar() }
})

// ---------- T366: o Instrumento salvo vai para o Anexo vazio de uma pasta anterior ----------
// O Anexo 3400113 (nota 1800, documento 3678899) deixa de ter o PDF: volta a ser documento externo vazio, com "Alterar Documento Externo".
const ANEXO_1800_VAZIO = [
  [/(Nos\[295\] = new infraArvoreNo\("DOCUMENTO","3678899"[^\n]*?)svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25"/, '$1svg/documento_externo.svg?25","svg/documento_externo.svg?25","svg/documento_externo.svg?25"'],
  [/(Nos\[295\]\.acoes = '<a href="controlador\.php\?)acao=documento_consultar_recebido([^\n]*?)Consultar Documento Externo" title="Consultar Documento Externo"/, '$1acao=documento_alterar_recebido$2Alterar Documento Externo" title="Alterar Documento Externo"'],
  [/(Nos\[295\]\.src = ')controlador\.php\?acao=documento_download_anexo[^']*/, '$1controlador.php?acao=documento_consultar_recebido']
]
const FENIX = { id: '1', processo: '23236.021969/2024-31', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '10/2024', cnpj: '04.795.101/0001-57', fornecedor: 'FENIX ASSESSORIA E GESTAO EMPRESARIAL LTDA' }
test('T366 – Instrumento salvo vai para o Anexo vazio de uma pasta anterior (NF 1800): a janela diz "vai para o Anexo vazio … (3400113)", "Pôr o PDF no Anexo" coloca o PDF nele, sem criar outro Anexo', { skip: faltam(P1800, NOTA_1800) }, async () => {
  const copia = copiarProcesso(P1800, 'e8-' + process.pid, ANEXO_1800_VAZIO)
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [FENIX] })
    await seiFalso(r, { processo: '2780301' })
    await r.contexto.route(u => /acao=documento_alterar_recebido/.test(u.search) && !u.searchParams.get('salvo'), async rota => {
      const pedido = rota.request()
      const campos = new URLSearchParams(pedido.postData() || '')
      if (pedido.method() !== 'POST' || campos.get('hdnFlagDocumentoCadastro') !== '2') return rota.fallback()
      r.salvos.push(Object.fromEntries(campos))
      return rota.fulfill({ status: 200, contentType: 'text/html; charset=iso-8859-1', body: Buffer.from('<a href="controlador.php?acao=procedimento_visualizar&id_procedimento=2780301&id_documento=3678899">ok</a>', 'latin1') })
    })
    const pag = await abrirSei(r, copia.rel, {})
    await pag.waitForTimeout(3000)
    const pdf = fs.readFileSync(path.join(SALVOS, NOTA_1800)).toString('base64')
    const entregue = await r.fundo.evaluate(async arquivo => {
      const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' }) // eslint-disable-line no-undef
      return chrome.tabs.sendMessage(aba.id, { tipo: 'icSalvo', processo: '23236.021969/2024-31', contratoId: '1', numero: '1800', ic: { arquivo, nomeDoArquivo: 'IC_1800.pdf', numero: '5/2026', situacao: 'Pendente', valor: 'R$ 1.000,00' } }, { frameId: 0 })
    }, pdf)
    assert.ok(entregue && entregue.recebido, comConsola(r, 'o SEI não recebeu o recado: ' + JSON.stringify(entregue)))
    await esperar(pag, async () => /salvo no Contratos\.gov\.br/.test(await corpoDaJanela(pag)), 80)
    const aviso = await corpoDaJanela(pag)
    assert.match(aviso, /vai para o Anexo vazio .*3400113/, comConsola(r, aviso))
    await naJanela(pag, { clicar: 'Pôr o PDF no Anexo' })
    await esperar(pag, async () => r.salvos.length > 0 && documentoAberto(pag) === '3678899', 120)
    assert.equal(r.salvos.length, 1, 'um só documento alterado (não criou outro Anexo): ' + JSON.stringify(r.salvos.map(x => x.txtNomeArvore)))
    assert.equal(r.enviados.length, 1, 'um PDF enviado: ' + r.enviados.join(', '))
    assert.equal(documentoAberto(pag), '3678899', 'o Anexo não abriu à direita')
  } finally { await r.fechar(); copia.apagar() }
})
