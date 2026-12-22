// v0.11.0: CNPJ selecionado numa página do SEI (decisão D6): aparece um botão "Buscar SICAF" ao lado da
// seleção. Roda em todos os quadros do SEI (documento aberto, árvore…); o clique avisa a página principal
// pela extensão (fundo/fundo.js), que abre a janela do SICAF. v0.16.0: com "Automática", só na CGOC; nas
// outras unidades, com "Sempre ligada".
// v0.18.0 (pedido de 13/11/2026): na CGOC, um botão "Incluir SICAF, Simples e Anexo"; nas outras unidades,
// dois: "Incluir SICAF" e "Incluir Simples Nacional".
// v0.26.10 (pedido de 19/11/2026, T62): nas outras unidades só "Incluir SICAF" (licitação não usa o Simples).
// v0.40.0 (spec documentos-do-cnpj): um botão só, com os documentos escolhidos nas configurações (D1–D3).
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('CNPJ selecionado') // v0.49.0 (spec mensagens-console)
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { sicaf: regras, configuracoes } = ExtensaoIFTO
  let opcoes = await configuracoes.lerConfiguracoes()

  let hospedeiro = null
  function esconder () {
    if (hospedeiro) hospedeiro.remove()
    hospedeiro = null
  }
  function mostrar (cnpj, retangulo, documentos) {
    esconder()
    // v0.40.0 (spec documentos-do-cnpj, D1): um botão só. Um documento ligado nas configurações = vai direto
    // ("Incluir SICAF"); mais de um = "Incluir documentos", que abre a janela com as caixas.
    const texto = regras.textoDoBotaoCnpj(documentos)
    hospedeiro = ExtensaoIFTO.quadro.botaoNaSelecao({
      texto,
      titulo: (documentos.length === 1 ? texto : 'Escolher os documentos a incluir') + ' do CNPJ ' + regras.formatarCnpj(cnpj),
      retangulo,
      aoClicar: () => {
        esconder()
        globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'sicafCnpj', cnpj, origem: 'selecao', ...ondeFoiSelecionado() }) // v0.44.0: comum/recado-fundo.js
      }
    })
  }

  // v0.40.0 (spec documentos-do-cnpj, D8, D12, D13): o documento onde o CNPJ foi selecionado (ateste ou nota),
  // para a página principal achar as notas e o nome da empresa. Endereço com o número do documento e o texto.
  function ondeFoiSelecionado () {
    if (window.top === window) return {}
    const texto = document.body ? String(document.body.innerText || '').slice(0, 30000) : ''
    return { endereco: location.href, textoDoDocumento: texto }
  }

  function conferir () {
    // v0.40.0 (D2, D3): as configurações decidem, em qualquer unidade; nada marcado = nenhum botão.
    const documentos = regras.documentosDoCnpj(opcoes, ExtensaoIFTO.sei.unidadeDaPagina(window.top))
    if (!documentos.length) { esconder(); return }
    const selecao = window.getSelection()
    const texto = selecao && selecao.rangeCount ? selecao.toString() : ''
    const achado = texto.length <= 40 ? regras.cnpjDaSelecao(texto) : null
    if (!achado || !achado.valido) { esconder(); return }
    // v0.43.2 (usuário, 04/12/2026): só com o processo aberto nesta unidade (fechado, o SEI não deixa incluir).
    let pagina = null
    try { pagina = window.top.document } catch (erro) { pagina = null }
    if (!ExtensaoIFTO.sei.processoAbertoNaPagina(pagina)) {
      log('o botão não aparece, porque não há processo aberto nesta unidade na página.')
      esconder()
      return
    }
    const retangulo = selecao.getRangeAt(0).getBoundingClientRect()
    if (!retangulo.width && !retangulo.height) { esconder(); return }
    mostrar(achado.cnpj, retangulo, documentos)
  }

  let espera = null
  document.addEventListener('selectionchange', () => { clearTimeout(espera); espera = setTimeout(conferir, 250) })
  window.addEventListener('scroll', esconder, true)

  configuracoes.quandoMudarem(novas => { opcoes = novas })
})()
