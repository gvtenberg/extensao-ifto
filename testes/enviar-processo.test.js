// Spec enviar-financeiro (etapa 1): quando o botão aparece, o último bloco, os avisos e a unidade de destino.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { lerArvore } = require('../comum/sei.js')
const { ultimoBloco } = require('../comum/sicaf-arvore.js')
const { PADROES, comPadroes, paraArquivo, doArquivo } = require('../comum/configuracoes.js')
const regras = require('../comum/enviar-processo.js')

const doc = (rotulo, mais = {}) => ({ id: rotulo, rotulo, temArquivo: true, feitoNoSei: false, assinaturas: [], ...mais })
const folha = (n, mais = {}) => doc(`Folha de Encaminhamento ${n} (33700${n})`, { temArquivo: false, feitoNoSei: true, assinaturas: ['Assinado por:'], ...mais })
const ateste = (mais = {}) => doc('Ateste Fatura Materiais (3375107)', { temArquivo: false, feitoNoSei: true, assinaturas: ['Assinado por:'], ...mais })
const nota = (n = 63) => doc(`Nota fiscal nº ${n} EMPRESA (3375105)`)
const sicaf = (mais = {}) => doc('Sicaf EMPRESA (3375108)', mais)
const consulta = (mais = {}) => doc('Consulta EMPRESA (3375109)', mais)
const vazio = rotulo => doc(rotulo, { temArquivo: false })
const avisos = (documentos, opcoes) => Object.fromEntries(regras.avisosDoPagamento(documentos, opcoes).map(a => [a.id, a.documentos.map(d => d.rotulo)]))

test('último bloco: duas Folhas seguidas contam como uma; a 1ª Folha do processo começa no começo', () => {
  assert.equal(ultimoBloco([doc('Ofício')]), null)
  assert.deepEqual(ultimoBloco([nota(), folha(1)]), { inicio: 0, fim: 1 })
  assert.deepEqual(ultimoBloco([nota(), folha(1), nota(2), ateste(), folha(2), folha(3), doc('Anexo')]), { inicio: 2, fim: 5 })
  assert.deepEqual(ultimoBloco([folha(1), folha(2)]), { inicio: 0, fim: 1 })
})

test('avisos: nada falta', () => {
  assert.deepEqual(avisos([nota(), sicaf(), consulta(), ateste(), folha(1), vazio('Ordem Bancária (3375110)')]), {})
})

test('avisos: nota depois da Folha, sem assinatura, sem PDF e sem Sicaf nem Consulta', () => {
  assert.deepEqual(avisos([nota(), sicaf(), consulta(), folha(1), nota(64)])['nota-depois'], [nota(64).rotulo])
  const semAssinar = avisos([nota(), sicaf(), consulta(), ateste({ assinaturas: [] }), folha(1, { assinaturas: [] })])
  assert.deepEqual(semAssinar['sem-assinatura'], [folha(1).rotulo, ateste().rotulo])
  const emBranco = avisos([vazio('Anexo (3385620)'), folha(1), nota(), folha(2), vazio('Sicaf OUTRA (3385630)')])
  assert.deepEqual(emBranco['sem-pdf'], ['Sicaf OUTRA (3385630)'], 'o Anexo antes da Folha anterior não conta')
  assert.deepEqual(avisos([nota(1), folha(1), vazio('Anexo (3385629)'), folha(2)])['sem-pdf'], ['Anexo (3385629)'])
  assert.deepEqual(avisos([nota(), ateste(), folha(1)])['sem-consultas'], [nota().rotulo])
})

test('avisos: bloco sem nota não pede Sicaf; Sicaf depois da Folha conta; a TCU vale como Consulta', () => {
  assert.deepEqual(avisos([sicaf(), ateste(), folha(1)]), {})
  assert.deepEqual(avisos([nota(), consulta(), folha(1), sicaf()]), {})
  assert.deepEqual(avisos([nota(), sicaf(), doc('Consulta Consolidada TCU EMPRESA'), folha(1)]), {})
  const [aviso] = regras.avisosDoPagamento([nota(), sicaf({ temArquivo: false }), consulta(), folha(1)]).filter(a => a.id === 'sem-consultas')
  assert.equal(aviso.titulo, 'Há nota e não há Sicaf com arquivo')
  // Começo do bloco não lido: só os avisos certos.
  assert.equal(avisos([nota(), folha(1)], { inteiro: false })['sem-consultas'], undefined)
})

test('avisos: cancelado não conta (fica fora da árvore lida)', () => {
  const texto = 'Nos[1] = new infraArvoreNo("DOCUMENTO","10","1",null,null,"Anexo (3385629)","",\'x\');\n'.replace("'x'", '"svg/documento_cancelado.svg"') +
    'Nos[2] = new infraArvoreNo("DOCUMENTO","11","1",null,null,"Folha de Encaminhamento 1 (3385630)","","svg/documento_interno.svg");\n'
  assert.equal(avisos(lerArvore(texto).documentos)['sem-pdf'], undefined)
})

const [PRONTO] = comPadroes({}).envios
const lida = (mais = {}) => ({ processoAberto: true, linkEnviar: 'controlador.php?acao=procedimento_enviar&x=1', tipoProcesso: 'Gestão de Contrato: Processo de Pagamento', documentos: [nota(), folha(1)], ...mais })

test('o botão aparece no setor, no tipo (sem acento e em maiúsculas), aberto e com Folha', () => {
  const mostra = (envio, unidade, mais) => regras.mostraBotao(envio, unidade, lida(mais))
  assert.ok(mostra(PRONTO, ' cgoc/gac/dap/pal/rei/ifto '))
  assert.ok(mostra(PRONTO, PRONTO.setor, { tipoProcesso: 'GESTAO DE CONTRATO: PROCESSO DE PAGAMENTO' }))
  assert.ok(!mostra(PRONTO, 'CEF/DAP/PAL/REI/IFTO'))
  assert.ok(!mostra(PRONTO, 'CGOC'))
  assert.ok(!mostra(PRONTO, PRONTO.setor, { tipoProcesso: 'Pessoal: Férias' }))
  assert.ok(!mostra(PRONTO, PRONTO.setor, { processoAberto: false }))
  assert.ok(!mostra(PRONTO, PRONTO.setor, { linkEnviar: '' }))
  assert.ok(!mostra(PRONTO, PRONTO.setor, { documentos: [nota()] }))
  assert.ok(mostra({ ...PRONTO, soComFolha: false }, PRONTO.setor, { documentos: [nota()] }))
  assert.deepEqual(regras.faltaNoEnvio({ nome: ' ', setor: 'A', tipos: [], destino: '' }), ['o nome', 'o tipo de processo', 'a unidade de destino'])
})

test('unidade: só a sigla exata; nenhuma ou duas = nada', () => {
  const cef = { id: '110000228', descricao: 'CEF/DAP/PAL/REI/IFTO - Coordenação de Execução Financeira' }
  const outra = { id: '1', descricao: 'CEF/DAP/PAL/REI/IFTO2 - Outra' }
  assert.deepEqual(regras.unidadeDaBusca([outra, cef], ' cef/dap/pal/rei/ifto '), { id: cef.id, nome: cef.descricao })
  assert.equal(regras.unidadeDaBusca([outra], 'CEF/DAP/PAL/REI/IFTO'), null)
  assert.equal(regras.unidadeDaBusca([cef, { ...cef, id: '2' }], 'CEF/DAP/PAL/REI/IFTO'), null)
  assert.equal(regras.corpoDaBusca(' CEF/DAP ', '0'), 'palavras_pesquisa=CEF%2FDAP&id_orgao=0&unidade_atual=0')
  assert.equal(regras.comUnidade([{ id: cef.id, nome: 'x' }], { id: cef.id, nome: 'y' }), null)
  assert.equal(regras.comUnidade([{ id: '5', nome: 'a' }], { id: cef.id, nome: 'y' }).length, 2)
})

test('envios: removido continua removido, a cópia guarda (também a lista vazia) e mudar não mexe no padrão', () => {
  assert.deepEqual(comPadroes({ envios: [] }).envios, [])
  const lidas = comPadroes({})
  lidas.envios[0].tipos.push('Outro')
  lidas.envios[0].nome = 'Mudei'
  assert.equal(PADROES.envios[0].tipos.length, 2)
  assert.equal(PADROES.envios[0].nome, 'Enviar para o financeiro')
  for (const envios of [[], [{ ...PRONTO, id: 'b', destino: 'PAL/REI/IFTO' }]]) {
    assert.deepEqual(doArquivo(paraArquivo({ envios })).configuracoes.envios, envios)
  }
})

const SALVA = path.join(__dirname, '..', 'ferramentas-de-teste/paginas-sei/enviar-processo-sei_files/controlador_utuh.html')
test('árvore salva: o "Enviar Processo" do SEI é lido e não se confunde com o de e-mail', { skip: !fs.existsSync(SALVA) && 'sem ferramentas-de-teste/' }, () => {
  const arvore = lerArvore(fs.readFileSync(SALVA, 'latin1'))
  assert.match(arvore.linkEnviar, /^controlador\.php\?acao=procedimento_enviar&/)
  assert.equal(arvore.processoAberto, true)
  assert.equal(ultimoBloco(arvore.documentos), null)
})
