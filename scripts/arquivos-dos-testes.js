#!/usr/bin/env node
// v0.53.1: diz quais arquivos salvos (ferramentas-de-teste/) cada teste do navegador declara em `faltam(...)`.
// Carrega cada *.navegador.js sem rodar os testes (nome que não existe) e anota os argumentos de `faltam`
// antes de cada `test(...)`. Uso: node scripts/arquivos-dos-testes.js          (JSON {Txxx: [arquivos]} na tela)
//      ou: node scripts/arquivos-dos-testes.js --gravar   (grava "arquivos" em testes/navegador/mapa-testes.json)
//      ou: require('./arquivos-dos-testes.js').arquivosDosTestes()
'use strict'
const fs = require('fs')
const path = require('path')
const Module = require('module')

function arquivosDosTestes () {
  const pasta = path.join(__dirname, '..', 'testes', 'navegador')
  const mapa = {}
  let ultimos = []
  const originalLoad = Module._load
  const nodeTest = require('node:test')
  const aoCarregar = function (pedido, ...resto) {
    const modulo = originalLoad.call(this, pedido, ...resto)
    if (pedido === 'node:test') {
      const embrulho = (nome, ...args) => {
        const numeros = String(nome).split(/\s[–-]\s/)[0].match(/\bT\d+\b/g) || [] // só o começo do nome: "T08, T10 –", "parte do T63 –"
        const doSkip = args.map(a => a && a.skip && a.skip.__arquivos).find(Boolean) || [] // skip: FALTAM (constante)
        for (const numero of numeros) mapa[numero] = [...new Set([...(mapa[numero] || []), ...ultimos, ...doSkip])]
        ultimos = []
        return undefined
      }
      // Sem isto, o before de cada arquivo abria um navegador de verdade, cortado no fim: 14 pastas vazias em /tmp a cada npm test.
      const nada = () => {}
      return Object.assign(embrulho, modulo, { test: embrulho, it: embrulho, before: nada, after: nada, beforeEach: nada, afterEach: nada })
    }
    if (/ajudantes\.js$/.test(String(pedido)) && modulo && modulo.faltam && !modulo.faltam.__gravando) {
      const real = modulo.faltam
      modulo.faltam = Object.assign((...rels) => {
        ultimos.push(...rels)
        const r = real(...rels)
        return Object.assign(new String(r || ''), { __arquivos: rels }) // objeto: leva a lista junto
      }, { __gravando: true })
    }
    return modulo
  }
  Module._load = aoCarregar
  try {
    for (const arq of fs.readdirSync(pasta).filter(f => f.endsWith('.navegador.js'))) {
      const caminho = path.join(pasta, arq)
      delete require.cache[caminho]
      try { require(caminho) } catch (erro) { console.error(`Extensão IFTO: ${arq}: ${erro.message}`) }
      ultimos = []
    }
  } finally { Module._load = originalLoad }
  void nodeTest
  return mapa
}

// Grava "arquivos" de cada teste em testes/navegador/mapa-testes.json (mesmo formato de linhas do arquivo).
function gravarNoMapa () {
  const caminho = path.join(__dirname, '..', 'testes', 'navegador', 'mapa-testes.json')
  const mapa = JSON.parse(fs.readFileSync(caminho, 'utf8'))
  const achados = arquivosDosTestes()
  for (const [numero, arquivos] of Object.entries(achados)) {
    if (!mapa.testes[numero]) mapa.testes[numero] = {}
    mapa.testes[numero].arquivos = arquivos
  }
  const bloco = item => '{\n' + Object.entries(item).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}'
  const texto = '{\n"_leia": ' + JSON.stringify(mapa._leia) + ',\n"testes": {\n' +
    Object.entries(mapa.testes).map(([k, v]) => `${JSON.stringify(k)}: ${bloco(v)}`).join(',\n') + '\n}\n}'
  fs.writeFileSync(caminho, texto)
}

module.exports = { arquivosDosTestes }
if (require.main === module) {
  if (process.argv[2] === '--gravar') gravarNoMapa()
  else console.log(JSON.stringify(arquivosDosTestes(), null, 1))
  process.exit(0)
}
