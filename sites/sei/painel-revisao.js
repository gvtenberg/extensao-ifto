// v0.37.0 (spec numeracao-caixas-ocultas, D5): painel de revisão à esquerda da janela do editor, usado antes de
// mudar várias partes do texto de uma vez (números digitados; depois, "Remover Formatação da AGU"). Lista cada
// mudança já marcada; o clique numa linha leva o editor até ela; quem desmarca mantém aquela parte. Abre só pelo
// clique da pessoa (janela da extensão nunca abre sozinha, 26/11/2026). Sem fundo escuro: a página continua rolando.
(function (raiz) {
  const log = globalThis.ExtensaoIFTO.registro.criar('Painel de revisão') // v0.49.0 (spec mensagens-console)
  // v0.43.0 (spec quadro-unico-e-cores, etapa 4): o quadro (topo, IFTO, –, ×, Esc, foco, cores) vem de comum/quadro.js.
  const ESTILO = `
    /* v0.43.0 (usuário, 04/12/2026): à direita, como todas as janelas; altura fixa (o lugar livre é procurado pelo alto). */
    .janela { z-index: 100001; top: 100px; right: 16px; height: calc(100vh - 116px); width: min(400px, calc(100vw - 32px)); max-height: none; font-size: 13px; line-height: 1.4; }
    .janela.recolhida { height: auto; }
    .corpo { flex: 1; display: flex; flex-direction: column; padding: 0; overflow: hidden; }
    .explicacao { padding: 4px 12px 6px; }
    .todos { display: flex; gap: 12px; padding: 0 12px 6px; }
    .todos button { border: 0; background: none; padding: 0; color: var(--marca); text-decoration: underline; cursor: pointer; font: inherit; }
    .lista { flex: 1; overflow-y: auto; border-top: 1px solid var(--linha); margin: 0; padding: 0; list-style: none; }
    .lista li { display: flex; gap: 6px; align-items: flex-start; padding: 6px 12px; border-bottom: 1px solid var(--linha); }
    .lista li.desligado { color: var(--texto-2); }
    .lista input { margin-top: 3px; accent-color: var(--marca); }
    .ir { flex: 1; border: 0; background: none; padding: 0; text-align: left; font: inherit; color: inherit; cursor: pointer; }
    .ir:hover .texto { text-decoration: underline; }
    .detalhe { display: block; font-size: 12px; color: var(--texto-2); }
    .destaque { color: var(--pendente); font-weight: 600; }
    .botoes p { flex-basis: 100%; }
    .botoes p.erro { color: var(--erro); }
    .botoes p.ok { color: var(--ok); font-weight: 600; }
    .botoes button.acao.principal { flex: 1; }
    @media print { :host { display: none !important; } }
  `
  const { criarElemento: criar } = globalThis.ExtensaoIFTO.ajudas
  let aberto = null

  // itens: [{ id, texto, detalhe, destaque, desligado }]. aoIr(id) e aoConfirmar(ids) devolvem promessas.
  // Devolve { fechar, mostrar(classe, frase) }.
  function abrirPainel ({ titulo, explicacao, itens, rotuloDoBotao, aoIr, aoConfirmar }) {
    if (aberto) aberto.fechar()
    // Fechar (× ou Esc) não muda nada no texto.
    const quadro = raiz.ExtensaoIFTO.quadro.criarQuadro({ titulo, recolher: true, estilo: ESTILO, pai: null, aoFechar: () => { if (aberto === api) aberto = null } })
    const { hospedeiro } = quadro
    hospedeiro.dataset.extensaoIfto = 'painel-revisao'
    const marcarTodos = criar('button', { type: 'button', textContent: 'Marcar todos' })
    const desmarcarTodos = criar('button', { type: 'button', textContent: 'Desmarcar todos' })
    const todos = criar('div', { className: 'todos' })
    todos.append(marcarTodos, desmarcarTodos)
    const lista = criar('ul', { className: 'lista' })
    const caixas = []
    for (const item of itens) {
      const linha = criar('li', { className: item.desligado ? 'desligado' : '' })
      const marcar = criar('input', { type: 'checkbox', checked: !item.desligado, disabled: Boolean(item.desligado) })
      marcar.dataset.id = item.id
      marcar.setAttribute('aria-label', item.texto)
      const ir = criar('button', { type: 'button', className: 'ir', title: 'Mostrar no texto' })
      ir.append(criar('span', { className: 'texto', textContent: item.texto }))
      if (item.detalhe) ir.append(criar('span', { className: 'detalhe' + (item.destaque ? ' destaque' : ''), textContent: item.detalhe }))
      ir.addEventListener('click', () => { Promise.resolve(aoIr && aoIr(item.id)).catch(() => {}) })
      linha.append(marcar, ir)
      lista.append(linha)
      if (!item.desligado) caixas.push(marcar)
    }
    const mensagem = criar('p', { hidden: true })
    const botao = criar('button', { type: 'button', className: 'acao principal', textContent: rotuloDoBotao })
    quadro.barra.append(mensagem, botao)
    quadro.corpo.append(criar('p', { className: 'explicacao', textContent: explicacao }), todos, lista)
    document.body.append(hospedeiro)
    quadro.focar()

    const atualizar = () => {
      const marcados = caixas.filter(caixa => caixa.checked).length
      botao.disabled = !marcados
      botao.textContent = `${rotuloDoBotao} (${marcados})`
    }
    lista.addEventListener('change', atualizar)
    marcarTodos.addEventListener('click', () => { for (const caixa of caixas) caixa.checked = true; atualizar() })
    desmarcarTodos.addEventListener('click', () => { for (const caixa of caixas) caixa.checked = false; atualizar() })
    atualizar()

    const mostrar = (classe, frase) => {
      mensagem.className = classe
      mensagem.textContent = frase
      mensagem.hidden = false
    }
    const api = { fechar: () => quadro.fechar(), mostrar }
    botao.addEventListener('click', async () => {
      botao.disabled = true
      const ids = caixas.filter(caixa => caixa.checked).map(caixa => caixa.dataset.id)
      try {
        await aoConfirmar(ids)
      } catch (erro) {
        log.erro('painel de revisão: não consegui mudar o texto:', erro.message); mostrar('erro', 'Não consegui mudar o texto. Nada foi salvo. Atualize a página (F5) e tente de novo.')
        botao.disabled = false
      }
    })
    aberto = api
    return api
  }

  // v0.57.2: o caminho igual dos avisos que listam o que vai mudar no texto (números digitados, marcas da AGU): lê a
  // lista com pedir('listar'), abre o painel e, ao confirmar, pede pedir(verbo, ids). "assunto": "os números digitados"
  // (para o console); "verbo": 'converter' ou 'remover' (a ação e a frase de erro); "aoOcupar(sim)" avisa quem espera
  // o painel; "aoConcluir(resposta)" roda depois de o painel fechar. Nada é salvo.
  async function revisarNoEditor ({ aviso, log, pedir, assunto, verbo, titulo, explicacao, itens, rotuloDoBotao, aoOcupar = () => {}, aoConcluir }) {
    aviso.botao.disabled = true
    let lido
    try {
      lido = await pedir('listar')
    } catch (erro) {
      lido = { ok: false, erro: erro.message }
    } finally {
      aviso.botao.disabled = false
    }
    if (!lido || !lido.ok) { log.erro(`não consegui listar ${assunto}:`, lido && lido.erro); aviso.mostrar('erro', 'Não consegui ler o texto. ' + ((lido && lido.erro) || '')); return null }
    const painel = abrirPainel({
      titulo,
      explicacao: explicacao(lido),
      itens: itens(lido),
      rotuloDoBotao,
      aoIr: id => pedir('ir', id),
      aoConfirmar: async ids => {
        aoOcupar(true)
        let resposta
        try {
          resposta = await pedir(verbo, ids)
        } catch (erro) {
          resposta = { ok: false, erro: erro.message }
        } finally {
          aoOcupar(false)
        }
        if (!resposta || !resposta.ok) { log.erro(`não consegui ${verbo}:`, resposta && resposta.erro); painel.mostrar('erro', `Não consegui ${verbo}. ` + ((resposta && resposta.erro) || '') + ' Nada foi salvo.'); return }
        painel.fechar()
        aoConcluir(resposta)
      }
    })
    return painel
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { painelRevisao: { abrirPainel, revisarNoEditor } })
})(globalThis)
