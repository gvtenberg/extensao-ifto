// v0.60.0 (spec certidoes-sicaf): aviso de certidão vencida na janela de confirmação.
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { abrirNavegador, abrirSei, configurar, faltam, comConsola, esperarJanela, naJanela, copiarProcesso, seiFalso, responderAcao, lerSalvo, SALVOS } = require('./ajudantes.js')
const { CNPJ, EMPRESA, pdfDoSicaf, voltarDoSicaf } = require('./certidoes-comum.js')

const PROCESSO = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const resultado = async dados => [{ cnpj: CNPJ, nome: EMPRESA, arquivo: await pdfDoSicaf(dados), nomeDoArquivo: 'sicaf.pdf', semSicaf: false, simples: null }]

async function abrirResultado (r, dados) {
  const pagina = await abrirSei(r, PROCESSO)
  await pagina.waitForTimeout(2000)
  await voltarDoSicaf(r, await resultado(dados))
  const janela = await esperarJanela(pagina, j => /Incluir/.test(j.titulo))
  assert.ok(janela, 'sem a janela do resultado. ' + comConsola(r, null))
  return { pagina, janela }
}

test('Certidão vencida: aviso vermelho com o nome e a data, sem pedir o segundo clique', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { janela } = await abrirResultado(r)
    assert.match(janela.texto, /Certidão vencida: FGTS \(14\/12\/2020\)\./, comConsola(r, janela))
    assert.match(janela.texto, /O pagamento pode seguir; notifique a empresa \(IN 3\/2018, art\. 31\)\./)
    assert.ok(janela.botoes.some(b => /^Incluir no processo/.test(b.texto)), comConsola(r, janela.botoes))
  } finally { await r.fechar() }
})

test('Certidões em dia: sem aviso; aviso desligado nas configurações: sem aviso', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { pagina, janela } = await abrirResultado(r, { fgts: '14/12/2099' })
    assert.doesNotMatch(janela.texto, /Certidão vencida|Não consegui ler a validade/, comConsola(r, janela))
    await pagina.close() // o recado vai para a primeira aba do SEI
    await configurar(r, { avisarCertidaoVencida: false })
    const outra = await abrirResultado(r)
    assert.doesNotMatch(outra.janela.texto, /Certidão vencida/, comConsola(r, outra.janela))
  } finally { await r.fechar() }
})

test('PDF de outro CNPJ: nenhum aviso de certidão', { skip: faltam(PROCESSO) }, async () => {
  const r = await abrirNavegador()
  try {
    const { janela } = await abrirResultado(r, { cnpj: '05.929.934/0001-26' })
    assert.match(janela.texto, /O PDF do SICAF é de outro CNPJ/, comConsola(r, janela))
    assert.doesNotMatch(janela.texto, /Certidão vencida/)
  } finally { await r.fechar() }
})

// Solicitação de nota de empenho inventada, no lugar de um documento feito no SEI da árvore salva.
const SOLICITACAO = `paginas-sei/_certidoes-solicitacao-${process.pid}.html`
const HTML_DA_SOLICITACAO = '<!DOCTYPE html><html><body><p>CNPJ : 11.222.333/0001-81</p><p>Contatos : E-mail: vendas@exemplo.com.br - Telefone(s): (00) 0000-0000</p><p>palmas@ifto.edu.br</p></body></html>'

test('Depois de incluir: a janela fica aberta com "Avisar a empresa", que traz o e-mail da solicitação', { skip: faltam(PROCESSO) }, async () => {
  fs.writeFileSync(path.join(SALVOS, SOLICITACAO), HTML_DA_SOLICITACAO, 'latin1')
  const copia = copiarProcesso(PROCESSO, `certidoes-${process.pid}`, [[/Ateste Fatura Servi.os 3388648/g, 'Solicita\u00e7\u00e3o de nota de empenho 3388648']])
  const r = await abrirNavegador()
  try {
    await seiFalso(r, { processo: '2855478' })
    // Depois de salvar, o SEI recarrega a árvore: devolve a mesma árvore salva.
    const pasta = copia.rel.replace('.html', '_files')
    const arvore = fs.readdirSync(path.join(SALVOS, pasta)).map(nome => `${pasta}/${nome}`).find(rel => /\.html$/.test(rel) && lerSalvo(rel).includes('infraArvoreNo('))
    await responderAcao(r, 'procedimento_visualizar', () => lerSalvo(arvore))
    const pagina = await abrirSei(r, copia.rel, { arquivos: { 'de nota de empenho 3388648': SOLICITACAO } })
    await pagina.waitForTimeout(2000)
    await voltarDoSicaf(r, await resultado())
    let janela = await esperarJanela(pagina, j => /^Incluir/.test(j.titulo))
    await naJanela(pagina, { clicar: 'Incluir no processo' })
    janela = await esperarJanela(pagina, j => j.botoes.some(b => b.texto === 'Avisar a empresa'), 100)
    assert.ok(janela && janela.botoes.some(b => b.texto === 'Avisar a empresa'), 'sem o botão. ' + comConsola(r, janela))
    await naJanela(pagina, { clicar: 'Avisar a empresa' })
    janela = await esperarJanela(pagina, j => j.titulo === 'Avisar a empresa' && j.botoes.some(b => b.texto === 'Copiar texto'), 100)
    assert.ok(janela, 'sem a janela de aviso. ' + r.consola.filter(l => /avisar|árvore|SEI:/.test(l)).join(' | '))
    assert.match(janela.texto, /vendas@exemplo\.com\.br/, comConsola(r, janela))
    assert.doesNotMatch(janela.texto.split('Outros e-mails')[0], /ifto\.edu\.br/)
    const caixas = await pagina.evaluate(() => {
      const raiz = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop().shadowRoot
      return { marcadas: [...raiz.querySelectorAll('input[type="checkbox"]')].map(c => c.checked), texto: raiz.querySelector('textarea').value }
    })
    assert.deepEqual(caixas.marcadas, [true], comConsola(r, caixas))
    assert.match(caixas.texto, /- FGTS: vencida em 14\/12\/2020/)
  } finally { await r.fechar(); copia.apagar(); fs.rmSync(path.join(SALVOS, SOLICITACAO), { force: true }) }
})
