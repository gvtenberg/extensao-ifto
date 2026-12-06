// Grupo G (etapa 5, parte 2): Instrumento de Cobrança de nota de serviço (NFS-e) pelo SEI.
// O cadastro no Contratos.gov.br (itens do histórico, empenho, subelemento) vem de scripts do site que as páginas salvas não têm:
// aqui se confere o que a extensão leva do SEI para o cadastro (nada é salvo e nada sai do navegador).
/* global chrome, ExtensaoIFTO */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, comConsola } = require('./ajudantes.js')
const { esperarJanela, clicarNaJanela, esperarBotao, clicarNaBarra, abrirProcesso } = require('./pecas-grupo-c.js')

const PROCESSO_IC = 'paginas-sei/SEI - 23236.010039_2022-91.html' // serviço da RG Segurança, nota 1238 (NFS-e de Palmas)
const NOTA = 'notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf'
const CONTRATO_SALVO = { id: '144270', processo: '23236.010039/2022-91', tipoLista: 'PRESTAÇÃO DE SERVIÇOS', contrato: '00011/2022', cnpj: '', fornecedor: 'RG SEGURANCA E VIGILANCIA LTDA' }

test('Nota de serviço (NFS-e) de contrato salvo: o cadastro leva a nota como serviço (sem produtos) e o valor da nota; nada é salvo (parte do T423)', { skip: faltam(PROCESSO_IC, NOTA) }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true, contratosIc: [CONTRATO_SALVO] })
    const pag = await abrirProcesso(r, PROCESSO_IC, { arquivos: { 'Nota fiscal n': NOTA } })
    await esperarBotao(pag, /^Instrumento de Cobrança$/)
    await clicarNaBarra(pag, /^Instrumento de Cobrança$/)
    const { janela, janelas } = await esperarJanela(pag, /Abrir o cadastro/, 30000)
    assert.ok(janela, comConsola(r, janelas))
    assert.match(janela.texto, /Número: 1238/)
    assert.match(janela.texto, /Valor: R\$ 42\.705,02/)
    const aba = r.contexto.waitForEvent('page', { timeout: 8000 }).catch(() => null)
    await clicarNaJanela(pag, 'Abrir o cadastro')
    await aba
    let guardado = null
    for (let i = 0; i < 40 && !guardado; i++) {
      guardado = await r.fundo.evaluate(async salvo => {
        const { icPreencher } = await chrome.storage.local.get('icPreencher')
        if (!icPreencher || !icPreencher[0]) return null
        return { pacote: { ...icPreencher[0], arquivo: undefined }, plano: ExtensaoIFTO.instrumentoCobranca.planoDoCadastro(icPreencher[0], salvo) }
      }, CONTRATO_SALVO)
      if (!guardado) await pag.waitForTimeout(250)
    }
    assert.ok(guardado, comConsola(r, 'o SEI não guardou os dados da nota para o cadastro'))
    // Serviço: sem produtos (o cadastro usa o item único do contrato, quantidade 1 e país "Não se aplica").
    assert.equal(guardado.pacote.material, false, 'a NFS-e virou nota de material')
    assert.equal(guardado.plano.material, false)
    assert.equal(guardado.plano.produtos, null, 'o plano traz produtos para uma nota de serviço')
    assert.deepEqual(guardado.plano.produtosDaNota, [])
    // O valor do item é o valor da nota.
    assert.equal(guardado.plano.valor, '42.705,02')
    assert.equal(guardado.plano.numero, '1238')
    assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST' && p.acao !== 'procedimento_paginar'), [], 'gravou no SEI')
  } finally { await r.fechar() }
})
