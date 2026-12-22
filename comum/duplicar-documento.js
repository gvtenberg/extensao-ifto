// v0.36.0 (spec duplicar-documento): regras para duplicar um documento do SEI, sem tocar na página.
(function (raiz) {
  const no = typeof module !== 'undefined' && module.exports
  const { textoParaComparar } = no ? require('./documento-externo.js') : raiz.ExtensaoIFTO.documentoExterno
  const { numeroDoDocumento } = no ? require('./lista-direcao.js') : raiz.ExtensaoIFTO.listaDirecao
  const { semRepetir } = no ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  // D5: só documentos feitos no editor do SEI, com número, em processo que tem "Incluir Documento".
  function podeDuplicar (lida, documento) {
    return Boolean(lida && lida.linkIncluir && documento && documento.feitoNoSei && !documento.semConteudo && numeroDoDocumento(documento.rotulo))
  }

  // Tipo do original na lista de "Incluir Documento": pelo id do cadastro; sem ele, pelo nome no começo do
  // rótulo da árvore (o mais comprido). Depois do nome só pode vir número: "Despacho Decisório 12" não pode
  // virar "Despacho". Sem certeza, null (D6: só avisa).
  function acharTipo (tipos, idSerie, rotulo) {
    if (idSerie) return tipos.find(tipo => tipo.id === String(idSerie)) || null
    const alvo = textoParaComparar(rotulo)
    const achados = tipos.filter(tipo => {
      const nome = textoParaComparar(tipo.nome)
      return alvo.startsWith(nome) && /^\s*($|[\d(]|n[º°o.]+\s*\d)/.test(alvo.slice(nome.length)) && (alvo[nome.length] === undefined || !/[a-z]/.test(alvo[nome.length]))
    })
    return achados.sort((a, b) => b.nome.length - a.nome.length)[0] || null
  }

  // Campo escondido das listas do SEI ("id±nome¥id±nome").
  function lerListaDoCampo (valor) {
    return String(valor || '').split('¥').filter(Boolean).map(item => {
      const posicao = item.indexOf('±')
      return posicao < 0 ? { id: item, nome: '' } : { id: item.slice(0, posicao), nome: item.slice(posicao + 1) }
    })
  }
  const listaDoCampo = itens => itens.map(item => item.id + '±' + item.nome).join('¥')
  // D7: sem repetidos.
  const semRepetidos = itens => semRepetir(itens.filter(item => item.id), item => item.id)

  // D3: nível do original. "0" público, "1" restrito (com hipótese legal); sigiloso e desconhecido não são copiados.
  function nivelACopiar (cadastro) {
    if (!cadastro) return ''
    if (cadastro.nivel === '0') return 'publico'
    return cadastro.nivel === '1' ? 'restrito' : ''
  }

  // v0.38.0 (#355): documento externo (vazio ou com arquivo), da própria unidade (só ela tem o "Alterar").
  function podeDuplicarExterno (lida, documento) {
    return Boolean(lida && lida.linkIncluir && documento && !documento.feitoNoSei && documento.linkAlterar)
  }

  // Campos do "Alterar Documento Externo" do original que vão para a cópia ([[nome, valor]] → objeto). O
  // arquivo (hdnAnexos) e os números do original (documento, processo) ficam de fora.
  // v0.41.1 (correção, usuário 02/12/2026): a data é a de hoje (hoje, dd/mm/aaaa), não a do original.
  const DO_EXTERNO = ['hdnIdSerie', 'txtNumero', 'txtNomeArvore', 'txtDinValor', 'txtDescricao', 'rdoFormato',
    'selTipoConferencia', 'hdnIdTipoConferencia', 'txtRemetente', 'hdnIdRemetente', 'hdnInteressados', 'hdnDestinatarios', 'hdnAssuntos',
    'txaObservacoes', 'rdoNivelAcesso', 'selGrauSigilo', 'selHipoteseLegal', 'hdnStaNivelAcessoLocal', 'hdnIdHipoteseLegal', 'hdnStaGrauSigilo']
  // v0.41.2 (correção, usuário 03/12/2026: "O SEI não salvou a cópia."): com arquivo, o SEI trava (disabled) o
  // Formato e o Tipo de Conferência do original, e campo travado não é lido; a cópia ia sem Formato e o SEI
  // recusava. travados = esses campos lidos mesmo travados ({ rdoFormato: 'N', rdoNivelAcesso: '0', … }); sem nada, Nato-digital.
  const TRAVAVEIS = ['rdoFormato', 'selTipoConferencia', 'rdoNivelAcesso', 'selHipoteseLegal', 'selGrauSigilo']
  function camposDoExterno (campos, hoje = '', travados = {}) {
    const copia = {}
    if (hoje) copia.txtDataElaboracao = hoje
    for (const [nome, valor] of campos || []) if (DO_EXTERNO.includes(nome)) copia[nome] = valor
    for (const [nome, valor] of campos || []) if (nome === 'selSerie' && !copia.hdnIdSerie && valor && valor !== 'null') copia.hdnIdSerie = valor
    // v0.41.2 (correção 03/12/2026, "Nível de acesso local não informado."): o Nível de Acesso, a Hipótese Legal e
    // o Grau de Sigilo também podem vir travados; o nível vai também no campo escondido do nível local.
    for (const nome of TRAVAVEIS) if (!copia[nome] && travados[nome]) copia[nome] = travados[nome]
    if (!copia.rdoFormato) copia.rdoFormato = 'N'
    if (copia.rdoFormato !== 'D') delete copia.selTipoConferencia
    if (copia.rdoNivelAcesso && !copia.hdnStaNivelAcessoLocal) copia.hdnStaNivelAcessoLocal = copia.rdoNivelAcesso
    return copia
  }

  const api = { TRAVAVEIS, podeDuplicar, podeDuplicarExterno, camposDoExterno, acharTipo, lerListaDoCampo, listaDoCampo, semRepetidos, nivelACopiar, numeroDoDocumento }
  if (no) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { duplicarDocumento: api })
})(globalThis)
