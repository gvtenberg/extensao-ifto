// v0.29.0 (spec todos-os-estilos): roda DENTRO da página do editor do SEI 5 (a parte de fundo o coloca com
// scripting.executeScript, world MAIN, junto com comum/todos-os-estilos.js e sites/sei/editor-numeracao.js, de
// onde vêm acharEditor e porBloco). Junta à lista de estilos do editor (plugin "EstiloEditing") os estilos que o tipo de
// documento não tem, só nas partes do texto principal, com o CSS na página. Nunca salva.
(function (raiz) {
  const regras = () => raiz.ExtensaoIFTO.todosOsEstilos
  const ajuda = () => raiz.ExtensaoIFTO.editorNumeracao
  const ID_CSS = 'extensao-ifto-estilos-extras'
  let estado = null

  // CSS dos estilos extras na página do editor (o SEI só põe o dos estilos do próprio tipo).
  function porCss (extras, todos, proprios) {
    let elemento = document.getElementById(ID_CSS)
    if (!elemento) {
      elemento = document.createElement('style')
      elemento.id = ID_CSS
      document.head.append(elemento)
    }
    // v0.29.3: mais o fundo cinza na lista, para os estilos do tipo e os extras (como no SEI original).
    elemento.textContent = extras.map(extra => todos[extra.nome].join('\n')).join('\n') + '\n' + regras().fundoNaLista(Object.assign({}, todos, proprios))
  }

  // O editor abriu antes da extensão: parágrafos com classe de estilo extra (de um documento já salvo com ela)
  // ficaram sem estilo. v0.29.3 (T181): o editor do SEI joga fora as classes que não conhece ao abrir, então a
  // extensão lê o texto original que o SEI entregou ao editor (configuração "initialData") e devolve o estilo
  // a cada parágrafo de mesmo texto, na ordem. Sem o original, tenta pelo texto atual (versão antiga).
  const textoDoParagrafoDoEditor = paragrafo => globalThis.ExtensaoIFTO.ajudas.textoDoHtml([...paragrafo.getChildren()].map(filho => (filho.is('$text') || filho.is('$textProxy')) ? filho.data : ' ').join(''), { colar: true })
  function lerDeNovo (editor, extras, raizes) {
    const nomes = extras.map(extra => extra.nome)
    let original = null
    try { original = editor.config.get('initialData') } catch (erro) { original = null }
    const mudancas = {}
    const devolver = []
    for (const nome of raizes) {
      const html = original && typeof original[nome] === 'string' ? original[nome] : editor.getData({ rootName: nome })
      const achados = regras().paragrafosComEstilo(html, nomes)
      if (!achados.length) continue
      const raizDoModelo = editor.model.document.getRoot(nome)
      const paragrafos = []
      for (const { item } of editor.model.createRangeIn(raizDoModelo)) {
        if (item.is('element', 'paragraph')) paragrafos.push(item)
      }
      let inicio = 0
      const antes = devolver.length
      for (const { nome: estilo, texto } of achados) {
        const posicao = paragrafos.findIndex((p, i) => i >= inicio && !p.hasAttribute('estilo') && textoDoParagrafoDoEditor(p) === texto)
        if (posicao < 0) continue
        devolver.push([paragrafos[posicao], estilo])
        inicio = posicao + 1
      }
      if (devolver.length === antes && !original) mudancas[nome] = html
    }
    if (devolver.length) {
      // v0.31.1 (T188): devolver o estilo não é uma mudança da pessoa (o documento salvo no SEI já o tem); se não
      // havia nada a salvar antes, o SEI continua sem pedir para salvar (plugin "Salvar" do editor, resetDirty).
      const salvar = editor.plugins.has('Salvar') ? editor.plugins.get('Salvar') : null
      const semMudancas = salvar && !salvar.isDirty && typeof salvar.resetDirty === 'function'
      editor.model.enqueueChange({ isUndoable: false }, escritor => {
        for (const [paragrafo, estilo] of devolver) {
          escritor.removeAttribute('isLegacy', paragrafo)
          escritor.setAttribute('estilo', estilo, paragrafo)
        }
      })
      if (semMudancas) salvar.resetDirty()
    }
    if (Object.keys(mudancas).length) editor.data.set(mudancas, { batchType: { isUndoable: false } })
  }

  // R4 e R5: "★" antes do nome dos estilos extras na lista e a nota no fim. A lista do SEI é montada pelo
  // editor (só na primeira vez que abre); aqui só se muda o texto que aparece, nunca o nome do estilo.
  function marcarLista (extras) {
    const nomes = new Set(extras.map(extra => extra.nome))
    const r = regras()
    function marcar () {
      for (const lista of document.querySelectorAll('.ck-dropdown__panel .ck-list')) {
        const rotulos = [...lista.querySelectorAll('.ck-list__item .ck-button__label')]
        let temExtra = false
        for (const rotulo of rotulos) {
          const nome = rotulo.textContent.replace(r.ESTRELA, '')
          if (!nomes.has(nome)) continue
          temExtra = true
          if (!rotulo.textContent.startsWith(r.ESTRELA)) rotulo.textContent = r.ESTRELA + nome
        }
        let nota = lista.querySelector('[data-extensao-ifto="nota-estilos"]')
        if (!temExtra) { if (nota) nota.remove(); continue }
        if (!nota) {
          nota = document.createElement('li')
          nota.dataset.extensaoIfto = 'nota-estilos'
          nota.textContent = r.NOTA
          Object.assign(nota.style, { padding: '6px 10px', fontSize: '11px', color: '#5B6660', maxWidth: '260px', whiteSpace: 'normal', borderTop: '1px solid #E2E6E3', listStyle: 'none' })
        }
        if (lista.lastElementChild !== nota) lista.append(nota)
      }
    }
    let espera = null
    const observador = new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(marcar, 30) })
    for (const barra of document.querySelectorAll('.ck-toolbar')) observador.observe(barra, { childList: true, subtree: true })
    marcar()
  }

  // R6: o documento leva um bloco de estilo escondido só com o CSS dos estilos extras em uso, para o documento
  // salvo e o PDF saírem formatados. Muda quando os estilos usados mudam; sai quando nenhum é usado.
  function estilosUsados (editor) {
    const nomes = []
    for (const nome of editor.model.document.getRootNames()) {
      for (const { item } of editor.model.createRangeIn(editor.model.document.getRoot(nome))) {
        if (item.is('element', 'paragraph') && item.hasAttribute('estilo')) nomes.push(item.getAttribute('estilo'))
      }
    }
    return nomes
  }
  function tirarBlocos (editor) {
    const r = regras()
    const modelo = editor.model
    const comBloco = modelo.document.getRootNames().filter(nome => r.temBloco(editor.getData({ rootName: nome })))
    if (!comBloco.length) return
    // Primeiro tira o elemento do bloco sem mexer no resto (o cursor fica onde está).
    modelo.change(escritor => {
      for (const nome of comBloco) {
        const achados = []
        for (const { item } of modelo.createRangeIn(modelo.document.getRoot(nome))) {
          // Só o bloco da extensão (a numeração e o espaçamento têm blocos de estilo próprios).
          if (!item.is('element') || !/style/i.test(item.name)) continue
          let html = ''
          try { html = editor.data.stringify(item) } catch (erro) { html = '' }
          if (r.temBloco(html)) achados.push(item)
        }
        for (const item of achados) escritor.remove(item)
      }
    })
    // Se o editor guarda o bloco de outro jeito, troca o texto daquela parte.
    const mudancas = {}
    for (const nome of comBloco) {
      const html = editor.getData({ rootName: nome })
      if (r.temBloco(html)) mudancas[nome] = r.tirarBloco(html)
    }
    if (Object.keys(mudancas).length) editor.data.set(mudancas, { batchType: { isUndoable: true } })
  }
  function lugarDoBloco (editor, raizes) {
    const principal = document.querySelector('.infra-editor__secao-principal')
    const ordem = principal && raizes.includes(principal.id) ? [principal.id, ...raizes] : raizes
    for (const nome of ordem) {
      if (typeof editor.isRootDisabled === 'function' && editor.isRootDisabled(nome)) continue
      for (const { item } of editor.model.createRangeIn(editor.model.document.getRoot(nome))) {
        if (item.is('element', 'paragraph')) return item
      }
    }
    return null
  }
  function atualizarBloco () {
    if (!estado) return
    const { editor, extras, todos, raizes } = estado
    const r = regras()
    const usados = r.extrasEmUso(estilosUsados(editor), extras)
    const noTexto = editor.model.document.getRootNames().map(nome => r.nomesNoBloco(editor.getData({ rootName: nome }))).filter(Boolean)
    if (noTexto.length === 1 && r.mesmosNomes(noTexto[0], usados)) return
    if (!noTexto.length && !usados.length) return
    tirarBlocos(editor)
    const bloco = r.blocoDeEstilo(usados, todos)
    const alvo = bloco && lugarDoBloco(editor, raizes)
    if (alvo) ajuda().porBloco(editor, alvo, bloco)
    // v0.54.6: o espaçamento do documento depende da classe dos parágrafos: avisa que os estilos mudaram.
    document.dispatchEvent(new CustomEvent('extensao-ifto:estilos-mudaram'))
  }

  // aprendidos: { nome: [CSS] } guardados no navegador. Devolve os estilos do próprio editor (para aprender).
  async function preparar (aprendidos) {
    try {
      const editor = await ajuda().acharEditor()
      if (!editor) { console.warn('Extensão IFTO: editor, todos os estilos:', 'O editor do SEI não abriu a tempo.'); return { ok: false, erro: 'O editor do SEI não abriu a tempo.' } }
      if (!editor.plugins.has('EstiloEditing')) { console.warn('Extensão IFTO: editor, todos os estilos:', 'Este editor não tem lista de estilos.'); return { ok: false, erro: 'Este editor não tem lista de estilos.' } }
      const plugin = editor.plugins.get('EstiloEditing')
      const r = regras()
      const config = editor.config.get('infra.estilo') || {}
      const proprios = r.estilosDoEditor(config)
      if (estado && estado.editor === editor) return { ok: true, proprios, extras: estado.extras.length }
      const principal = document.querySelector('.infra-editor__secao-principal')
      const raizes = r.raizesDoTexto(Object.values(plugin.estilos), principal && principal.id)
        .filter(nome => editor.model.document.getRoot(nome))
      if (!raizes.length) { console.warn('Extensão IFTO: editor, todos os estilos:', 'Não encontrei o texto principal do documento.'); return { ok: false, erro: 'Não encontrei o texto principal do documento.' } }
      const todos = r.listaCompleta(aprendidos)
      const extras = r.estilosExtras(Object.keys(plugin.estilos), todos, raizes)
      for (const extra of extras) plugin.estilos[extra.nome] = extra
      porCss(extras, todos, proprios)
      lerDeNovo(editor, extras, raizes)
      marcarLista(extras)
      estado = { editor, extras, todos, raizes }
      let espera = null
      editor.model.document.on('change:data', () => { clearTimeout(espera); espera = setTimeout(atualizarBloco, 1000) })
      atualizarBloco()
      return { ok: true, proprios, extras: extras.length }
    } catch (erro) {
      console.warn('Extensão IFTO: editor, todos os estilos: falhou:', erro.message)
      return { ok: false, erro: erro.message }
    }
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { editorEstilos: { preparar } })
})(globalThis)
