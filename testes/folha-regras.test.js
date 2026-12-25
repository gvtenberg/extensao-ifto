// v0.65.0 (spec folha-encaminhamento-material): as regras de cada nota da Folha (coluna do SUAP, competência e datas).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const regras = require('../comum/folha-regras.js')
const conferencia = require('../comum/conferencia-nota.js')
const documentosDaNota = require('../comum/nota-documentos.js')
const folha = require('../comum/folha-encaminhamento.js')
const sicaf = require('../comum/sicaf.js')
const { lerArvore } = require('../comum/sei.js')

const laudo = { id: '900', numero: '3079998' }

test('F1 a F4 e S8: o que vai em "Comprovante SUAP"', () => {
  const coluna = nota => regras.comprovanteDaNota(nota)
  assert.deepEqual(coluna({ material: false, suap: laudo, consumoImediato: true }), { ref: null, consumoImediato: false }, 'serviço: vazio')
  assert.deepEqual(coluna({ material: true, suap: laudo }), { ref: laudo, consumoImediato: false })
  assert.deepEqual(coluna({ material: true, suap: null }), { ref: null, consumoImediato: false }, 'F5: a célula fica vazia')
  assert.deepEqual(coluna({ material: true, consumoImediato: true }), { ref: null, consumoImediato: true })
  assert.deepEqual(coluna({ material: true, consumoImediato: true, suap: laudo }), { ref: laudo, consumoImediato: false }, 'S8: com relatório, vai o relatório')
  assert.deepEqual(coluna({ material: true, permanente: true, consumoImediato: true }), { ref: null, consumoImediato: false }, 'F4: permanente nunca é consumo imediato')
})

test('F1/F4: a natureza do empenho decide; sem empenho lido, o nome do ateste', () => {
  const empenho = natureza => ({ numero: '2026NE1', natureza })
  const classe = (empenhos, ateste) => conferencia.classificar(empenhos, ateste, '51')
  assert.deepEqual(classe([empenho('339039')], { material: true }), { material: false, permanente: false, consumoImediato: false })
  assert.deepEqual(classe([empenho('449052')], { consumoImediato: true }), { material: true, permanente: true, consumoImediato: true })
  assert.deepEqual(classe([], { material: true, consumoImediato: true }), { material: true, permanente: false, consumoImediato: true })
  assert.deepEqual(classe([], { material: false }), { material: false, permanente: false, consumoImediato: false })
  assert.equal(classe([empenho('339030')], { consumoImediato: true, consumoImediatoSo: ['52'] }).consumoImediato, false, 'S7: a frase cita outra nota')
})

test('E3: a segunda linha "Executado" de células mescladas não é outra nota', () => {
  const cel = (conteudo, abre = '') => `<td${abre}><p>${conteudo}</p></td>`
  const cabecalho = ['Empresa', 'Nº Nota Fiscal', 'Competência', 'Ateste', 'Comprovante SUAP'].map(t => cel(t)).join('')
  const html = `<table><tbody><tr>${cabecalho}</tr><tr>${cel('EMPRESA A')}${cel('397', ' rowspan="2"')}${cel('Maio/2026', ' rowspan="2"')}${cel('1', ' rowspan="2"')}${cel('2', ' rowspan="2"')}</tr>` +
    `<tr><td><p>Executado:</p><p>11/05/2026</p></td></tr><tr><td colspan="5"><p>ASSINATURA</p></td></tr></tbody></table>`
  const lida = folha.lerFolha(html)
  assert.deepEqual(lida.linhas.map(l => [l.empresa, l.nota, l.executado]), [['EMPRESA A', '397', '11/05/2026']])
  assert.equal(lida.outrasLinhas.length, 1, 'a linha "Executado" não é copiada para a Folha nova')
})

test('E4: "Comprovante Simples Nacional" é uma Consulta, e o nome da empresa vem sem o prefixo', () => {
  const rotulo = 'Comprovante Simples Nacional - DENTECK LTDA (3074617)'
  assert.equal(sicaf.tipoNaArvore(rotulo), 'consulta')
  assert.equal(sicaf.nomeDoDocumento(rotulo), 'DENTECK LTDA')
  assert.equal(sicaf.tipoNaArvore('Comprovante SUAP - Detalhamento de entrada (3073887)'), null)
})

// ---------- Folhas reais 41 e 141 ----------
const PAGINAS = path.join(__dirname, '..', 'ferramentas-de-teste', 'paginas-sei')
const pular = !fs.existsSync(PAGINAS) && 'sem ferramentas-de-teste/'
const pagina = arquivo => {
  const bytes = fs.readFileSync(path.join(PAGINAS, arquivo))
  const texto = bytes.toString('utf8')
  return texto.includes('�') ? bytes.toString('latin1') : texto
}
// Os links de cada linha da Folha, pela coluna: { nota: id, ateste: id, ... }.
function linksDasLinhas (html) {
  const lida = folha.lerFolha(html)
  const linhas = [...lida.tabela.html.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].slice(1).map(l => [...l[0].matchAll(/<td\b[^>]*>[\s\S]*?<\/td>/gi)].map(c => c[0]))
  // A competência mesclada (Folha 41) some das linhas de baixo: põe uma célula vazia no lugar.
  const competencia = lida.colunas.findIndex(c => c.tipo === 'competencia')
  for (const celulas of linhas) if (celulas.length === lida.colunas.length - 1) celulas.splice(competencia, 0, '')
  return linhas.filter(celulas => celulas.length === lida.colunas.length).map(celulas => Object.fromEntries(lida.colunas.map((coluna, i) => [coluna.tipo, (/id="lnkSei\d+"[^>]*>(\d+)</.exec(celulas[i]) || [])[1] || ''])))
}

function conferirFolha (arvore, arquivoDaFolha, material) {
  const documentos = lerArvore(pagina(arvore)).documentos
  const linhas = linksDasLinhas(pagina(arquivoDaFolha))
  const notas = linhas.map(linha => {
    const doc = documentos.find(d => sicaf.numeroSei(d.rotulo) === linha.nota)
    return { id: doc.id, numero: sicaf.numeroDoIc(doc.rotulo), sei: linha.nota, material, doc }
  })
  const { porNota } = documentosDaNota.relatoriosDasNotas(documentos, notas, {})
  const antes = documentos.slice(0, documentos.findIndex(d => sicaf.numeroSei(d.rotulo) === arquivoDaFolha.replace('.html', '')))
  return notas.map((nota, i) => {
    const nome = sicaf.lerRotuloDaNota(nota.doc.rotulo).fornecedor
    const jaTem = sicaf.jaTemNoTrecho(antes, { nome, doc: nota.doc, tipo: 'nota' }, { soComPdf: true })
    const ref = doc => doc ? sicaf.numeroSei(doc.rotulo) : ''
    const suap = porNota[nota.id].coluna
    const coluna = regras.comprovanteDaNota({ material, suap: suap ? { id: suap.id, numero: ref(suap) } : null })
    return { esperado: linhas[i], achado: { suap: coluna.ref ? coluna.ref.numero : '', sicaf: ref(jaTem.sicaf), consulta: ref(jaTem.simples || jaTem.tcu) } }
  })
}

test('Folha 41 (real): comprovante do SUAP, Sicaf e Consulta de cada nota', { skip: pular }, () => {
  const linhas = conferirFolha('SEI - 23236.023830_2025-11-arvore_files/controlador_KkIm.html', '3080355.html', true)
  assert.equal(linhas.length, 3)
  for (const { esperado, achado } of linhas) assert.deepEqual(achado, { suap: esperado.suap, sicaf: esperado.sicaf, consulta: esperado.consulta })
})

test('Folha 141 (real): uma nota só, com a data em "executado"; a Consulta certa é a 3206588', { skip: pular }, () => {
  const lida = folha.lerFolha(pagina('3206590.html'))
  assert.deepEqual(lida.linhas.map(l => [l.nota, l.executado]), [['397', '11/05/2026']])
  const [{ esperado, achado }] = conferirFolha('SEI - Árvore equipamentos permanentes.html', '3206590.html', true)
  assert.deepEqual(achado, { suap: esperado.suap, sicaf: esperado.sicaf, consulta: '3206588' })
})

test('sem o número no nome: cada relatório vai para a nota do número e CNPJ escritos nele; quem falta fica sem', () => {
  let proximo = 0
  const doc = rotulo => ({ id: String(++proximo), rotulo: `${rotulo} (${1000000 + proximo})`, temArquivo: true, feitoNoSei: false })
  const notas = ['10', '11', '12'].map(numero => doc(`Nota fiscal nº ${numero} EMPRESA`))
  const relatorios = [doc('Relatório de Entrada SUAP'), doc('Relatório Entrada de material')]
  const documentos = [...notas, ...relatorios]
  const paraRegra = notas.map(d => ({ id: d.id, numero: sicaf.numeroDoIc(d.rotulo), cnpj: '31302907000139', material: true }))
  const lidos = { [relatorios[0].id]: { numero: '11', cnpj: '31302907000139', paginas: 'detalhamento' }, [relatorios[1].id]: { numero: '10', cnpj: '31302907000139', paginas: 'detalhamento' } }
  const { porNota } = documentosDaNota.relatoriosDasNotas(documentos, paraRegra, lidos)
  assert.deepEqual(paraRegra.map(n => porNota[n.id].coluna && porNota[n.id].coluna.id), [relatorios[1].id, relatorios[0].id, null])
})

// ---------- F10 a F12 e S10: competência e datas de envio ----------
const material = extra => ({ numero: '51', material: true, suap: laudo, entrada: '20/02/2026', emissao: '28/01/2026', assinatura: '19/02/2026', ...extra })
const servico = extra => ({ numero: '7', material: false, emissao: '10/02/2026', ...extra })
const dia = (dd, mm = 2, aaaa = 2026) => new Date(aaaa, mm - 1, dd, 12)
const data = (nota, hoje, opcoes) => { const aviso = regras.avisoDeEnvio(nota, hoje, opcoes); return aviso && [aviso.nivel, aviso.texto, aviso.desmarca] }

test('F10: material com relatório = mês da entrada; consumo imediato = mês da assinatura; serviço = a regra de antes', () => {
  assert.deepEqual(regras.competenciaDoMaterial(material()), { mes: 2, ano: 2026 })
  assert.deepEqual(regras.competenciaDoMaterial(material({ consumoImediato: true })), { mes: 2, ano: 2026 }, 'S8: segue o relatório')
  assert.deepEqual(regras.competenciaDoMaterial(material({ suap: null, consumoImediato: true, assinatura: '02/03/2026' })), { mes: 3, ano: 2026 })
  assert.equal(regras.competenciaDoMaterial(material({ suap: null })), null)
  assert.equal(regras.competenciaDoMaterial(material({ entrada: '' })), null, 'relatório que não deu para ler')
  assert.equal(regras.competenciaDoMaterial(material({ suap: null, consumoImediato: true, assinatura: '' })), null)
  assert.equal(regras.competenciaDoMaterial(material({ suap: null, consumoImediato: true, permanente: true })), null, 'permanente sem relatório')
  assert.equal(regras.competenciaDoMaterial(servico()), undefined)
})

test('F11 serviço: amarelo do dia 21 ao 25 do mês de emissão; vermelho depois ou em outro mês', () => {
  assert.equal(data(servico(), dia(20)), null)
  assert.deepEqual(data(servico(), dia(21)), ['amarelo', 'Nota 7: envie até o dia 25.', false])
  assert.deepEqual(data(servico(), dia(25)), ['amarelo', 'Nota 7: envie até o dia 25.', false])
  const passou = ['vermelho', 'Nota 7: passou do dia 25 do mês de emissão.', true]
  assert.deepEqual(data(servico(), dia(26)), passou)
  assert.deepEqual(data(servico(), dia(1, 3)), passou)
  assert.deepEqual(data(servico({ emissao: '31/12/2026' }), dia(2, 1, 2027)), passou)
  assert.equal(data(servico({ emissao: '' }), dia(26)), null)
  assert.equal(data(servico({ emissao: '01/03/2026' }), dia(28)), null, 'emissão depois de hoje: nada')
  assert.ok(data(servico(), dia(26), { datasConsumo: false }), 'serviço não depende das opções')
})

test('F11 material: amarelo depois do dia 25 do mês da entrada; vermelho quando o mês vira; S10 na virada do ano', () => {
  assert.equal(data(material(), dia(25)), null)
  assert.deepEqual(data(material(), dia(26)), ['amarelo', 'Nota 51: entrou no SUAP em 02/2026. Envie ainda neste mês.', false])
  assert.deepEqual(data(material(), dia(1, 3)), ['vermelho', 'Nota 51: entrou no SUAP em 02/2026, e o mês já virou.', true])
  assert.deepEqual(data(material({ entrada: '20/12/2026' }), dia(2, 1, 2027)), ['vermelho', 'Nota 51: entrou no SUAP em 12/2026, e o ano já virou.', true])
  assert.equal(data(material({ suap: null, consumoImediato: true }), dia(1, 6)), null, 'sem relatório: nada')
  assert.equal(data(material({ entrada: '' }), dia(1, 6)), null)
})

test('F12: opções de consumo em estoque (ligada) e de permanente (desligada)', () => {
  assert.equal(data(material(), dia(1, 3), { datasConsumo: false }), null)
  assert.equal(data(material({ permanente: true }), dia(1, 3)), null)
  assert.equal(data(material({ permanente: true, entrada: '20/12/2025' }), dia(2)), null, 'S10: permanente sem a opção')
  assert.equal(data(material({ permanente: true }), dia(1, 3), { datasPermanente: true })[0], 'vermelho')
})

test('F10 na Folha: material leva o mês da entrada; sem data fica vazio com aviso; serviço fora da Folha usa o mês antes da emissão', () => {
  const linha = textos => `<tr>${textos.map(texto => `<td><p>${texto}</p></td>`).join('')}</tr>`
  const modelo = `<table><tbody>${linha(['Empresa', 'Número da Fatura', 'Competência da Fatura', 'Ateste'])}${linha(['EMPRESA A', '1', 'Outubro/2026', '1'])}</tbody></table>`
  const montar = nota => { const montada = folha.montarFolha(modelo, { notas: [{ empresa: 'EMPRESA A', ...nota }] }); return [folha.lerFolha(montada.html).linhas[0].competencia, montada.avisos] }
  assert.deepEqual(montar(material()), ['Fevereiro/2026', []])
  assert.deepEqual(montar(material({ suap: null })), ['', ['Nota 51: preencha a competência.']])
  assert.equal(montar(servico())[0], 'Novembro/2026', 'mês seguinte ao da última Folha')
  assert.equal(montar(servico({ ficouFora: 'Folha 41' }))[0], 'Janeiro/2026')
})
