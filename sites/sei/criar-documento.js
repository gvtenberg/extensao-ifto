// v0.61.0 (spec melhorias-pequenas-sei, etapa 7): o Salvar de um documento novo feito no SEI, sem abrir a tela
// (saiu de sites/sei/compras-ifto.js, para servir também a "Duplicar vários documentos").
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('documento novo')
  // Envia o formulário UMA vez. Devolve { resposta, links } (links do editor, do texto e o número interno).
  // erro.recusado: o SEI devolveu o formulário ou a sessão terminou (não criou). Outro erro: não se sabe se criou.
  async function salvar (formulario, endereco, novos, nomeDoTipo) {
    const { seiPedidos, documentosPagamento, comprasIfto } = ExtensaoIFTO
    log('enviando o Salvar de um documento novo do tipo', nomeDoTipo)
    const resposta = await seiPedidos.enviar(formulario, endereco, { ...novos, hdnFlagDocumentoCadastro: '2' })
    // Se o SEI devolve o formulário de novo, não criou (a mensagem do SEI explica).
    if (seiPedidos.lerHtml(resposta.html).getElementById('frmDocumentoCadastro')) {
      throw Object.assign(new Error(documentosPagamento.mensagemDoSei(resposta.html) || `O SEI não criou o documento "${nomeDoTipo}".`), { recusado: true })
    }
    const links = comprasIfto.linksDoDocumento(resposta.html, resposta.endereco)
    // v0.66.7: tela de entrada, página de erro ou desconhecida, sem link nenhum: não é documento criado.
    if (!links.urlEditor && !links.linkVer) {
      const erro = seiPedidos.erroNaResposta(resposta)
      if (erro) throw erro
      if (!links.idDocumento) throw new Error('página desconhecida, sem o link do documento')
    }
    return { resposta, links }
  }

  // v0.66.7: o Salvar ficou sem resposta (queda, erro do SEI): procura o documento na árvore, sem enviar outra vez.
  // Ids da árvore de agora, para comparar depois; null se não deu para ler.
  const documentosDoSei = lida => ExtensaoIFTO.seiPedidos.lerArvoreAtual(lida).then(atual => atual && atual.documentos)
    .catch(erro => { log.erro('não consegui reler a árvore:', erro && erro.message); return null })
  const idsNaArvore = async lida => (await documentosDoSei(lida))?.map(doc => doc.id) || null
  // antes: ids de antes do Salvar. indicado: o id que o SEI informou, se informou. tipo: o nome na árvore começa com ele (o
  // de outra pessoa, criado na mesma hora, não serve). Devolve o id, null se leu a árvore e não há nenhum novo, ou '' se não dá para saber.
  async function novoNaArvore (lida, antes, { indicado = '', tipo = '' } = {}) {
    const depois = antes ? await documentosDoSei(lida) || [] : []
    const novos = ExtensaoIFTO.sei.novosNaArvore(antes, depois.map(doc => doc.id))
    const comparar = texto => ExtensaoIFTO.ajudas.semAcento(texto).trim().toLowerCase()
    const unico = novos.length === 1 && depois.find(doc => doc.id === novos[0])
    const id = indicado && depois.some(doc => doc.id === indicado) ? indicado : (unico && comparar(unico.rotulo).startsWith(comparar(tipo)) ? unico.id : '')
    log('conferido na árvore:', JSON.stringify({ id, novos: novos.length, leuAntes: Boolean(antes), leuDepois: depois.length > 0 }))
    return !id && antes && depois.length && !novos.length ? null : id
  }
  // O erro de quando não dá para saber. acao: 'incluiu o documento', 'criou a cópia'…
  const naoSei = acao => Object.assign(new Error(`Não sei se o SEI ${acao}. Confira no processo antes de tentar novamente.`), { duvida: true })
  // v0.66.7 (usuário, 26/12/2026): faz o Salvar (pedir) UMA vez e devolve o que ele devolver; sem resposta, { id } do documento
  // achado na árvore, ou o erro naoSei (sem antes, não procura: documento que já existia). A recusa segue como veio; a página
  // de erro do SEI (erro.doSei) também, se a árvore mostra que nada entrou.
  async function salvarOuProcurar (pedir, lida, antes, acao, tipo) {
    try { return await pedir() } catch (erro) {
      if (erro.recusado) throw erro
      log.erro('o SEI não confirmou o Salvar:', erro.message)
      const id = await novoNaArvore(lida, antes, { tipo })
      if (id) return { id }
      throw erro.doSei && id === null ? erro : naoSei(acao)
    }
  }
  ExtensaoIFTO.documentoNovo = { salvar, idsNaArvore, novoNaArvore, salvarOuProcurar, naoSei }
})()
