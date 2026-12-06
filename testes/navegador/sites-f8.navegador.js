// Grupo F (spec testes-no-navegador): aviso do Instrumento de Cobrança no Contratos.gov.br (T469, parte).
// Precisa dos scripts do site já liberados: a cópia da extensão deste processo vem com as permissões opcionais (como em ic-sites-folha).
const fs = require('fs')
const path = require('path')
const test = require('node:test')
const assert = require('node:assert')
const empacotar = require('../../scripts/empacotar-chrome.js')
const montarOriginal = empacotar.montarPasta
empacotar.montarPasta = destino => {
  montarOriginal(destino)
  const arq = path.join(destino, 'manifest.json')
  const m = JSON.parse(fs.readFileSync(arq, 'utf8'))
  m.host_permissions = [...m.host_permissions, ...(m.optional_host_permissions || [])]
  m.permissions = [...m.permissions, ...(m.optional_permissions || [])]
  fs.writeFileSync(arq, JSON.stringify(m))
}
const { abrirNavegador, configurar, comConsola, esperar } = require('./ajudantes.js')

test('Aviso "procurando o Instrumento de Cobrança" na aba do Contratos.gov.br: no topo, centralizado (parte do T469; a janela "Cadastro preenchido" embaixo à esquerda não foi testada)', async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { instrumentoCobranca: true })
    await r.contexto.route(u => /^contratos\.(comprasnet|sistema)\.gov\.br$/.test(u.host), rota => rota.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body><table id="crudTable"><tbody></tbody></table></body></html>' }))
    const pagina = await r.contexto.newPage()
    pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
    const endereco = 'https://contratos.sistema.gov.br/meus-contratos/144270/instrumento-cobranca'
    await pagina.goto(endereco, { waitUntil: 'load' })
    // A busca do SEI guarda a tarefa com o número da aba; aqui ela é guardada como o fundo faz e a página recarrega.
    await r.fundo.evaluate(async () => {
      const [aba] = await chrome.tabs.query({ url: '*://contratos.sistema.gov.br/*' })
      await chrome.storage.local.set({ icTarefa: { idAbaSei: 0, pedidos: [{ id: '144270', notas: [{ notaId: 'n1', numero: '7', valor: '100,00' }] }], posicao: 0, resultados: {}, idAba: aba.id, voltasAoInicio: 0, ultimoPasso: Date.now() } })
    })
    await pagina.reload({ waitUntil: 'load' })
    let caixa = null
    await esperar(pagina, async () => {
      caixa = await pagina.evaluate(() => {
        const h = document.querySelector('[data-extensao-ifto="aviso-ic"]')
        if (!h) return null
        const j = h.shadowRoot.querySelector('.janela')
        const b = j.getBoundingClientRect()
        return { x: b.x, y: b.y, w: b.width, vw: window.innerWidth, texto: j.textContent.replace(/\s+/g, ' ') }
      })
      return caixa
    }, 80)
    assert.ok(caixa, comConsola(r, 'o aviso não apareceu'))
    assert.match(caixa.texto, /procurando o Instrumento de Cobrança de nota 7/i)
    assert.ok(caixa.y < 80, 'aviso fora do topo: ' + JSON.stringify(caixa))
    assert.ok(Math.abs(caixa.x + caixa.w / 2 - caixa.vw / 2) < 25, 'aviso fora do centro: ' + JSON.stringify(caixa))
  } finally { await r.fechar() }
})
