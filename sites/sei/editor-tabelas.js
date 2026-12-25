// v0.24.0 (spec tabelas-editor): roda DENTRO da página do editor do SEI 5 (a parte de fundo o coloca com
// scripting.executeScript, world MAIN, junto com comum/tabelas-editor.js), porque o editor (CKEditor 5,
// window.infraEditor.editor) só é alcançável pelo JavaScript da própria página. Nunca salva nem assina.
// 1. Recortar/copiar e colar trecho com tabela na mesma janela: o trecho vai direto, sem passar pelo HTML da
//    área de transferência, e a tabela fica igual (largura, colunas, margens). Ctrl+Z desfaz.
// 2. Janela "Propriedades da tabela": quatro campos de margem em pixels e, em Alinhamento, o quarto botão
//    "Alinhar com o texto" (v0.25.1).
// 3. Trocar o estilo do texto de uma célula não apaga mais a cor de fundo nem as bordas da célula (v0.25.3).
// 4. Menu "Linha" da tabela: campo com a quantidade de linhas a inserir (v0.64.2).
(function (raiz) {
  const TIPO = 'application/x-extensao-ifto-trecho'
  // v0.43.3 (spec juntar-ajudas): acharEditor em comum/ajudas.js (injetado antes, no mesmo mundo).
  const ASSUNTO = 'tabelas'
  const { noEditor } = raiz.ExtensaoIFTO.ajudas
  const acharEditor = () => raiz.ExtensaoIFTO.ajudas.acharEditor(editor => Boolean(editor.editing && editor.plugins))
  const regras = () => raiz.ExtensaoIFTO.tabelasEditor


  // Cópia de um pedaço do modelo do editor (o original pode ser colado de novo depois).
  function clonar (escritor, fragmento) {
    const novo = escritor.createDocumentFragment()
    for (const filho of fragmento.getChildren()) {
      escritor.append(filho.is('$text') ? escritor.createText(filho.data, filho.getAttributes()) : escritor.cloneElement(filho, true), novo)
    }
    return novo
  }

  function temTabela (modelo, fragmento) {
    for (const { item } of modelo.createRangeIn(fragmento)) if (item.is('element', 'table')) return true
    return false
  }

  function prepararMover (editor) {
    const modelo = editor.model
    const vista = editor.editing.view.document
    let guardado = null
    let comShift = false
    // Ctrl+Shift+V (colar sem formatação) continua com o SEI.
    vista.on('keydown', (evento, dados) => { comShift = Boolean(dados.shiftKey) }, { priority: 'highest' })
    editor.plugins.get('ClipboardPipeline').on('outputTransformation', (evento, dados) => {
      guardado = null
      if ((dados.method !== 'copy' && dados.method !== 'cut') || !dados.content || !temTabela(modelo, dados.content)) return
      const id = Date.now() + '-' + Math.random()
      modelo.change(escritor => { guardado = { id, fragmento: clonar(escritor, dados.content) } })
      dados.dataTransfer.setData(TIPO, id)
    }, { priority: 'highest' })
    vista.on('clipboardInput', (evento, dados) => {
      if (!guardado || dados.method !== 'paste' || dados.content || comShift) return
      if (dados.dataTransfer.getData(TIPO) !== guardado.id) return
      if (editor.isReadOnly || !modelo.canEditAt(modelo.document.selection)) return
      evento.stop()
      modelo.change(escritor => { modelo.insertContent(clonar(escritor, guardado.fragmento), modelo.document.selection) })
      editor.editing.view.scrollToTheSelection()
    }, { priority: 'highest' })
  }

  function tabelaSelecionada (editor) {
    const selecao = editor.model.document.selection
    const elemento = selecao.getSelectedElement()
    if (elemento && elemento.is('element', 'table')) return elemento
    const posicao = selecao.getFirstPosition()
    return posicao ? posicao.findAncestor('table') : null
  }

  // Margens que a tabela tem hoje (recuo à esquerda do SEI + estilos guardados pelo editor).
  function margensAtuais (tabela) {
    const estilos = (tabela.getAttribute('htmlTableAttributes') || {}).styles || {}
    const recuo = tabela.getAttribute('recuo')
    const alinhamento = tabela.getAttribute('tableAlignment')
    if (!recuo && !estilos['margin-top'] && !estilos['margin-right'] && !estilos['margin-bottom']) return {}
    return {
      acima: estilos['margin-top'],
      direita: estilos['margin-right'] || (alinhamento === 'right' ? '0' : 'auto'),
      abaixo: estilos['margin-bottom'],
      esquerda: recuo || (alinhamento === 'left' ? '0' : 'auto')
    }
  }

  function aplicarMargens (editor, tabela, margens) {
    editor.model.change(escritor => {
      const atributos = tabela.getAttribute('htmlTableAttributes') || {}
      const estilos = Object.assign({}, atributos.styles)
      for (const [lado, chave] of [['acima', 'margin-top'], ['direita', 'margin-right'], ['abaixo', 'margin-bottom']]) {
        if (!(lado in margens)) continue
        // Direita "auto" é o normal da tabela alinhada à esquerda: não precisa guardar.
        if (margens[lado] === 'auto') delete estilos[chave]
        else estilos[chave] = margens[lado]
      }
      delete estilos['margin-left']
      escritor.setAttribute('htmlTableAttributes', Object.assign({}, atributos, { styles: estilos }), tabela)
      if ('esquerda' in margens) {
        if (margens.esquerda === 'auto') {
          escritor.removeAttribute('recuo', tabela)
          escritor.setAttribute('tableAlignment', margens.direita === 'auto' ? 'center' : 'right', tabela)
        } else {
          if (margens.esquerda === '0') escritor.removeAttribute('recuo', tabela)
          else escritor.setAttribute('recuo', margens.esquerda, tabela)
          escritor.setAttribute('tableAlignment', 'left', tabela)
        }
      }
    })
    editor.editing.reconvertItem(tabela)
  }

  // v0.25.1: margens que a tabela mostra hoje no editor, em pixels (o que o editor desenha: a margem do quadro
  // em volta da tabela mais a da própria tabela). Direita: só a guardada (a medida de "auto" seria o espaço
  // que sobra, e confunde); sem ela, 0. Se não der para medir, usa o que está guardado na tabela.
  function margensNaTela (editor, tabela) {
    const guardadas = margensAtuais(tabela)
    try {
      const quadro = editor.editing.view.domConverter.mapViewToDom(editor.editing.mapper.toViewElement(tabela))
      const dentro = quadro && quadro.querySelector('table')
      if (quadro) {
        const medir = (elemento, chave) => elemento ? parseFloat(getComputedStyle(elemento)[chave]) || 0 : 0
        const lado = chave => Math.round(medir(quadro, chave) + medir(dentro, chave)) + 'px'
        const direita = guardadas.direita && guardadas.direita !== 'auto' ? guardadas.direita : '0'
        return { acima: lado('marginTop'), direita, abaixo: lado('marginBottom'), esquerda: lado('marginLeft') }
      }
    } catch (erro) {
      console.warn('Extensão IFTO: editor, tabelas: não consegui medir as margens da tabela:', erro.message)
    }
    return guardadas
  }

  const NOMES = { acima: 'Acima', direita: 'Direita', abaixo: 'Abaixo', esquerda: 'Esquerda' }
  const PADRAO = { acima: '10', direita: '0', abaixo: '10', esquerda: '28' }
  // Desenho do botão: linhas de texto e tabela com o mesmo recuo à esquerda.
  const ICONE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M6 2h12v1.5H6zM6 16.5h12V18H6zM1.5 7.5 4 10l-2.5 2.5z"/><path fill-rule="evenodd" d="M6 5.5h12v9H6zm1.5 1.5v2.5h4V7zm5.5 0v2.5h3.5V7zm-5.5 4v2h4v-2zm5.5 0v2h3.5v-2z"/></svg>'

  // Quarto botão em "Alinhamento": deixa a tabela à esquerda e preenche as margens padrão (vale no OK).
  function botaoAlinhar (editor, formulario, preencher) {
    const barra = formulario.alignmentToolbar
    if (!barra || !barra.items || !barra.items.first || formulario.__extensaoIftoBotao) return false
    const Botao = barra.items.first.constructor
    const botao = new Botao(editor.locale)
    botao.set({ label: 'Alinhar com o texto (margens 10, 0, 10 e 28 px)', icon: ICONE, tooltip: true, isToggleable: true })
    botao.on('execute', () => {
      formulario.alignment = 'left'
      preencher(PADRAO)
    })
    barra.items.add(botao)
    formulario.__extensaoIftoBotao = botao
    return true
  }

  function montarCaixa (editor, formulario) {
    const elemento = formulario.element
    let linha = elemento.querySelector('[data-extensao-ifto="margens"]')
    if (!linha) {
      linha = document.createElement('div')
      linha.className = 'ck ck-form__row'
      linha.dataset.extensaoIfto = 'margens'
      linha.style.cssText = 'display:block;padding:0 var(--ck-spacing-large, 10px)'
      // v0.52.0 (spec avisos-mozilla): montada com createElement/textContent, sem innerHTML (aviso da Mozilla).
      const el = (tag, estilo, texto, atributos) => {
        const e = document.createElement(tag)
        if (estilo) e.style.cssText = estilo
        if (texto) e.textContent = texto
        for (const [nome, valor] of Object.entries(atributos || {})) e.setAttribute(nome, valor)
        return e
      }
      const titulo = el('label', 'display:block;margin-bottom:4px', 'Margens, em pixels (px) ', { class: 'ck ck-label' })
      titulo.appendChild(el('small', '', '(extensão IFTO)'))
      linha.appendChild(titulo)
      // v0.25.1: nome em cima e campo embaixo, quatro colunas iguais que cabem na janela (o editor dá aos
      // campos uma largura mínima grande, por isso min-width:0).
      const grade = el('div', 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px')
      for (const lado of regras().LADOS) {
        const rotulo = el('label', 'display:flex;flex-direction:column;min-width:0;font-size:.9em')
        rotulo.appendChild(el('span', 'display:block;margin-bottom:2px', NOMES[lado]))
        rotulo.appendChild(el('input', 'display:block;width:100%;min-width:0;box-sizing:border-box', '', {
          type: 'text', inputmode: 'decimal', 'data-lado': lado, class: 'ck ck-input ck-input-text', spellcheck: 'false',
          title: NOMES[lado] + ', em pixels. Padrão: ' + PADRAO[lado]
        }))
        grade.appendChild(rotulo)
      }
      linha.appendChild(grade)
      linha.appendChild(el('div', 'margin-top:4px;color:#5B6660;white-space:normal;font-size:.9em', 'Padrão: acima 10, direita 0, abaixo 10 e esquerda 28 (o último botão de Alinhamento preenche assim). Vale ao clicar em OK.'))
      linha.appendChild(el('div', 'display:none;margin-top:4px;color:#9B1C1C;white-space:normal', '', { 'data-erro': '' }))
      const linhaDosBotoes = elemento.querySelector('.ck-table-form__action-row')
      elemento.insertBefore(linha, linhaDosBotoes)
      const campos = [...linha.querySelectorAll('input[data-lado]')]
      const erro = linha.querySelector('[data-erro]')
      const marcarBotao = () => {
        const botao = formulario.__extensaoIftoBotao
        // v0.25.2: só um botão de Alinhamento marcado: o da extensão só com a tabela à esquerda e as margens padrão.
        if (botao) botao.isOn = formulario.alignment === 'left' && campos.every(campo => regras().lerPixels(campo.value) === regras().lerPixels(PADRAO[campo.dataset.lado]))
      }
      const preencher = valores => {
        for (const campo of campos) if (valores[campo.dataset.lado] !== undefined) campo.value = regras().mostrarPixels(valores[campo.dataset.lado])
        erro.style.display = 'none'
        marcarBotao()
      }
      linha.__preencher = preencher
      linha.__marcar = marcarBotao
      // Sem a barra de Alinhamento (outra versão do SEI): o botão fica abaixo dos campos, com o nome escrito.
      if (botaoAlinhar(editor, formulario, preencher)) {
        // v0.25.2: o botão "à esquerda" do SEI desmarca quando o da extensão está marcado; clicar nele tira o
        // recuo (Esquerda 0). Centralizar ou alinhar à direita volta Esquerda e Direita ao que eram, para o OK
        // não puxar a tabela de volta para a esquerda.
        const botao = formulario.__extensaoIftoBotao
        const esquerda = formulario.alignmentToolbar.items.first
        esquerda.unbind('isOn')
        esquerda.bind('isOn').to(formulario, 'alignment', botao, 'isOn', (alinhamento, nosso) => alinhamento === 'left' && !nosso)
        esquerda.on('execute', () => { if (botao.isOn) preencher({ esquerda: '0' }) })
        formulario.on('change:alignment', (evento, nome, alinhamento) => {
          if (alinhamento !== 'left') for (const campo of campos) if (campo.dataset.lado === 'esquerda' || campo.dataset.lado === 'direita') campo.value = campo.dataset.inicial
          marcarBotao()
        })
      } else {
        const reserva = raiz.ExtensaoIFTO.ajudas.criarElemento('button', { type: 'button', className: 'ck ck-button ck-button_with-text' }, [el('span', '', 'Alinhar com o texto', { class: 'ck ck-button__label' })])
        reserva.style.marginTop = '6px'
        reserva.addEventListener('click', () => { formulario.alignment = 'left'; preencher(PADRAO) })
        linha.appendChild(reserva)
      }
      for (const campo of campos) {
        campo.addEventListener('input', () => {
          erro.style.display = 'none'
          // Quem colar o formato antigo ("margin:10px auto 10px 28px") num campo tem os quatro preenchidos.
          if (/margin|\s/.test(campo.value.trim())) {
            const coladas = regras().lerMargens(campo.value)
            if (coladas) preencher(coladas)
          }
          marcarBotao()
        })
      }
      // OK da janela: aplica só os lados que mudaram. Valor que não é número segura a janela.
      formulario.on('submit', evento => {
        const tabela = tabelaSelecionada(editor)
        if (!tabela) return
        const margens = {}
        for (const campo of campos) {
          if (campo.value.trim() === campo.dataset.inicial) continue
          const valor = regras().lerPixels(campo.value)
          if (valor === null) {
            erro.textContent = 'Use só números nas margens (em pixels). Exemplo: 28'
            erro.style.display = 'block'
            campo.focus()
            evento.stop()
            return
          }
          margens[campo.dataset.lado] = valor
        }
        if (Object.keys(margens).length) aplicarMargens(editor, tabela, margens)
      }, { priority: 'highest' })
    }
    const tabela = tabelaSelecionada(editor)
    const atuais = tabela ? margensNaTela(editor, tabela) : {}
    for (const campo of linha.querySelectorAll('input[data-lado]')) {
      campo.value = regras().mostrarPixels(atuais[campo.dataset.lado])
      campo.dataset.inicial = campo.value
    }
    linha.querySelector('[data-erro]').style.display = 'none'
    linha.__marcar()
  }

  function prepararMargens (editor) {
    if (!editor.plugins.has('ContextualBalloon')) return
    editor.plugins.get('ContextualBalloon').on('change:visibleView', (evento, nome, visivel) => {
      if (visivel && visivel.element && visivel.element.classList.contains('ck-table-properties-form')) montarCaixa(editor, visivel)
    })
  }

  // v0.25.3: ao trocar o "Estilo" de um texto que está sozinho numa célula, o SEI chama a sua limpeza de
  // formatação (removerFormatacaoAprimorado, com keepFormatting), que apaga também a cor de fundo, as bordas e
  // os tamanhos da CÉLULA. Guarda o que a célula tinha e devolve logo depois, na mesma alteração (um Ctrl+Z).
  // O botão "Remover formatação" do SEI não passa keepFormatting e continua limpando tudo.
  function celulaDoTexto (opcoes) {
    const texto = opcoes && opcoes.keepFormatting && opcoes.value
    const celula = texto && texto.name === 'paragraph' && texto.parent
    return celula && celula.name === 'tableCell' ? celula : null
  }

  function prepararEstilo (editor) {
    const limpar = editor.commands.get('removerFormatacaoAprimorado')
    if (!limpar) return
    let guardado = null
    limpar.on('execute', (evento, [opcoes]) => {
      const celula = celulaDoTexto(opcoes)
      guardado = celula ? { celula, atributos: Array.from(celula.getAttributes()) } : null
    }, { priority: 'highest' })
    limpar.on('execute', () => {
      const antes = guardado
      guardado = null
      if (!antes || !antes.atributos.length) return
      editor.model.change(escritor => {
        for (const [chave, valor] of antes.atributos) {
          if (antes.celula.getAttribute(chave) !== valor) escritor.setAttribute(chave, valor, antes.celula)
        }
      })
    }, { priority: 'lowest' })
  }

  // v0.64.2 (spec linhas-da-tabela): campo de quantidade ao lado de "Inserir linha acima" e "abaixo" no menu
  // "Linha" (o SEI tem um menu só, criado quando o editor fica pronto; a lista só existe depois de abrir).
  const LADOS_DA_LINHA = { insertTableRowAbove: 'acima', insertTableRowBelow: 'abaixo' }
  const AVISO_LINHAS = 'Use de 1 a 50.'
  const falhaNasLinhas = motivo => console.warn('Extensão IFTO: editor, tabelas: campo de linhas:', motivo)

  // O campo vai ao lado do botão, nunca dentro (no Firefox um campo dentro de botão não funciona).
  function porCampo (item, botao) {
    const { criarElemento, soDigitos } = raiz.ExtensaoIFTO.ajudas
    const campo = criarElemento('input', { type: 'text', className: 'ck ck-input ck-input-text', title: 'Quantidade de linhas (1 a 50)', autocomplete: 'off' })
    campo.dataset.extensaoIfto = 'linhas'
    campo.setAttribute('inputmode', 'numeric')
    campo.setAttribute('aria-label', campo.title)
    campo.style.cssText = 'flex:none;width:3em;min-width:0;margin-right:6px;padding:0 4px;text-align:center'
    const aviso = criarElemento('div', { hidden: true, textContent: AVISO_LINHAS })
    aviso.dataset.extensaoIfto = 'aviso-linhas'
    aviso.style.cssText = 'flex-basis:100%;padding:2px 8px 4px;color:#9B1C1C;font-size:.9em'
    item.element.style.cssText += ';display:flex;flex-wrap:wrap;align-items:center'
    botao.element.style.cssText += ';flex:1;min-width:0;width:auto'
    item.element.append(campo, aviso)
    campo.addEventListener('input', () => { campo.value = soDigitos(campo.value); aviso.hidden = true })
    campo.addEventListener('click', () => campo.select())
    // O menu usa setas, Home, End, espaço e Enter: no campo, só Esc e Tab continuam com ele.
    campo.addEventListener('keydown', evento => {
      if (evento.key === 'Escape' || evento.key === 'Tab') return
      evento.stopPropagation()
      if (evento.key !== 'Enter') return
      evento.preventDefault()
      botao.fire('execute')
    })
    botao.on('change:isEnabled', () => { campo.disabled = !botao.isEnabled })
    return { campo, aviso }
  }

  // As linhas novas ficam com a formatação da linha de origem: os atributos de célula (tableCell…) e o estilo do
  // primeiro parágrafo, o mesmo que o SEI copia só em "abaixo" e pela posição da célula (erra com célula mesclada).
  // Aqui a célula certa é a que cobre a coluna, mesmo que comece numa linha de cima.
  function copiarFormatacao (editor, escritor, tabela, origem, primeira, quantidade) {
    const utils = editor.plugins.get('TableUtils')
    const daOrigem = new Map()
    for (const { column, cell } of utils.createTableWalker(tabela, { row: origem, includeAllSlots: true })) daOrigem.set(column, cell)
    const igualar = (de, para, chave) => {
      const valor = de.getAttribute(chave)
      if (valor === undefined) escritor.removeAttribute(chave, para)
      else escritor.setAttribute(chave, valor, para)
    }
    for (const { column, cell } of utils.createTableWalker(tabela, { startRow: primeira, endRow: primeira + quantidade - 1 })) {
      const fonte = daOrigem.get(column)
      if (!fonte) continue
      const chaves = [...fonte.getAttributeKeys(), ...cell.getAttributeKeys()].filter(chave => chave.startsWith('tableCell'))
      for (const chave of new Set(chaves)) igualar(fonte, cell, chave)
      igualar(fonte.getChild(0), cell.getChild(0), 'estilo')
    }
  }

  // Cada execução do comando do SEI insere uma linha; dentro de uma alteração só, um Ctrl+Z desfaz todas.
  function inserirLinhas (editor, comando, quantidade) {
    const utils = editor.plugins.get('TableUtils')
    const celulas = utils.getSelectionAffectedTableCells(editor.model.document.selection)
    if (!celulas.length) throw new Error('não há célula escolhida.')
    const tabela = celulas[0].findAncestor('table')
    const { first, last } = utils.getRowIndexes(celulas)
    const acima = LADOS_DA_LINHA[comando] === 'acima'
    editor.model.change(escritor => {
      for (let i = 0; i < quantidade; i++) editor.execute(comando)
      // Em "acima" a linha de origem desceu; as novas ficam onde ela estava.
      copiarFormatacao(editor, escritor, tabela, acima ? first + quantidade : last, acima ? first : last + 1, quantidade)
    })
  }

  function prepararLinhas (editor) {
    if (editor.state !== 'ready') { editor.once('ready', () => prepararLinhas(editor), { priority: 'lowest' }); return }
    if (!editor.ui.componentFactory.has('tableRow')) { falhaNasLinhas('não encontrei o menu "Linha".'); return }
    const menu = editor.ui.componentFactory.create('tableRow')
    const campos = new Map() // botão da opção → { campo, aviso }
    menu.on('change:isOpen', (evento, nome, aberto) => {
      if (!aberto) return
      for (const item of menu.listView ? menu.listView.items : []) {
        const botao = item.children && item.children.first
        if (!botao || !LADOS_DA_LINHA[botao.commandName]) continue
        if (!campos.has(botao)) {
          campos.set(botao, porCampo(item, botao))
          console.log('Extensão IFTO: editor, tabelas: campo de linhas posto:', LADOS_DA_LINHA[botao.commandName])
        }
        const { campo, aviso } = campos.get(botao)
        campo.value = '1'
        campo.disabled = !botao.isEnabled
        aviso.hidden = true
      }
      if (!campos.size) falhaNasLinhas('não encontrei as opções de inserir linha no menu.')
    }, { priority: 'low' })
    // No lugar do editor (que rodaria o comando uma vez). Parar o evento também impede o fechamento do menu.
    menu.on('execute', evento => {
      const opcao = campos.get(evento.source)
      if (!opcao) return
      evento.stop()
      const lado = LADOS_DA_LINHA[evento.source.commandName]
      const quantidade = regras().lerQuantidadeDeLinhas(opcao.campo.value)
      console.log('Extensão IFTO: editor, tabelas: linhas pedidas:', opcao.campo.value, lado)
      if (quantidade === null) { opcao.aviso.hidden = false; return }
      try {
        inserirLinhas(editor, evento.source.commandName, quantidade)
        console.log(`Extensão IFTO: editor, tabelas: ${quantidade} linha(s) inserida(s) ${lado}.`)
      } catch (erro) {
        falhaNasLinhas('não consegui inserir: ' + erro.message)
      }
      menu.isOpen = false
      editor.editing.view.focus()
    }, { priority: 'high' })
  }

  function preparar (opcoes) {
    return noEditor(ASSUNTO, acharEditor, async editor => {
      const feito = editor.__extensaoIftoTabelas || (editor.__extensaoIftoTabelas = {})
      if (opcoes.mover && !feito.mover && editor.plugins.has('ClipboardPipeline')) { prepararMover(editor); feito.mover = true }
      if (opcoes.linhas && !feito.linhas) { prepararLinhas(editor); feito.linhas = true }
      if (opcoes.margens && !feito.margens) { prepararMargens(editor); prepararEstilo(editor); feito.margens = true }
      return { ok: true, erro: '' }
    }, 'O editor do SEI não abriu a tempo.')
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { editorTabelas: { preparar, margensAtuais, aplicarMargens } })
})(globalThis)
