// v0.57.2 (spec limpeza-codigo-repetido, etapa 6): começo comum das páginas da consulta de habilitação.
(function () {
  // v0.57.2: começo das páginas da consulta (CGU, Receita, Portal da Transparência), injetadas a cada carregamento:
  // roda uma vez só e pergunta ao fundo qual é a consulta da vez. null = nada a fazer nesta página.
  // precisaDeDocumento: a página só serve se a consulta tem CNPJ ou CPF.
  async function comecarPagina (nome, marca, precisaDeDocumento = false) {
    if (globalThis[marca]) return null
    globalThis[marca] = true
    const log = globalThis.ExtensaoIFTO.registro.criar(nome)
    const pedido = await globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'habilitacaoQualPagina' })
    if (!pedido || pedido.fim || (precisaDeDocumento && !pedido.documento)) return null
    return { log, pedido }
  }

  globalThis.ExtensaoIFTO = Object.assign(globalThis.ExtensaoIFTO || {}, { habilitacaoPagina: { comecarPagina } })
})()
