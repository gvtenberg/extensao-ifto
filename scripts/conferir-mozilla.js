// v0.52.0 (spec avisos-mozilla, D4): roda o "web-ext lint" (o mesmo exame que a Mozilla faz ao assinar) e falha
// se aparecer aviso que não está na lista dos aceitos abaixo. Cada aviso aceito tem arquivo, código e motivo.
// Uso: node scripts/conferir-mozilla.js
const { spawnSync } = require('child_process')
const path = require('path')

const RAIZ = path.join(__dirname, '..')
const ACEITOS = [
  // pdf.js é código de terceiros (D3): não mexemos. A leitura já desliga o recurso (isEvalSupported: false em
  // sites/sei/pdf-texto.js), então o trecho apontado nunca roda.
  { codigo: 'DANGEROUS_EVAL', arquivo: 'bibliotecas/pdfjs/pdf.min.mjs', motivo: 'pdf.js (terceiros); isEvalSupported: false' },
  { codigo: 'UNSAFE_VAR_ASSIGNMENT', arquivo: 'bibliotecas/pdfjs/pdf.min.mjs', motivo: 'pdf.js (terceiros); isEvalSupported: false' },
  { codigo: 'DANGEROUS_EVAL', arquivo: 'bibliotecas/pdfjs/pdf.worker.min.mjs', motivo: 'pdf.js (terceiros); isEvalSupported: false' },
  { codigo: 'UNSAFE_VAR_ASSIGNMENT', arquivo: 'bibliotecas/pdfjs/pdf.worker.min.mjs', motivo: 'pdf.js (terceiros); isEvalSupported: false' },
  // v0.54.2 (spec nota-imagem, etapa 5): Tesseract.js é código de terceiros (D12), sem alteração; o aviso vem do regenerator-runtime e
  // do carregador do worker (Function('return this')), não de texto vindo de fora.
  { codigo: 'DANGEROUS_EVAL', arquivo: 'bibliotecas/tesseract/worker.min.js', motivo: 'Tesseract.js (terceiros), sem alteração' },
  { codigo: 'UNSAFE_VAR_ASSIGNMENT', arquivo: 'bibliotecas/tesseract/worker.min.js', motivo: 'Tesseract.js (terceiros), sem alteração' },
  { codigo: 'DANGEROUS_EVAL', arquivo: 'bibliotecas/tesseract/tesseract.min.js', motivo: 'Tesseract.js (terceiros), sem alteração' }
]
const IGNORAR = ['testes/**', 'docs/**', 'ferramentas-de-teste/**', '.github/**', 'scripts/**', 'package.json', 'package-lock.json', 'AGENTS.md', 'CLAUDE.md', 'CONTRIBUTING.md', 'TESTES-PENDENTES.md']

const r = spawnSync('npx', ['web-ext', 'lint', '--self-hosted', '--output', 'json', '--ignore-files', ...IGNORAR], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
let json
try { json = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))) } catch (erro) {
  console.error('Não consegui ler a resposta do web-ext lint:', (r.stderr || r.stdout || '').slice(0, 500))
  process.exit(1)
}
const avisos = [...(json.errors || []), ...(json.warnings || [])]
const chave = a => a.code + ' ' + a.file
const aceitos = new Set(ACEITOS.map(a => a.codigo + ' ' + a.arquivo))
const novos = avisos.filter(a => !aceitos.has(chave(a)))
const vistos = new Set(avisos.map(chave))
for (const a of ACEITOS) console.log(`${vistos.has(a.codigo + ' ' + a.arquivo) ? 'aceito' : 'aceito (já não aparece)'}: ${a.codigo} ${a.arquivo} (${a.motivo})`)
if (novos.length) {
  console.error(`\n${novos.length} aviso(s) da Mozilla fora da lista dos aceitos:`)
  for (const a of novos) console.error(`- ${a.code} ${a.file}:${a.line || '?'} ${a.message}`)
  console.error('Corrija o código; só aceite com motivo escrito em scripts/conferir-mozilla.js.')
  process.exit(1)
}
console.log('Avisos da Mozilla: só os aceitos.')
