// Editor do SEI 5 com a extensão: numeração longa, número do processo, timbre e rodapé
// (peças em sei-editor-1-comum.js; dividido de sei-editor-1 para rodar em paralelo).
/* global chrome */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, comConsola, esperar, cicloDeCorrigir, exigirCiclo } = require('./ajudantes.js')
const { usarNavegador, prepararEditor, antesDeCada, MINUTA, PASTA_EDITOR, abrirEditor, avisos, esperarAviso, DESPACHO, clicarAviso, desfazer, CAPA, secoes, secoesParadas, semNumeros, mudadas, semTags, DESPACHO_COM_ESPACO } = require('./sei-editor-1-comum.js')

let r
test.before(async () => {
  r = await abrirNavegador()
  usarNavegador(r)
  await prepararEditor(r)
})
test.after(async () => { if (r) await r.fechar() })
test.beforeEach(antesDeCada)

// ---------- Numeração longa e número do processo ----------

test('T655 – edital com "10.10.": Corrigir espaço dos números, Desfazer e Refazer; o texto do editor confere a cada passo', { skip: faltam(MINUTA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, MINUTA)
  await esperarAviso(pagina, 'numeracao-edital')
  await esperarAviso(pagina, 'espacamento') // o espaçamento automático mexe no cabeçalho ao abrir: espera ele acabar
  await pagina.waitForTimeout(1500)
  exigirCiclo(await cicloDeCorrigir(pagina, 'numeracao-edital'), await avisos(pagina))
  await pagina.close()
})

test('T122 – T123 – Edital com "10.10.": aviso "Corrigir espaço dos números longos" com quantos itens; corrigir põe os números na mesma linha do texto; Despacho sem aviso', { skip: faltam(MINUTA, DESPACHO, PASTA_EDITOR) }, async () => {
  let pagina = await abrirEditor(r, MINUTA)
  const aviso = await esperarAviso(pagina, 'numeracao-edital')
  assert.ok(aviso && /^\d+ itens numerados/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'numeracao-edital')
  assert.ok(await esperarAviso(pagina, 'numeracao-edital', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const restam = await pagina.evaluate(() => window.ExtensaoIFTO.editorNumeracao.procurar())
  assert.equal(restam.quebrados, 0, 'itens ainda quebrados: ' + JSON.stringify(restam))
  await pagina.close()
  // Sem item de edital: nada aparece.
  pagina = await abrirEditor(r, DESPACHO)
  assert.ok(await esperarAviso(pagina, 'espacamento'), comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(2500)
  assert.ok(!(await avisos(pagina)).some(a => a.nome === 'numeracao-edital'), 'aviso de numeração num Despacho')
  await pagina.close()
})

test('T482 – Edital: depois de "Corrigir", a resposta fica; itens quebrados de novo (outro "10.10." ou Ctrl+Z) trazem o aviso com o botão', { skip: faltam(MINUTA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, MINUTA)
  assert.ok(await esperarAviso(pagina, 'numeracao-edital'), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'numeracao-edital')
  assert.ok(await esperarAviso(pagina, 'numeracao-edital', a => a.resolvido), comConsola(r, await avisos(pagina)))
  // A correção muda o texto: a procura de 1,5 s depois acha 0 itens e não pode tirar a resposta.
  await pagina.waitForTimeout(2500)
  const resposta = (await avisos(pagina)).find(a => a.nome === 'numeracao-edital')
  assert.ok(resposta && /corrigidos/.test(resposta.texto), 'a resposta sumiu: ' + JSON.stringify(await avisos(pagina)))
  // (1) Outra procura acha itens quebrados (novos "10.10." digitados): aviso novo, com o botão.
  await pagina.evaluate(() => window.postMessage({ extensaoIftoNumeracao: true, quebrados: 2 }, location.origin))
  let aviso = await esperarAviso(pagina, 'numeracao-edital', a => !a.resolvido && a.botoes.includes('Corrigir espaço dos números longos'))
  assert.ok(aviso && /^2 itens numerados/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  // (2) Corrige de novo e desfaz com Ctrl+Z: o aviso volta, com o botão.
  await clicarAviso(pagina, 'numeracao-edital')
  assert.ok(await esperarAviso(pagina, 'numeracao-edital', a => a.resolvido), comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(2000)
  // O primeiro Ctrl+Z pode desfazer uma mudança automática do cabeçalho feita antes; desfaz até voltar a correção.
  for (let i = 0; i < 4 && !(await pagina.evaluate(() => window.ExtensaoIFTO.editorNumeracao.procurar().quebrados)); i++) await desfazer(pagina)
  aviso = await esperarAviso(pagina, 'numeracao-edital', a => !a.resolvido && a.botoes.includes('Corrigir espaço dos números longos'))
  assert.ok(aviso, comConsola(r, await avisos(pagina)))
  await pagina.close()
})

test('T135 – Edital copiado de outro processo: aviso com os dois números, sem botão de correção, pedindo para apagar o número e pôr o link do processo certo', { skip: faltam(MINUTA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, MINUTA)
  const aviso = await esperarAviso(pagina, 'conferir-processo')
  assert.ok(aviso, comConsola(r, await avisos(pagina)))
  assert.match(aviso.texto, /23236\.005567\/2026-51/)
  assert.match(aviso.texto, /23236\.023680\/2023-76/)
  assert.match(aviso.texto, /apague o link, coloque o do processo certo/)
  assert.equal(aviso.botoes.length, 0, 'tem botão de correção: ' + aviso.botoes)
  await pagina.close()
})

test('T134 – T144 – Capa fora do Campus Palmas: sem aviso de timbre nem rodapé; "Corrigir processo" troca só o número; Ctrl+Z desfaz', { skip: faltam(CAPA, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, CAPA, { unidade: 'DGP/REI/IFTO' })
  const aviso = await esperarAviso(pagina, 'conferir-processo')
  assert.ok(aviso && aviso.botoes[0] === 'Corrigir processo para 23236.023326/2026-94', comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(1000)
  assert.ok(!(await avisos(pagina)).some(a => /cabecalho|rodape/.test(a.nome)), comConsola(r, await avisos(pagina)))
  const antes = await secoesParadas(pagina)
  await clicarAviso(pagina, 'conferir-processo')
  assert.ok(await esperarAviso(pagina, 'conferir-processo', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const depois = await secoes(pagina)
  const trocadas = mudadas(antes, depois)
  assert.ok(trocadas.length >= 1, 'nada mudou')
  for (const nome of trocadas) assert.equal(semNumeros(antes[nome]).replaceAll('23236.016968/2026-37', '23236.023326/2026-94'), semNumeros(depois[nome]), 'mudou mais que o número em ' + nome)
  await desfazer(pagina)
  const desfeito = await secoes(pagina)
  for (const nome of trocadas) assert.equal(semNumeros(desfeito[nome]), semNumeros(antes[nome]), 'Ctrl+Z não desfez ' + nome)
  await pagina.close()
})

// ---------- Timbre e rodapé ----------

test('T479 – T142 – Corrigir timbre e rodapé: brasão fica, "Campus Palmas" e a linha do setor; rodapé com CEP 77021-090, "Palmas/TO —", telefone e e-mail como links; Ctrl+Z desfaz', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO)
  const aviso = await esperarAviso(pagina, 'conferir-cabecalho')
  assert.ok(aviso && aviso.botoes.includes('Corrigir cabeçalho') && aviso.botoes.includes('Corrigir rodapé'), comConsola(r, await avisos(pagina)))
  const antes = await secoesParadas(pagina)
  await clicarAviso(pagina, 'conferir-cabecalho', 'Corrigir cabeçalho')
  await esperar(pagina, async () => mudadas(antes, await secoes(pagina)).length)
  const cabecalho = await secoes(pagina)
  const [parteCabecalho] = mudadas(antes, cabecalho)
  assert.ok(parteCabecalho, comConsola(r, await avisos(pagina)))
  assert.ok(/<img/.test(cabecalho[parteCabecalho]), 'o brasão saiu')
  for (const linha of ['Ministério da Educação', 'Campus Palmas', 'Gabinete da Direção-Geral']) assert.ok(semTags(cabecalho[parteCabecalho]).includes(linha), 'falta no timbre: ' + linha + ' | ' + semTags(cabecalho[parteCabecalho]))
  await desfazer(pagina)
  assert.equal((await secoes(pagina))[parteCabecalho], antes[parteCabecalho], 'Ctrl+Z não desfez o timbre')

  await clicarAviso(pagina, 'conferir-cabecalho', 'Corrigir rodapé')
  // O timbre pode ainda estar voltando do Ctrl+Z: espera a parte com o CEP.
  let rodape, parteRodape
  await esperar(pagina, async () => { rodape = await secoes(pagina); parteRodape = mudadas(antes, rodape).find(parte => semTags(rodape[parte]).includes('77021-090')); return parteRodape })
  assert.ok(parteRodape, comConsola(r, await avisos(pagina)))
  const html = rodape[parteRodape]
  const texto = semTags(html)
  for (const parte of ['77021-090', 'Palmas/TO —', '3236-4000', 'palmas@ifto.edu.br']) assert.ok(texto.includes(parte), 'falta no rodapé: ' + parte + ' | ' + texto)
  assert.ok(!texto.includes('reitoria@ifto.edu.br'), 'o e-mail da Reitoria ficou: ' + texto)
  assert.match(html, /href="mailto:palmas@ifto\.edu\.br"/, 'e-mail sem link')
  assert.match(html, /href="tel:/, 'telefone sem link')
  await pagina.close()
})

test('T480 – "Guardar como padrão da unidade": depois de confirmar, as linhas do setor ficam em Minhas unidades da unidade aberta', { skip: faltam(DESPACHO_COM_ESPACO, PASTA_EDITOR) }, async () => {
  const pagina = await abrirEditor(r, DESPACHO_COM_ESPACO)
  const aviso = await esperarAviso(pagina, 'guardar-unidade')
  assert.ok(aviso && /Cabeçalho: Diretoria de Administração e Planejamento/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  await clicarAviso(pagina, 'guardar-unidade')
  assert.ok(await esperarAviso(pagina, 'guardar-unidade', a => a.resolvido), comConsola(r, await avisos(pagina)))
  const { configuracoes } = await r.fundo.evaluate(() => chrome.storage.local.get('configuracoes'))
  const unidade = configuracoes.unidades.find(u => u.sigla === 'PAL/REI/IFTO')
  assert.ok(unidade && JSON.stringify(unidade).includes('Diretoria de Administração e Planejamento'), JSON.stringify(configuracoes.unidades))
  await pagina.close()
})

test('T148 – Rodapé com telefone e e-mail de outro setor do campus: sem cadastro, nenhum aviso sobre eles; com cadastro, o aviso pede os cadastrados', { skip: faltam(DESPACHO, PASTA_EDITOR) }, async () => {
  const trocar = t => t.replaceAll('3236-4000', '3236-4023').replaceAll('reitoria@ifto.edu.br', 'gise.palmas@ifto.edu.br')
  let pagina = await abrirEditor(r, DESPACHO, { trocar })
  assert.ok(await esperarAviso(pagina, 'espacamento'), comConsola(r, await avisos(pagina)))
  await pagina.waitForTimeout(1500)
  const sem = (await avisos(pagina)).filter(a => /conferir-cabecalho|conferir-rodape/.test(a.nome))
  assert.ok(sem.every(a => !/telefone|e-mail|3236|@/i.test(a.texto)), comConsola(r, sem))
  await pagina.close()
  await configurar(r, { unidades: [{ sigla: 'PAL/REI/IFTO', telefone: '63 3236-4099', email: 'gabinete.palmas@ifto.edu.br' }] })
  pagina = await abrirEditor(r, DESPACHO, { trocar })
  const aviso = await esperarAviso(pagina, 'conferir-cabecalho', a => /3236-4099/.test(a.texto))
  assert.ok(aviso && /gabinete\.palmas@ifto\.edu\.br/.test(aviso.texto), comConsola(r, await avisos(pagina)))
  await pagina.close()
})
