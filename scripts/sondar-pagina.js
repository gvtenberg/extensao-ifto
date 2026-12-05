#!/usr/bin/env node
// Spec testes-no-navegador (economia de tokens, usuário 05/12/2026): abre uma página salva do SEI com a extensão
// no Chromium e mostra, em poucas linhas, o que a extensão pôs nela: botões da barra, janelas e marcas
// (data-extensao-ifto, com o texto), linhas "Extensão IFTO:" do console, pedidos ao SEI e endereços bloqueados.
// Serve para escrever um teste sem montar um script de sondagem a cada vez. Nada sai do navegador.
// Uso: node scripts/sondar-pagina.js <página em ferramentas-de-teste/> [acao] [configurações em JSON] [espera em ms]
//   ex.: node scripts/sondar-pagina.js "paginas-sei/SEI - 23236.005567_2026-51.html" procedimento_trabalhar '{"listaAssinaturas":"sempre"}'
'use strict'
const { abrirNavegador, abrirSei, configurar, botoesDaBarra, itensDaExtensao, faltam } = require('../testes/navegador/ajudantes.js')

const [rel, acao = 'procedimento_trabalhar', config, espera = '3000'] = process.argv.slice(2)
if (!rel) { console.log('Uso: node scripts/sondar-pagina.js <página> [acao] [configurações JSON] [espera ms]'); process.exit(1) }
const falta = faltam(rel)
if (falta) { console.log(falta); process.exit(1) }

const curto = (t, n = 200) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t }

;(async () => {
  const r = await abrirNavegador()
  try {
    if (config) await configurar(r, JSON.parse(config))
    const pagina = await abrirSei(r, rel, { acao })
    await pagina.waitForTimeout(Number(espera))
    console.log('Barra: ' + (await botoesDaBarra(pagina)).join(' | '))
    for (const i of await itensDaExtensao(pagina)) console.log(`Item [${i.tipo}] (${i.quadro || 'principal'}): ${curto(i.texto)}`)
    for (const l of r.consola) console.log('Console: ' + curto(l, 300))
    // Pedidos agrupados (a página pede os mesmos arquivos várias vezes); os POST mostram os dados, que é o que gravaria.
    const grupos = new Map()
    for (const p of r.pedidos) { const k = `${p.metodo} ${p.acao || '(sem acao)'}${p.metodo === 'POST' && p.dados ? ' · ' + curto(p.dados, 120) : ''}`; grupos.set(k, (grupos.get(k) || 0) + 1) }
    for (const [k, n] of grupos) console.log(`Pedido ao SEI: ${k}${n > 1 ? ' (' + n + '×)' : ''}`)
    for (const b of r.bloqueados) console.log('Bloqueado: ' + curto(b, 120))
  } finally { await r.fechar() }
})().catch(e => { console.error('Erro: ' + e.message); process.exit(1) })
