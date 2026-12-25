const { test } = require('node:test')
const assert = require('node:assert/strict')
const d = require('../comum/dados-processo.js')
const { recentes } = require('../comum/ajudas.js')

// v0.33.0: página "Consultar/Alterar Processo" (mesmos campos do Iniciar Processo).
const PAGINA = '<form id="frmProcedimentoCadastro"><select id="selTipoProcedimento" name="selTipoProcedimento"><option value="null">&nbsp;</option>' +
  '<option value="100000316" selected="selected">Gest&atilde;o de Contrato: Acompanhamento da Execu&ccedil;&atilde;o</option></select>' +
  '<input type="text" id="txtDescricao" name="txtDescricao" value="Contrato n&ordm; 27/2026 - C2A" tabindex="502">' +
  '<select id="selInteressadosProcedimento" multiple="multiple"><option value="1">Campus Palmas</option><option value="2">C2A SERVICOS</option></select>' +
  '<input type="hidden" id="hdnProtocoloFormatado" value="23236.023326/2026-94"><input type="hidden" id="hdnDtaGeracao" value="12/08/2026"></form>'

test('lê Tipo, Especificação, Interessados e Data de Autuação da página do processo', () => {
  assert.deepEqual(d.lerDados(PAGINA), {
    processo: '23236.023326/2026-94',
    tipo: 'Gestão de Contrato: Acompanhamento da Execução',
    especificacao: 'Contrato nº 27/2026 - C2A',
    interessados: ['Campus Palmas', 'C2A SERVICOS'],
    autuacao: '12/08/2026'
  })
  assert.equal(d.lerDados('<p>outra página</p>'), null)
})

test('link da página dos dados: Alterar ou, sem permissão, Consultar', () => {
  assert.equal(d.linkDosDados('<a href="controlador.php?acao=procedimento_alterar&amp;id_procedimento=3&amp;infra_hash=ab">'), 'controlador.php?acao=procedimento_alterar&id_procedimento=3&infra_hash=ab')
  assert.equal(d.linkDosDados('<a href="controlador.php?acao=procedimento_consultar&amp;id_procedimento=3">'), 'controlador.php?acao=procedimento_consultar&id_procedimento=3')
  assert.equal(d.linkDosDados('<a href="controlador.php?acao=documento_alterar">'), '')
})

test('dados com mais de 24 h somem (recentes e guardarDados)', () => {
  const velho = { A: { processo: 'A', em: new Date(2026, 10, 1).toISOString() }, B: { processo: 'B', em: new Date(2026, 10, 2, 10).toISOString() } }
  const agora = new Date(2026, 10, 2, 12)
  assert.deepEqual(Object.keys(recentes(velho, agora)), ['B'])
  assert.deepEqual(Object.keys(d.guardarDados(velho, { processo: 'C' }, agora)).sort(), ['B', 'C'])
})
test('guarda só os últimos processos vistos', () => {
  let guardados = {}
  for (let i = 0; i < d.GUARDADOS + 5; i++) guardados = d.guardarDados(guardados, { processo: 'P' + i }, new Date(2026, 10, 1, 0, i))
  assert.equal(Object.keys(guardados).length, d.GUARDADOS)
  assert.ok(guardados['P' + (d.GUARDADOS + 4)])
  assert.ok(!guardados.P0)
})

const CAPA = '<p class="Texto_Justificado"><strong>Processo:</strong>&nbsp;23236.016968/2026-37 &nbsp; <strong>Data de Autuação:</strong>&nbsp; 12/08/2026</p><p class="Texto_Justificado"><br></p>' +
  '<p class="Texto_Justificado"><strong>Tipo de Processo:</strong>&nbsp;Gestão de Contrato: Processo de Pagamento</p><p class="Texto_Justificado"><br></p>' +
  '<p class="Texto_Justificado"><strong>Especificação:</strong>&nbsp;Contrato nº 27/2026 - C2A</p><p class="Texto_Justificado"><br></p>' +
  '<p class="Texto_Justificado"><strong>Classificação por Assunto(s):</strong>&nbsp;004</p><p class="Texto_Justificado"><br></p>' +
  '<p class="Texto_Justificado"><strong>Interessado(s):</strong>&nbsp;<i>Campus </i>Palmas</p><p class="Texto_Justificado"><br></p>'

test('Capa de Processo: confere com os dados do processo e corrige só o que está diferente', () => {
  const capa = d.lerCapa([{ nome: 'Corpo', html: CAPA }])
  assert.equal(capa.tipo, 'Gestão de Contrato: Processo de Pagamento')
  assert.deepEqual(capa.interessados, ['Campus Palmas'])
  const dados = d.lerDados(PAGINA)
  const conferido = d.conferirCapa(capa, dados)
  assert.deepEqual(conferido.diferencas.map(item => item.campo), ['tipo', 'interessados'])
  assert.match(d.avisosDaCapa(conferido)[0], /^Tipo de Processo: a capa diz "Gestão de Contrato: Processo de Pagamento", mas o processo tem/)
  const novo = d.corrigirCapa(CAPA, dados, conferido)
  assert.ok(novo.includes('<p class="Texto_Justificado"><strong>Interessado(s):</strong>&nbsp;Campus Palmas; C2A SERVICOS</p>'))
  assert.equal(d.conferirCapa(d.lerCapa([{ nome: 'Corpo', html: novo }]), dados).certo, true)
  assert.equal(d.lerCapa([{ nome: 'Corpo', html: '<p>Processo nº: 1</p>' }]), null)
})

test('Capa: interessados na mesma linha ou um por linha valem; a correção junta tudo numa linha (v0.36.2)', () => {
  const dados = { ...d.lerDados(PAGINA), tipo: 'Gestão de Contrato: Processo de Pagamento', interessados: ['Campus Palmas', 'Fundação - FAPTO', 'Professor X - Deputado'] }
  const com = linhas => CAPA.replace('<i>Campus </i>Palmas</p>', linhas + '</p>')
  const certo = html => d.conferirCapa(d.lerCapa([{ nome: 'Corpo', html }]), dados).certo
  assert.equal(certo(com('Campus Palmas; Fundação - FAPTO; Professor X - Deputado')), true)
  assert.equal(certo(com('Campus Palmas</p><p>Fundação - FAPTO</p><p>Professor X - Deputado')), true)
  const antiga = com('Campus Palmas</p><p>Outro')
  const novo = d.corrigirCapa(antiga, dados, d.conferirCapa(d.lerCapa([{ nome: 'Corpo', html: antiga }]), dados))
  assert.ok(novo.includes('&nbsp;Campus Palmas; Fundação - FAPTO; Professor X - Deputado</p>'))
  assert.ok(!novo.includes('Outro'))
  assert.equal(certo(novo), true)
})

test('Capa: Data de Autuação diferente é trocada na mesma linha do número', () => {
  const dados = { ...d.lerDados(PAGINA), tipo: 'Gestão de Contrato: Processo de Pagamento', interessados: ['Campus Palmas'], autuacao: '01/09/2026' }
  const conferido = d.conferirCapa(d.lerCapa([{ nome: 'Corpo', html: CAPA }]), dados)
  assert.deepEqual(conferido.diferencas.map(item => item.campo), ['autuacao'])
  const novo = d.corrigirCapa(CAPA, dados, conferido)
  assert.ok(novo.includes('<strong>Data de Autuação:</strong>&nbsp; 01/09/2026'))
  assert.ok(novo.includes('23236.016968/2026-37'))
})

// v0.60.21 (spec melhorias-pequenas-sei, etapa 2): Assunto da Capa, só pelos códigos.
const LISTA = (...nomes) => '<select id="selAssuntos" multiple="multiple">' + nomes.map((nome, i) => `<option value="${i}">${nome}</option>`).join('') + '</select>'
const COM_ASSUNTOS = (...nomes) => d.lerDados(PAGINA.replace('</form>', LISTA(...nomes) + '</form>'))
const capaCom = texto => CAPA.replace('&nbsp;004</p>', `&nbsp;${texto}</p>`)
const diferencas = (html, dados, opcoes) => d.conferirCapa(d.lerCapa([{ nome: 'Corpo', html }]), dados, opcoes).diferencas.map(item => item.campo)
const SO_ASSUNTO = { processo: false, assunto: true }
const ACORDOS = '004 - ACORDOS. AJUSTES. CONTRATOS. CONVÊNIOS (formalização; execução)'
const DESPESA = '052.22 - DESPESA (pagamento; 3 vias)'

test('Assunto: lê os do cadastro, como o SEI escreve; sem a lista, não há chave', () => {
  assert.deepEqual(COM_ASSUNTOS(ACORDOS, DESPESA).assuntos, [ACORDOS, DESPESA])
  assert.equal('assuntos' in d.lerDados(PAGINA), false)
})

test('Assunto: só o código conta (descrição encurtada, travessão, espaço que não quebra, ";" na descrição, várias linhas)', () => {
  const dados = COM_ASSUNTOS(ACORDOS, DESPESA)
  for (const escrito of ['004', '004 - ACORDOS', '004&nbsp;– Acompanhamento', '004— x', '052.22 - DESPESA (…; …)', '999 - Outro; 052.22 - Despesa', '023.03 - X</p><p>004 - Acordos']) {
    assert.deepEqual(diferencas(capaCom(escrito), dados, SO_ASSUNTO), [], escrito)
  }
  for (const escrito of ['023.03 - REESTRUTURAÇÕES; Promoções', '0040', '004.1 - x', '', 'Contratos']) {
    assert.deepEqual(diferencas(capaCom(escrito), dados, SO_ASSUNTO), ['assuntos'], escrito)
  }
})

test('Assunto: cadastro sem assunto, dados antigos ou Capa sem a linha não são comparados', () => {
  assert.deepEqual(diferencas(capaCom('999'), d.lerDados(PAGINA), SO_ASSUNTO), [])
  assert.deepEqual(diferencas(capaCom('999'), COM_ASSUNTOS('Sem código'), SO_ASSUNTO), [])
  assert.deepEqual(diferencas('<p>Data de Autuação: 12/08/2026</p><p>Tipo de Processo: X</p>', COM_ASSUNTOS(ACORDOS), SO_ASSUNTO), [])
})

test('Assunto: cada opção liga só os seus campos da Capa', () => {
  const dados = COM_ASSUNTOS(DESPESA)
  assert.deepEqual(diferencas(CAPA, dados, SO_ASSUNTO), ['assuntos'])
  assert.deepEqual(diferencas(CAPA, dados, { processo: true, assunto: false }), ['tipo', 'interessados'])
  assert.deepEqual(diferencas(CAPA, dados), ['tipo', 'interessados', 'assuntos'])
  assert.deepEqual(diferencas(CAPA, dados, { processo: false, assunto: false }), [])
})

test('Assunto: a correção põe todos numa linha, tira as linhas com código a mais e deixa o resto', () => {
  const dados = COM_ASSUNTOS(ACORDOS, DESPESA)
  const antiga = capaCom('023.03 - X</p><p>062 - Y</p><p>Observação sem código')
  const conferido = d.conferirCapa(d.lerCapa([{ nome: 'Corpo', html: antiga }]), dados, SO_ASSUNTO)
  assert.match(d.avisosDaCapa(conferido)[0], /^Classificação por Assunto\(s\): a capa diz "023\.03; 062", mas o processo tem "004; 052\.22"\.$/)
  const novo = d.corrigirCapa(antiga, dados, conferido)
  assert.ok(novo.includes(`<strong>Classificação por Assunto(s):</strong>&nbsp;${ACORDOS}; ${DESPESA}</p><p>Observação sem código</p>`), novo)
  assert.ok(!novo.includes('062 - Y'))
  assert.ok(novo.includes('Gestão de Contrato: Processo de Pagamento'), 'os outros campos ficam')
  assert.deepEqual(diferencas(novo, dados, SO_ASSUNTO), [])
})
