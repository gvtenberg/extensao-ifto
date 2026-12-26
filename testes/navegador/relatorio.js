// Spec testes-no-navegador (economia de tokens, usuário 05/12/2026): saída curta do npm run testar-navegador.
// Só as falhas (com a mensagem), os marcados "todo" e os pulados (com o motivo), e os totais; nada por teste que passou.
// v0.58.0: guarda também o fim, onde estão as últimas linhas do console (o motivo da falha costuma estar ali).
const curto = (t, n = 600, fim = 900) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n + fim ? t.slice(0, n) + ' … ' + t.slice(-fim) : t }

const fs = require('node:fs')
const path = require('node:path')
module.exports = async function * relatorio (eventos) {
  const total = { passou: 0, falhou: 0, todo: 0, pulado: 0 }
  const medidos = [] // para o comando saber quanto cada teste levou e quando o último acabou
  let fimDosTestes = null
  for await (const { type, data } of eventos) {
    if (!['test:pass', 'test:fail'].includes(type) || data.details?.type === 'suite' || data.nesting > 0) continue
    medidos.push({ nome: data.name, ms: Math.round(data.details?.duration_ms || 0) })
    fimDosTestes = Date.now()
    if (data.todo) { total.todo++; yield `todo: ${data.name} (${data.todo})\n`; continue }
    if (data.skip) { total.pulado++; yield `pulado: ${data.name} (${data.skip})\n`; continue }
    if (type === 'test:pass') { total.passou++; continue }
    total.falhou++
    const erro = data.details?.error
    yield `FALHOU: ${data.name} [${(data.file || '').split('/').pop()}]\n  ${curto(erro?.cause?.message || erro?.message)}\n`
  }
  if (process.env.PASTA_DA_TAREFA) fs.writeFileSync(path.join(process.env.PASTA_DA_TAREFA, 'testes.json'), JSON.stringify({ fimDosTestes, testes: medidos }))
  yield `Total: ${total.passou} passaram, ${total.falhou} falharam, ${total.todo} todo, ${total.pulado} pulados\n`
}
