const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ne = require('../comum/nota-empenho.js')
const { lerPdf, pastaDasNotas } = require('./ler-pdf-como-no-navegador.js')

// Texto como o pdf.js entrega a "Impressão Completa" do SIAFI (versão 002, material 339030).
function pdfNe (extra = {}) {
  const d = { numero: '103', valor: '24.868,02', cnpj: '34.386.298/0001-31', nome: 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTD', natureza: '339030', versao: '002', hora: '25/05/2026 14:12:26', total: '24.868,02', ...extra }
  return [
    'Nota de Empenho', 'Impressão Completa', 'Ano   Tipo   Número', `2026   NE   ${d.numero} `,
    `1   231558   1000000000   ${d.natureza}   150812   L20RLP0130N `,
    'Data de Emissão   Tipo   Processo   Taxa de Câmbio   Valor', `22/05/2026   Ordinário   23236.017252/2025-76 0,0000   ${d.valor}`,
    `${d.cnpj}   ${d.nome}`, 'ATENDER AQUISICAO CONFORME 2026NE000999 NO PROCESSO 23236.017252/2025-76',
    'CNPJ', '10.742.006/0003-50 ', 'AE 310 SUL AVENIDA NS 10',
    `1   de   4 ${d.versao} `, 'Versão   Data/Hora ', `${d.hora} `, 'Operação ', 'Alteração ',
    'Lista de Itens', `${d.natureza} - MATERIAL DE CONSUMO   ${d.total} `, 'Total da Lista'
  ].join('\n')
}
// Texto da nota fiscal (só o que a conferência usa).
const notaFiscal = (cnpj, nome, total, empenho = '') => `NFS-e ${nome} CNPJ ${cnpj} Tomador 10.742.006/0003-50 INSTITUTO FEDERAL ${empenho} Descrição dos serviços prestados no mês de outubro para o campus Valor Total da Nota ${total} Outras informações`

test('nota de empenho: lê número, CNPJ, empresa, valor, natureza, versão e data', () => {
  const e = ne.lerNotaEmpenho(pdfNe())
  assert.equal(e.numero, '2026NE103') // a descrição cita outro empenho (2026NE999): vale o cabeçalho
  assert.equal(e.cnpj, '34386298000131') // o CNPJ do IFTO não vale
  assert.equal(e.empresa, 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTD')
  assert.equal(e.valor, '24.868,02')
  assert.equal(e.valorCentavos, 2486802)
  assert.equal(e.natureza, '339030')
  assert.equal(e.tipo, 'material')
  assert.equal(e.versao, '002')
  assert.equal(e.dataHora, '25/05/2026 14:12:26')
  assert.equal(e.processo, '23236.017252/2025-76')
  assert.equal(e.valorConfere, true)
})

test('nota de empenho: o que não é nota de empenho dá null', () => {
  assert.equal(ne.lerNotaEmpenho('NFS-e 2026 NE 5 Nota fiscal de serviços'), null)
  assert.equal(ne.lerNotaEmpenho('Nota de Empenho sem o número'), null)
  assert.equal(ne.lerNotaEmpenho(''), null)
})

test('nota de empenho (D8): 339030 e 449052 são material; o resto é serviço', () => {
  assert.equal(ne.lerNotaEmpenho(pdfNe({ natureza: '449052' })).tipo, 'material')
  assert.equal(ne.lerNotaEmpenho(pdfNe({ natureza: '339039' })).tipo, 'servico')
  assert.equal(ne.lerNotaEmpenho(pdfNe({ natureza: '339040' })).tipo, 'servico')
})

test('nota de empenho (D5): valor do cabeçalho diferente do total da lista é avisado', () => {
  assert.equal(ne.lerNotaEmpenho(pdfNe({ total: '20.000,00' })).valorConfere, false)
})

test('nota de empenho (D5): de várias versões vale a mais recente', () => {
  const v1 = ne.lerNotaEmpenho(pdfNe({ versao: '001', valor: '1.000,00', total: '1.000,00', hora: '22/05/2026 10:00:00' }))
  const v2 = ne.lerNotaEmpenho(pdfNe({ versao: '002', valor: '1.500,00', total: '1.500,00', hora: '25/05/2026 14:12:26' }))
  assert.equal(ne.maisRecente([v1, v2]).valor, '1.500,00')
  assert.equal(ne.maisRecente([v2, v1]).valor, '1.500,00')
  // mesma versão: vale a data e a hora
  const tarde = ne.lerNotaEmpenho(pdfNe({ versao: '002', hora: '25/05/2026 16:00:00' }))
  assert.equal(ne.maisRecente([v2, tarde]).dataHora, '25/05/2026 16:00:00')
  assert.equal(ne.maisRecente([null, v1]), v1)
  assert.equal(ne.maisRecente([]), null)
})

const empenho = ne.lerNotaEmpenho(pdfNe())
const CNPJ = '34.386.298/0001-31'
const NOME = 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTDA'

test('conferir (D6): tudo igual não avisa e o CNPJ fica conferido', () => {
  const r = ne.conferirComEmpenho(empenho, { texto: notaFiscal(CNPJ, NOME, '10.000,00', '2026NE103'), ateste: { empresa: NOME, cnpj: '34386298000131', notas: ['5'], valores: ['10.000,00'], empenhos: ['2026NE103'] } })
  assert.deepEqual(r.avisos, [])
  assert.equal(r.cnpjConferido, true)
})

test('conferir (D6): CNPJ diferente na nota e no ateste é vermelho com duas confirmações', () => {
  const r = ne.conferirComEmpenho(empenho, { texto: notaFiscal('14.159.957/0006-02', 'OUTRA EMPRESA LTDA', '10,00'), ateste: { empresa: NOME, cnpj: '14159957000602', notas: [], valores: [], empenhos: [] } })
  assert.deepEqual(r.avisos.map(a => [a.nivel, a.duplo]), [['vermelho', true], ['vermelho', true]])
  assert.match(r.avisos[0].texto, /nota 14\.159\.957\/0006-02, empenho 34\.386\.298\/0001-31/)
  assert.match(r.avisos[1].texto, /ateste 14\.159\.957\/0006-02/)
  assert.equal(r.cnpjConferido, false)
})

test('conferir (D6): nome cortado no PDF ("LTD") e com erro de digitação no ateste', () => {
  const certa = ne.conferirComEmpenho(empenho, { texto: notaFiscal(CNPJ, NOME, '10,00'), ateste: { empresa: 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTDA', cnpj: '34386298000131', notas: [], valores: [], empenhos: [] } })
  assert.deepEqual(certa.avisos, [])
  const outro = ne.lerNotaEmpenho(pdfNe({ cnpj: '14.159.957/0006-02', nome: 'ASSOCIACAO DOS PRODUTORES RURAIS' }))
  // caso real 23236.021489/2026-32: "ASSOCIAO" no ateste, copiado da nota
  const typo = ne.conferirComEmpenho(outro, { texto: notaFiscal('14.159.957/0006-02', 'ASSOCIAO DOS PRODUTORES RURAIS', '10,00'), ateste: { empresa: 'ASSOCIAO DOS PRODUTORES RURAIS', cnpj: '14159957000602', notas: [], valores: [], empenhos: [] } })
  assert.deepEqual(typo.avisos, []) // a letra esquecida na nota e no ateste passa
  const ateste = ne.conferirComEmpenho(outro, { texto: '', ateste: { empresa: 'ASSOCIAO DOS PRODUTORES RURAIS', cnpj: '14159957000602', notas: [], valores: [], empenhos: [] } })
  assert.deepEqual(ateste.avisos, [])
})

test('conferir (D6): empresa de outro nome com o mesmo CNPJ é amarelo', () => {
  const r = ne.conferirComEmpenho(empenho, { texto: notaFiscal(CNPJ, 'PADARIA DO ZE LTDA', '10,00'), ateste: { empresa: 'PADARIA DO ZE', cnpj: '34386298000131', notas: [], valores: [], empenhos: [] } })
  assert.deepEqual(r.avisos.map(a => [a.nivel, a.texto]), [['amarelo', 'Empresa diferente da nota de empenho.'], ['amarelo', 'Empresa do ateste diferente da nota de empenho.']])
})

test('conferir (D6): empenhos trocados entre ateste e nota de empenho (ateste 3388446)', () => {
  const r = ne.conferirComEmpenho(empenho, { texto: notaFiscal(CNPJ, NOME, '10,00', '2026NE171'), ateste: { empresa: NOME, cnpj: '34386298000131', notas: [], valores: [], empenhos: ['2026NE167'] } })
  assert.deepEqual(r.avisos.map(a => a.texto), ['Empenho diferente: nota 2026NE171, nota de empenho 2026NE103.', 'Empenho diferente: ateste 2026NE167, nota de empenho 2026NE103.'])
  assert.deepEqual(r.avisos.map(a => a.nivel), ['vermelho', 'vermelho'])
})

test('conferir (D7): valor da nota acima do empenho, material = vermelho; serviço = amarelo; abaixo ou igual = nada', () => {
  const pequeno = ne.lerNotaEmpenho(pdfNe({ valor: '4.000,00', total: '4.000,00' }))
  const material = ne.conferirComEmpenho(pequeno, { texto: notaFiscal(CNPJ, NOME, '5.000,00'), numeroNota: '2195' })
  assert.deepEqual(material.avisos, [{ nivel: 'vermelho', texto: 'Nota 2195 (R$ 5.000,00) acima do empenho 2026NE103 (R$ 4.000,00).', desmarca: true }])
  const servico = ne.lerNotaEmpenho(pdfNe({ valor: '4.000,00', total: '4.000,00', natureza: '339039' }))
  const aviso = ne.conferirComEmpenho(servico, { texto: notaFiscal(CNPJ, NOME, '5.000,00') }).avisos
  assert.deepEqual(aviso.map(a => a.nivel), ['amarelo'])
  assert.match(aviso[0].texto, /precisa de reforço/)
  assert.deepEqual(ne.conferirComEmpenho(pequeno, { texto: notaFiscal(CNPJ, NOME, '4.000,00') }).avisos, [])
  assert.deepEqual(ne.conferirComEmpenho(pequeno, { texto: notaFiscal(CNPJ, NOME, '1.250,50') }).avisos, [])
})

test('conferir (D7): valor do ateste sem ponto de milhar ("4391,80") e nota sem texto', () => {
  const pequeno = ne.lerNotaEmpenho(pdfNe({ valor: '4.000,00', total: '4.000,00' }))
  const r = ne.conferirComEmpenho(pequeno, { texto: '', ateste: { empresa: '', cnpj: null, notas: [], valores: ['4391,80'], empenhos: [] } })
  assert.deepEqual(r.avisos.map(a => a.nivel), ['vermelho'])
  assert.match(r.avisos[0].texto, /R\$ 4391,80/)
})

test('conferir: sem empenho não há aviso', () => {
  assert.deepEqual(ne.conferirComEmpenho(null, { texto: 'x' }), { avisos: [], cnpjConferido: false })
})

// v0.60.15: o valor de cada subelemento, como o pdf.js entrega a lista de itens (a página 2 repete o cabeçalho).
const comItens = itens => pdfNe({ valor: '1.000,00', total: '1.000,00' }) + '\n' + itens
const DOIS_SUBS = 'Subelemento 26 - MATERIAL ELETRICO E ELETRONICO \n001   141,96 Item compra: 00002 - CABO,\nBITOLA 4,0 MM \n25/09/2026 Inclusão   2,00000   70,9800   141,96 \nSubelemento 24 - MATERIAL P/ MANUT.DE BENS IMOVEIS/INSTALACOES \n002   300,00 Item compra: 00035 - ELETRODUTO \nSubelemento 24 - MATERIAL P/ MANUT.DE BENS IMOVEIS/INSTALACOES \n002   300,00 Item compra: 00035 - ELETRODUTO \n003   558,04 Item compra: 00037 - CURVA '
test('nota de empenho: valor de cada subelemento; soma diferente do total não serve', () => {
  const e = ne.lerNotaEmpenho(comItens(DOIS_SUBS))
  assert.deepEqual(e.subelementos, [{ codigo: '26', valor: 14196 }, { codigo: '24', valor: 85804 }])
  assert.equal(ne.lerNotaEmpenho(comItens(DOIS_SUBS.replace('558,04', '558,05'))).subelementos, null)
  assert.equal(ne.lerNotaEmpenho(pdfNe()).subelementos, null)
  assert.deepEqual(ne.subelementosDosPdfs({ achados: [{ empenho: e }], escolhido: e }), { '2026NE103': e.subelementos })
  assert.deepEqual(ne.subelementosDosPdfs({ achados: [], escolhido: ne.juntarEmpenhos([e, ne.lerNotaEmpenho(pdfNe({ numero: '104' }))]) }), { '2026NE103': e.subelementos })
  assert.deepEqual(ne.subelementosDosPdfs(null), {})
})

// Os PDFs de verdade (ferramentas-de-teste não vai para o git: sem eles, o teste é pulado).
const PASTA_SEI = path.join(pastaDasNotas() || '', '../paginas-sei')
const REAIS = [
  { pasta: () => pastaDasNotas(), arquivo: 'NE_158336_2026NE000103_v002_34386298000131_20260525175954.pdf', numero: '2026NE103', cnpj: '34386298000131', valor: '24.868,02', hora: '25/05/2026 14:12:26' },
  { pasta: () => PASTA_SEI, arquivo: 'NE_158336_2026NE000196_v002_47363565000105_20261029164339.pdf', numero: '2026NE196', cnpj: '47363565000105', valor: '3.182,65', hora: '29/10/2026 16:08:50' },
  { pasta: () => pastaDasNotas(), arquivo: 'empenho-2026NE195.pdf', numero: '2026NE195', cnpj: '06003551000195', valor: '1.894,53', hora: '29/10/2026 16:08:36' }
]
for (const real of REAIS) {
  test(`nota de empenho: PDF real ${real.numero}`, async t => {
    const pasta = real.pasta()
    if (!pasta || !fs.existsSync(path.join(pasta, real.arquivo))) return t.skip('PDF salvo não está neste computador')
    const e = ne.lerNotaEmpenho((await lerPdf(real.arquivo, pasta)).texto)
    assert.equal(e.numero, real.numero)
    assert.equal(e.cnpj, real.cnpj)
    assert.equal(e.valor, real.valor)
    assert.equal(e.dataHora, real.hora)
    assert.equal(e.versao, '002')
    assert.equal(e.tipo, 'material')
    assert.equal(e.valorConfere, true) // D5: o "Valor" do cabeçalho é o atual (igual ao Total da Lista)
    assert.ok(e.empresa.length > 5)
    assert.equal(e.subelementos.reduce((soma, sub) => soma + sub.valor, 0), e.valorCentavos)
  })
}

// ---------- Etapa 2: achar a nota de empenho na árvore ----------
test('nota de empenho: números a procurar (nota fiscal e ateste, sem repetir, no formato curto)', () => {
  const nota = notaFiscal('05.929.934/0001-26', 'EMPRESA LTDA', '1.000,00', '2026NE000018')
  assert.deepEqual(ne.numerosParaProcurar(nota, { empenhos: ['2026NE18'], empenhoDasNotas: [], notas: [], seis: [] }, {}), ['2026NE18'])
  // D3b: nota e ateste citam empenhos diferentes: os dois são procurados.
  assert.deepEqual(ne.numerosParaProcurar(nota, { empenhos: ['2026NE19'], empenhoDasNotas: [], notas: [], seis: [] }, {}), ['2026NE18', '2026NE19'])
  assert.deepEqual(ne.numerosParaProcurar('', null, {}), [])
})

test('nota de empenho: documentos da árvore pelo número no nome (2026NE18, 2026NE000018, 2026 NE 18) e por número SEI', () => {
  const docs = [
    { id: '1', rotulo: 'Nota de Empenho 2026NE000018 (3400001)' },
    { id: '2', rotulo: 'Empenho 2026 NE 18 reforço (3400002)' },
    { id: '3', rotulo: 'Empenho 2026NE19 (3400003)' },
    { id: '4', rotulo: 'Ateste (3400004)' }
  ]
  assert.deepEqual(ne.documentosDoEmpenho(docs, '2026NE18').map(doc => doc.id), ['1', '2'])
  assert.deepEqual(ne.documentosDoEmpenho(docs, '2026NE000019').map(doc => doc.id), ['3'])
  assert.deepEqual(ne.documentosDoEmpenho(docs, '2026NE77'), [])
  assert.equal(ne.documentoPeloNumeroSei(docs, '3400003').id, '3')
  assert.equal(ne.documentoPeloNumeroSei(docs, '99'), null)
  assert.equal(ne.documentoPeloNumeroSei(docs, '3499999'), null)
})

test('nota de empenho: dois empenhos (D3b): o que confere com o CNPJ e o valor vem primeiro', () => {
  const nota = notaFiscal('34.386.298/0001-31', 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTDA', '24.000,00')
  const certo = ne.lerNotaEmpenho(pdfNe({ numero: '103' }))
  const trocado = ne.lerNotaEmpenho(pdfNe({ numero: '104', cnpj: '05.929.934/0001-26', nome: 'OUTRA EMPRESA LTDA', valor: '500,00', total: '500,00' }))
  const ordem = ne.ordenarPorConferencia([trocado, certo], { texto: nota })
  assert.deepEqual(ordem.map(item => item.empenho.numero), ['2026NE103', '2026NE104'])
  assert.deepEqual(ordem.map(item => [item.cnpjCerto, item.valorCerto, item.pontos]), [[true, true, 3], [false, false, 0]])
  // Empate: fica a ordem em que foram achados (a da nota fiscal vem antes).
  assert.deepEqual(ne.ordenarPorConferencia([trocado, certo], { texto: '' }).map(item => item.empenho.numero), ['2026NE104', '2026NE103'])
})

test('nota de empenho: nome da empresa com erro de digitação no PDF da nota fiscal ainda confere', () => {
  const e = ne.lerNotaEmpenho(pdfNe({ nome: 'ASSOCIACAO BRASILEIRA DE EXEMPLO' }))
  const nota = notaFiscal('34.386.298/0001-31', 'ASSOCIAO BRASILEIRA DE EXEMPLO', '1.000,00')
  assert.deepEqual(ne.conferirComEmpenho(e, { texto: nota }).avisos.filter(aviso => /Empresa/.test(aviso.texto)), [])
})

// ---------- Etapa 3: conferir a nota com o empenho (D2, D7, D10) e os casos reais ----------
const atesteDe = (extra = {}) => ({ empresa: 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTDA', cnpj: '34386298000131', notas: ['955'], seis: [], comAno: [], empenhos: ['2026NE103'], valores: ['24.000,00'], empenhoDasNotas: [], ...extra })

test('conferir com o empenho: tudo igual = sem aviso e CNPJ conferido', () => {
  const e = ne.lerNotaEmpenho(pdfNe())
  const r = ne.conferirNotaComEmpenho(notaFiscal('34.386.298/0001-31', 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTDA', '24.000,00', '2026NE000103'), atesteDe(), e)
  assert.equal(r.cnpjConferido, true)
  assert.equal(r.cnpj, '34386298000131')
  assert.equal(r.escolher, false)
  assert.deepEqual(r.avisos.filter(aviso => /empenho/i.test(aviso.texto)), [])
})

test('conferir com o empenho: nota e ateste com outro CNPJ = vermelho duplo, o do empenho vem escolhido e a pessoa decide', () => {
  const e = ne.lerNotaEmpenho(pdfNe())
  const r = ne.conferirNotaComEmpenho(notaFiscal('05.929.934/0001-26', 'OUTRA EMPRESA LTDA', '24.000,00', '2026NE000103'), atesteDe({ cnpj: '05929934000126' }), e)
  assert.equal(r.cnpj, '34386298000131')
  assert.equal(r.escolher, true)
  assert.deepEqual(r.opcoes, ['34386298000131', '05929934000126'])
  assert.equal(r.avisos.filter(aviso => aviso.duplo && /nota de empenho/.test(aviso.texto)).length, 2)
})

test('conferir com o empenho: valor da nota acima do empenho = vermelho (material) ou amarelo com reforço (serviço), menor passa', () => {
  const material = ne.lerNotaEmpenho(pdfNe())
  const servico = ne.lerNotaEmpenho(pdfNe({ natureza: '339039' }))
  const nota = valor => notaFiscal('34.386.298/0001-31', 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTDA', valor, '2026NE000103')
  const acima = ne.conferirNotaComEmpenho(nota('25.000,00'), atesteDe({ valores: ['25.000,00'] }), material, { numeroNota: '955' })
  assert.ok(acima.avisos.some(aviso => aviso.nivel === 'vermelho' && /Nota 955 \(R\$ 25\.000,00\) acima do empenho 2026NE103 \(R\$ 24\.868,02\)/.test(aviso.texto)))
  const reforco = ne.conferirNotaComEmpenho(nota('25.000,00'), atesteDe({ valores: ['25.000,00'] }), servico, { numeroNota: '955' })
  assert.ok(reforco.avisos.some(aviso => aviso.nivel === 'amarelo' && /precisa de reforço/.test(aviso.texto)))
  assert.deepEqual(ne.conferirNotaComEmpenho(nota('10.000,00'), atesteDe({ valores: ['10.000,00'] }), material).avisos.filter(aviso => /acima/.test(aviso.texto)), [])
})

test('conferir com o empenho: caso real do ateste 3388446, empenhos trocados entre as notas 2195 e 2190', () => {
  // A nota 2195 é do 2026NE167; o ateste trocou: citou o 2026NE171 para ela.
  const e167 = ne.lerNotaEmpenho(pdfNe({ numero: '167', valor: '4.391,80', total: '4.391,80' }))
  const nota = notaFiscal('34.386.298/0001-31', 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTDA', '4.391,80', '2026NE000167')
  const r = ne.conferirNotaComEmpenho(nota, atesteDe({ notas: ['2195'], empenhos: ['2026NE171'], valores: ['4.391,80'] }), e167)
  assert.ok(r.avisos.some(aviso => /Empenho diferente: ateste 2026NE171, nota de empenho 2026NE167/.test(aviso.texto)), JSON.stringify(r.avisos))
  // Com o empenho certo no ateste: nenhum aviso de empenho.
  const certo = ne.conferirNotaComEmpenho(nota, atesteDe({ notas: ['2195'], empenhos: ['2026NE167'], valores: ['4.391,80'] }), e167)
  assert.deepEqual(certo.avisos.filter(aviso => /Empenho/.test(aviso.texto)), [])
})

test('conferir com o empenho: nota em imagem usa o CNPJ do empenho (D10); sem empenho, o do ateste com aviso vermelho', () => {
  const e = ne.lerNotaEmpenho(pdfNe())
  const comEmpenho = ne.conferirNotaComEmpenho('', atesteDe(), e)
  assert.equal(comEmpenho.cnpj, '34386298000131')
  assert.equal(comEmpenho.escolher, false)
  assert.deepEqual(comEmpenho.avisos.map(aviso => [aviso.nivel, aviso.texto]), [['amarelo', 'Nota em imagem: usei o CNPJ da nota de empenho.']])
  const sem = ne.conferirNotaComEmpenho('', atesteDe(), null)
  assert.equal(sem.cnpj, '34386298000131')
  assert.deepEqual(sem.avisos.map(aviso => [aviso.nivel, aviso.texto]), [['vermelho', 'Nota em imagem e sem nota de empenho: CNPJ só do ateste.']])
  // PDF que não abriu continua amarelo, como antes (sem empenho).
  assert.deepEqual(ne.conferirNotaComEmpenho('', atesteDe(), null, { naoLeu: true }).avisos.map(aviso => aviso.nivel), ['amarelo'])
})

test('conferir com o empenho: empresa "ASSOCIAO" copiada da nota no ateste confere com o empenho', () => {
  const e = ne.lerNotaEmpenho(pdfNe({ nome: 'ASSOCIACAO BRASILEIRA DE EXEMPLO' }))
  const r = ne.conferirNotaComEmpenho(notaFiscal('34.386.298/0001-31', 'ASSOCIAO BRASILEIRA DE EXEMPLO', '24.000,00', '2026NE000103'), atesteDe({ empresa: 'ASSOCIAO BRASILEIRA DE EXEMPLO' }), e)
  assert.deepEqual(r.avisos.filter(aviso => /Empresa/.test(aviso.texto) && /empenho/.test(aviso.texto)), [])
})

// ---------- Etapa 4: Folha de Encaminhamento (D9) ----------
test('Folha: o que o PDF do empenho e o ateste dizem diferente (empresa, número); cortado, com erro de digitação ou vazio não conta', () => {
  const e = ne.lerNotaEmpenho(pdfNe({ numero: '103' }))
  assert.deepEqual(ne.diferencasComEmpenho(e, { empresa: 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS LTDA', numero: '2026NE103' }), { empresa: false, numero: false })
  assert.deepEqual(ne.diferencasComEmpenho(e, { empresa: 'OUTRA EMPRESA LTDA', numero: '2026NE104' }), { empresa: true, numero: true })
  assert.deepEqual(ne.diferencasComEmpenho(e, { empresa: 'PLUS SPORT COMERCIO DE ARTIGOS ESPORTIVOS', numero: '2026NE000103' }), { empresa: false, numero: false })
  assert.deepEqual(ne.diferencasComEmpenho(e, { empresa: '', numero: '' }), { empresa: false, numero: false })
  assert.deepEqual(ne.diferencasComEmpenho(null, { empresa: 'X', numero: '2026NE1' }), { empresa: false, numero: false })
})

// v0.55.2: empenho achado só pelo nome dos documentos da árvore (processo 23236.021488/2026-98).
test('empenhosDaArvore: números pelo nome dos documentos "Empenho", sem repetir', () => {
  const ne = require('../comum/nota-empenho.js')
  const docs = [{ rotulo: 'Empenho 2026NE000211 Contrato 45_2026 (3419298)' }, { rotulo: 'Despacho 80 (3413676)' }, { rotulo: 'Empenho Nº 2026NE211 - X (3419300)' }]
  assert.deepEqual(ne.empenhosDaArvore(docs), ['2026NE211'])
  assert.deepEqual(ne.empenhosDaArvore([{ rotulo: 'Despacho 1 (3)' }]), [])
})

test('juntarEmpenhos: soma os valores e junta os números; um só volta ele mesmo', () => {
  const regras = require('../comum/nota-empenho.js')
  const a = { numero: '2026NE185', valorCentavos: 100000, valor: '1.000,00', cnpj: '1' }
  const b = { numero: '2026NE210', valorCentavos: 125367, valor: '1.253,67', cnpj: '1' }
  const c = { numero: '2026NE214', valorCentavos: 263361, valor: '2.633,61', cnpj: '1' }
  assert.equal(regras.juntarEmpenhos([b]), b)
  const dois = regras.juntarEmpenhos([b, c])
  assert.equal(dois.numero, '2026NE210 e 2026NE214')
  assert.equal(dois.valor, '3.887,28')
  const tres = regras.juntarEmpenhos([a, b, c])
  assert.equal(tres.numero, '2026NE185, 2026NE210 e 2026NE214')
  assert.deepEqual(tres.numeros, ['2026NE185', '2026NE210', '2026NE214'])
  assert.equal(regras.diferencasComEmpenho(tres, { numero: '2026NE210' }).numero, false)
})

test('refDoSeiDigitado: número SEI ou o link copiado do SEI', () => {
  assert.deepEqual(ne.refDoSeiDigitado('3426736'), { id: '', numero: '3426736' })
  assert.deepEqual(ne.refDoSeiDigitado(' #{3706982|3426736}# '), { id: '3706982', numero: '3426736' })
})

// v0.55.7: sem número na nota e no ateste, no empate vale o empenho mais novo do processo (o último na árvore).
test('empenhosDaArvore: do mais novo para o mais antigo', () => {
  const docs = [{ rotulo: 'Empenho Nº 2026NE11 (1)' }, { rotulo: 'Empenho Nº 2026NE116 (2)' }, { rotulo: 'Empenho Nº 2026NE116 (3)' }]
  assert.deepEqual(ne.empenhosDaArvore(docs), ['2026NE116', '2026NE11'])
})
