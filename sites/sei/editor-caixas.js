// v0.37.0 (spec numeracao-caixas-ocultas): roda DENTRO da página do editor do SEI 5 (a parte de fundo o coloca
// com scripting.executeScript, world MAIN, junto com comum/numeracao-digitada.js e sites/sei/editor-numeracao.js,
// de onde vem acharEditor). Acha as caixas escondidas (<div> sem atributos, "htmlDiv" no modelo do editor) que
// quebram a numeração automática e os parágrafos com número digitado à mão; tira as caixas e converte os
// números só com o clique da pessoa, no modelo do editor (um Ctrl+Z desfaz; comentários e marcas ficam).
// Nunca salva.
(function (raiz) {
  const regras = () => raiz.ExtensaoIFTO.numeracaoDigitada
  const ajuda = () => raiz.ExtensaoIFTO.editorNumeracao
  const OBJETO = '￼'
  const ASSUNTO = 'caixas escondidas'
  const { noEditor, falhaNoEditor, vigiarEditor, esperar, raizEditavel, textoDoModelo } = raiz.ExtensaoIFTO.ajudas
  let editorPreparado = null
  let achados = new Map()

  async function editor () {
    if (editorPreparado) return editorPreparado
    editorPreparado = await ajuda().acharEditor()
    return editorPreparado
  }

  // Partes do texto que a pessoa pode editar (o cabeçalho e a assinatura costumam ser só leitura).
  function raizesEditaveis (ed) {
    return ed.model.document.getRootNames().filter(nome => raizEditavel(ed, nome))
  }

  function caixasQueAtrapalham (ed) {
    const r = regras()
    const caixas = []
    for (const nome of raizesEditaveis(ed)) {
      for (const { item } of ed.model.createRangeIn(ed.model.document.getRoot(nome))) {
        if (!item.is('element', 'htmlDiv')) continue
        const estilosDentro = []
        for (const { item: dentro } of ed.model.createRangeIn(item)) {
          if (dentro.is('element', 'paragraph') && dentro.hasAttribute('estilo')) estilosDentro.push(dentro.getAttribute('estilo'))
        }
        if (r.caixaQueAtrapalha({ atributos: [...item.getAttributeKeys()], estilosDentro })) caixas.push(item)
      }
    }
    return caixas
  }

  // Tira as caixas (de dentro para fora), deixando os parágrafos no mesmo lugar e com os mesmos estilos.
  function tirarCaixasCom (escritor, ed, caixas) {
    let tiradas = 0
    for (const caixa of [...caixas].reverse()) {
      const pai = caixa.parent
      if (!pai || !caixa.root || !caixa.root.rootName) continue
      const cabe = [...caixa.getChildren()].every(filho => ed.model.schema.checkChild(pai, filho))
      if (!cabe) continue
      escritor.unwrap(caixa)
      tiradas += 1
    }
    return tiradas
  }

  // Texto do parágrafo, com cada objeto (bloco de estilo, imagem, quebra de linha) como um caractere só, para as
  // posições baterem com as do modelo.
  const textoDoParagrafoDoEditor = p => textoDoModelo(p, OBJETO)
  const dentroDeTabela = p => Boolean(p.findAncestor && p.findAncestor('tableCell'))

  function numeroDoParagrafo (p) {
    const texto = textoDoParagrafoDoEditor(p)
    const pular = texto.length - texto.replace(/^￼+/, '').length
    const lido = regras().lerNumeroDigitado(texto.slice(pular))
    return lido ? { ...lido, pular, resto: texto.slice(pular + lido.tamanho) } : null
  }

  // D4: o SEI só deixa cada estilo nas partes da lista dele ("permitidoEm"). Sem a lista, deixa.
  function estiloPermitido (ed, estilo, nomeDaRaiz) {
    if (!ed.plugins.has('EstiloEditing')) return true
    const item = ed.plugins.get('EstiloEditing').estilos[estilo]
    if (!item) return false
    return !Array.isArray(item.permitidoEm) || !item.permitidoEm.length || item.permitidoEm.includes(nomeDaRaiz)
  }
  function estiloNovo (ed, nivel, nomeDaRaiz) {
    const r = regras()
    for (const familia of ['nivel', 'edital']) {
      const estilo = r.estiloPara(nivel, familia)
      if (estilo && estiloPermitido(ed, estilo, nomeDaRaiz)) return { estilo, familia }
    }
    return { estilo: '', familia: '' }
  }

  // Lista os parágrafos com número digitado e o número que a numeração automática vai mostrar depois.
  function listarCom (ed) {
    const r = regras()
    achados = new Map()
    const lista = []
    for (const nomeDaRaiz of raizesEditaveis(ed)) {
      const niveis = []
      const daRaiz = []
      for (const { item } of ed.model.createRangeIn(ed.model.document.getRoot(nomeDaRaiz))) {
        if (!item.is('element', 'paragraph')) continue
        const estilo = item.getAttribute('estilo')
        const nivel = r.nivelDoEstilo(estilo)
        if (nivel !== null) { niveis.push(nivel); continue }
        const lido = !r.ehNumerado(estilo) && !dentroDeTabela(item) ? numeroDoParagrafo(item) : null
        if (!lido) { niveis.push(null); continue }
        const novo = estiloNovo(ed, lido.nivel, nomeDaRaiz)
        daRaiz.push({ posicao: niveis.length, item, lido, novo })
        niveis.push(novo.estilo ? lido.nivel : null)
      }
      const numeros = r.numerar(niveis)
      for (const { posicao, item, lido, novo } of daRaiz) {
        const id = 'n' + (achados.size + 1)
        achados.set(id, { item, numero: lido.numero })
        lista.push({
          id,
          numero: lido.numero,
          texto: lido.resto.replace(/￼/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70),
          estilo: novo.estilo,
          familia: novo.familia,
          ficara: numeros[posicao]
        })
      }
    }
    return lista
  }

  function contar (ed) {
    return { caixas: caixasQueAtrapalham(ed).length, digitados: listarCom(ed).filter(item => item.estilo).length }
  }

  function mostrarAviso (resultado) {
    raiz.postMessage({ extensaoIftoCaixas: true, ...resultado }, raiz.location.origin)
  }

  function preparar () {
    return noEditor(ASSUNTO, editor, ed => {
      vigiarEditor(ed, '__extensaoIftoCaixas', ASSUNTO, () => mostrarAviso(contar(ed)))
      const resultado = contar(ed)
      mostrarAviso(resultado)
      return { ok: true, erro: '', ...resultado }
    }, 'O editor do SEI não abriu a tempo.')
  }

  function tirar () {
    return noEditor(ASSUNTO, editor, ed => {
      const caixas = caixasQueAtrapalham(ed)
      let tiradas = 0
      ed.model.change(escritor => { tiradas = tirarCaixasCom(escritor, ed, caixas) })
      if (caixas.length && !tiradas) return falhaNoEditor(ASSUNTO, 'O editor não deixou tirar o texto das caixas.')
      return { ok: true, erro: '', tiradas, ...contar(ed) }
    })
  }

  function listar () {
    return noEditor(ASSUNTO, editor, ed => ({ ok: true, erro: '', caixas: caixasQueAtrapalham(ed).length, itens: listarCom(ed) }))
  }

  // v0.37.0: também usado pela "Remover Formatação da AGU" (alvo = elemento ou trecho do modelo do editor).
  // Leva o editor até o alvo e o destaca por um instante (um contorno por cima, sem mexer no texto).
  async function destacar (ed, alvo) {
    const ehTrecho = Boolean(alvo && alvo.start && alvo.end)
    const vivo = ehTrecho ? alvo.root && alvo.root.rootName : alvo && alvo.root && alvo.root.rootName
    if (!vivo) return falhaNoEditor(ASSUNTO, 'Esse trecho não está mais no texto.')
    let caixa = null
    if (ehTrecho) {
      const intervalo = ed.editing.view.domConverter.viewRangeToDom(ed.editing.mapper.toViewRange(alvo))
      caixa = intervalo && { rolar: () => (intervalo.startContainer.parentElement || intervalo.startContainer).scrollIntoView({ block: 'center' }), lugar: () => intervalo.getBoundingClientRect() }
    } else {
      const vista = ed.editing.mapper.toViewElement(alvo)
      const elemento = vista && ed.editing.view.domConverter.mapViewToDom(vista)
      caixa = elemento && { rolar: () => elemento.scrollIntoView({ block: 'center' }), lugar: () => elemento.getBoundingClientRect() }
    }
    if (!caixa) return falhaNoEditor(ASSUNTO, 'Não encontrei esse trecho na tela.')
    caixa.rolar()
    await esperar(350)
    const lugar = caixa.lugar()
    const marca = document.createElement('div')
    marca.style.cssText = `position:fixed;left:${lugar.left - 4}px;top:${lugar.top - 3}px;width:${lugar.width + 8}px;height:${lugar.height + 6}px;` +
      'border:3px solid #7A4B00;border-radius:4px;background:rgba(122,75,0,.10);pointer-events:none;z-index:99999;'
    document.body.append(marca)
    setTimeout(() => marca.remove(), 2500)
    return { ok: true, erro: '' }
  }

  function irPara (id) {
    return noEditor(ASSUNTO, async () => achados.get(id) && await editor(), ed => destacar(ed, achados.get(id).item), 'Esse parágrafo não está mais no texto.')
  }

  // Converte os parágrafos marcados: tira as caixas escondidas (sem isso a numeração sai errada), tira o número
  // digitado e os espaços depois dele e põe o estilo numerado. Tudo numa mudança só (um Ctrl+Z desfaz).
  function converter (ids) {
    return noEditor(ASSUNTO, editor, ed => {
      const lista = listarCom(ed)
      const porNumero = new Map(lista.map(item => [item.id, item]))
      const escolhidos = (ids || []).map(id => ({ ...achados.get(id), ...porNumero.get(id) })).filter(item => item.item && item.estilo)
      let convertidos = 0
      let tiradas = 0
      ed.model.change(escritor => {
        tiradas = tirarCaixasCom(escritor, ed, caixasQueAtrapalham(ed))
        for (const { item, estilo } of escolhidos) {
          const lido = numeroDoParagrafo(item)
          if (!lido) continue
          escritor.remove(escritor.createRange(escritor.createPositionAt(item, lido.pular), escritor.createPositionAt(item, lido.pular + lido.tamanho)))
          escritor.removeAttribute('isLegacy', item)
          escritor.setAttribute('estilo', estilo, item)
          convertidos += 1
        }
      })
      return { ok: true, erro: '', convertidos, tiradas, edital: escolhidos.filter(item => item.familia === 'edital').length, ...contar(ed) }
    })
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { editorCaixas: { preparar, tirar, listar, irPara, converter, raizesEditaveis, textoDoParagrafoDoEditor, destacar } })
})(globalThis)
