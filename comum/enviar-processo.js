// v0.63.0 (spec enviar-financeiro): regras do botão que abre "Enviar Processo" com a unidade já escolhida, sem
// tocar na página: quando o botão aparece, os avisos do pagamento e a unidade de destino.
(function (raiz) {
  const no = typeof module !== 'undefined' && module.exports
  const { normalizar } = no ? require('./sicaf-cnpj.js') : raiz.ExtensaoIFTO.regrasSicafCnpj
  const { ehFolha, tipoNaArvore, ultimoBloco } = no ? require('./sicaf-arvore.js') : raiz.ExtensaoIFTO.regrasSicafArvore

  // O que falta num envio das configurações; lista vazia = pode mostrar o botão.
  function faltaNoEnvio (envio) {
    const vazio = valor => !String(valor || '').trim()
    return [
      vazio(envio?.nome) && 'o nome',
      vazio(envio?.setor) && 'o setor',
      !(envio?.tipos || []).length && 'o tipo de processo',
      vazio(envio?.destino) && 'a unidade de destino'
    ].filter(Boolean)
  }
  // Sigla e tipo comparados inteiros, sem olhar maiúsculas, acentos e espaços a mais.
  const mesmoTexto = (a, b) => normalizar(a) === normalizar(b)
  const tipoDoEnvio = (envio, tipoProcesso) => (envio.tipos || []).some(tipo => mesmoTexto(tipo, tipoProcesso))

  // O que dá para saber sem abrir pastas: envio completo, unidade, tipo e o "Enviar Processo" do SEI.
  function envioServe (envio, unidade, lida) {
    return Boolean(!faltaNoEnvio(envio).length && mesmoTexto(envio.setor, unidade) && lida?.processoAberto && lida.linkEnviar && tipoDoEnvio(envio, lida.tipoProcesso))
  }
  // Com a caixa "Só em processo com Folha de Encaminhamento", a árvore lida precisa ter uma.
  const mostraBotao = (envio, unidade, lida) => envioServe(envio, unidade, lida) && (!envio.soComFolha || lida.documentos.some(ehFolha))

  // ---------- Avisos do pagamento ----------
  const semArquivo = doc => !doc.temArquivo && !doc.feitoNoSei && !doc.email
  const PEDEM_ARQUIVO = ['sicaf', 'consulta', 'tcu', 'anexo', 'nota']
  const tipoDe = doc => tipoNaArvore(doc.rotulo)

  // documentos: os da árvore, sem os cancelados, na ordem. inteiro: o começo do último bloco foi lido; sem ele,
  // "sem Sicaf ou Consulta" não é certo e fica de fora. Devolve [{ id, titulo, documentos }].
  function avisosDoPagamento (documentos, { inteiro = true } = {}) {
    const bloco = ultimoBloco(documentos)
    if (!bloco) return []
    const lista = documentos
    const doBloco = lista.slice(bloco.inicio, bloco.fim + 1)
    const doBlocoEmDiante = lista.slice(bloco.inicio)
    const semAssinatura = [lista[bloco.fim], ...doBloco.filter(doc => tipoDe(doc) === 'ateste')].filter(doc => doc.feitoNoSei && !doc.assinaturas.length)
    const comArquivo = (...tipos) => doBlocoEmDiante.some(doc => tipos.includes(tipoDe(doc)) && doc.temArquivo)
    const faltam = []
    if (inteiro && doBloco.some(doc => tipoDe(doc) === 'nota')) {
      if (!comArquivo('sicaf')) faltam.push('Sicaf')
      if (!comArquivo('consulta', 'tcu')) faltam.push('Consulta')
    }
    return [
      { id: 'nota-depois', titulo: 'Nota depois da última Folha de Encaminhamento', documentos: lista.slice(bloco.fim + 1).filter(doc => tipoDe(doc) === 'nota') },
      { id: 'sem-assinatura', titulo: 'Sem assinatura', documentos: semAssinatura },
      { id: 'sem-pdf', titulo: 'Sem PDF', documentos: doBlocoEmDiante.filter(doc => PEDEM_ARQUIVO.includes(tipoDe(doc)) && semArquivo(doc)) },
      { id: 'sem-consultas', titulo: `Há nota e não há ${faltam.join(' nem ')} com arquivo`, documentos: faltam.length ? doBloco.filter(doc => tipoDe(doc) === 'nota') : [] }
    ].filter(aviso => aviso.documentos.length)
  }

  // ---------- Unidade de destino ----------
  // Corpo do pedido da busca de unidade do SEI, em UTF-8 (o SEI a chama assim).
  const corpoDaBusca = (destino, idOrgao) => new URLSearchParams({ palavras_pesquisa: String(destino || '').trim(), id_orgao: idOrgao || '', unidade_atual: '0' }).toString()
  // Entre os resultados [{ id, descricao }], o único cuja sigla (antes de " - ") é o destino; senão null.
  function unidadeDaBusca (resultados, destino) {
    const achadas = (resultados || []).filter(item => mesmoTexto(String(item.descricao).split(' - ')[0], destino))
    return achadas.length === 1 ? { id: achadas[0].id, nome: achadas[0].descricao } : null
  }
  // A lista do campo com a unidade a mais; null se ela já está lá (não muda nada).
  const comUnidade = (lista, unidade) => lista.some(item => item.id === unidade.id) ? null : [...lista, unidade]

  const api = { faltaNoEnvio, envioServe, mostraBotao, avisosDoPagamento, corpoDaBusca, unidadeDaBusca, comUnidade }
  if (no) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { enviarProcesso: api })
})(globalThis)
