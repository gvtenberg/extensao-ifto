// Peças comuns de sei-editor-5 e sei-editor-5a. Não é teste. O editor salvo (CKEditor 5) monta de verdade; nada é salvo
// no SEI. Documentos 'vistos' (Edital, Ata, Contrato, TR) entram como texto do editor do Despacho.
/* global chrome */
const assert = require('node:assert')
const path = require('path')
const { configurar, SEI, esperar, lerSalvo, respostaHtml } = require('./ajudantes.js')
const { UNIDADE, editorPronto, DESPACHO } = require('./sei-editor-1-comum.js')

let variantes = 0
// Número do último editor aberto (o id_documento dele).
const ultimoId = () => String(variantes)

// Abre o editor de uma página salva na unidade dada. trocar(texto): muda a página antes (outro tipo de documento,
// outra data, a marca MINUTA…). Servida por uma rota própria, com <base> na pasta salva para os arquivos dela.
async function abrirEditor (r, rel, { unidade = 'PAL/REI/IFTO', trocar = t => t, dialogo = d => d.accept() } = {}) {
  await r.fundo.evaluate(([n, u]) => chrome.storage.local.set({ unidadesSei: { [n]: u } }), [UNIDADE, unidade])
  const id = String(++variantes)
  const texto = trocar(lerSalvo(rel)).replace(/<head[^>]*>/i, cabeca => `${cabeca}<base href="${SEI}/__salvo/${path.posix.dirname(rel)}/">`)
  await r.contexto.route(u => u.searchParams.get('editor_teste') === id, rota => rota.fulfill(respostaHtml(texto)))
  const pagina = await r.contexto.newPage()
  pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
  pagina.on('dialog', d => { r.dialogos.push(d.message()); dialogo(d) })
  await pagina.goto(`${SEI}/sei/controlador.php?acao=editor_montar&infra_unidade_atual=${UNIDADE}&id_documento=${id}&editor_teste=${id}`, { waitUntil: 'load' })
  await esperar(pagina, () => editorPronto(pagina), 100)
  assert.ok(await editorPronto(pagina), 'o editor do SEI não montou: ' + rel)
  return pagina
}

const AGU = 'paginas-sei/'
// Documento "visto" (página salva do documento) posto como texto do editor: a página do Despacho serve de editor,
// e o corpo do documento (div.conteudo) entra na maior seção, as outras ficam vazias.
function comCorpo (rel, html) {
  const pagina = html ? '' : lerSalvo(rel)
  const ini = html ? 0 : pagina.indexOf('<div class="conteudo"><div>') + '<div class="conteudo"><div>'.length
  const fim = pagina.indexOf('<hr style="border:1px solid #c0c0c0;">Criado por')
  // v0.55.1: o documento salvo traz o nome de quem assina; troca pelo nome fictício das configurações do teste.
  const corpo = html || pagina.slice(ini, fim > 0 ? fim : undefined).replace(/>[^<>]+(<\/span><\/p><p [^>]*>Diretora-geral)/gi, '>MARIA EXEMPLO SOUZA$1')
  return texto => texto.replace(/(window\.INFRA_EDITOR_CONFIG = )(\{[\s\S]*?\});<\/script>/, (tudo, a, json) => {
    const cfg = JSON.parse(json)
    const nomes = Object.keys(cfg.initialData)
    // txaEditor_839: o texto principal (só nele os estilos Item_… são permitidos)
    const maior = html && nomes.includes('txaEditor_839') ? 'txaEditor_839' : nomes.sort((x, y) => cfg.initialData[y].length - cfg.initialData[x].length)[0]
    for (const n of nomes) cfg.initialData[n] = n === maior ? corpo : ''
    return a + JSON.stringify(cfg).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/<\//g, '<\\/') + ';</script>'
  })
}
const abrirComCorpo = (nome, opcoes = {}) => abrirEditor(r, DESPACHO, { trocar: comCorpo(AGU + nome + '.html'), ...opcoes })
const EDITAL = 'Edital-3399512-formatacao-agu'
const TR = 'TR-3399516-formatacao-agu'

// Navegador do arquivo de teste que está rodando (cada arquivo abre o seu no before).
let r
const usarNavegador = navegador => { r = navegador; r.dialogos = [] }
async function antesDeCada () {
  r.consola.length = 0
  r.dialogos.length = 0
  await configurar(r, { conferirData: true, unidades: [], formatacaoAgu: 'sempre' })
}

module.exports = { usarNavegador, antesDeCada, ultimoId, abrirEditor, AGU, comCorpo, abrirComCorpo, EDITAL, TR }
