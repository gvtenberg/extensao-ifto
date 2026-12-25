// Spec melhorias-pequenas-sei (etapa 1): a descrição do Bloco Interno e as anotações do processo viram links.
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola } = require('./ajudantes.js')

const LISTA = 'paginas-sei/SEI - Blocos Internos.html'
const PROCESSOS = 'paginas-sei/SEI - Processos do Bloco Interno 148189.html'
const ASSINATURA = 'paginas-sei/SEI - Documentos do Bloco de Assinatura 173213.html'

// Para cada linha: o endereço do número e o link (se houver) que envolve o texto da coluna.
const linhas = (pagina, tabela, numero, texto) => pagina.$$eval(`#${tabela} tr`, (trs, [numero, texto]) => trs.map(tr => {
  const n = tr.querySelector(`td[data-label="${numero}"] a`)
  const td = tr.querySelector(`td[data-label="${texto}"]`)
  if (!n || !td) return null
  const link = td.querySelector('a')
  return { numero: n.href, link: link && link.href, alvo: link && link.target, texto: td.textContent.trim(), todoOTexto: Boolean(link) && link.textContent.trim() === td.textContent.trim() }
}).filter(Boolean), [numero, texto])

async function abrir (rel, acao, config, fazer) {
  const r = await abrirNavegador()
  try {
    if (config) await configurar(r, config)
    const pagina = await abrirSei(r, rel, { acao })
    await pagina.waitForTimeout(2000)
    assert.deepEqual(r.bloqueados, [], 'pedidos para fora do SEI')
    await fazer(pagina, r)
  } finally { await r.fechar() }
}

test('T733 – Descrição e anotações dos Blocos Internos abrem o bloco e o processo', { skip: faltam(LISTA, PROCESSOS, ASSINATURA) }, async () => {
  await abrir(LISTA, 'bloco_interno_listar', null, async (pagina, r) => {
    const todas = await linhas(pagina, 'tblBlocos', 'Número', 'Descrição')
    const comTexto = todas.filter(l => l.texto)
    assert.ok(comTexto.length > 5, 'poucas linhas: ' + todas.length)
    assert.ok(comTexto.every(l => l.link === l.numero && !l.alvo && l.todoOTexto), comConsola(r, comTexto.slice(0, 3)))
    assert.ok(todas.filter(l => !l.texto).every(l => !l.link), 'link sem texto')
  })
  await abrir(PROCESSOS, 'rel_bloco_protocolo_listar', null, async (pagina, r) => {
    const comTexto = (await linhas(pagina, 'tblProtocolosBlocos', 'Processo', 'Anotações')).filter(l => l.texto)
    assert.ok(comTexto.length > 3, 'poucas linhas')
    assert.ok(comTexto.every(l => l.link === l.numero && l.alvo === '_blank' && l.todoOTexto), comConsola(r, comTexto.slice(0, 3)))
  })
  // Bloco de Assinatura usa o mesmo endereço: nada muda.
  await abrir(ASSINATURA, 'rel_bloco_protocolo_listar', null, async pagina => {
    assert.equal(await pagina.$$eval('[data-extensao-ifto="link-bloco"]', es => es.length), 0)
  })
})

test('T734 – Links dos Blocos Internos desligados nas configurações', { skip: faltam(LISTA, PROCESSOS) }, async () => {
  for (const [rel, acao] of [[LISTA, 'bloco_interno_listar'], [PROCESSOS, 'rel_bloco_protocolo_listar']]) {
    await abrir(rel, acao, { linksBlocosInternos: false }, async pagina => {
      assert.equal(await pagina.$$eval('[data-extensao-ifto="link-bloco"]', es => es.length), 0)
    })
  }
})
