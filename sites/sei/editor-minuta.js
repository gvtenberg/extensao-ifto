// v0.22.0 (spec minuta-edital): funções levadas pela parte de fundo para a janela do editor do SEI
// (scripting.executeScript, world MAIN: o editor só é alcançável pelo JavaScript da própria página).
// Servem ao CKEditor 5 do SEI 5 (window.infraEditor.editor) e ao CKEditor 4 do SEI 4. Precisam ser funções
// inteiras: de fora, só comum/ajudas.js, que o fundo põe antes (o navegador as copia para a página). NUNCA salvam nem assinam: a pessoa
// confere o texto e clica em Salvar.

// Lê o texto de cada seção do editor. Devolve { ok, erro, secoes: [{ nome, html, editavel }] }.
async function extensaoIftoLerEditor () {
  const { esperar } = globalThis.ExtensaoIFTO.ajudas // o fundo põe comum/ajudas.js na página antes desta função
  const limite = Date.now() + 30000
  while (Date.now() < limite) {
    const infra = window.infraEditor
    const ck5 = infra && infra.editor && infra.editor.model && infra.editor.editing ? infra.editor : null
    if (ck5) {
      const nomes = typeof ck5.model.document.getRootNames === 'function' ? ck5.model.document.getRootNames() : ['main']
      const secoes = nomes.map(nome => {
        const elemento = ck5.editing.view.getDomRoot(nome)
        const desligada = typeof ck5.isRootDisabled === 'function' ? ck5.isRootDisabled(nome) : false
        const editavel = Boolean(elemento) && elemento.getAttribute('contenteditable') === 'true' && !desligada && !ck5.isReadOnly
        return { nome, html: ck5.getData({ rootName: nome }) || '', editavel }
      })
      return { ok: true, erro: '', secoes }
    }
    if (window.CKEDITOR && window.CKEDITOR.instances) {
      const lista = Object.values(window.CKEDITOR.instances)
      if (lista.length && lista.every(instancia => instancia.status === 'ready')) {
        return { ok: true, erro: '', secoes: lista.map(instancia => ({ nome: instancia.name, html: instancia.getData() || '', editavel: !instancia.readOnly })) }
      }
    }
    await esperar(300)
  }
  return { ok: false, erro: 'O editor do SEI não abriu a tempo.', secoes: [] }
}

// Põe o texto novo nas seções dadas ({ nomeDaSecao: html }). Devolve { ok, erro }.
// v0.43.0: com "esperado" ({ nomeDaSecao: html }), só grava se as seções ainda têm esse texto; senão { ok: false, mudou: true }.
async function extensaoIftoGravarEditor (mudancas, esperado) {
  try {
    const infra = window.infraEditor
    const ck5 = infra && infra.editor && infra.editor.model ? infra.editor : null
    const ck4 = window.CKEDITOR && window.CKEDITOR.instances
    const atual = nome => ck5 ? ck5.getData({ rootName: nome }) : (ck4 && ck4[nome] ? ck4[nome].getData() : null)
    if (esperado && Object.entries(esperado).some(([nome, html]) => atual(nome) !== html)) return { ok: false, mudou: true, erro: 'O texto do editor mudou.' }
    if (ck5) {
      // isUndoable: a pessoa pode desfazer com Ctrl+Z (versões antigas do editor ignoram a opção).
      ck5.data.set(mudancas, { batchType: { isUndoable: true } })
    } else if (window.CKEDITOR && window.CKEDITOR.instances) {
      for (const [nome, html] of Object.entries(mudancas)) {
        const instancia = window.CKEDITOR.instances[nome]
        if (instancia) await new Promise(resolve => instancia.setData(html, { callback: resolve }))
      }
    } else {
      return { ok: false, erro: 'Não encontrei o editor do SEI.' }
    }
    return { ok: true, erro: '' }
  } catch (erro) {
    console.warn('Extensão IFTO: editor não aceitou o texto da minuta:', erro.message)
    return { ok: false, erro: 'O editor não aceitou o texto. Nada foi salvo. Atualize a página (F5) e tente de novo.' }
  }
}
globalThis.ExtensaoIFTO = Object.assign(globalThis.ExtensaoIFTO || {}, { editorLer: extensaoIftoLerEditor, editorGravar: extensaoIftoGravarEditor })
