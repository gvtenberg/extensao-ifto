// Regras da Folha de Encaminhamento (comum/folha-encaminhamento.js), com a Folha de exemplo (SEI 3376780).
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const f = require('../comum/folha-encaminhamento.js')

const caminho = path.join(__dirname, '..', 'ferramentas-de-teste', 'paginas-sei', 'Folha-de-encaminhamento.html')
const amostra = fs.existsSync(caminho) ? fs.readFileSync(caminho, 'utf8') : null
const semAmostra = amostra ? false : 'Folha de exemplo não está nesta cópia (ferramentas-de-teste não vai para o git)'

const nota = (extra = {}) => ({
  empresa: 'TELECOMUNICACOES BRASILIA LTDA', emissao: '01/12/2026', numero: '5831', seiNota: { id: '3700001', numero: '3406270' },
  ateste: { id: '3700002', numero: '3406271' }, sicaf: { id: '3700003', numero: '3406272' }, consulta: { id: '3700004', numero: '3406273' },
  empenho: '2026NE000018', ...extra
})

test('D3 numeroNaFolha: número longo vira ano-número; outras formas ficam como estão', () => {
  assert.equal(f.numeroNaFolha('2026000001800'), '2026-1800')
  assert.equal(f.numeroNaFolha('2026000000333'), '2026-333')
  assert.equal(f.numeroNaFolha('2026000001624'), '2026-1624')
  assert.equal(f.numeroNaFolha('1238'), '1.238')
  assert.equal(f.numeroNaFolha('NOTA_1238'), 'NOTA_1238')
  assert.equal(f.numeroNaFolha('2026-1800'), '2026-1800')
  assert.equal(f.numeroNaFolha(''), '')
  assert.equal(f.numeroNaFolha('7947426'), '7.947.426')
  assert.equal(f.numeroNaFolha('12345'), '12.345')
  assert.equal(f.numeroNaFolha('5830'), '5.830')
  assert.equal(f.numeroNaFolha('999'), '999')
  assert.equal(f.numeroNaFolha('2026000000000'), '2026000000000')
})

test('D4 competência: mesma empresa = mês seguinte; outra = mês anterior à emissão', () => {
  assert.equal(f.competenciaNova({ ultima: { empresa: 'TELECOMUNICACOES BRASILIA LTDA', competencia: 'Outubro/2026' }, empresa: { nome: 'Telecomunicacoes Brasilia' }, emissao: '01/12/2026' }), 'Novembro/2026')
  assert.equal(f.competenciaNova({ ultima: { empresa: 'OUTRA LTDA', competencia: 'Outubro/2026' }, empresa: { nome: 'TELECOMUNICACOES BRASILIA LTDA' }, emissao: '03/12/2026' }), 'Novembro/2026')
  assert.equal(f.competenciaNova({ ultima: { empresa: 'A LTDA', competencia: 'Dezembro/2026' }, empresa: { nome: 'A LTDA' }, emissao: '05/01/2027' }), 'Janeiro/2027')
  assert.equal(f.competenciaNova({ empresa: { nome: 'A' }, emissao: '05/01/2027' }), 'Dezembro/2026')
  assert.equal(f.competenciaNova({ empresa: { nome: 'A' }, emissao: '' }), '')
  assert.equal(f.competenciaNova({ ultima: { empresa: 'A', competencia: 'Março/2026' }, empresa: { nome: 'A' }, emissao: '' }), 'Abril/2026')
})

test('mesmaEmpresa: CNPJ manda quando os dois existem; senão o nome', () => {
  assert.equal(f.mesmaEmpresa({ nome: 'X', cnpj: '12.345.678/0001-95' }, { nome: 'Y', cnpj: '12345678000195' }), true)
  assert.equal(f.mesmaEmpresa({ nome: 'X', cnpj: '12.345.678/0001-95' }, { nome: 'X', cnpj: '98.765.432/0001-98' }), false)
  assert.equal(f.mesmaEmpresa({ nome: 'Empresa Ltda' }, { nome: 'EMPRESA' }), true)
  assert.equal(f.mesmaEmpresa({ nome: 'Empresa A' }, { nome: 'Empresa B' }), false)
})

test('D7 cabeçalho, data e link', () => {
  assert.equal(f.cabecalhoDaConsulta('tcu'), 'CONSULTA TCU')
  assert.equal(f.cabecalhoDaConsulta('simples'), 'SIMPLES NACIONAL')
  assert.equal(f.linhaDaData(new Date(2026, 11, 3)), 'Palmas, 03 de dezembro de 2026.')
  assert.match(f.linkSei({ id: '3685487', numero: '3406270' }), /<a class="ancora_sei" id="lnkSei3685487"[^>]*>3406270<\/a>/)
  assert.equal(f.linkSei(null), '')
  assert.equal(f.empenhoCurto('2026NE000018'), '2026NE18')
})

test('lerFolha: colunas, linha, competência e data da Folha de exemplo', { skip: semAmostra }, () => {
  const folha = f.lerFolha(amostra)
  assert.deepEqual(folha.colunas.map(c => c.tipo), ['empresa', 'nota', 'competencia', 'ateste', 'sicaf', 'consulta', 'empenho'])
  assert.equal(folha.linhas.length, 1)
  assert.equal(folha.linhas[0].empresa, 'TELECOMUNICACOES BRASILIA LTDA')
  assert.equal(folha.linhas[0].executado, '01/11/2026')
  assert.equal(folha.linhas[0].nota, '5830')
  assert.equal(folha.linhas[0].competencia, 'Outubro/2026')
  assert.equal(folha.linhas[0].empenho, '2026NE18')
  // v0.59.0: os ids dos documentos ligados na linha.
  assert.match(folha.linhas[0].idNota, /^\d+$/)
  assert.match(folha.linhas[0].idAteste, /^\d+$/)
  assert.match(folha.linhaDaData, /Palmas, 05 de novembro de 2026/)
})

test('lerFolha: sem tabela devolve null', () => {
  assert.equal(f.lerFolha('<p>nada</p>'), null)
})

test('montarFolha: mesma empresa, mesmo empenho: nova linha, mantém o link do empenho, data de hoje', { skip: semAmostra }, () => {
  const { html, avisos } = f.montarFolha(amostra, { notas: [nota()], hoje: new Date(2026, 11, 3), tipoConsulta: 'simples' })
  assert.deepEqual(avisos, [])
  const folha = f.lerFolha(html)
  assert.equal(folha.linhas.length, 1)
  assert.equal(folha.linhas[0].nota, '5.831')
  assert.equal(folha.linhas[0].competencia, 'Novembro/2026')
  assert.equal(folha.linhas[0].executado, '01/12/2026')
  assert.equal(folha.linhas[0].empenho, '2026NE18')
  assert.match(html, /lnkSei3298704/) // link do empenho da Folha antiga
  assert.match(html, /lnkSei3700001"[^>]*>3406270</)
  assert.match(html, /lnkSei3700002"[^>]*>3406271</)
  assert.match(html, /lnkSei3700003"[^>]*>3406272</)
  assert.match(html, /lnkSei3700004"[^>]*>3406273</)
  assert.match(html, /Palmas, 03 de dezembro de 2026\./)
  assert.doesNotMatch(html, /5830/)
  assert.match(html, /GUNTEMBERG PEREIRA OLIVEIRA/) // linha da assinatura continua
})

test('montarFolha D5/D7: duas notas, uma linha cada; consulta TCU muda o cabeçalho', { skip: semAmostra }, () => {
  const { html } = f.montarFolha(amostra, { notas: [nota(), nota({ numero: '2026000001800', emissao: '02/12/2026' })], hoje: new Date(2026, 11, 3), tipoConsulta: 'tcu' })
  const folha = f.lerFolha(html)
  assert.equal(folha.linhas.length, 2)
  assert.equal(folha.linhas[1].nota, '2026-1800')
  assert.equal(folha.colunas[5].titulo, 'CONSULTA TCU')
  assert.doesNotMatch(html, /SIMPLES NACIONAL/)
})

test('montarFolha D9/D8: empenho diferente: documento achado vira link; sem ele, aviso; aviso do Assunto', { skip: semAmostra }, () => {
  const com = f.montarFolha(amostra, { notas: [nota({ empenho: '2026NE30', empenhoSei: { id: '3800000', numero: '3500000' } })], hoje: new Date(2026, 11, 3) })
  assert.match(com.html, /lnkSei3800000"[^>]*>3500000</)
  assert.doesNotMatch(com.html, /lnkSei3298704/)
  assert.equal(com.avisos.length, 1)
  assert.match(com.avisos[0], /Assunto/)
  const sem = f.montarFolha(amostra, { notas: [nota({ empenho: '2026NE30' })], hoje: new Date(2026, 11, 3) })
  assert.equal(sem.avisos.length, 2)
  assert.match(sem.avisos.join(' '), /2026NE30/)
  const nenhum = f.montarFolha(amostra, { notas: [nota({ empenho: '' })], hoje: new Date(2026, 11, 3) })
  assert.match(nenhum.avisos.join(' '), /Não encontrei o empenho/)
})

test('montarFolha: empenho de outro processo: com o link vira link; só o número vai como texto', { skip: semAmostra }, () => {
  const comLink = f.montarFolha(amostra, { notas: [nota({ empenhoDigitado: { id: '3800000', numero: '3500000' } })], hoje: new Date(2026, 11, 3) })
  assert.match(comLink.html, /lnkSei3800000"[^>]*>3500000</)
  const soNumero = f.montarFolha(amostra, { notas: [nota({ empenho: '', empenhoDigitado: { id: '', numero: '3500000' } })], hoje: new Date(2026, 11, 3) })
  assert.match(soNumero.html, />3500000<\/p>/)
  assert.doesNotMatch(soNumero.avisos.join(' '), /empenho/i)
})

test('montarFolha: outra empresa usa o mês anterior à emissão; coluna Comprovante SUAP fica vazia, sem aviso na montagem (v0.65.0)', { skip: semAmostra }, () => {
  const comSuap = amostra.replace('<strong>N° Empenho</strong></p></td>', '<strong>N° Empenho</strong></p></td><td><p><strong>Comprovante SUAP</strong></p></td>')
    .replace(/(<strong>2026NE18<\/strong>[\s\S]*?<\/td>)/, '$1<td><p>x</p></td>')
  const outra = nota({ empresa: 'OUTRA EMPRESA LTDA', emissao: '10/12/2026', empenho: '2026NE18' })
  const { html, avisos } = f.montarFolha(comSuap, { notas: [outra, outra], hoje: new Date(2026, 11, 10) })
  assert.equal(f.lerFolha(html).linhas[0].competencia, 'Novembro/2026')
  assert.equal(avisos.filter(aviso => /Comprovante SUAP/.test(aviso)).length, 0, 'a falta do comprovante é avisada na janela, por nota')
})

test('montarFolha: consumo imediato em "Comprovante SUAP"; sem aviso na montagem; Assunto que não cita contrato nem empenho não avisa', () => {
  const linha = textos => `<tr>${textos.map(texto => `<td><p>${texto}</p></td>`).join('')}</tr>`
  const folha = assunto => `<p>Assunto: ${assunto}</p><table><tbody>${linha(['Empresa', 'Número da Fatura', 'Competência da Fatura', 'Ateste', 'Comprovante SUAP', 'SICAF', 'N° do Empenho'])}${linha(['X', '1', 'Outubro/2026', '1', '', '2', '2026NE1'])}</tbody></table>`
  const montar = (assunto, ...consumo) => f.montarFolha(folha(assunto), { notas: consumo.map((consumoImediato, i) => nota({ numero: String(9750 + i), empenhoSei: { id: '1', numero: '3333075' }, consumoImediato })) })
  const { html, avisos } = montar('aquisição de materiais', true, true)
  assert.equal(html.split('<span style="background-color:rgb(255,255,0);"><strong>Consumo Imediato</strong></span>').length, 3)
  assert.deepEqual(avisos, [])
  const misto = montar('serviços do contrato 3/2025', true, false).avisos
  assert.doesNotMatch(misto.join(' '), /Comprovante SUAP/)
  assert.match(misto.join(' '), /Assunto/)
  // No editor o Assunto fica em outra seção.
  const noEditor = f.montarFolha(folha(''), { notas: [nota()], htmlDoAssunto: '<p>Assunto: nos termos do Contrato 46/2026</p>' })
  assert.match(noEditor.avisos.join(' '), /Assunto/)
})

test('montarFolha: erros claros', () => {
  assert.match(f.montarFolha('<p>sem tabela</p>', { notas: [nota()] }).erro, /tabela/)
  assert.match(f.montarFolha('<table><tr><td>Empresa</td><td>Ateste</td></tr></table>', { notas: [] }).erro, /Nenhuma nota/)
})

test('montarFolha D6/D10: Folha de outro processo avisa para trocar o Assunto', { skip: semAmostra }, () => {
  const { avisos } = f.montarFolha(amostra, { notas: [nota()], hoje: new Date(2026, 11, 3), processoNovo: true })
  assert.match(avisos.join(' '), /Assunto/)
})

test('numeroParaFolha: chave da NFS-e, nome na árvore ou número lido', () => {
  const chave = '35' + '0'.repeat(21) + '2026000001800' + '0'.repeat(14)
  assert.equal(chave.length, 50)
  assert.equal(f.numeroParaFolha({ chaveNfse: chave, numero: '1800' }), '2026-1800')
  assert.equal(f.numeroParaFolha({ rotulo: 'Nota fiscal nº 2026-1238 Outubro/2026 (3406270)', numero: '1238' }), '2026-1238')
  assert.equal(f.numeroParaFolha({ rotulo: 'Anexo NF nº 2026 1238', numero: '1238' }), '2026-1238')
  assert.equal(f.numeroParaFolha({ rotulo: 'NFS-e 2026000000333 Empresa (3400000)', numero: '333' }), '2026-333')
  assert.equal(f.numeroParaFolha({ rotulo: 'NOTA_1238 IFTO PALMAS (3400000)', numero: '1238' }), '1.238')
  assert.equal(f.numeroParaFolha({ rotulo: 'Fatura nº 28942859 (3400000)', numero: '28942859' }), '28.942.859')
  assert.equal(f.numeroParaFolha({}), '')
})

test('tarefa para o editor: criar, validade e conferência da cópia', { skip: semAmostra }, () => {
  const agora = 1000000
  const tarefa = f.criarTarefa({ idProcesso: '2891560', modelo: { nota: '5830', competencia: 'Outubro/2026' }, notas: [nota()], agora })
  assert.equal(tarefa.dados.hoje, new Date(agora).toISOString())
  assert.equal(f.tarefaValida(tarefa, agora + 60000), true)
  assert.equal(f.tarefaValida(tarefa, agora + f.VALIDADE_TAREFA_MS + 1), false)
  assert.equal(f.tarefaValida(null), false)
  assert.equal(f.criarTarefa({ idProcesso: '1', notas: [] }), null)
  assert.equal(f.editorCombina(tarefa, amostra), true)
  assert.equal(f.editorCombina({ ...tarefa, modelo: { nota: '1', competencia: 'X' } }, amostra), false)
  assert.equal(f.editorCombina({ ...tarefa, modelo: null }, amostra), true)
  assert.equal(f.editorCombina(tarefa, '<p>outro documento</p>'), false)
})

// v0.55.2: coluna "Número da Fatura" é a do número da nota (com o link do número SEI da nota).
test('coluna "Número da Fatura" recebe o número da nota e o link SEI dela', () => {
  const td = t => `<td><p><strong>${t}</strong></p></td>`
  const modelo = `<table><tbody><tr>${['Empresa', 'Número da Fatura', 'Competência da Fatura', 'Ateste'].map(td).join('')}</tr></tbody></table>`
  const r = f.montarFolha(modelo, { notas: [nota({ numero: '7947426', seiNota: { id: '3696227', numero: '3416531' } })], processoNovo: true })
  assert.ok(r.html.includes('<strong>7.947.426</strong>'))
  assert.ok(r.html.includes('id="lnkSei3696227"') && r.html.includes('>3416531</a>'))
  assert.ok(!r.avisos.some(aviso => /não é preenchida/.test(aviso)))
})

test('montarFolha: vários empenhos marcados vão todos na coluna do empenho, cada um com o seu documento', { skip: semAmostra }, () => {
  const varios = [{ numero: '2026NE185', sei: { id: '3800001', numero: '3500001' } }, { numero: '2026NE210', sei: { id: '3800002', numero: '3500002' } }]
  const { html } = f.montarFolha(amostra, { notas: [nota({ empenho: '2026NE185 e 2026NE210', empenhosVarios: varios })], hoje: new Date(2026, 11, 3) })
  assert.match(html, /2026NE185/)
  assert.match(html, /lnkSei3800001"[^>]*>3500001</)
  assert.match(html, /2026NE210/)
  assert.match(html, /lnkSei3800002"[^>]*>3500002</)
})

// v0.58.1: última Folha com várias notas e células mescladas (rowspan): as notas antigas ficavam na Folha nova.
const cel = (textos, abre = '') => `<td${abre}>${[].concat(textos).map(t => `<p><strong>${t}</strong></p>`).join('')}</td>`
const mescla = n => ` class="borda" rowspan="${n}"`
const cabecalhoMesclado = ['Empresa', 'Número da Fatura', 'Competência da Fatura', 'Ateste / Liquidação', 'SICAF', ['SIMPLES&nbsp;', 'NACIONAL'], 'N° do Empenho']
const linkEmpenho = (numero, sei) => `<td><p>${numero}</p><p><a class="ancora_sei" id="lnkSei${sei}">${sei}</a></p></td>`
const folhaMesclada = `<p>Assunto: nota do contrato 03/2025</p><table><tbody><tr>${cabecalhoMesclado.map(t => cel(t)).join('')}</tr>` +
  `<tr>${cel('EMPRESA UM LTDA', mescla(2))}${cel('2094')}${cel('Outubro/2026')}${cel('1', mescla(2))}${cel('2', mescla(2))}${cel('3', mescla(2))}${linkEmpenho('2026NE20', '111')}</tr>` +
  `<tr>${cel('2126')}${cel('Novembro/2026')}${linkEmpenho('2026NE120', '222')}</tr>` +
  `<tr>${cel('EMPRESA DOIS LTDA', mescla(1))}${cel('63')}${cel('Agosto/2026')}${cel('4')}${cel('5')}${cel('6')}${linkEmpenho('2026NE30', '333')}</tr>` +
  '<tr><td colspan="7"><p>ASSINATURA</p></td></tr></tbody></table><p>Palmas, 05 de novembro de 2026.</p>'
const daEmpresaUm = (extra = {}) => nota({ empresa: 'EMPRESA UM LTDA', numero: '2150', emissao: '16/12/2026', empenho: '2026NE120', ...extra })

test('lerFolha: células mescladas valem para todas as notas que cobrem', () => {
  const { linhas } = f.lerFolha(folhaMesclada)
  assert.deepEqual(linhas.map(l => [l.empresa, l.nota, l.competencia, l.empenho]), [
    ['EMPRESA UM LTDA', '2094', 'Outubro/2026', '2026NE20'],
    ['EMPRESA UM LTDA', '2126', 'Novembro/2026', '2026NE120'],
    ['EMPRESA DOIS LTDA', '63', 'Agosto/2026', '2026NE30']
  ])
})

test('montarFolha: da Folha com células mescladas ficam só as notas novas e a assinatura, sem mescla', () => {
  const { html, avisos } = f.montarFolha(folhaMesclada, { notas: [daEmpresaUm(), daEmpresaUm({ numero: '2151' })], hoje: new Date(2026, 11, 23) })
  assert.deepEqual(f.lerFolha(html).linhas.map(l => l.nota), ['2.150', '2.151'])
  assert.equal((html.match(/<tr/g) || []).length, 4) // cabeçalho, 2 notas e assinatura
  assert.doesNotMatch(html, /2094|2126|EMPRESA DOIS|rowspan/)
  assert.match(html, /<td colspan="7"><p>ASSINATURA/)
  assert.match(html, /<td class="borda">/) // o resto da célula do modelo continua
  assert.deepEqual(avisos, [])
})

test('montarFolha: competência e link do empenho vêm da última nota da mesma empresa e do mesmo empenho', () => {
  const linha = (extra) => { const r = f.montarFolha(folhaMesclada, { notas: [daEmpresaUm(extra)], hoje: new Date(2026, 11, 23) }); return { ...r, ...f.lerFolha(r.html).linhas[0] } }
  const ultima = linha()
  assert.equal(ultima.competencia, 'Dezembro/2026')
  assert.match(ultima.html, /lnkSei222"/)
  const primeiro = linha({ empenho: '2026NE20' })
  assert.match(primeiro.html, /lnkSei111"/)
  assert.deepEqual(primeiro.avisos, [])
  assert.match(linha({ empenho: '2026NE99' }).avisos.join(' '), /2026NE99.*diferente/)
})

test('montarFolha: título da consulta em dois parágrafos não repete palavra', () => {
  const titulo = tipoConsulta => f.lerFolha(f.montarFolha(folhaMesclada, { notas: [daEmpresaUm()], tipoConsulta }).html).colunas[5].titulo
  assert.equal(titulo('simples'), 'SIMPLES NACIONAL')
  assert.equal(titulo('tcu'), 'CONSULTA TCU')
})
