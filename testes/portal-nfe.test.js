// v0.54.0 (spec nota-imagem, etapa 3): leitura da página de resultado do Portal da NF-e (páginas salvas de verdade) e
// comparação com a nota do SEI. As páginas ficam em ferramentas-de-teste (fora do git): sem elas, esses testes são pulados.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { textoDoHtml } = require('../comum/ajudas.js')
const portalNfe = require('../comum/portal-nfe.js')

const PASTA = path.join(__dirname, '..', 'ferramentas-de-teste', 'paginas-sei')
const NORMAL = path.join(PASTA, 'Portal da Nota Fiscal Eletrônica-pagina-notas-somente-html.html')
const CANCELADA = path.join(PASTA, 'Portal da Nota Fiscal Eletronica-nota-cancelada-somente-html.html')
const texto = arquivo => textoDoHtml(fs.readFileSync(arquivo, 'utf8'))
const pular = arquivo => !fs.existsSync(arquivo) && 'página salva ausente (ferramentas-de-teste)'

test('Portal: NF-e 9852 (página salva) – todos os campos', { skip: pular(NORMAL) }, () => {
  const p = portalNfe.lerPortal(texto(NORMAL))
  assert.deepEqual(p, { chave: '43260919444651000107550010000098521356314140', modelo: '55', serie: '1', numero: '9852', emissao: '24/09/2026', valor: '24.868,02', cnpjEmitente: '19444651000107', documentoDestinatario: '10742006000350', situacao: 'AUTORIZADA', cancelada: false, canceladaEm: '', cartas: [] })
})

test('Portal: NF-e 3510 cancelada (página salva) – situação e data do evento 110111 (D5a)', { skip: pular(CANCELADA) }, () => {
  const p = portalNfe.lerPortal(texto(CANCELADA))
  assert.equal(p.numero, '3510')
  assert.equal(p.cancelada, true)
  assert.equal(p.situacao, 'CANCELADA')
  assert.equal(p.canceladaEm, '25/09/2026')
  assert.equal(p.valor, '8.617,00')
  assert.deepEqual(portalNfe.avisosDoPortal({ portal: p }, {}).map(a => [a.nivel, a.texto, a.duplo]), [['vermelho', 'Nota fiscal cancelada pelo emitente em 25/09/2026.', true]])
})

test('Portal: página que não é resultado dá null; aviso de site fora do ar é falha (D7)', () => {
  assert.equal(portalNfe.lerPortal('Consultar NF-e Chave de Acesso'), null)
  assert.equal(portalNfe.lerPortal(''), null)
  assert.match(portalNfe.falhaDoPortal('Sistema temporariamente indisponível. Tente novamente mais tarde.'), /fora do ar/)
  assert.equal(portalNfe.falhaDoPortal('Consultar NF-e'), '')
})

const PORTAL = { chave: '1', modelo: '55', serie: '1', numero: '9852', emissao: '24/09/2026', valor: '24.868,02', cnpjEmitente: '19444651000107', documentoDestinatario: '10742006000350', situacao: 'AUTORIZADA', cancelada: false, canceladaEm: '', cartas: [] }

test('Portal: nota igual à do SEI não tem aviso; nota em imagem (só a chave) também não', () => {
  const sei = { numero: '9852', serie: '1', emissao: '24/09/2026', valor: '24.868,02', cnpjs: ['19444651000107', '10742006000350'] }
  assert.deepEqual(portalNfe.diferencasDaNota(PORTAL, sei), [])
  assert.deepEqual(portalNfe.avisosDoPortal({ portal: PORTAL }, sei), [])
  assert.deepEqual(portalNfe.avisosDoPortal({ portal: PORTAL }, {}), [])
})

test('Portal: nota do SEI diferente (valor mexido) vira aviso vermelho com os dois valores e as duas confirmações (D5)', () => {
  const sei = { numero: '9852', serie: '1', emissao: '24/09/2026', valor: '2.486,80', cnpjs: ['19444651000107', '10742006000350'] }
  const [aviso] = portalNfe.avisosDoPortal({ portal: PORTAL }, sei)
  assert.equal(aviso.nivel, 'vermelho')
  assert.equal(aviso.duplo, true)
  assert.match(aviso.texto, /valor total \(nota: R\$ 2\.486,80; Portal: R\$ 24\.868,02\)/)
  assert.match(aviso.texto, /Devolva o processo ao fiscal para corrigir\.$/)
})

test('Portal: CNPJ trocado e número diferente aparecem juntos; só número e data pedem uma confirmação', () => {
  const trocado = portalNfe.diferencasDaNota(PORTAL, { numero: '9853', cnpjs: ['11222333000181', '10742006000350'] })
  assert.deepEqual(trocado.map(d => d.campo), ['CNPJ do emitente', 'número'])
  const leve = portalNfe.avisosDoPortal({ portal: PORTAL }, { numero: '9853', emissao: '25/09/2026' })
  assert.equal(leve.length, 1)
  assert.equal(leve[0].duplo, false)
})

test('Portal: carta de correção é aviso amarelo e a nota segue (D5b); layout do texto ainda não confirmado', () => {
  const evento = 'Data Evento10/10/2026 às 10:00:00-03:00 Tipo de Evento110110 - Carta de Correção Sequencial do Evento1Detalhes do EventoDescrição do EventoCarta de CorreçãoVersão1.00CorreçãoEndereço do destinatário corrigido.Condições de UsoA Carta de Correção é disciplinada pelo parágrafo 1o-A'
  const pagina = 'Dados da NF-e: 43260919444651000107550010000098521356314140Modelo55Série1Número9852Data de Emissão24/09/2026 09:33:55-03:00 Valor Total da Nota Fiscal 24.868,020EmitenteCNPJ19.444.651/0001-07Nome / Razão Social XDestinatárioCNPJ10.742.006/0003-50 Situação Atual: AUTORIZADA (Ambiente de autorização: produção) Eventos da NF-e ' + evento
  const p = portalNfe.lerPortal(pagina)
  assert.deepEqual(p.cartas, [{ data: '10/10/2026', texto: 'Endereço do destinatário corrigido.' }])
  assert.deepEqual(portalNfe.avisosDoPortal({ portal: p }, {}), [{ nivel: 'amarelo', texto: 'Nota com carta de correção em 10/10/2026: Endereço do destinatário corrigido.' }])
})

test('Portal: a mesma carta de correção repetida na página vira um aviso só, sem a autorização da SEFAZ (v0.60.15)', () => {
  const evento = 'Data Evento18/11/2026 às 09:31:38-03:00 Tipo de Evento110110 - Carta de Correção Sequencial do Evento1Detalhes do EventoDescrição do EventoCarta de CorreçãoVersão1.00CorreçãoAcrescentar 2 volumes, frete por conta do remetente.Autorização pela SEFAZMensagem de Autorização135 - Evento registrado e vinculado a NF-eProtocolo100000000000001Data/Hora Autorização18/11/2026 às 09:31:39-03:00Condições de UsoA Carta de Correção é disciplinada pelo parágrafo 1o-A '
  const outra = evento.replace('Acrescentar 2 volumes, frete por conta do remetente.', 'Peso de 10 kg.')
  const pagina = 'Dados da NF-e: 43260919444651000107550010000098521356314140Modelo55Série1Número9852Data de Emissão24/09/2026 09:33:55-03:00 Valor Total da Nota Fiscal 24.868,020EmitenteCNPJ19.444.651/0001-07 Situação Atual: AUTORIZADA (Ambiente de autorização: produção) Eventos da NF-e ' + evento.repeat(9) + outra
  assert.deepEqual(portalNfe.avisosDoPortal({ portal: portalNfe.lerPortal(pagina) }, {}).map(a => a.texto), [
    'Nota com carta de correção em 18/11/2026: Acrescentar 2 volumes, frete por conta do remetente.',
    'Nota com carta de correção em 18/11/2026: Peso de 10 kg.'
  ])
})

test('Portal antes do Instrumento de Cobrança (v0.64.0, D6): sem a permissão do site o aviso é vermelho', () => {
  assert.deepEqual(portalNfe.avisosDoPortal({ semPermissao: true }, {}, 'Portal da NF-e', true), [{ nivel: 'vermelho', texto: 'Não conferi a nota no Portal da NF-e: libere o site em Configurações, "Notas fiscais".', desmarca: true }])
  assert.equal(portalNfe.avisosDoPortal({ semPermissao: true }, {})[0].nivel, 'amarelo')
})

test('Portal: sem leitura (site falhou) o aviso vermelho diz que não deu para ver se a nota foi cancelada (D5a); sem permissão, aviso amarelo', () => {
  assert.deepEqual(portalNfe.avisosDoPortal({ falhou: 'tempo' }, {}), [{ nivel: 'vermelho', texto: 'Não consegui consultar a Receita Federal.', desmarca: true }])
  assert.equal(portalNfe.avisosDoPortal({ semPermissao: true }, {})[0].nivel, 'amarelo')
})

test('Portal: "Seguir sem conferir" deixa a nota desmarcada, com aviso vermelho próprio (v0.66.2)', () => {
  const pulado = { falhou: 'a pessoa seguiu sem conferir', pulado: true }
  assert.deepEqual(portalNfe.avisosDoPortal(pulado, {}), [{ nivel: 'vermelho', texto: 'Nota não conferida na Receita Federal.', desmarca: true }])
  assert.equal(portalNfe.avisosDoPortal(pulado, {}, 'site da NFS-e')[0].texto, 'Nota não conferida no site da NFS-e.')
})
