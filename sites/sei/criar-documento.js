// v0.61.0 (spec melhorias-pequenas-sei, etapa 7): o Salvar de um documento novo feito no SEI, sem abrir a tela
// (saiu de sites/sei/compras-ifto.js, para servir também a "Duplicar vários documentos").
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('documento novo')
  // Envia o formulário UMA vez. Devolve { resposta, links } (links do editor, do texto e o número interno).
  // erro.recusado: o SEI devolveu o formulário (não criou). Outro erro: não se sabe se criou.
  async function salvar (formulario, endereco, novos, nomeDoTipo) {
    const { seiPedidos, documentosPagamento, comprasIfto } = ExtensaoIFTO
    log('enviando o Salvar de um documento novo do tipo', nomeDoTipo)
    const resposta = await seiPedidos.enviar(formulario, endereco, { ...novos, hdnFlagDocumentoCadastro: '2' })
    // Se o SEI devolve o formulário de novo, não criou (a mensagem do SEI explica).
    if (seiPedidos.lerHtml(resposta.html).getElementById('frmDocumentoCadastro')) {
      throw Object.assign(new Error(documentosPagamento.mensagemDoSei(resposta.html) || `O SEI não criou o documento "${nomeDoTipo}".`), { recusado: true })
    }
    const links = comprasIfto.linksDoDocumento(resposta.html, resposta.endereco)
    // v0.66.7: tela de entrada ou página de erro, sem link nenhum: não é documento criado. Só a sessão terminada é certeza.
    const erro = links.urlEditor || links.linkVer ? null : seiPedidos.erroNaResposta(resposta)
    if (erro) throw Object.assign(erro, { recusado: Boolean(erro.pararTudo) })
    return { resposta, links }
  }
  ExtensaoIFTO.documentoNovo = { salvar }
})()
