// v0.61.0 (spec melhorias-pequenas-sei, etapa 5; V2, V6): escolher vários documentos na própria árvore do processo.
// Caixas ao lado dos documentos das pastas ABERTAS (a extensão nunca abre pasta), uma caixa por pasta aberta e uma
// janela com "Marcar todos", o botão da ação e "Cancelar". Nada fica guardado. Só na página principal do SEI.
(function () {
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('escolher na árvore')
  const { criarElemento: criar } = ExtensaoIFTO.ajudas
  const MARCA = 'data-extensao-ifto-escolha'
  const SEM_RESPOSTA = 'O SEI não respondeu sobre esta pasta.'
  let encerrarAnterior = () => {}

  const quadroDaArvore = () => document.getElementById('ifrArvore')
  const arvoreNaTela = () => {
    try {
      const arvore = quadroDaArvore().contentDocument
      return arvore && arvore.body ? arvore : null
    } catch (erro) { return null }
  }
  // Pasta fechada: o SEI esconde o <div> dela.
  const aberta = elemento => {
    for (let pai = elemento; pai; pai = pai.parentElement) if (pai.style && pai.style.display === 'none') return false
    return true
  }

  // estado(documento): { motivo: por que a caixa fica desligada ('' = pode), dica }.
  // Devolve { lida, documentos (na ordem da árvore), janela } no clique do botão da ação, ou null se desistiu.
  function escolher ({ titulo, textoDoBotao, estado }) {
    encerrarAnterior()
    const primeira = ExtensaoIFTO.seiPedidos.arvoreAberta()
    if (!primeira) return Promise.resolve(null)
    const idProcesso = primeira.idProcesso
    let lida = primeira
    const marcados = new Set()
    const pastasPedidas = new Map() // número da pasta → 'lendo' | 'falhou'
    let terminado = false
    let observador = null
    let espera = null

    return new Promise(resolve => {
      const contagem = criar('p', { className: 'apoio' })
      const janela = ExtensaoIFTO.janela.abrir({
        titulo,
        conteudo: [criar('p', { textContent: 'Marque os documentos na árvore do processo. Abra uma pasta para ver as caixas dela.' }), contagem],
        aoCancelar: () => encerrar(null),
        aoFechar: () => encerrar(null)
      })
      janela.trocarBotoes([
        { texto: 'Marcar todos', aoClicar: () => { for (const caixa of caixasNaTela('documento')) if (!caixa.disabled) marcados.add(caixa.value); desenhar() } },
        { texto: textoDoBotao(0), tipo: 'principal', aoClicar: confirmar },
        { texto: 'Cancelar', aoClicar: j => j.cancelar() }
      ])

      const caixasNaTela = tipo => [...(arvoreNaTela() ? arvoreNaTela().querySelectorAll(`input[${MARCA}="${tipo}"]`) : [])]
      const documentos = () => [...lida.documentos, ...(lida.cancelados || []).map(doc => ({ ...doc, cancelado: true }))]
      const motivoDe = documento => documento.cancelado ? 'Documento cancelado.' : estado(documento).motivo

      function atualizarJanela () {
        contagem.textContent = marcados.size === 1 ? '1 marcado' : `${marcados.size} marcados`
        const botao = janela.botoes[1]
        if (botao) { botao.textContent = textoDoBotao(marcados.size); botao.disabled = marcados.size === 0 }
      }

      function caixaEm (arvore, ancora, tipo, valor) {
        let caixa = ancora.previousElementSibling
        if (caixa && caixa.getAttribute(MARCA) === tipo) return caixa
        caixa = arvore.createElement('input')
        caixa.type = 'checkbox'
        caixa.value = valor
        caixa.setAttribute(MARCA, tipo)
        caixa.style.cssText = 'margin:0 3px 0 0;vertical-align:middle;cursor:pointer'
        caixa.addEventListener('click', evento => {
          evento.stopPropagation()
          const dasQuais = tipo === 'pasta' ? daPasta(valor).filter(doc => !motivoDe(doc)).map(doc => doc.id) : [valor]
          for (const id of dasQuais) if (caixa.checked) marcados.add(id); else marcados.delete(id)
          desenhar()
        })
        ancora.before(caixa)
        return caixa
      }
      const daPasta = numero => documentos().filter(doc => doc.pasta === 'PASTA' + numero)

      // Os documentos de uma pasta que a pessoa abriu depois: pede ao SEI só essa pasta.
      async function lerPasta (numero) {
        if (pastasPedidas.has(numero)) return
        pastasPedidas.set(numero, 'lendo')
        try {
          const nova = await ExtensaoIFTO.menuDocumento.arvoreCompleta(lida, numero)
          const chegaram = nova.documentos.filter(doc => doc.pasta === 'PASTA' + numero)
          // Só os desta pasta: outra pasta pode ter chegado enquanto o SEI respondia.
          lida = { ...lida, documentos: [...lida.documentos.filter(doc => doc.pasta !== 'PASTA' + numero), ...chegaram] }
          if (!chegaram.length) throw new Error('o SEI não deu os documentos da pasta')
          pastasPedidas.delete(numero)
        } catch (erro) {
          log.erro('não consegui ler a pasta', numero, '-', erro && erro.message)
          pastasPedidas.set(numero, 'falhou')
        }
        if (!terminado) desenhar()
      }

      // Põe e atualiza as caixas conforme a árvore da tela. Pode ser chamada quantas vezes for preciso.
      function desenhar () {
        if (terminado) return
        const arvore = arvoreNaTela()
        if (!arvore) return
        arvore.addEventListener('keydown', aoTeclar)
        if (observador) observador.disconnect()
        const conhecidos = new Map(documentos().map(doc => [doc.id, doc]))
        for (const ancora of arvore.querySelectorAll('a[id^="anchorImg"]')) {
          const id = (/^anchorImg(\d+)$/.exec(ancora.id) || [])[1]
          if (!id || id === idProcesso || !aberta(ancora)) continue
          const documento = conhecidos.get(id)
          const pasta = ancora.closest('[id^="divPASTA"]')
          const numero = pasta ? Number(pasta.id.replace('divPASTA', '')) : 0
          if (!documento && numero) lerPasta(numero)
          const motivo = documento ? motivoDe(documento) : (pastasPedidas.get(numero) === 'lendo' ? 'Lendo a pasta…' : SEM_RESPOSTA)
          const caixa = caixaEm(arvore, ancora, 'documento', id)
          caixa.disabled = Boolean(motivo)
          caixa.checked = marcados.has(id)
          caixa.title = motivo || estado(documento).dica || ''
        }
        for (const ancora of arvore.querySelectorAll('a[id^="anchorImgPASTA"]')) {
          const numero = Number(ancora.id.replace('anchorImgPASTA', ''))
          const conteudo = arvore.getElementById('divPASTA' + numero)
          if (!conteudo || !aberta(conteudo)) {
            const antiga = ancora.previousElementSibling
            if (antiga && antiga.getAttribute(MARCA)) antiga.remove()
            continue
          }
          const podem = daPasta(numero).filter(doc => !motivoDe(doc))
          const quantos = podem.filter(doc => marcados.has(doc.id)).length
          const caixa = caixaEm(arvore, ancora, 'pasta', String(numero))
          caixa.disabled = !podem.length
          caixa.checked = podem.length > 0 && quantos === podem.length
          caixa.indeterminate = quantos > 0 && quantos < podem.length
          caixa.title = podem.length ? 'Marcar os documentos desta pasta' : (pastasPedidas.get(numero) === 'falhou' ? SEM_RESPOSTA : 'Nenhum documento desta pasta pode ser marcado.')
        }
        atualizarJanela()
        observador = new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(desenhar, 200) })
        observador.observe(arvore.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] })
      }

      // Esc com o foco na árvore (numa caixa) também desiste.
      function aoTeclar (evento) { if (evento.key === 'Escape') janela.cancelar() }

      // Árvore recarregada: as caixas voltam com o que estava marcado. Outro processo: acaba.
      function aoCarregar () {
        const nova = ExtensaoIFTO.seiPedidos.arvoreAberta()
        if (!nova) return
        if (nova.idProcesso !== idProcesso) { janela.cancelar(); return }
        const vieram = new Set(nova.documentos.map(doc => doc.pasta))
        lida = { ...nova, documentos: [...nova.documentos, ...lida.documentos.filter(doc => !vieram.has(doc.pasta))] }
        pastasPedidas.clear()
        desenhar()
      }

      function encerrar (resposta) {
        if (terminado) return
        terminado = true
        clearTimeout(espera)
        if (observador) observador.disconnect()
        quadroDaArvore().removeEventListener('load', aoCarregar)
        if (arvoreNaTela()) arvoreNaTela().removeEventListener('keydown', aoTeclar)
        for (const caixa of [...caixasNaTela('documento'), ...caixasNaTela('pasta')]) caixa.remove()
        resolve(resposta)
      }

      function confirmar () {
        const escolhidos = lida.documentos.filter(doc => marcados.has(doc.id))
          .sort((a, b) => ExtensaoIFTO.sei.numeroDaPasta(a.pasta) - ExtensaoIFTO.sei.numeroDaPasta(b.pasta))
        if (!escolhidos.length) return
        log('escolhidos', escolhidos.length, 'documento(s) para:', titulo)
        janela.aoCancelar = null
        encerrar({ lida, documentos: escolhidos, janela })
      }

      encerrarAnterior = () => janela.cancelar()
      quadroDaArvore().addEventListener('load', aoCarregar)
      desenhar()
    })
  }

  // Um documento de cada vez, com "2 de 5" e "Parar"; uma falha não para os outros (a sessão terminada para).
  async function umPorVez (aberta, lista, verbo, fazer, parou) {
    let pararAqui = false
    const falhas = []
    let feitos = 0
    const andamento = criar('p')
    aberta.trocarConteudo([andamento])
    aberta.trocarBotoes([{ texto: 'Parar', aoClicar: () => { pararAqui = true } }])
    for (const [i, documento] of lista.entries()) {
      if (pararAqui || parou()) return { feitos, falhas, parou: true }
      andamento.textContent = `${verbo} ${i + 1} de ${lista.length}: ${documento.rotulo}`
      try {
        await fazer(documento)
        feitos++
      } catch (erro) {
        log.erro(documento.rotulo, '-', erro && erro.message)
        falhas.push(`${documento.rotulo}: ${erro.message}`)
        if (erro.pararTudo) return { feitos, falhas, parou: true }
      }
    }
    return { feitos, falhas, parou: false }
  }

  ExtensaoIFTO.escolherNaArvore = escolher
  ExtensaoIFTO.umPorVez = umPorVez
})()
