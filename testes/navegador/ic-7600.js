// Processo 23236.021489/2026-32 (ateste 3400591, nota 7600): ajudantes dos testes T463, T464 e T465 (janela do CNPJ e Instrumento de Cobrança).
const { copiarProcesso, textoSalvo } = require('./ajudantes.js')

const P7600 = 'paginas-sei/SEI - 23236.021489_2026-32.html'
const ATESTE_7600 = 'paginas-sei/SEI - 23236.021489_2026-32_files/controlador_data/controlador_dVvh.html'
const NOTA_12 = 'notas-fiscais/NOTA_12.pdf'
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
const cnpjDoAteste7600 = (r, cnpj = '06.144.922/0001-59') => cnpjDoAteste(r, cnpj, ATESTE_7600, '3400591')

// A árvore salva deste processo não tem "Incluir Documento" no nó do processo (como se estivesse fechado): a cópia ganha o link, como num processo aberto.
// O Anexo 3400870 volta a ser um documento externo sem arquivo (o salvo já tem o PDF).
function copiaDoProcesso7600 (sufixo) {
  return copiarProcesso(P7600, sufixo + '-' + process.pid, [[/Nos\[0\]\.acoes = '(?=<a href="controlador\.php\?acao=procedimento_escolher_tipo_relacionado)/, `Nos[0].acoes = '<a href="controlador.php?acao=documento_escolher_tipo&acao_origem=arvore_visualizar&id_procedimento=3636010&arvore=1" tabindex="451"><img alt="Incluir Documento" title="Incluir Documento"/></a>`], [/(Anexo Instrumento de Cobran.{1,2}a NF n.{1,2}) 7\.600/g, '$1 ?'],
    // O Anexo 3400870 volta a ser um documento externo sem arquivo (o salvo já tem o PDF).
    [/(Nos\[23\] = new infraArvoreNo\("DOCUMENTO","3679697"[^\n]*?)svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25","svg\/documento_pdf\.svg\?25"/, '$1svg/documento_externo.svg?25","svg/documento_externo.svg?25","svg/documento_externo.svg?25"'],
    [/(Nos\[23\]\.acoes = '<a href="controlador\.php\?)acao=documento_consultar_recebido([^\n]*?)Consultar Documento Externo" title="Consultar Documento Externo"/, '$1acao=documento_alterar_recebido$2Alterar Documento Externo" title="Alterar Documento Externo"'],
    [/(Nos\[23\]\.src = ')controlador\.php\?acao=documento_download_anexo[^']*/, '$1controlador.php?acao=documento_consultar_recebido']])
}

module.exports = { P7600, ATESTE_7600, NOTA_12, textoDoHtml, corpoDaJanela, cnpjDoAteste, cnpjDoAteste7600, copiaDoProcesso7600 }
