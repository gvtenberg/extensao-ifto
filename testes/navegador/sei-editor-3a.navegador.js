// Editor do SEI: as duas correções automáticas da Minuta, desfeitas e refeitas nas duas ordens (peças em
// sei-editor-3-comum.js). Os títulos vêm de um laço: separado de sei-editor-3 para os outros rodarem em paralelo.
const test = require('node:test')
const assert = require('node:assert/strict')
const { abrirNavegador, faltam, esperar } = require('./ajudantes.js')
const { lerAvisos, clicarNoAviso, esperarEstado, esperarAviso, MINUTA_EDITAL, lerCabecalho, abrirComVazias, temEspaco, ESPACO } = require('./sei-editor-3-comum.js')

const VAZIAS = { feito: '✓ Linhas em branco tiradas do cabeçalho.', desfeito: 'Linhas em branco de volta ao cabeçalho.' }

// Pede o clique de um aviso e espera a frase do estado novo.
async function virar (pagina, nome, frase) {
  await clicarNoAviso(pagina, nome)
  const aviso = await esperarEstado(pagina, nome, frase)
  assert.ok(aviso, `${nome}: esperava "${frase}": ` + JSON.stringify(await lerAvisos(pagina)))
}

for (const [titulo, ordem] of [['T642 – Minuta: as duas correções desfeitas e refeitas, espaço primeiro', ['espaco', 'vazias']], ['T643 – Minuta: as duas correções desfeitas e refeitas, cabeçalho primeiro', ['vazias', 'espaco']]]) {
  test(titulo, { skip: faltam(MINUTA_EDITAL) }, async () => {
    const r = await abrirNavegador()
    try {
      const { pagina, tiradas } = await abrirComVazias(r)
      await esperarAviso(pagina, 'espacamento')
      await esperar(pagina, async () => (await lerAvisos(pagina)).some(a => /guardar-unidade|conferir-cabecalho|linhas-em-branco/.test(a.nome)), 80)
      await pagina.waitForTimeout(500)
      const frases = { espaco: ['espacamento', ESPACO], vazias: ['cabecalho-vazias', VAZIAS] }
      // espaço: no texto; vazias: as linhas em branco estão no cabeçalho (só depois do "Desfazer" delas).
      const agora = { espaco: true, vazias: false }
      const confere = async onde => {
        assert.equal(await temEspaco(pagina), agora.espaco, `${onde}: espaço no texto`)
        assert.equal((await lerCabecalho(pagina)).vazias, agora.vazias ? tiradas : 0, `${onde}: linhas em branco`)
      }
      await confere('ao abrir')
      for (const quem of [...ordem, ...ordem]) {
        const [nome, textos] = frases[quem]
        const desfazendo = quem === 'espaco' ? agora.espaco : !agora.vazias
        await virar(pagina, nome, desfazendo ? textos.desfeito : textos.feito)
        agora[quem] = quem === 'espaco' ? !agora.espaco : !agora.vazias
        await confere(`${quem} ${desfazendo ? 'desfeito' : 'refeito'}`)
      }
    } finally { await r.fechar() }
  })
}
