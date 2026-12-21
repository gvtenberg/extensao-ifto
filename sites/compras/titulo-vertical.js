// v0.45.0 (spec titulo-vertical-compras): botão "Título vertical" no editor do Compras.gov.br (CKEditor 4).
// Roda no mundo da própria página (world MAIN), porque o editor (CKEDITOR) vive lá. As regras ficam em
// comum/titulo-vertical.js. O editor do Compras salva sozinho: cada clique no botão é uma mudança real no
// documento (exceção do AGENTS.md: o clique é a confirmação; desfaz com o mesmo botão ou Ctrl+Z).
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const regras = ExtensaoIFTO.tituloVertical
  const ESCALA = 3
  const TAMANHO_PADRAO = 14
  const BLOCOS = new Set(['P', 'DIV', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TR'])
  const log = (...partes) => console.log('Extensão IFTO: título vertical:', ...partes)

  // ---------- Ler a célula ----------
  const celulasDaTabela = tabela => [...tabela.rows].flatMap(linha => [...linha.cells])
  function estiloDoTexto (elemento) {
    const janela = elemento.ownerDocument.defaultView
    const css = janela.getComputedStyle(elemento)
    const tamanho = parseFloat(css.fontSize) || TAMANHO_PADRAO
    const linhaDeco = css.textDecorationLine || css.textDecoration || ''
    return {
      fonte: css.fontFamily || 'Arial',
      tamanho,
      negrito: css.fontWeight === 'bold' || parseInt(css.fontWeight, 10) >= 600,
      italico: css.fontStyle === 'italic' || css.fontStyle === 'oblique',
      sublinhado: linhaDeco.includes('underline'),
      cor: css.color
    }
  }
  // Texto da célula em ordem, com as quebras (<br>, parágrafos) e o estilo de cada pedaço (R4, R5).
  function itensDaCelula (celula) {
    const itens = []
    const quebra = () => { if (itens.length && !itens[itens.length - 1].quebra) itens.push({ quebra: true }) }
    const andar = no => {
      if (no.nodeType === 3) { itens.push({ texto: no.nodeValue, estilo: estiloDoTexto(no.parentElement) }); return }
      if (no.nodeType !== 1) return
      if (no.tagName === 'BR') { itens.push({ quebra: true }); return }
      const bloco = BLOCOS.has(no.tagName)
      if (bloco) quebra()
      no.childNodes.forEach(andar)
      if (bloco) quebra()
    }
    celula.childNodes.forEach(andar)
    return itens
  }
  function descreverCelula (celula) {
    const imagens = [...celula.querySelectorAll('img')].map(img => ({ nossa: Boolean(regras.lerDoPng(img.getAttribute('src'))) }))
    const clone = celula.cloneNode(true)
    clone.querySelectorAll('img').forEach(img => img.remove())
    return { texto: clone.textContent, imagens }
  }

  // ---------- Desenhar ----------
  function desenhar (linhas, documento) {
    const medidor = documento.createElement('canvas').getContext('2d')
    const fonteDe = p => `${p.italico ? 'italic ' : ''}${p.negrito ? 'bold ' : ''}${p.tamanho}px ${p.fonte}`
    const medida = linhas.map(linha => {
      const larguras = linha.map(p => { medidor.font = fonteDe(p); return medidor.measureText(p.texto).width })
      return { altura: Math.ceil(Math.max(...linha.map(p => p.tamanho)) * 1.3), comprimento: larguras.reduce((a, b) => a + b, 0), larguras }
    })
    const largura = Math.ceil(medida.reduce((soma, m) => soma + m.altura, 0)) + 2
    const altura = Math.ceil(Math.max(...medida.map(m => m.comprimento))) + 8
    const tela = documento.createElement('canvas')
    tela.width = largura * ESCALA
    tela.height = altura * ESCALA
    const pincel = tela.getContext('2d')
    pincel.scale(ESCALA, ESCALA)
    pincel.textBaseline = 'alphabetic'
    let esquerda = 1
    linhas.forEach((linha, k) => {
      const { altura: alturaDaLinha, larguras } = medida[k]
      pincel.save()
      // O texto corre de baixo para cima; a próxima linha fica à direita.
      pincel.translate(esquerda + alturaDaLinha * 0.8, altura - 4)
      pincel.rotate(-Math.PI / 2)
      let x = 0
      linha.forEach((p, j) => {
        pincel.font = fonteDe(p)
        pincel.fillStyle = p.cor
        pincel.fillText(p.texto, x, 0)
        if (p.sublinhado) pincel.fillRect(x, 1.5, larguras[j], Math.max(1, p.tamanho / 14))
        x += larguras[j]
      })
      pincel.restore()
      esquerda += alturaDaLinha
    })
    return { endereco: tela.toDataURL('image/png'), largura, altura }
  }

  // ---------- Converter e desfazer ----------
  const larguraDe = el => ({ estilo: el.style.width || '', atributo: el.getAttribute('width') || '' })
  const semLargura = el => { el.style.width = ''; el.removeAttribute('width') }
  const larguras = tabela => ({
    tabela: larguraDe(tabela),
    celulas: celulasDaTabela(tabela).map((c, i) => ({ i, ...larguraDe(c) })).filter(c => c.estilo || c.atributo)
  })
  const poeLargura = (el, { estilo, atributo }) => {
    if (estilo) el.style.width = estilo
    if (atributo) el.setAttribute('width', atributo)
  }

  function converter (celulas) {
    const tabelas = new Map()
    let feitas = 0
    for (const celula of celulas) {
      const tabela = celula.closest('table')
      const linhas = regras.montarLinhas(itensDaCelula(celula))
      if (!linhas.length) { log('célula sem texto, pulada'); continue }
      if (!tabelas.has(tabela)) tabelas.set(tabela, larguras(tabela))
      const imagem = desenhar(linhas, document)
      const escondido = regras.esconderNoPng(imagem.endereco, { v: 1, html: celula.innerHTML, estilo: celula.getAttribute('style'), larguras: tabelas.get(tabela) })
      const titulo = regras.textoDasLinhas(linhas)
      const img = celula.ownerDocument.createElement('img')
      img.setAttribute('src', escondido)
      img.setAttribute('width', imagem.largura)
      img.setAttribute('height', imagem.altura)
      img.setAttribute('style', `width:${imagem.largura}px;height:${imagem.altura}px`)
      img.setAttribute('alt', titulo)
      celula.replaceChildren(img)
      celula.style.textAlign = 'center'
      celula.style.verticalAlign = 'bottom'
      feitas++
      log(`"${titulo}" virou imagem (${linhas.length} ${linhas.length === 1 ? 'linha' : 'linhas'})`)
    }
    // R7: sem larguras fixas a tabela encolhe e cabe na página do PDF.
    for (const tabela of tabelas.keys()) {
      celulasDaTabela(tabela).forEach(semLargura)
      tabela.removeAttribute('width')
      tabela.style.width = '100%'
    }
    return feitas
  }

  function desfazer (celulas) {
    const tabelas = new Map()
    let feitas = 0
    for (const celula of celulas) {
      const imagem = celula.querySelector('img')
      const guardado = regras.lerDoPng(imagem && imagem.getAttribute('src'))
      if (!guardado) { log('imagem sem o conteúdo guardado, pulada'); continue }
      const tabela = celula.closest('table')
      const indice = celulasDaTabela(tabela).indexOf(celula)
      // v0.52.0: o HTML guardado é lido como página inerte, limpo (regras.limparNo) e só então vai para a célula.
      const lido = new DOMParser().parseFromString(guardado.html, 'text/html')
      const tirados = regras.limparNo(lido.body)
      if (tirados) log(`${tirados} item(ns) perigoso(s) tirado(s) do conteúdo guardado`)
      celula.replaceChildren(...lido.body.childNodes)
      if (guardado.estilo === null || guardado.estilo === undefined) celula.removeAttribute('style')
      else celula.setAttribute('style', guardado.estilo)
      const largura = ((guardado.larguras && guardado.larguras.celulas) || []).find(c => c.i === indice)
      if (largura) poeLargura(celula, largura)
      // Vale a lista de larguras mais completa (a da primeira conversão da tabela).
      const novas = guardado.larguras || {}
      const atuais = tabelas.get(tabela)
      if (!atuais || (novas.celulas || []).length > (atuais.celulas || []).length) tabelas.set(tabela, novas)
      feitas++
      log(`célula ${indice + 1} voltou ao texto`)
    }
    // A largura da tabela volta quando já não sobra imagem nossa nela.
    for (const [tabela, antes] of tabelas) {
      if ([...tabela.querySelectorAll('img')].some(img => regras.lerDoPng(img.getAttribute('src')))) continue
      // Sem imagem nossa na tabela: as outras células e a tabela também recuperam a largura de antes (R7).
      const todas = celulasDaTabela(tabela)
      for (const c of antes.celulas || []) if (todas[c.i] && !todas[c.i].style.width) poeLargura(todas[c.i], c)
      const tabelaAntes = antes.tabela || {}
      tabela.style.width = tabelaAntes.estilo || ''
      if (tabelaAntes.atributo) tabela.setAttribute('width', tabelaAntes.atributo)
      if (!tabela.getAttribute('style')) tabela.removeAttribute('style')
    }
    return feitas
  }

  // Uma passada: classifica as células, decide e executa. Devolve { acao, feitas, total }.
  function executar (celulas) {
    const classes = celulas.map(celula => regras.classificarCelula(descreverCelula(celula)))
    const acao = regras.decidirAcao(classes)
    classes.forEach((classe, i) => { if (classe === 'vazia' || classe === 'ignorar') log(`célula ${i + 1} pulada: ${regras.MOTIVOS[classe]}`) })
    const alvo = celulas.filter((celula, i) => classes[i] === (acao === 'converter' ? 'converter' : 'desfazer'))
    if (acao === 'nada') return { acao, feitas: 0, total: celulas.length }
    const feitas = acao === 'converter' ? converter(alvo) : desfazer(alvo)
    return { acao, feitas, total: celulas.length }
  }

  // ---------- Botão na barra do editor ----------
  let aviso = null
  function mostrarAviso (texto) {
    if (aviso && aviso.aberto) aviso.fechar()
    aviso = ExtensaoIFTO.quadro.criarQuadro({ titulo: 'Título vertical', recolher: true, focar: false })
    const p = document.createElement('p')
    p.textContent = texto
    aviso.corpo.append(p)
  }
  function celulasSelecionadas (editor) {
    const selecao = editor.getSelection()
    if (!selecao) return []
    const tabletools = globalThis.CKEDITOR.plugins.tabletools
    let achadas = (tabletools && tabletools.getSelectedCells && tabletools.getSelectedCells(selecao)) || []
    if (!achadas.length) {
      for (const faixa of selecao.getRanges()) {
        const c = faixa.startContainer.getAscendant({ td: 1, th: 1 }, true)
        if (c && !achadas.some(x => x.equals(c))) achadas = [...achadas, c]
      }
    }
    return achadas.map(c => c.$)
  }
  function clicar (editor) {
    try {
      const celulas = celulasSelecionadas(editor)
      log(`botão clicado; ${celulas.length} célula(s) selecionada(s)`)
      if (!celulas.length) { mostrarAviso('Selecione as células do título.'); return }
      editor.fire('saveSnapshot')
      const resultado = executar(celulas)
      if (!resultado.feitas) {
        log('nada mudou')
        mostrarAviso(resultado.acao === 'nada' ? 'Nenhuma célula com texto.' : 'Não consegui mudar as células.')
        return
      }
      editor.fire('saveSnapshot')
      editor.fire('change')
      log(`${resultado.acao === 'converter' ? 'convertidas' : 'desfeitas'}: ${resultado.feitas} de ${resultado.total}`)
    } catch (erro) {
      console.error('Extensão IFTO: título vertical: falhou:', erro)
      mostrarAviso('Não consegui. Veja o Console (F12).')
    }
  }
  function colocarBotao (editor) {
    const caixa = editor.container && editor.container.$.querySelector('.cke_toolbox')
    if (!caixa) { log('barra do editor não encontrada em', editor.name); return }
    if (caixa.querySelector('[data-extensao-ifto="titulo-vertical"]')) return
    const doc = caixa.ownerDocument
    const barra = doc.createElement('span')
    barra.className = 'cke_toolbar'
    const grupo = doc.createElement('span')
    grupo.className = 'cke_toolgroup'
    const botao = doc.createElement('a')
    botao.className = 'cke_button cke_button_off'
    botao.dataset.extensaoIfto = 'titulo-vertical'
    botao.setAttribute('role', 'button')
    botao.setAttribute('href', 'javascript:void(0)')
    botao.setAttribute('title', 'Título vertical')
    botao.style.cssText = 'cursor:pointer;font:12px Arial,sans-serif;line-height:22px;padding:0 6px'
    botao.textContent = 'Título vertical'
    // A barra do editor não tira a seleção da tabela ao apertar o mouse (onmousedown="return false" dela).
    botao.addEventListener('click', evento => { evento.preventDefault(); clicar(editor) })
    grupo.append(botao)
    barra.append(grupo)
    caixa.append(barra)
    log('botão colocado no editor', editor.name)
  }
  function ligar () {
    const CKEDITOR = globalThis.CKEDITOR
    CKEDITOR.on('instanceReady', evento => colocarBotao(evento.editor))
    for (const nome of Object.keys(CKEDITOR.instances || {})) {
      const editor = CKEDITOR.instances[nome]
      if (editor.status === 'ready') colocarBotao(editor)
    }
  }
  function iniciar () {
    if (document.documentElement.dataset.extensaoIftoTituloVertical) return
    document.documentElement.dataset.extensaoIftoTituloVertical = '1'
    const espera = setInterval(() => {
      if (!globalThis.CKEDITOR || !globalThis.CKEDITOR.on) return
      clearInterval(espera)
      ligar()
    }, 1000)
  }

  ExtensaoIFTO.tituloVerticalPagina = { itensDaCelula, descreverCelula, converter, desfazer, executar, desenhar }
  iniciar()
})()
