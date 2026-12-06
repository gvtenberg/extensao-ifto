// v0.53.0 (spec documentos-vazios-ic): documentos vazios na janela do CNPJ, barra e árvore. Página salva do processo
// 23236.010366/2024-12 (BRIGHT TELECOM); os documentos vazios são acrescentados à árvore servida (trocas).
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, configurar, faltam, comConsola } = require('./ajudantes.js')
const { esperarJanela, abrirProcesso, documentoADireita, selecionarCnpj } = require('./pecas-grupo-c.js')

const BRIGHT = 'paginas-sei/SEI - 23236.010366_2024-12.html'
const ATESTE = 'paginas-sei/ateste-3403068.html'
const NOTA = 'notas-fiscais/nota-965.pdf'
const ARQUIVOS = { 'Ateste Fatura Serviços 3403068': ATESTE, 'Nota fiscal 965': NOTA, 'Nota fiscal 798': NOTA }
const SEM = faltam(BRIGHT, ATESTE, NOTA)

// Nó novo da árvore: documento externo sem arquivo (ícone "sem conteúdo", com "Consultar/Alterar" do externo).
const vazio = (n, id, rotulo) => `Nos[${n}] = new infraArvoreNo("DOCUMENTO","${id}","PASTA11","controlador.php?acao=arvore_visualizar&id_procedimento=2590845&id_documento=${id}","ifrConteudoVisualizacao","${rotulo}","${rotulo}","svg/documento_sem_conteudo.svg?25","svg/documento_sem_conteudo.svg?25","svg/documento_sem_conteudo.svg?25",true,true,null,null,"noVisitado","${id}");\n` +
  `Nos[${n}].acoes = '<a href="controlador.php?acao=documento_alterar_recebido&id_procedimento=2590845&id_documento=${id}&arvore=1" tabindex="452" ><img src="svg/documento_alterar.svg?25" alt="Consultar/Alterar Documento" title="Consultar/Alterar Documento"/></a>';\n` +
  `Nos[${n}].src = '';\n`
const VAZIOS = [
  ['Nos[225].html = \'\';', 'Nos[225].html = \'\';\n' + vazio(226, '9000001', 'Sicaf BRIGHT TELECOM EIREL (3412490)') + vazio(227, '9000002', 'Consulta Simples Nacional BRIGHT TELECOM EIREL (3412491)') + vazio(228, '9000003', 'Anexo (3412492)')]
]

test('T551 – CNPJ: Sicaf e Consulta vazios não são "já tem"; cada um tem a caixa "Criar documento novo" (desmarcada); o console diz para onde vai cada PDF', { skip: SEM }, async () => {
  const r = await abrirNavegador()
  try {
    await configurar(r, { documentosCnpj: 'sicaf,simples,ic', instrumentoCobranca: true })
    const pagina = await abrirProcesso(r, BRIGHT, { arquivos: ARQUIVOS, trocas: VAZIOS })
    await documentoADireita(pagina, ATESTE, '3682060')
    await selecionarCnpj(r, pagina, /38\.292\.523\/0001-21/)
    const { janela, janelas } = await esperarJanela(pagina, /Incluir documentos do CNPJ|Incluir no processo/, 25000)
    assert.ok(janela, comConsola(r, janelas))
    const caixas = janela.caixas.map(c => [c.texto, c.marcada])
    assert.ok(caixas.some(([t, m]) => /^SICAF \(documento vazio 3412490\)$/.test(t) && m), comConsola(r, caixas))
    assert.ok(caixas.some(([t, m]) => /^Simples Nacional \(documento vazio 3412491\)$/.test(t) && m), comConsola(r, caixas))
    assert.ok(!caixas.some(([t]) => /já tem/.test(t)), 'o documento vazio apareceu como "já tem": ' + JSON.stringify(caixas))
    assert.equal(caixas.filter(([t, m]) => t === 'Criar documento novo' && !m).length >= 2, true, comConsola(r, caixas))
    // Marcar "Criar documento novo" do SICAF: o texto passa a dizer documento novo; o do Simples fica como está.
    await pagina.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); const c = [...h.shadowRoot.querySelectorAll('label.escolha')].find(l => l.textContent.trim() === 'Criar documento novo'); c.querySelector('input').click() })
    const depois = await esperarJanela(pagina, /SICAF \(novo documento externo\)/, 5000)
    assert.ok(depois.janela && /Simples Nacional \(documento vazio 3412491\)/.test(depois.janela.texto), comConsola(r, depois.janelas))
    assert.ok(r.consola.some(l => /para onde vai cada PDF: .*"sicaf":\{"vazio":"3412490"\}/.test(l)), comConsola(r, 'sem a linha do console com os destinos'))
  } finally { await r.fechar() }
})
