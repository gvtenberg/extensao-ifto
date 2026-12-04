// v0.31.0 (spec copia-editor-sei): parte do salvamento automático que roda dentro da página do editor do SEI
// (scripting.executeScript, world MAIN: o editor só é alcançável pelo JavaScript da própria página).
// Lê o texto e os comentários como o SEI os envia ao salvar (getFullData + Comentario) e recarrega o editor
// como na recuperação do documento 3384558 (destroy + montar). NUNCA salva: a pessoa clica em Salvar.
(function (raiz) {
  if (raiz.ExtensaoIFTO && raiz.ExtensaoIFTO.editorSalvamento) return
  const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))
  const estado = { editor: null, versaoModelo: -1, comentarios: '', vigiado: null }

  async function acharEditor () {
    const limite = Date.now() + 30000
    while (Date.now() < limite) {
      const infra = raiz.infraEditor
      if (infra && infra.editor && infra.editor.model && typeof infra.editor.getFullData === 'function') return infra.editor
      await esperar(300)
    }
    return null
  }

  // Seções que a pessoa escreve (as de leitura, como título e número do processo, ficam as do SEI).
  const editaveis = editor => editor.model.document.getRoots()
    .filter(r => r.rootName !== '$graveyard' && !r.getAttribute('somenteLeitura')).map(r => r.rootName)

  // Versão do documento no SEI: muda a cada "Salvar" que deu certo.
  function versaoSei (editor) {
    for (const item of editor.plugins) {
      const plugin = Array.isArray(item) ? item[1] : item
      if (plugin && typeof plugin === 'object' && '_versaoDocumento' in plugin) return String(plugin._versaoDocumento || '')
    }
    return String(editor.config.get('sei.versao') || '')
  }

  // Avisa a parte da extensão quando a pessoa clica em Salvar ("salvando") e quando o SEI confirmou ("salvou").
  function vigiar (editor) {
    if (estado.vigiado === editor) return
    estado.vigiado = editor
    editor.on('salvar', evento => {
      const antes = versaoSei(editor)
      document.dispatchEvent(new CustomEvent('extensao-ifto-salvando'))
      Promise.resolve(evento.return).then(() => {
        const depois = versaoSei(editor)
        if (depois && depois !== antes) document.dispatchEvent(new CustomEvent('extensao-ifto-salvou', { detail: depois }))
      }, () => {})
    }, { priority: 'low' })
  }

  // Lê o texto e os comentários. Com "desde", devolve { mudou: false } se nada mudou desde a última leitura.
  async function ler (desde) {
    try {
      const editor = await acharEditor()
      if (!editor) return { ok: false, erro: 'O editor do SEI não abriu a tempo.' }
      vigiar(editor)
      const comentarios = editor.plugins.has('Comentario') ? (editor.plugins.get('Comentario').getData().itens || []) : []
      const marca = JSON.stringify(comentarios)
      const versaoModelo = editor.model.document.version
      // Só a leitura do salvamento automático ("desde") marca o que já foi guardado; as outras leituras não contam.
      if (desde) {
        const igual = estado.editor === editor && versaoModelo === estado.versaoModelo && marca === estado.comentarios
        Object.assign(estado, { editor, versaoModelo, comentarios: marca })
        if (igual) return { ok: true, mudou: false, versaoSei: versaoSei(editor) }
      }
      const todas = editor.getFullData() || {}
      const secoes = {}
      for (const nome of editaveis(editor)) secoes[nome] = typeof todas[nome] === 'string' ? todas[nome] : editor.getData({ rootName: nome })
      return { ok: true, mudou: true, versaoSei: versaoSei(editor), secoes, comentarios }
    } catch (erro) {
      return { ok: false, erro: erro.message }
    }
  }

  // Recarrega o editor com o texto e os comentários dados, como se viessem do SEI (nada é salvo aqui).
  async function montar (secoes, comentarios) {
    try {
      const infra = raiz.infraEditor
      const editor = await acharEditor()
      if (!editor || typeof infra.montar !== 'function') return { ok: false, erro: 'Não encontrei o editor do SEI.' }
      const nomes = editaveis(editor)
      const usar = {}
      for (const nome of nomes) if (typeof (secoes || {})[nome] === 'string') usar[nome] = secoes[nome]
      if (!Object.keys(usar).length) return { ok: false, erro: 'A cópia não tem o texto deste documento.' }
      const itens = (comentarios || []).map(c => ({ ...c, visivel: true, podeEditar: true }))
      // O que está no editor agora: se o editor não aceitar a cópia, volta com este texto (nada se perde).
      const todas = editor.getFullData() || {}
      const antes = {}
      for (const nome of nomes) if (typeof todas[nome] === 'string') antes[nome] = todas[nome]
      const itensAntes = (editor.plugins.has('Comentario') ? (editor.plugins.get('Comentario').getData().itens || []) : []).map(c => ({ ...c, visivel: true, podeEditar: true }))
      // v0.31.3 (T195): o SEI põe a barra de botões de cada editor em ".infra-editor__toolbar" e o destroy não a
      // tira: ficava uma segunda linha de botões (a velha, com Salvar desligado). Tira a barra velha.
      const barrasVelhas = (infra.editores || []).map(([, e]) => e.ui && e.ui.view && e.ui.view.toolbar && e.ui.view.toolbar.element).filter(Boolean)
      const tirarBarras = () => barrasVelhas.forEach(b => b.remove())
      await Promise.all((infra.editores || []).map(([, e]) => e.destroy()))
      tirarBarras()
      infra.editores = []
      try {
        await infra.montar({ initialData: usar, infra: { comentario: { itens } } })
      } catch (erro) {
        const outras = (infra.editores || []).map(([, e]) => e.ui && e.ui.view && e.ui.view.toolbar && e.ui.view.toolbar.element).filter(Boolean)
        await Promise.all((infra.editores || []).map(([, e]) => e.destroy().catch(() => {})))
        outras.forEach(b => b.remove())
        infra.editores = []
        await infra.montar({ initialData: antes, infra: { comentario: { itens: itensAntes } } })
        estado.editor = null
        vigiar(infra.editor)
        console.warn('Extensão IFTO: editor não aceitou a cópia:', erro.message)
        return { ok: false, erro: 'O editor não aceitou a cópia (o texto anterior continua no editor).' }
      }
      const novo = infra.editor
      try {
        for (const c of novo.plugins.get('ComentarioEditing').constructor.comments.values()) {
          c.isContentDifferent = false
          delete c.updatedContentHash
        }
      } catch (erro) {
        console.warn('[extensão IFTO] Comentários do editor:', erro.message)
      }
      // v0.31.3 (T195): o botão Salvar do SEI só liga quando o texto muda depois de abrir; o texto posto aqui
      // é diferente do que está salvo no SEI, então liga o botão (a pessoa confere e clica em Salvar).
      try {
        const salvar = novo.plugins.has('Salvar') && novo.plugins.get('Salvar')
        if (salvar && 'documentVersion' in salvar) salvar.documentVersion = (salvar.lastSaveDocumentVersion || 0) + 1
      } catch (erro) {
        console.warn('[extensão IFTO] Botão Salvar do editor:', erro.message)
      }
      estado.editor = null
      vigiar(novo)
      return { ok: true, erro: '', secoes: Object.keys(usar).length, total: nomes.length }
    } catch (erro) {
      console.warn('Extensão IFTO: editor não aceitou a cópia:', erro.message)
      return { ok: false, erro: 'O editor não aceitou a cópia. Atualize a página (F5) e tente de novo.' }
    }
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { editorSalvamento: { ler, montar } })
})(globalThis)
