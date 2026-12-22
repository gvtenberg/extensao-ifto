// Processo 23236.021489/2026-32 (ateste 3417412, nota 7679; salvo de novo em 21/12/2026, a nota 7600 não está mais na árvore salva): ajudantes dos testes T463, T464 e T465 (janela do CNPJ e Instrumento de Cobrança).
const { copiarProcesso, textoSalvo } = require('./ajudantes.js')

const P021489 = 'paginas-sei/SEI - 23236.021489_2026-32.html'
const ATESTE_7679 = 'paginas-sei/Ateste-NOTA_7679.html'
const NOTA_7679 = 'notas-fiscais/NOTA_7679.pdf'
const textoDoHtml = rel => textoSalvo(rel).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|tr|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ')
const corpoDaJanela = pag => pag.evaluate(() => { const h = [...document.querySelectorAll('[data-extensao-ifto="janela"]')].pop(); return h ? h.shadowRoot.querySelector('.corpo').innerText.replace(/\s+/g, ' ') : '' })
// Como "selecionar o CNPJ no ateste e clicar no botão da extensão": o fundo manda o CNPJ e o texto do ateste para a página do SEI.
async function cnpjDoAteste (r, cnpj, atesteRel, idDocumento) {
  await r.fundo.evaluate(async ([cnpj, texto, id]) => {
    const achado = ExtensaoIFTO.sicaf.cnpjDaSelecao(cnpj) // eslint-disable-line no-undef
    const [aba] = await chrome.tabs.query({ url: '*://sei.ifto.edu.br/*' }) // eslint-disable-line no-undef
    await levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto: cnpj, origem: 'menu', endereco: 'https://sei.ifto.edu.br/sei/controlador.php?acao=documento_visualizar&id_documento=' + id, textoDoDocumento: texto }, aba) // eslint-disable-line no-undef
  }, [cnpj, textoDoHtml(atesteRel), idDocumento])
}
const cnpjDoAteste7679 = (r, cnpj = '06.144.922/0001-59') => cnpjDoAteste(r, cnpj, ATESTE_7679, '3697142')

// A árvore salva deste processo não tem "Incluir Documento" no nó do processo (como se estivesse fechado): a cópia ganha o link, como num processo aberto.
// O Anexo 3424905 volta a ser um documento externo sem arquivo (o salvo já tem o PDF).
function copiaDoProcesso7679 (sufixo) {
  return copiarProcesso(P021489, sufixo + '-' + process.pid, [[/Nos\[0\]\.acoes = '(?=<a href="controlador\.php\?acao=procedimento_escolher_tipo_relacionado)/, `Nos[0].acoes = '<a href="controlador.php?acao=documento_escolher_tipo&acao_origem=arvore_visualizar&id_procedimento=3636010&arvore=1" tabindex="451"><img alt="Incluir Documento" title="Incluir Documento"/></a>`], [/(Anexo Instrumento de Cobran.{1,2}a NF n.{1,2}) 7679 AGROINDUSTRIAIS/g, '$1 ?'],
    // O SICAF e a Consulta TCU do salvo de 21/12/2026 já estão na árvore: a cópia os tira, para a janela oferecer documento novo.
    [/Sicaf ASSOCIACAO/g, 'Outro ASSOCIACAO'], [/Consulta Consolidada TCU ASSOCIACAO/g, 'Outra ASSOCIACAO'],
    // O Anexo 3424905 volta a ser um documento externo sem arquivo (o salvo já tem o PDF).
    [/(Nos\[14\] = new infraArvoreNo\("DOCUMENTO","3705061"[^\n]*?)svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25"/, '$1svg/documento_externo.svg?25","svg/documento_externo.svg?25","svg/documento_externo.svg?25"'],
    [/(Nos\[14\]\.acoes = '<a href="controlador\.php\?)acao=documento_consultar_recebido([^\n]*?)Consultar Documento Externo" title="Consultar Documento Externo"/, '$1acao=documento_alterar_recebido$2Alterar Documento Externo" title="Alterar Documento Externo"'],
    [/(Nos\[14\]\.src = ')controlador\.php\?acao=documento_download_anexo[^']*/, '$1controlador.php?acao=documento_consultar_recebido']])
}

module.exports = { P021489, ATESTE_7679, NOTA_7679, textoDoHtml, corpoDaJanela, cnpjDoAteste, cnpjDoAteste7679, copiaDoProcesso7679 }
