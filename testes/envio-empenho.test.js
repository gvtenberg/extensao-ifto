// v0.62.0 (spec enviar-empenhos-fornecedores): regras de "Enviar empenhos". A primeira parte usa o processo real
// 23236.025580/2026-27 (ferramentas-de-teste/, fora do git); a segunda, textos inventados.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ajudas = require('../comum/ajudas.js')
const regras = require('../comum/envio-empenho.js')
const certidoes = require('../comum/sicaf-certidoes.js')
const notaEmpenho = require('../comum/nota-empenho.js')
const sicaf = require('../comum/sicaf.js')

const PASTA = path.join(__dirname, '../ferramentas-de-teste/paginas-sei/SEI_23236.025580_2026_27')
const semPasta = !fs.existsSync(PASTA) && 'sem ferramentas-de-teste/'
const arquivos = () => fs.readdirSync(PASTA)
const paginaEmLinhas = nome => {
  const bytes = fs.readFileSync(path.join(PASTA, nome))
  const utf8 = bytes.toString('utf8')
  return ajudas.textoDoHtml(utf8.includes('�') ? bytes.toString('latin1') : utf8, { linhas: true })
}
const pdf = async nome => (await require('./ler-pdf-como-no-navegador.js').lerPdf(nome, PASTA)).texto

let lido = null
async function processoReal () {
  if (lido) return lido
  const empenhos = []
  for (const nome of arquivos().filter(n => /_Empenho\.pdf$/.test(n))) {
    const texto = await pdf(nome)
    empenhos.push({ ...notaEmpenho.lerNotaEmpenho(texto), ...regras.lerItensDoEmpenho(texto) })
  }
  const atas = []
  for (const [ordem, nome] of arquivos().filter(n => /Ata_Registro/.test(n)).entries()) atas.push({ ...regras.lerAtaDeRegistro(await pdf(nome)), ordem })
  const edital = regras.pregaoDoTexto(await pdf(arquivos().find(n => /Edital/.test(n))))
  const prazo = regras.lerPrazo(await pdf(arquivos().find(n => /Termo_de_Referencia/.test(n))))
  const pedido = regras.lerPedido(paginaEmLinhas(arquivos().find(n => n.startsWith('[19]'))))
  lido = { empenhos, atas, edital, prazo, pedido }
  return lido
}
const doNumero = (empenhos, numero) => empenhos.find(e => e.numero === numero)

test('processo real: itens, preços, Pedido, atas e pregão dos cinco empenhos', { skip: semPasta }, async () => {
  const { empenhos } = await processoReal()
  assert.equal(empenhos.length, 5)
  assert.deepEqual(doNumero(empenhos, '2026NE231').itens, [{ item: '24', preco: '775,0000' }])
  assert.deepEqual(doNumero(empenhos, '2026NE233').itens.map(i => i.item), ['1', '2', '7', '9', '11'])
  assert.equal(doNumero(empenhos, '2026NE233').itens[4].preco, '1.250,0000')
  // O 2026NE234 é do primeiro Pedido do processo (3433421), que usa só a ata 12.
  for (const empenho of empenhos) {
    const primeiro = empenho.numero === '2026NE234'
    assert.equal(empenho.pedidoSei, primeiro ? '3433421' : '3437035', empenho.numero)
    assert.deepEqual(empenho.atas, primeiro ? ['12/2026'] : ['12/2026', '13/2026', '14/2026', '18/2026', '19/2026'])
    assert.equal(empenho.pregao, '124/2026')
  }
})

test('processo real: itens das atas (com grupos), pregão, datas de todas as assinaturas e prazo', { skip: semPasta }, async () => {
  const { atas, edital, prazo } = await processoReal()
  assert.equal(edital, '124/2026')
  const da = numero => atas.find(a => a.numero === numero + '/2026')
  assert.equal(atas.length, 12)
  assert.deepEqual(da(12).itens, ['21', '22', '25'])
  assert.deepEqual(da(18).itens, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'])
  for (const ata of atas) {
    assert.equal(ata.pregao, '124/2026', ata.numero)
    // Algumas atas (17 e 20, conferidas no PDF) só têm a assinatura da diretora.
    assert.ok(ata.datas.length >= 1 && ata.datas.every(data => /\/12\/2026$/.test(data)), 'assinaturas da ata ' + ata.numero)
    assert.ok(ata.cnpj, ata.numero)
    assert.ok(ata.itens.length, ata.numero)
  }
  assert.equal(prazo.texto, '30 (trinta) dias, contados do recebimento deste e-mail, em remessa única, conforme o item 5.1 do Termo de Referência')
  assert.equal(prazo.aviso, '')
})

test('processo real: quatro empresas, atas por item, área do Pedido e preço que não está na ata', { skip: semPasta }, async () => {
  const { empenhos, atas, edital, pedido } = await processoReal()
  assert.equal(pedido.area, 'Gerência de Infraestrutura e Serviços')
  const empresas = regras.empresasDosEmpenhos(empenhos, { atas, pregao: edital })
  assert.equal(empresas.length, 4)
  const marcadas = empresa => regras.atasDaEmpresa(empresa, atas, empresa.empenhos.filter(e => e.marcado), { pregao: edital }).filter(l => l.marcado).map(l => l.ata.numero)
  const porNumero = numero => empresas.find(empresa => empresa.empenhos.some(e => e.numero === numero))
  assert.equal(porNumero('2026NE234'), porNumero('2026NE235'))
  assert.deepEqual(marcadas(porNumero('2026NE235')), ['12/2026', '19/2026'])
  assert.deepEqual(marcadas(porNumero('2026NE231')), ['13/2026'])
  assert.deepEqual(marcadas(porNumero('2026NE232')), ['14/2026'])
  assert.deepEqual(marcadas(porNumero('2026NE233')), ['18/2026'])
  for (const empresa of empresas) assert.ok(empresa.empenhos.every(e => e.marcado), empresa.nome)
  const errados = empenhos.flatMap(e => e.itens.filter(({ item, preco }) => !atas.some(a => regras.mesmaRaizDeCnpj(a.cnpj, e.cnpj) && a.itens.includes(item) && regras.temValor(a.texto, preco))).map(i => `${e.numero} ${i.item}`))
  assert.deepEqual(errados, ['2026NE232 26'])
  assert.equal(pedido.itens.find(i => i.item === '26').preco, '1.461,61')
  assert.equal(pedido.itens.find(i => i.item === '13').ata, '19/2026')
  assert.equal(pedido.itens.find(i => i.item === '13').ataSei, '3433285')
  const avisos = empresas.flatMap(empresa => regras.conferirPrecos(empresa, empresa.empenhos, regras.atasDaEmpresa(empresa, atas, empresa.empenhos, { pregao: edital }), [pedido]))
  assert.equal(avisos.length, 1)
  assert.match(avisos[0].texto, /^2026NE232, item 26: R\$ 1\.469,69 .* ata 14\/2026\. No Pedido de Aquisição: R\$ 1\.461,61\.$/)
})

// ---------- Textos inventados ----------
const A = '11222333000181'
const FILIAL = '11222333000262'
const empenho = (numero, itens, extra = {}) => ({ numero, cnpj: A, empresa: 'EMPRESA A', tipo: 'material', emissao: '10/01/2027', pregao: '1/2026', itens: itens.map(item => ({ item, preco: '10,0000' })), ...extra })
const ata = (numero, itens, extra = {}) => ({ numero, cnpj: A, itens, pregao: '1/2026', datas: ['17/12/2026'], texto: 'R$ 10,00', ordem: 1, ...extra })
const marcadas = (empresa, atas) => regras.atasDaEmpresa(empresa, atas, empresa.empenhos.filter(e => e.marcado), { pregao: '1/2026' })
const resumo = linhas => linhas.map(l => [l.ata.numero, l.marcado, l.motivo || l.aviso])
const bloco = (empenhos, atas) => regras.empresasDosEmpenhos(empenhos, { atas, pregao: '1/2026' })[0]

test('empresa com duas atas; a ata sem itens dos empenhos vem desmarcada', () => {
  const atas = [ata('1/2026', ['1']), ata('2/2026', ['2']), ata('3/2026', ['9'])]
  assert.deepEqual(resumo(marcadas(bloco([empenho('2026NE1', ['1', '2'])], atas), atas)), [['1/2026', true, ''], ['2/2026', true, ''], ['3/2026', false, 'sem itens destes empenhos']])
})

test('ata de outra filial é marcada com aviso; itens não lidos marcam todas as atas da empresa', () => {
  const filial = [ata('1/2026', ['1'], { cnpj: FILIAL })]
  assert.deepEqual(resumo(marcadas(bloco([empenho('2026NE1', ['1'])], filial), filial)), [['1/2026', true, 'Ata 1/2026 com outro CNPJ da empresa.']])
  const semItens = [ata('1/2026', []), ata('2/2026', ['9'])]
  const linhas = marcadas(bloco([empenho('2026NE1', [])], semItens), semItens)
  assert.deepEqual(linhas.map(l => l.marcado), [true, true])
  assert.match(linhas[0].aviso, /Não consegui ler os itens/)
})

test('ata prorrogada: a última incluída conta; sem a nova, vencida ou "confira" até 15 dias', () => {
  const tarde = empenho('2027NE1', ['1'], { emissao: '10/01/2028' })
  const antiga = ata('1/2026', ['1'], { ordem: 1 })
  const nova = ata('1/2026', ['1'], { ordem: 5, datas: ['10/12/2027'] })
  assert.deepEqual(resumo(marcadas(bloco([tarde], [antiga, nova]), [antiga, nova])), [['1/2026', false, 'substituída por uma ata mais nova'], ['1/2026', true, '']])
  assert.deepEqual(resumo(marcadas(bloco([tarde], [antiga]), [antiga])), [['1/2026', false, 'vencida']])
  assert.match(marcadas(bloco([tarde], [antiga]), [antiga])[0].aviso, /vencida em 17\/12\/2027\. Inclua no processo a ata prorrogada\./)
  assert.equal(regras.situacaoDaAta(['17/12/2026'], '17/12/2027'), 'valida')
  assert.equal(regras.situacaoDaAta(['17/12/2026'], '01/01/2028'), 'talvez')
  assert.equal(regras.situacaoDaAta(['17/12/2026'], '02/01/2028'), 'vencida')
  assert.equal(regras.precisaProcurarNova(antiga, [tarde]), true)
  assert.equal(regras.precisaProcurarNova(antiga, [empenho('2027NE2', ['1'])]), false)
})

test('data da ata não lida: avisa; só procura outra se o preço não está nela', () => {
  const semData = ata('1/2026', ['1'], { datas: [] })
  assert.match(marcadas(bloco([empenho('2026NE1', ['1'])], [semData]), [semData])[0].aviso, /Não consegui ler a data da ata 1\/2026\./)
  assert.equal(regras.precisaProcurarNova(semData, [empenho('2026NE1', ['1'])]), false)
  assert.equal(regras.precisaProcurarNova({ ...semData, texto: 'R$ 99,00' }, [empenho('2026NE1', ['1'])]), true)
})

test('motivos do empenho: serviço, enviado, outro pregão e sem ata; quem já recebeu vai para o fim', () => {
  const outra = '05929934000126'
  const empresas = regras.empresasDosEmpenhos([
    empenho('2026NE1', ['1'], { enviadoEm: '02/01/2027' }),
    empenho('2026NE2', ['1'], { cnpj: outra, tipo: 'servico' }),
    empenho('2026NE3', ['1'], { cnpj: outra, pregao: '2/2026' }),
    empenho('2026NE4', ['1'], { cnpj: outra })
  ], { atas: [ata('1/2026', ['1'])], pregao: '1/2026' })
  assert.deepEqual(empresas.map(e => e.empenhos.map(n => n.motivo)), [['empenho de serviço', 'de outro pregão', 'sem ata de registro de preços'], ['Enviado em 02/01/2027']])
  assert.equal(regras.pregaoDoProcesso('', [empenho('2026NE5', ['1']), empenho('2026NE6', ['1'], { pregao: '2/2026' }), empenho('2026NE7', ['1'])]), '1/2026')
})

test('empresa sem o que enviar: só "Enviado" com empenho de material já enviado', () => {
  const material = { tipo: 'material' }
  assert.equal(regras.semEnvio({ empenhos: [{ tipo: 'servico' }] }), 'Só empenho de serviço')
  assert.equal(regras.semEnvio({ empenhos: [{ ...material, enviadoEm: '02/01/2027' }, { tipo: 'servico' }] }), 'Enviado')
  assert.equal(regras.semEnvio({ empenhos: [{ ...material, enviadoEm: '02/01/2027' }, material] }), '')
})

test('empenho anulado (valor 0,00 na versão mais nova) fica de fora; valor não lido não é anulado', () => {
  const nota = (numero, versao, valor) => ({ numero, versao, valor, valorCentavos: valor ? ajudas.centavos(valor) : 0, quando: 0 })
  const { empenhos, anulados } = regras.versoesDosEmpenhos([nota('2026NE85', '001', '10,00'), nota('2026NE85', '007', '0,00'), nota('2026NE86', '001', '')], notaEmpenho.maisRecente)
  assert.deepEqual(anulados, ['2026NE85'])
  assert.deepEqual(empenhos.map(e => e.numero), ['2026NE86'])
})

test('dois Pedidos: a área e os preços de cada um', () => {
  const texto = area => `Fornecedor: EMPRESA A, CNPJ nº 11.222.333/0001-81\nAta nº 1/2026 ( 1000000 )\nItem\nValor total\n1\nCadeira\nUnidade\n3\nR$ 10,00\nR$ 30,00\n2\nMesa\n1\nR$ 20,00\nR$ 20,00\nTotal do Fornecedor\nR$ 50,00\nSolicitante: ${area} do Campus Palmas, do IFTO`
  const um = regras.lerPedido(texto('Gerência de Infraestrutura e Serviços'))
  assert.deepEqual(um.itens.map(i => [i.item, i.preco, i.ata, i.cnpj]), [['1', '10,00', '1/2026', A], ['2', '20,00', '1/2026', A]])
  assert.equal(regras.lerPedido(texto('Coordenação de Biblioteca')).area, 'Coordenação de Biblioteca')
  assert.equal(regras.chaveDaArea('Gerência  de Infraestrutura'), 'gerencia de infraestrutura')
})

test('prazo: não achado; contado de outra coisa pede conferência; amostra não conta', () => {
  assert.equal(regras.lerPrazo('1.1. O objeto é este.'), null)
  assert.equal(regras.lerPrazo('4.10. O prazo para entrega das amostras é de 3 (três) dias.'), null)
  const outro = regras.lerPrazo('4.10. O prazo para entrega das amostras é de 3 dias.\n5.1. O prazo de entrega dos bens é de 10 (dez) dias úteis, contados da assinatura do contrato.')
  assert.equal(outro.texto, '10 (dez) dias úteis, contados da assinatura do contrato, conforme o item 5.1 do Termo de Referência')
  assert.equal(outro.aviso, 'Confira o prazo de entrega.')
})

test('preço: valor inteiro, duas casas; mais casas não dá para conferir', () => {
  assert.equal(regras.temValor('R$ 1.469,69', '1.469,6900'), true)
  assert.equal(regras.temValor('R$ 1.469,69', '469,6900'), false)
  assert.equal(regras.temValor('10,005', '10,0050'), false)
  assert.equal(regras.comDuasCasas('10,0050'), '')
})

test('nomes na árvore: ata sem "de", edital, termo, pedido, solicitação e empenho', () => {
  const tipo = (rotulo, extra = {}) => regras.tipoNoEnvio({ rotulo, ...extra })
  assert.equal(tipo('Anexo -  Ata Registro de Preços nº 12/2026 (Pregão) (3433278)'), 'ata')
  assert.equal(tipo('Ata_externa 3074341'), 'ata')
  assert.equal(tipo('Edital de Licitação - Pregão nº 124/2026 (3433275)'), 'edital')
  assert.equal(tipo('Termo de Referência - Pregão (3433276)'), 'termo')
  assert.equal(tipo('Pedido de Aquisição 3433421', { feitoNoSei: true }), 'pedido')
  assert.equal(tipo('Solicitação de nota de empenho 3437084', { feitoNoSei: true }), 'solicitacao')
  assert.equal(tipo('Empenho nº2026NE231 - NEW LINE (3437132)'), 'empenho')
  assert.equal(tipo('E-mail 3340623', { email: true }), 'email')
  assert.equal(tipo('Termo de Julgamento e Homologação (3433277)'), '')
  assert.equal(regras.numeroDaAtaNoNome('Anexo - Ata Registro de Preços n° 023/2026 (3433289)'), '23/2026')
  assert.equal(certidoes.ehDocumentoComEmail({ rotulo: 'Anexo - Ata Registro de Preços nº 12/2026 (3433278)' }, { emailDocsAta: true }), true)
})

test('datas das assinaturas com vários espaços; a primeira continua sendo a do ateste', () => {
  assert.deepEqual(sicaf.datasDasAssinaturas('assinado   eletronicamente por X,  em 17/12/2026 … assinado\neletronicamente por Y, em\n18/12/2026'), ['17/12/2026', '18/12/2026'])
})

const DADOS = {
  empresa: 'EMPRESA A', processo: '23236.000001/2026-11', pregao: '124/2026', prazo: '30 (trinta) dias, contados do recebimento deste e-mail',
  empenhos: ['2026NE1'], atas: ['13/2026'], almoxarifado: 'almox@exemplo.br', emailDaUnidade: 'almox@exemplo.br', contato: '(63) 0000-0000',
  areas: [{ area: 'Gerência X', emails: ['x@exemplo.br'] }, { area: '', emails: ['y@exemplo.br'] }],
  anexos: [{ tipo: 'empenho', numero: '2026NE1', sei: '111' }, { tipo: 'ata', numero: '13/2026', sei: '222' }, { tipo: 'edital', sei: '333' }, { tipo: 'termo', sei: '444' }],
  assinatura: '', unidade: 'SAL/PAL'
}

test('e-mail de um empenho: assunto, frases e anexos', () => {
  const { assunto, texto } = regras.montarEmailDoEmpenho('', DADOS)
  assert.equal(assunto, 'IFTO - Campus Palmas - Nota de Empenho nº 2026NE1 - EMPRESA A')
  assert.match(texto, /Encaminhamos em anexo a Nota de Empenho nº 2026NE1 para o fornecimento do material registrado na Ata de Registro de Preços nº 13\/2026 do Pregão Eletrônico SRP nº 124\/2026/)
  assert.match(texto, /Desconsidere a descrição dos itens na Nota de Empenho\./)
  assert.match(texto, /respondendo para almox@exemplo\.br\./)
  assert.match(texto, /- Gerência X: x@exemplo\.br\n- Área requisitante: y@exemplo\.br/)
  assert.match(texto, /estão no Edital e no Termo de Referência, em anexo\./)
  assert.match(texto, /Anexos: Nota de Empenho nº 2026NE1 \(SEI 111\), Ata de Registro de Preços nº 13\/2026 \(SEI 222\), Edital \(SEI 333\) e Termo de Referência \(SEI 444\)\./)
  assert.match(texto, /Atenciosamente,\nSAL\/PAL$/)
  assert.doesNotMatch(texto, /\{/)
})

test('e-mail de vários empenhos e configurações vazias: sem resposta, contato, área nem anexos de licitação', () => {
  const { assunto, texto } = regras.montarEmailDoEmpenho('', { ...DADOS, empenhos: ['2026NE1', '2026NE2'], atas: [], almoxarifado: '', emailDaUnidade: '', contato: '', areas: [], anexos: [{ tipo: 'empenho', numero: '2026NE1', sei: '' }] })
  assert.match(assunto, /Notas de Empenho nº 2026NE1 e 2026NE2/)
  assert.match(texto, /as Notas de Empenho nº 2026NE1 e 2026NE2 para o fornecimento do material do Pregão/)
  assert.match(texto, /itens nas Notas de Empenho\./)
  assert.match(texto, /estão no Edital e no Termo de Referência da licitação\./)
  assert.doesNotMatch(texto, /Pedimos que confirme|Contato do almoxarifado|DÚVIDAS SOBRE O MATERIAL/)
  assert.doesNotMatch(texto, /\n\n\n/)
})

test('assunto com mais de 250 letras corta o nome da empresa, nunca um número', () => {
  const empenhos = Array.from({ length: 17 }, (_, i) => `2026NE${200 + i}`)
  const { assunto } = regras.montarEmailDoEmpenho('', { ...DADOS, empresa: 'EMPRESA COM NOME MUITO COMPRIDO LTDA', empenhos })
  assert.ok(assunto.length <= 250, String(assunto.length))
  assert.match(assunto, /2026NE215 e 2026NE216 - EMP/)
})

test('campo desconhecido no modelo', () => {
  assert.deepEqual(regras.camposErradosDoEmpenho('{empresa} {valor} {prazo}'), ['valor'])
  assert.deepEqual(regras.camposErradosDoEmpenho(regras.MODELO_DO_EMPENHO), [])
})

test('já enviado: só com o empenho anexado e um destinatário de fora do IFTO', () => {
  const empenhos = [{ numero: '2026NE231' }, { numero: '2026NE232' }]
  const emails = [
    { numeros: ['2026NE231'], para: 'almoxarifado.palmas@ifto.edu.br', data: '01/10/2026' },
    { numeros: ['2026NE231'], para: 'vendas@empresa.com.br; x@ifto.edu.br', data: '28/09/2026' },
    { numeros: ['2026NE231'], para: 'vendas@empresa.com.br', data: '03/11/2026' },
    { numeros: ['2026NE232'], para: 'x@ifto.edu.br', data: '03/11/2026' }
  ]
  const [primeiro, segundo] = regras.marcarEnviados(empenhos, emails)
  assert.equal(primeiro.enviadoEm, '03/11/2026')
  assert.equal(segundo.enviadoEm, undefined)
})

test('endereços por empresa: o que é de outra empresa e o do IFTO não entram', () => {
  const empresas = [{ cnpj: '31731853000127', nome: 'NEW LINE' }, { cnpj: '22228425000195', nome: 'E. TRIPODE' }]
  const documentos = [{ origem: 'Pedido', texto: 'NEW LINE CNPJ 31.731.853/0001-27 e-mail a@newline.com.br\nE. TRIPODE CNPJ 22.228.425/0001-95 e-mail b@tripode.com.br\nalmoxarifado.palmas@ifto.edu.br' }]
  const mapa = regras.enderecosDosFornecedores(empresas, documentos)
  assert.deepEqual(mapa.get('31731853000127').map(e => [e.email, e.marcado]), [['a@newline.com.br', true]])
  assert.deepEqual(mapa.get('22228425000195').map(e => [e.email, e.marcado]), [['b@tripode.com.br', true]])
})

test('área requisitante: a do Pedido citado no empenho; sem ele, a do CNPJ; sem Pedido, em branco', () => {
  const pedidos = [{ sei: '1', area: 'Gerência A', itens: [] }, { sei: '2', area: 'Gerência B', itens: [{ cnpj: 'X' }] }]
  assert.deepEqual(regras.areasDaEmpresa({ cnpj: 'X' }, [{ pedidoSei: '1' }, { pedidoSei: '' }], pedidos), ['Gerência A', 'Gerência B'])
  assert.deepEqual(regras.areasDaEmpresa({ cnpj: 'Z' }, [{ pedidoSei: '9' }], pedidos), [''])
})

test('e-mail enviado salvo: data de envio', { skip: semPasta }, () => {
  const salvo = path.join(__dirname, '..', 'ferramentas-de-teste', 'paginas-sei', 'email-enviado-com-empenho.html')
  const texto = ajudas.textoDoHtml(fs.readFileSync(salvo, 'latin1'), { linhas: true })
  assert.equal(certidoes.lerEmailEnviado(texto).data, '28/09/2026')
})

test('preços: só avisa o que não está na ata, com o valor do Pedido; ata não lida e vencida não dizem "ok"', () => {
  const empresa = { cnpj: 'X' }
  const marcados = [{ numero: '2026NE232', pedidoSei: '1', itens: [{ item: '26', preco: '1.469,6900' }, { item: '28', preco: '370,1400' }] }]
  const linha = (extra = {}) => ({ motivo: '', ata: { numero: '14/2026', itens: ['26', '28'], texto: 'R$ 1.461,61 e R$ 370,14' }, ...extra })
  const pedidos = [{ sei: '1', itens: [{ cnpj: 'X', item: '26', preco: '1.461,61' }] }]
  assert.deepEqual(regras.conferirPrecos(empresa, marcados, [linha()], pedidos), [{ texto: '2026NE232, item 26: R$ 1.469,69 no empenho; não encontrei este valor na ata 14/2026. No Pedido de Aquisição: R$ 1.461,61.', cor: 'vermelho' }])
  assert.deepEqual(regras.conferirPrecos(empresa, marcados, [linha({ motivo: 'vencida' })], pedidos).map(a => a.texto), ['Não conferi os valores: falta a ata prorrogada.'])
  assert.deepEqual(regras.conferirPrecos(empresa, marcados, [], pedidos).map(a => a.texto), ['Não consegui conferir os valores.'])
  assert.deepEqual(regras.conferirPrecos(empresa, [{ numero: 'n', itens: [] }], [linha()]).map(a => a.texto), ['Não consegui conferir os valores.'])
  assert.deepEqual(regras.conferirPrecos(empresa, [{ numero: 'n', itens: [{ item: '28', preco: '370,1425' }] }], [linha()]).map(a => a.texto), ['Não consegui conferir os valores.'])
})

// ---------- v0.65.2 (etapa 10a): empenho de dispensa ----------
const DISPENSA = path.join(__dirname, '../ferramentas-de-teste/paginas-sei/SEI_23236.025670_2025_37')
const semDispensa = !fs.existsSync(DISPENSA) && 'sem ferramentas-de-teste/'
const daDispensa = async numero => {
  const nome = fs.readdirSync(DISPENSA).find(n => n.startsWith(`[${numero}]`))
  if (nome.endsWith('.pdf')) return (await require('./ler-pdf-como-no-navegador.js').lerPdf(nome, DISPENSA)).texto
  const bytes = fs.readFileSync(path.join(DISPENSA, nome))
  const utf8 = bytes.toString('utf8')
  return ajudas.textoDoHtml(utf8.includes('\uFFFD') ? bytes.toString('latin1') : utf8, { linhas: true })
}

test('processo de dispensa real: empenho, número da dispensa, proposta, Termos, Pedido e preços', { skip: semDispensa }, async () => {
  const texto = await daDispensa(56)
  const empenho = { ...notaEmpenho.lerNotaEmpenho(texto), ...regras.lerItensDoEmpenho(texto) }
  assert.equal(empenho.numero, '2026NE181')
  assert.equal(empenho.dispensa, true)
  assert.equal(empenho.numeroDaDispensa, '108/2026')
  assert.equal(empenho.itens.length, 14)
  assert.equal(regras.numeroDaDispensa(await daDispensa(37)), '108/2026')
  const proposta = await daDispensa(43)
  assert.ok(sicaf.cnpjsDaNota(proposta).some(cnpj => regras.mesmaRaizDeCnpj(cnpj, empenho.cnpj)))
  assert.deepEqual(regras.conferirPrecosDaProposta([empenho], [proposta]), [])
  assert.match(regras.lerPrazo(await daDispensa(33)).texto, /^15 dias, contados do recebimento deste e-mail, em remessa única, conforme o item 5\.1/)
  const pedido = regras.lerPedido(await daDispensa(50))
  assert.equal(pedido.area, 'Núcleo Docente Estruturante (NDA) de Geografia')
  assert.deepEqual(regras.areasDaEmpresa(empenho, [empenho], [pedido]), [pedido.area])
})

test('dispensa: o que o empenho diz e o número pelos três lugares', () => {
  const amparo = 'Amparo Legal \n139   DISPENSA DE LICITACAO\n'
  const lido = regras.lerItensDoEmpenho(amparo + 'CONFORME O AVISO DE CONTRATACAO\nDIRETA Nº 108/2026, PARA ATENDER')
  assert.deepEqual([lido.dispensa, lido.numeroDaDispensa], [true, '108/2026'])
  assert.equal(regras.lerItensDoEmpenho(amparo + 'DISPENSA ELETRONICA N. 07/2026').numeroDaDispensa, '7/2026')
  assert.equal(regras.numeroDaDispensa('AVISO DE DISPENSA ELETRÔNICA Nº 108/2026'), '108/2026')
  assert.equal(regras.lerItensDoEmpenho(amparo).numeroDaDispensa, '')
  assert.equal(regras.lerItensDoEmpenho('PREGAO ELETRONICO SRP Nº 124/2026').dispensa, false)
})

test('dispensa: vem marcado sem ata; o empenho do outro tipo de compra fica desmarcado com o motivo', () => {
  const nota = (numero, extra) => ({ numero, cnpj: 'X', empresa: 'A', tipo: 'material', itens: [], ...extra })
  const duas = [nota('2026NE1', { dispensa: true }), nota('2026NE2', { dispensa: true }), nota('2026NE3', { pregao: '124/2026' })]
  assert.equal(regras.ehDispensa(duas), true)
  const [empresa] = regras.empresasDosEmpenhos(duas, { dispensa: true })
  assert.deepEqual(empresa.empenhos.map(e => [e.marcado, e.motivo]), [[true, ''], [true, ''], [false, 'não é da dispensa']])
  assert.equal(regras.ehDispensa([nota('2026NE1', { dispensa: true }), nota('2026NE3', {})]), false)
  const [doPregao] = regras.empresasDosEmpenhos([nota('2026NE1', { dispensa: true })], {})
  assert.deepEqual(doPregao.empenhos.map(e => [e.marcado, e.motivo]), [[false, 'de dispensa']])
})

test('dispensa: proposta da empresa, a mais nova marcada; de outra empresa não entra; sem CNPJ lido, desmarcada', () => {
  const empresa = { cnpj: '68022608000150' }
  const antiga = { ordem: 1, cnpjs: ['68022608000150'] }
  const nova = { ordem: 2, cnpjs: ['68022608000150'] }
  const outra = { ordem: 3, cnpjs: ['31731853000127'] }
  const imagem = { ordem: 4, cnpjs: [] }
  assert.deepEqual(regras.propostasDaEmpresa(empresa, [antiga, nova, outra, imagem]).map(l => [l.proposta, l.marcado, l.motivo]),
    [[antiga, false, 'há uma mais nova'], [nova, true, ''], [imagem, false, 'não li o CNPJ']])
})

test('dispensa: preço que não está na proposta, sem número de item; sem proposta lida, não diz "ok"', () => {
  const marcados = [{ numero: '2026NE181', itens: [{ item: '2', preco: '239,0000' }, { item: '3', preco: '88,0000' }] }]
  assert.deepEqual(regras.conferirPrecosDaProposta(marcados, ['valor 88,00 e 1.239,00']),
    [{ texto: '2026NE181, item 2: R$ 239,00 no empenho; não encontrei este valor na proposta.', cor: 'vermelho' }])
  assert.deepEqual(regras.conferirPrecosDaProposta(marcados, []).map(a => a.texto), ['Não consegui conferir os valores.'])
  assert.deepEqual(regras.conferirPrecosDaProposta(marcados, ['88,00 239,00', '']).map(a => a.texto), ['Não consegui conferir os valores.'])
})

test('dispensa: dois Termos, o último vem marcado; Aviso e Edital desmarcados; no pregão nada muda', () => {
  const [velho, novo] = [{ ordem: 1 }, { ordem: 5 }]
  const dispensa = { dispensa: true, pregao: '108/2026' }
  assert.equal(regras.motivoDoDocumento('termo', velho, [velho, novo], dispensa), 'há um mais novo')
  assert.equal(regras.motivoDoDocumento('termo', novo, [velho, novo], dispensa), '')
  assert.equal(regras.motivoDoDocumento('aviso', novo, [novo], dispensa), 'marque para anexar')
  assert.equal(regras.motivoDoDocumento('edital', novo, [novo], dispensa), 'a compra é por dispensa')
  assert.equal(regras.motivoDoDocumento('termo', velho, [velho, novo], { pregao: '1/2026' }), 'há mais de um: escolha')
  assert.equal(regras.motivoDoDocumento('edital', { pregao: '2/2026' }, [{}], { pregao: '1/2026' }), 'de outro pregão')
  assert.equal(regras.motivoDoDocumento('edital', { pregao: '1/2026' }, [{}], { pregao: '1/2026' }), '')
})

test('área da dispensa: sem Pedido citado nem CNPJ, a do único Pedido; com dois, em branco', () => {
  const empenhos = [{ pedidoSei: '', dispensa: true }]
  assert.deepEqual(regras.areasDaEmpresa({ cnpj: 'X' }, empenhos, [{ sei: '1', area: 'A', itens: [] }]), ['A'])
  assert.deepEqual(regras.areasDaEmpresa({ cnpj: 'X' }, empenhos, [{ sei: '1', area: 'A', itens: [] }, { sei: '2', area: 'B', itens: [] }]), [''])
  assert.deepEqual(regras.areasDaEmpresa({ cnpj: 'X' }, [{ pedidoSei: '' }], [{ sei: '1', area: 'A', itens: [] }]), [''])
})

const DADOS_DA_DISPENSA = {
  ...DADOS,
  dispensa: true,
  pregao: '108/2026',
  atas: [],
  anexos: [{ tipo: 'empenho', numero: '2026NE1', sei: '111' }, { tipo: 'proposta', numero: '', sei: '555' }, { tipo: 'termo', numero: '', sei: '444' }]
}

test('e-mail da dispensa: frases, condições conforme o que vai anexado e anexos', () => {
  const { texto } = regras.montarEmailDoEmpenho('', DADOS_DA_DISPENSA)
  assert.match(texto, /para o fornecimento do material da Dispensa Eletrônica nº 108\/2026\. Processo SEI/)
  assert.match(texto, /a marca e o modelo do Termo de Referência e da proposta aceita\./)
  assert.match(texto, /estão no Termo de Referência, em anexo\./)
  assert.match(texto, /Proposta \(SEI 555\) e Termo de Referência \(SEI 444\)\./)
  assert.doesNotMatch(texto, /preg[ãa]o|Edital|Ata de Registro|\{/i)
  const com = tipos => regras.montarEmailDoEmpenho('', { ...DADOS_DA_DISPENSA, anexos: tipos.map(tipo => ({ tipo, numero: '', sei: '9' })) }).texto
  assert.match(com(['aviso', 'termo']), /estão no Aviso de Dispensa e no Termo de Referência, em anexo\.[^]*Aviso de Dispensa \(SEI 9\)/)
  assert.match(com(['aviso']), /estão no Aviso de Dispensa, em anexo\./)
  assert.match(com(['proposta']), /estão no Aviso de Dispensa e no Termo de Referência\./)
})

test('e-mail do pregão não mudou, a não ser a vírgula antes de "do Pregão"', () => {
  const { texto } = regras.montarEmailDoEmpenho('', DADOS)
  assert.match(texto, /Ata de Registro de Preços nº 13\/2026 do Pregão Eletrônico SRP nº 124\/2026\. Processo SEI/)
  assert.match(texto, /o modelo da Ata de Registro de Preços e a proposta aceita na fase de julgamento\./)
})

test('modelo mudado pela pessoa: {pregao} continua; na dispensa as duas frases são trocadas, e "pregão" que sobrar é avisado', () => {
  const antigo = regras.MODELO_DO_EMPENHO
    .replace('{material} {contratacao}', '{material}, do Pregão Eletrônico SRP nº {pregao}')
    .replace('{descricaoValida}', 'da Ata de Registro de Preços e a proposta aceita na fase de julgamento')
  assert.match(regras.montarEmailDoEmpenho(antigo, DADOS).texto, /, do Pregão Eletrônico SRP nº 124\/2026\./)
  const { texto } = regras.montarEmailDoEmpenho(antigo, DADOS_DA_DISPENSA)
  assert.match(texto, /material, da Dispensa Eletrônica nº 108\/2026\.[^]*do Termo de Referência e da proposta aceita\./)
  assert.equal(regras.modeloCitaPregao(antigo), false)
  assert.equal(regras.modeloCitaPregao(''), false)
  assert.equal(regras.modeloCitaPregao('x\n\nConforme o Pregão nº {pregao}.'), true)
  assert.equal(regras.modeloCitaPregao('x\n\nNúmero {pregao}.'), false)
  assert.deepEqual(regras.camposErradosDoEmpenho('{contratacao} {descricaoValida}'), [])
})

test('nomes da proposta e do Aviso na árvore', () => {
  const tipo = rotulo => regras.tipoNoEnvio({ rotulo })
  assert.equal(tipo('Proposta de Preços - Fulano (3321673)'), 'proposta')
  assert.equal(tipo('Aviso de Dispensa Eletrônica 3303767'), 'aviso')
  assert.equal(tipo('Aviso de Contratação Direta nº 1 (3303767)'), 'aviso')
  assert.equal(tipo('Justificativa da dispensa-procedimento licitatório 3303480'), '')
  assert.equal(certidoes.ehDocumentoComEmail({ rotulo: 'Proposta (1234567)' }, { emailDocsAta: true, emailDocsPedido: true, emailDocsSolicitacao: true }), false)
})

test('número da dispensa do processo: o dos empenhos; sem ele, o do Aviso', () => {
  assert.equal(regras.dispensaDoProcesso([{ tipo: 'material', numeroDaDispensa: '1/2026' }], '2/2026'), '1/2026')
  assert.equal(regras.dispensaDoProcesso([{ tipo: 'material', numeroDaDispensa: '' }], '2/2026'), '2/2026')
  assert.equal(regras.dispensaDoProcesso([], ''), '')
})
