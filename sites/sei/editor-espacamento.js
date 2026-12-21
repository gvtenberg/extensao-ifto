// v0.26.11 (spec conferir-documento, etapa 7): roda DENTRO da página do editor do SEI 5 (a parte de fundo o
// coloca com scripting.executeScript, world MAIN, junto com comum/espacamento-documento.js e
// sites/sei/editor-numeracao.js, de onde vêm acharEditor e porBloco). "medir" lê a distância entre as partes
// do documento (as regras em comum/ decidem onde falta espaço), "por" põe o bloco de estilo e "tirar" o tira
// ("Desfazer"). Nunca salva: a pessoa confere e clica em Salvar.
(function (raiz) {
  // v0.43.3 (spec juntar-ajudas): esperar em comum/ajudas.js (injetado antes, no mesmo mundo).
  const { esperar } = raiz.ExtensaoIFTO.ajudas
  const regras = () => raiz.ExtensaoIFTO.espacamentoDocumento
  const ajuda = () => raiz.ExtensaoIFTO.editorNumeracao
  const INVISIVEIS = /[\s ​-‍⁠﻿]/g
  const numero = valor => parseFloat(valor) || 0
  const estilo = elemento => getComputedStyle(elemento)

  // Texto que aparece (sem o de dentro dos blocos de estilo).
  function textoDe (elemento) {
    const andador = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT, { acceptNode: no => no.parentElement.closest('style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT })
    let texto = ''
    while (andador.nextNode()) texto += andador.currentNode.data
    return texto.replace(/\s+/g, ' ').trim()
  }
  const temConteudo = p => Boolean(textoDe(p).replace(INVISIVEIS, '')) || Boolean(p.querySelector('img'))
  // v0.33.0: tem algo que o SEI salva (até um espaço ou uma quebra de linha), além da linha vazia do editor.
  function bruto (no) {
    if (no.nodeType === Node.TEXT_NODE) return no.data
    return no.nodeName === 'STYLE' ? '' : [...no.childNodes].map(bruto).join('')
  }
  const temAlgo = elemento => Boolean(bruto(elemento).replace(/[\u200b-\u200d\u2060\ufeff]/g, '')) || Boolean(elemento.querySelector('img, br:not([data-cke-filler])'))

  // Alto da primeira linha e baixo da última (letras e imagens; a altura de linha de 10% não conta).
  function linhas (p) {
    let alto = Infinity
    let baixo = -Infinity
    const somar = retangulo => {
      if (!retangulo.width || !retangulo.height) return
      alto = Math.min(alto, retangulo.top)
      baixo = Math.max(baixo, retangulo.bottom)
    }
    const andador = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, { acceptNode: no => no.data.replace(INVISIVEIS, '') && !no.parentElement.closest('style') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP })
    const trecho = document.createRange()
    while (andador.nextNode()) {
      trecho.selectNodeContents(andador.currentNode)
      for (const retangulo of trecho.getClientRects()) somar(retangulo)
    }
    for (const imagem of p.querySelectorAll('img')) somar(imagem.getBoundingClientRect())
    return alto < baixo ? { alto, baixo } : null
  }

  const descritor = elemento => ({ tag: elemento.tagName.toLowerCase(), classes: [...elemento.classList].filter(classe => !/^ck/.test(classe)) })

  function medirBloco (elemento, raizDoTexto, secao, posicao) {
    const bloco = { ...descritor(elemento), raiz: raizDoTexto, secao, posicao, vazio: false, outro: false }
    const embrulho = bloco.tag === 'div' && !bloco.classes.length
    const filhos = embrulho ? [...elemento.children] : []
    const paragrafosDoBloco = bloco.tag === 'p' ? [elemento] : filhos
    if (!paragrafosDoBloco.length || paragrafosDoBloco.some(p => p.tagName !== 'P')) return { ...bloco, outro: true }
    // v0.37.0: classes dos parágrafos de dentro da caixa (rodapé dentro de <div>, T249).
    if (embrulho) bloco.classesDentro = [...new Set(filhos.flatMap(filho => descritor(filho).classes))]
    const comTexto = paragrafosDoBloco.filter(temConteudo)
    // v0.33.0: linha em branco: altura e margens (contam no documento salvo); semNada = só a linha vazia que o
    // editor mostra (<br data-cke-filler>): a seção feita só disso não é salva.
    if (!comTexto.length) {
      const caixa = elemento.getBoundingClientRect()
      return { ...bloco, vazio: true, semNada: !temAlgo(elemento), altura: caixa.height, margemTopo: numero(estilo(elemento).marginTop), margemBaixo: numero(estilo(elemento).marginBottom) }
    }
    const primeiro = comTexto[0]
    const ultimo = comTexto[comTexto.length - 1]
    const [cima, baixo] = [linhas(primeiro), linhas(ultimo)]
    if (!cima || !baixo) return { ...bloco, outro: true }
    return {
      ...bloco,
      texto: textoDe(primeiro).slice(0, 200),
      textoFim: textoDe(ultimo).slice(0, 200),
      topo: cima.alto,
      base: baixo.baixo,
      // v0.33.0: na caixa (div) conta até a borda dela: as linhas em branco do fim da caixa são salvas.
      acima: cima.alto - (embrulho ? elemento : primeiro).getBoundingClientRect().top,
      abaixo: (embrulho ? elemento : ultimo).getBoundingClientRect().bottom - baixo.baixo,
      margemTopo: Math.max(numero(estilo(primeiro).marginTop), embrulho ? numero(estilo(elemento).marginTop) : 0),
      margemBaixo: Math.max(numero(estilo(ultimo).marginBottom), embrulho ? numero(estilo(elemento).marginBottom) : 0),
      fonte: numero(estilo(primeiro).fontSize),
      fonteDoBloco: numero(estilo(elemento).fontSize)
    }
  }

  // Seções na ordem em que aparecem na página.
  function secoes (editor) {
    const nomes = typeof editor.model.document.getRootNames === 'function' ? editor.model.document.getRootNames() : ['main']
    return nomes.map(nome => ({ nome, dom: editor.editing.view.getDomRoot(nome) }))
      .filter(secao => secao.dom)
      .sort((a, b) => a.dom.compareDocumentPosition(b.dom) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
  }
  const jaTem = editor => secoes(editor).some(secao => regras().temEspacamento(editor.getData({ rootName: secao.nome })))

  const secaoEditavel = (editor, secao) => secao.dom.getAttribute('contenteditable') === 'true' &&
    !(typeof editor.isRootDisabled === 'function' && editor.isRootDisabled(secao.nome))

  function medirSecoes (editor, blocos, outras) {
    secoes(editor).forEach((secao, indice) => {
      const nome = secao.dom.getAttribute('aria-label') || secao.nome
      const editavel = secaoEditavel(editor, secao)
      ;[...secao.dom.children].forEach((filho, i) => blocos.push({ ...medirBloco(filho, indice, nome, i + 1), editavel }))
      for (const caixa of secao.dom.querySelectorAll('div, td, th, li, blockquote, figure')) {
        if (caixa.children.length > 1) outras.push([...caixa.children].map(descritor))
      }
    })
  }

  async function medir () {
    try {
      const editor = await ajuda().acharEditor()
      if (!editor) { console.warn('Extensão IFTO: editor, espaçamento:', 'O editor do SEI não abriu a tempo.'); return { ok: false, erro: 'O editor do SEI não abriu a tempo.' } }
      if (document.fonts && document.fonts.ready) await document.fonts.ready
      await esperar(800)
      const blocos = []
      const outras = []
      // v0.34.2: mede sem o espaço que a extensão já pôs (o bloco fica desligado só durante a medida); senão as
      // partes já afastadas sairiam do bloco novo.
      const proprios = [...document.querySelectorAll('style')].filter(no => no.sheet && regras().temEspacamento(no.textContent))
      proprios.forEach(no => { no.sheet.disabled = true })
      try {
        medirSecoes(editor, blocos, outras)
      } finally {
        proprios.forEach(no => { if (no.sheet) no.sheet.disabled = false })
      }
      // v0.33.0: o documento que já tem o bloco é medido de novo (o bloco antigo pode ter faltado lacunas).
      const atual = secoes(editor).map(secao => editor.getData({ rootName: secao.nome })).find(html => regras().temEspacamento(html)) || ''
      return { ok: true, jaTem: Boolean(atual), atual, documento: { blocos, outras } }
    } catch (erro) {
      console.warn('Extensão IFTO: editor, espaçamento: falhou:', erro.message)
      return { ok: false, erro: erro.message }
    }
  }

  // Onde fica o bloco: no parágrafo do brasão (sem texto; a pessoa quase nunca mexe nele, e "Corrigir cabeçalho"
  // o mantém); se não der, no primeiro parágrafo do corpo; se não, no primeiro de uma seção que dá para editar.
  function lugarDoBloco (editor) {
    const modelo = editor.model
    const editaveis = secoes(editor).filter(secao => secaoEditavel(editor, secao))
    const paragrafosDoBloco = secao => [...modelo.createRangeIn(modelo.document.getRoot(secao.nome))]
      .map(({ item }) => item).filter(item => item.is('element', 'paragraph'))
    const semTexto = paragrafo => [...paragrafo.getChildren()].every(filho => !filho.is('$text') || !filho.data.replace(INVISIVEIS, ''))
    for (const secao of editaveis) {
      const brasao = paragrafosDoBloco(secao).find(p => /^IFTO_Cabe(ç|&ccedil;)alho/i.test(p.getAttribute('estilo') || '') && semTexto(p))
      if (brasao) return brasao
    }
    const corpo = editaveis.find(secao => secao.dom.classList.contains('infra-editor__secao-principal'))
    for (const secao of [corpo, ...editaveis].filter(Boolean)) {
      const primeiro = paragrafosDoBloco(secao)[0]
      if (primeiro) return primeiro
    }
    return null
  }

  async function por (bloco, substituir) {
    try {
      const editor = await ajuda().acharEditor()
      if (!editor) { console.warn('Extensão IFTO: editor, espaçamento:', 'Não encontrei o editor do SEI.'); return { ok: false, erro: 'Não encontrei o editor do SEI.' } }
      // v0.33.0: "substituir" troca o bloco antigo pelo novo.
      if (substituir && jaTem(editor)) {
        const tirado = await tirar()
        if (!tirado.ok) return tirado
      }
      if (jaTem(editor)) return { ok: true, jaTinha: true }
      const alvo = lugarDoBloco(editor)
      if (!alvo) { console.warn('Extensão IFTO: editor, espaçamento:', 'Não encontrei uma parte do documento que possa ser editada.'); return { ok: false, erro: 'Não encontrei uma parte do documento que possa ser editada.' } }
      ajuda().porBloco(editor, alvo, bloco)
      if (!jaTem(editor)) { console.warn('Extensão IFTO: editor, espaçamento:', 'O editor não aceitou o espaço.'); return { ok: false, erro: 'O editor não aceitou o espaço.' } }
      return { ok: true }
    } catch (erro) {
      console.warn('Extensão IFTO: editor, espaçamento: falhou:', erro.message)
      return { ok: false, erro: erro.message }
    }
  }

  // v0.35.3: põe as linhas em branco pedidas (regras em linhasQueFaltam), com o estilo do parágrafo vizinho,
  // numa mudança só (um Ctrl+Z desfaz).
  async function porLinhas (linhas) {
    try {
      const editor = await ajuda().acharEditor()
      if (!editor) { console.warn('Extensão IFTO: editor, espaçamento:', 'Não encontrei o editor do SEI.'); return { ok: false, erro: 'Não encontrei o editor do SEI.' } }
      const todas = secoes(editor)
      const alvos = (linhas || []).map(linha => {
        const secao = todas[linha.raiz]
        const dom = secao && secaoEditavel(editor, secao) && secao.dom.children[linha.posicao - 1]
        const vista = dom && editor.editing.view.domConverter.mapDomToView(dom)
        return { linha, elemento: vista && editor.editing.mapper.toModelElement(vista) }
      })
      if (!alvos.length || alvos.some(({ elemento }) => !elemento)) { console.warn('Extensão IFTO: editor, espaçamento:', 'Não encontrei no editor o lugar da linha em branco.'); return { ok: false, erro: 'Não encontrei no editor o lugar da linha em branco.' } }
      editor.model.change(escritor => {
        for (const { linha, elemento } of alvos) {
          const estiloDoVizinho = elemento.getAttribute('estilo')
          const novo = escritor.createElement('paragraph', estiloDoVizinho ? { estilo: estiloDoVizinho } : {})
          escritor.insertText('\u00a0', novo)
          escritor.insert(novo, elemento, linha.onde === 'antes' ? 'before' : 'after')
        }
      })
      return { ok: true }
    } catch (erro) {
      console.warn('Extensão IFTO: editor, espaçamento: falhou:', erro.message)
      return { ok: false, erro: erro.message }
    }
  }

  async function tirar () {
    try {
      const editor = await ajuda().acharEditor()
      if (!editor) { console.warn('Extensão IFTO: editor, espaçamento:', 'Não encontrei o editor do SEI.'); return { ok: false, erro: 'Não encontrei o editor do SEI.' } }
      const mudancas = {}
      for (const secao of secoes(editor)) {
        const html = editor.getData({ rootName: secao.nome })
        if (regras().temEspacamento(html)) mudancas[secao.nome] = regras().tirarEspacamento(html)
      }
      if (Object.keys(mudancas).length) editor.data.set(mudancas, { batchType: { isUndoable: true } })
      return jaTem(editor) ? { ok: false, erro: 'O editor não tirou o espaço.' } : { ok: true }
    } catch (erro) {
      console.warn('Extensão IFTO: editor, espaçamento: falhou:', erro.message)
      return { ok: false, erro: erro.message }
    }
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { editorEspacamento: { medir, por, porLinhas, tirar } })
})(globalThis)
