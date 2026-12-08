#!/usr/bin/env node
// Lê páginas salvas (.html) e PDFs de ferramentas-de-teste/ gastando pouco: tira scripts, estilos e imagens em
// base64 e mostra só o pedido. Não faz parte da extensão (scripts/ fica fora do pacote).
// Uso:
//   node scripts/ler-arquivo.js texto  <arquivo> [termo]   texto da página ou do PDF; com termo, só os trechos em volta
//   node scripts/ler-arquivo.js arvore <arquivo> [termo]   nós da árvore do SEI: posição, tipo, id, pasta, nome
//   node scripts/ler-arquivo.js acoes  <arquivo>           ações de incluir, reabrir ou concluir, sem parâmetros
//   node scripts/ler-arquivo.js tabela <arquivo> [id]      tabelas: títulos das colunas e células de cada linha
//   node scripts/ler-arquivo.js campos <arquivo>           campos de formulário: nome, tipo, valor, opção escolhida
//   node scripts/ler-arquivo.js pdf-info <arquivo.pdf> [...] por PDF, 1 linha: tem texto ou é só imagem, páginas, programa
//   node scripts/ler-arquivo.js procurar <número> [pasta]  acha o número (processo, documento, nota, empenho) em todo .html e PDF da pasta
//                                                          (padrão ferramentas-de-teste/), frames e PDFs incluídos; diz em que arquivos está
// O termo não diferencia maiúsculas nem acentos. Limite de saída: LIMITE=8000 (caracteres) no ambiente.
'use strict'
const fs = require('fs')
const { execFileSync } = require('child_process')

const [modo, arquivo, extra] = process.argv.slice(2)
const LIMITE = Number(process.env.LIMITE) || 8000
if (!modo || !arquivo) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(3, 10).join('\n')); process.exit(1) }

// Páginas do SEI vêm em ISO-8859-1: muitos caracteres inválidos em UTF-8 = lê de novo como latin1.
function lerTexto (caminho) {
  const bruto = fs.readFileSync(caminho)
  const utf8 = bruto.toString('utf8')
  return (utf8.match(/�/g) || []).length > 5 ? bruto.toString('latin1') : utf8
}
const semAcento = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const entidades = t => t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))
const limpo = html => html.replace(/data:[^"')\s]{200,}/g, '[base64]').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, ' ')
const soTexto = html => entidades(limpo(html).replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()
const celula = html => entidades(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
function sair (texto) { console.log(texto.length > LIMITE ? texto.slice(0, LIMITE) + `\n… (cortado em ${LIMITE} caracteres de ${texto.length}; use um termo ou LIMITE=)` : texto) }

function trechos (texto, termo) {
  if (!termo) return texto
  const alvo = semAcento(termo)
  const base = semAcento(texto)
  const partes = []
  for (let i = base.indexOf(alvo); i >= 0 && partes.length < 15; i = base.indexOf(alvo, i + alvo.length)) partes.push('--- ' + texto.slice(Math.max(0, i - 300), i + 300).replace(/\s+/g, ' '))
  return partes.length ? partes.join('\n') : `"${termo}" não aparece.`
}

if (modo === 'texto') {
  const texto = /\.pdf$/i.test(arquivo) ? execFileSync('pdftotext', ['-layout', arquivo, '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }).replace(/ {3,}/g, '  ').replace(/\n\s*\n+/g, '\n') : soTexto(lerTexto(arquivo))
  sair(trechos(texto, extra))
} else if (modo === 'acoes') {
  const html = lerTexto(arquivo)
  const linhas = [...html.matchAll(/<a\b[^>]*>(?:\s*<img\b[^>]*>)?/gi)]
    .map(([tag]) => {
      const acao = /\bacao=(documento_escolher_tipo|[\w]*(?:reabri|conclu)\w*)\b/.exec(tag)
      if (!acao) return ''
      const atributo = nome => (new RegExp(`\\b${nome}="([^"]*)"`).exec(tag) || [])[1] || ''
      const chamadas = [...atributo('onclick').matchAll(/\b([\w.]+)\s*\(/g)].map(m => m[1]).join(', ')
      const parametros = [...atributo('href').matchAll(/(?:&amp;|&)([\w]+)=/g)].map(m => m[1]).join(', ')
      return [acao[1], atributo('title') || atributo('alt'), atributo('target'), parametros, chamadas].filter(Boolean).join('\t')
    }).filter(Boolean)
  const origem = /<!-- saved from url=[^\n]*?[?&]acao=([\w]+)/i.exec(html)?.[1]
  sair(linhas.length ? [origem, ...new Set(linhas)].filter(Boolean).join('\n') : 'Nenhuma ação de incluir, reabrir ou concluir encontrada.')
} else if (modo === 'arvore') {
  // Nos[n] = new infraArvoreNo("TIPO","id","idPai","link","alvo","nome",…)
  const html = lerTexto(arquivo)
  const linhas = []
  for (const m of html.matchAll(/Nos\[(\d+)\]\s*=\s*new infraArvoreNo\("([A-Z]+)","([^"]*)","([^"]*)",(?:"[^"]*"|null),(?:"[^"]*"|null),"([^"]*)"/g)) {
    linhas.push(`${m[1]}\t${m[2]}\t${m[3]}\tpasta ${m[4]}\t${m[5].replace(/\\n/g, ' ').slice(0, 90)}`)
  }
  const escolhidas = extra ? linhas.filter(l => semAcento(l).includes(semAcento(extra))) : linhas
  sair(escolhidas.length ? escolhidas.join('\n') : 'Nenhum nó da árvore do SEI (Nos[n] = new infraArvoreNo) nesta página.')
} else if (modo === 'tabela') {
  const html = limpo(lerTexto(arquivo))
  const saida = []
  for (const m of html.matchAll(/<table\b([^>]*)>([\s\S]*?)<\/table>/gi)) {
    const id = (/\bid="([^"]*)"/.exec(m[1]) || [])[1] || '(sem id)'
    if (extra && id !== extra) continue
    const titulos = [...m[2].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(t => celula(t[1]))
    const linhas = [...m[2].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(tr => [...tr[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(td => celula(td[1]).slice(0, 80))).filter(l => l.length)
    if (!titulos.length && !linhas.length) continue
    saida.push(`== tabela ${id}: ${linhas.length} linhas`, titulos.length ? 'colunas: ' + titulos.map((t, i) => `[${i}] ${t}`).join(' | ') : '', ...linhas.map((l, i) => `${i}: ${l.map((c, j) => `[${j}] ${c}`).join(' | ')}`))
  }
  sair(saida.filter(Boolean).join('\n') || 'Nenhuma tabela' + (extra ? ` com id "${extra}"` : '') + '.')
} else if (modo === 'campos') {
  const html = limpo(lerTexto(arquivo))
  const atributo = (tag, nome) => entidades((new RegExp(`\\b${nome}="([^"]*)"`, 'i').exec(tag) || [])[1] || '')
  const saida = []
  for (const m of html.matchAll(/<(input|textarea|select)\b([^>]*)>([\s\S]*?<\/select>)?/gi)) {
    const [tipo, tag, corpo] = [m[1].toLowerCase(), m[2], m[3] || '']
    const nome = atributo(tag, 'name') || atributo(tag, 'id')
    if (!nome) continue
    let valor = atributo(tag, 'value')
    if (tipo === 'select') {
      const opcoes = [...corpo.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)]
      const escolhida = opcoes.find(o => /\bselected\b/i.test(o[1]))
      valor = `${opcoes.length} opções; escolhida: ${escolhida ? celula(escolhida[2]) + ' (' + atributo(escolhida[1], 'value') + ')' : 'nenhuma'}`
    }
    if (tipo === 'input' && /checkbox|radio/i.test(atributo(tag, 'type'))) valor += /\bchecked\b/i.test(tag) ? ' [marcado]' : ''
    saida.push(`${nome}\t${tipo === 'input' ? atributo(tag, 'type') || 'text' : tipo}\t${valor.slice(0, 120)}`)
  }
  sair(saida.join('\n') || 'Nenhum campo de formulário.')
} else if (modo === 'pdf-info') {
  // v0.43.0 (04/12/2026): PDF só com imagem (ex.: "Microsoft: Print To PDF") não tem texto para a extensão ler.
  for (const caminho of process.argv.slice(3)) {
    const bruto = fs.readFileSync(caminho).toString('latin1')
    let texto = ''
    try { texto = execFileSync('pdftotext', ['-layout', caminho, '-'], { encoding: 'utf8' }) } catch (erro) { texto = '' }
    const letras = (texto.match(/\p{L}/gu) || []).length
    const produtor = ((/\/Producer\s*\(([^)]*)\)/.exec(bruto) || [])[1] || '?').trim()
    const paginas = (bruto.match(/\/Type\s*\/Page\b/g) || []).length
    const imagens = (bruto.match(/\/Subtype\s*\/Image\b/g) || []).length
    console.log(`${caminho}\t${letras ? 'TEM TEXTO (' + letras + ' letras)' : 'SÓ IMAGEM (sem texto)'}\t${paginas} pág.\t${imagens} imagem(ns)\tprograma: ${produtor}`)
  }
} else if (modo === 'procurar') {
  // v0.53.1: um arquivo só é "faltando" depois que isto não achou nenhum dos números do cartão.
  // Processo "23236.001586/2022-85" também vale como "23236.001586_2022-85" (nome dos arquivos salvos).
  const pasta = extra || 'ferramentas-de-teste'
  const alvos = [...new Set([arquivo, arquivo.replace(/\//g, '_')].map(semAcento))]
  const lerBusca = caminho => /\.pdf$/i.test(caminho)
    ? (() => { try { return execFileSync('pdftotext', ['-layout', caminho, '-'], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }) } catch (erro) { return '' } })()
    : entidades(limpo(lerTexto(caminho)))
  const achados = []
  const andar = dir => {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const caminho = require('path').join(dir, item.name)
      if (item.isDirectory()) { andar(caminho); continue }
      const nome = semAcento(item.name)
      const vezes = /\.(html?|pdf)$/i.test(item.name) ? alvos.reduce((n, a) => n + semAcento(lerBusca(caminho)).split(a).length - 1, 0) : 0
      // v0.54.1: página do SEI salva só com a moldura (o texto do documento fica num quadro que o navegador não salva) não conta como arquivo.
      const moldura = vezes && /\.html?$/i.test(item.name) && /id="ifrVisualizacao"/.test(fs.readFileSync(caminho, 'latin1')) && (soTexto(lerTexto(caminho)).match(/\p{L}/gu) || []).length < 3000
      if (vezes || alvos.some(a => nome.includes(a))) achados.push(`${caminho}\t${vezes}x${moldura ? '\t(SÓ A MOLDURA DO SEI, sem o texto do documento: não serve como arquivo salvo)' : ''}`)
    }
  }
  if (!fs.existsSync(pasta)) { console.log(`Pasta "${pasta}" não existe.`); process.exit(1) }
  andar(pasta)
  sair(achados.length ? achados.join('\n') : `"${arquivo}" não aparece em nenhum arquivo de ${pasta}.`)
} else {
  console.log('Modo desconhecido. Use texto, arvore, acoes, tabela, campos, pdf-info ou procurar.')
  process.exit(1)
}
