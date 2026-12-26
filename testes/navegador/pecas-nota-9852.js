// A nota 9852 do processo 23236.017252/2025-76 conferida no Portal da NF-e: os arquivos salvos e as trocas na árvore.
// Usada por portal-no-sei.navegador.js e site-da-nota.navegador.js (só a nota 9852 tem PDF: as outras não abrem o Portal).
const NORMAL = 'paginas-sei/Portal da Nota Fiscal Eletrônica-pagina-notas-somente-html.html'
const CHAVE_9852 = '43260919444651000107550010000098521356314140'
const P17252 = 'paginas-sei/SEI - 23236.017252_2025-76.html'
const ARQ_9852 = { 'Nota fiscal nº 9.852': 'notas-fiscais/009852.pdf', 'Ateste Fatura Materiais 3398441': 'paginas-sei/3398441.html' }
const sem = ids => ids.map(([nome, id]) => [`${nome} (${id})`, `Outro ${id}`])
const SEM_9852 = sem([['Sicaf K.S. ARTIGOS ESPORTIVOS LTDA', '3400139'], ['Consulta Simples Nacional K.S. ARTIGOS ESPORTIVOS LTDA', '3400140'], ['Anexo Instrumento de Cobrança NF nº 9852 K.S. Artigos', '3400141'], ['Anexo Instrumento de Cobrança NF nº 9853 K.S. Artigos', '3400142'], ['Sicaf G A DA COSTA - ESPORTES LTDA', '3400143'], ['Consulta Simples Nacional G A DA COSTA - ESPORTES LTDA', '3400144'], ['Anexo Instrumento de Cobrança NF nº 4492 G A DA COSTA', '3400145'], ['Folha de Encaminhamento 289', '3400146']])

module.exports = { NORMAL, CHAVE_9852, P17252, ARQ_9852, SEM_9852, sem }
