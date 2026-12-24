// v0.46.0 (spec conferir-incluidos): depois de incluir 2 ou mais documentos de uma vez, uma janelinha com
// "Anterior" e "Próximo" para a pessoa ver cada um à direita, sem procurar na árvore. Só na página principal do SEI.
// Não grava nada: fechar (×, Esc ou "Fechar") só tira a janela.
(function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Conferir incluídos') // v0.49.0 (spec mensagens-console)
  if (window.top !== window) return
  const { janela } = globalThis.ExtensaoIFTO
  if (!janela) return
  const { criar } = janela
  const TITULO = 'Conferir os documentos incluídos'
  let aberta = null

  // ids: documentos na ordem da árvore. nomeDe(id): nome na árvore ('' se ainda não dá para ler).
  // abrirDocumento(id): abre o documento à direita e só termina quando abriu ou falhou. jaAberto: id que já está à direita.
  function abrir ({ ids, nomeDe, abrirDocumento, jaAberto }) {
    if (!Array.isArray(ids) || ids.length < 2) return null
    fechar()
    let posicao = 0
    let ocupado = false
    log('conferir incluídos:', ids.length, 'documentos', JSON.stringify(ids))
    const nome = criar('p')
    const contagem = criar('p', { className: 'apoio' })
    // v0.60.11: janela de apoio: espera a do resultado da inclusão e a "Avisar a empresa" fecharem.
    const minha = janela.abrir({ titulo: TITULO, conteudo: [nome, contagem], botoes: [], soSozinha: true, aoFechar: () => { if (aberta === minha) aberta = null } })
    aberta = minha

    function mostrar () {
      const id = ids[posicao]
      nome.textContent = nomeDe(id) || 'Documento ' + id
      contagem.textContent = `${posicao + 1} de ${ids.length}`
      const ultimo = posicao === ids.length - 1
      minha.trocarBotoes([
        { texto: '◀ Anterior', aoClicar: () => ir(posicao - 1) },
        ultimo
          ? { texto: 'Fechar', tipo: 'principal', aoClicar: j => { log('conferir incluídos: conferência terminada.'); j.fechar() } }
          : { texto: 'Próximo ▶', tipo: 'principal', aoClicar: () => ir(posicao + 1) }
      ])
      minha.botoes[0].disabled = ocupado || posicao === 0
      if (!ultimo) minha.botoes[1].disabled = ocupado
    }
    async function ir (novo) {
      if (ocupado || novo < 0 || novo >= ids.length) return
      posicao = novo
      ocupado = true
      mostrar()
      log('conferir incluídos: abrindo', posicao + 1, 'de', ids.length, '(documento', ids[posicao] + ')')
      try { await abrirDocumento(ids[posicao]) } catch (erro) { log.erro('conferir incluídos: o documento', ids[posicao], 'não abriu:', erro && erro.message) }
      ocupado = false
      if (aberta === minha) mostrar()
    }
    mostrar()
    if (String(jaAberto) !== String(ids[0])) ir(0)
    return minha
  }

  function fechar () {
    if (!aberta) return
    const antiga = aberta
    aberta = null
    antiga.fechar()
  }

  globalThis.ExtensaoIFTO.conferirIncluidos = { abrir, fechar }
})()
