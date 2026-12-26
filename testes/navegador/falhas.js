// O que ajuda a achar a causa de uma falha: ao fechar cada navegador, o texto das janelas da extensão e as linhas do console
// vão para a pasta da tarefa, em 1/, 2/… O comando guarda a pasta se o teste falhou e apaga se passou.
const fs = require('fs')
const path = require('path')

let aberturas = 0
async function guardarParaFalha (r, lerItens) {
  const tarefa = process.env.PASTA_DA_TAREFA
  if (!tarefa) return
  const pasta = path.join(tarefa, String(++aberturas))
  const textos = []
  const ler = async () => {
    for (const pagina of r.contexto.pages()) {
      textos.push('# ' + pagina.url())
      for (const item of await lerItens(pagina)) textos.push(`[${item.tipo}] ${item.texto}`)
    }
  }
  // No máximo 3 s: uma página travada não segura o teste.
  let relogio
  await Promise.race([ler().catch(erro => textos.push('não consegui ler: ' + erro.message)), new Promise(resolve => { relogio = setTimeout(resolve, 3000) })])
  clearTimeout(relogio)
  fs.mkdirSync(pasta, { recursive: true })
  fs.writeFileSync(path.join(pasta, 'janelas.txt'), textos.join('\n') + '\n')
  fs.writeFileSync(path.join(pasta, 'console.txt'), r.linhas.join('\n') + '\n')
}

module.exports = { guardarParaFalha }
