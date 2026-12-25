// v0.61.0 (spec melhorias-pequenas-sei, etapa 8; D8): de que processo é um documento citado, pela "Pesquisa" do SEI.
// Regras puras: rodam no navegador e no Node.
(function (raiz) {
  const ehNumeroDeProcesso = texto => /^\d{5}\.\d{6}\/\d{4}-\d{2}$/.test(String(texto || '').trim())
  const ehNumeroSei = texto => /^\d{6,}$/.test(String(texto || '').trim())

  // Filtros da tela de pesquisa que o SEI pode trazer preenchidos e esconderiam o documento.
  const FILTROS = ['q', 'txtUnidade', 'hdnIdUnidade', 'txtAssunto', 'hdnIdAssunto', 'txtAssinante', 'hdnIdAssinante', 'txtContato', 'hdnIdContato',
    'txtDescricaoPesquisa', 'txtObservacaoPesquisa', 'selTipoProcedimentoPesquisa', 'selSeriePesquisa', 'txtNumeroDocumentoPesquisa',
    'txtNomeArvoreDocumentoPesquisa', 'txtDinValorInicio', 'txtDinValorFim', 'txtUsuarioGerador1', 'hdnIdUsuarioGerador1',
    'txtUsuarioGerador2', 'hdnIdUsuarioGerador2', 'txtUsuarioGerador3', 'hdnIdUsuarioGerador3', 'txtDataInicio', 'txtDataFim']

  // Campos trocados no formulário: pesquisar em documentos, gerados e externos, só pelo "Nº SEI".
  const camposDaBusca = numero => ({
    ...Object.fromEntries(FILTROS.map(nome => [nome, ''])),
    chkSinTramitacao: undefined,
    chkSinRestringirOrgao: undefined,
    rdoPesquisarEm: 'D',
    chkSinDocumentosGerados: 'S',
    chkSinDocumentosRecebidos: 'S',
    txtProtocoloPesquisa: String(numero).trim(),
    sbmPesquisar: 'Pesquisar'
  })

  // Id do processo no resultado cujo id_documento é o pedido; '' se a pesquisa não o trouxe.
  function processoNoResultado (html, idDocumento) {
    for (const [, endereco] of String(html || '').matchAll(/href\s*=\s*["']([^"']*acao=procedimento_trabalhar\b[^"']*)["']/gi)) {
      const campos = new URLSearchParams(endereco.replace(/&amp;/g, '&').split('?')[1] || '')
      if (campos.get('id_documento') === String(idDocumento) && campos.get('id_procedimento')) return campos.get('id_procedimento')
    }
    return ''
  }

  const api = { ehNumeroDeProcesso, ehNumeroSei, camposDaBusca, processoNoResultado }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { pesquisaProtocolo: api })
})(globalThis)
