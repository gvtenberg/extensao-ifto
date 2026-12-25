// v0.36.0 (spec duplicar-documento): "Duplicar documento" no menu do ícone do documento na árvore. Abre, no
// quadro do documento, o formulário de documento novo do SEI com o mesmo tipo, o original como "Documento
// Modelo" e os dados do cadastro dele. Os dados passam direto da página principal para o formulário (nada
// fica guardado no navegador). v0.38.0 (#355): com tudo copiado, salva sozinho e o SEI abre o editor; o
// documento externo é duplicado sem o arquivo (o clique em "Duplicar documento" é a confirmação).
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Duplicar documento') // v0.49.0 (spec mensagens-console)
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { duplicarDocumento: regras, documentoExterno, documentosPagamento, documentoNovo, menuDocumento, escolherNaArvore, umPorVez, recadoFundo, configuracoes, janela, seiPedidos, ajudas, sei } = globalThis.ExtensaoIFTO
  if (!menuDocumento || !document.getElementById('ifrArvore')) return
  const { criar } = janela
  const TITULO = 'Duplicar documento'
  // Espera do formulário e da lista de hipóteses legais (chega do SEI depois de marcar Restrito).
  const ESPERA_FORMULARIO = 60000
  const ESPERA_HIPOTESE = 15000

  let opcoes = await configuracoes.lerConfiguracoes()
  configuracoes.quandoMudarem(novas => { opcoes = novas })
  menuDocumento.registrar({
    nome: 'duplicar-documento',
    primeira: true,
    ligada: () => opcoes.duplicarDocumento,
    opcoes: (lida, documento) => {
      if (regras.podeDuplicar(lida, documento)) return [{ texto: TITULO, aoClicar: () => duplicar(lida, documento) }]
      return regras.podeDuplicarExterno(lida, documento) ? [{ texto: TITULO, aoClicar: () => duplicarExterno(lida, documento) }] : []
    }
  })

  // O tipo do original em "Incluir Documento". v0.56.3: tipo ainda não usado na unidade: o SEI só mostra a lista
  // completa em "Exibir todos os tipos". Devolve { incluir, tipo } (tipo null: não há).
  async function tipoNoIncluir (incluir, cadastro, documento) {
    const achar = onde => regras.acharTipo(onde.tipos, cadastro && cadastro.idSerie, documento.rotulo)
    let tipo = achar(incluir)
    if (tipo) return { incluir, tipo }
    log('duplicar: o tipo não está nos já usados na unidade; pedindo a lista com todos os tipos.')
    const todos = await seiPedidos.todosOsTiposDoIncluir(incluir)
    return { incluir: todos, tipo: achar(todos) }
  }

  // v0.44.0 (spec folha-encaminhamento): "Criar Folha de Encaminhamento" duplica a última Folha pelo mesmo caminho.
  globalThis.ExtensaoIFTO.duplicarDocumentoFluxo = { duplicar }

  // v0.38.0 (#355): documento externo: cria a cópia sem o arquivo e abre na árvore.
  async function duplicarExterno (lida, documento) {
    const aberta = janela.abrir({ titulo: TITULO, conteudo: [criar('p', { textContent: `Criando a cópia de ${documento.rotulo} (sem o arquivo)…` })], botoes: [] })
    try {
      const salvo = await seiPedidos.duplicarExterno(lida, documento)
      // v0.42.1 (usuário, 03/12/2026): × durante o pedido: a cópia já foi criada, mas nada mais é aberto sozinho.
      if (aberta.cancelada) return log('duplicar documento externo: cancelado pela pessoa; a cópia já estava criada.')
      aberta.fechar()
      janela.mensagemRapida(`Cópia de ${documento.rotulo} criada, sem o arquivo.`)
      // v0.41.2 (usuário, 03/12/2026): se ligado nas configurações, abre a página de alterar a cópia.
      if (opcoes.duplicarExternoAlterar && salvo && salvo.id) await seiPedidos.abrirAlterarExterno(salvo.id)
      else if (opcoes.duplicarExternoAlterar) log.erro('duplicar documento externo: o SEI não informou o número da cópia; a página de alterar não foi aberta.')
    } catch (erro) {
      aberta.mostrarAviso(erro.message)
    }
  }

  // ---------- Cadastro do original (só leitura) ----------
  // null se não deu para ler (D8): de outra unidade sem o link, SEI lento ou página diferente.
  async function lerCadastro (documento) {
    if (!documento.linkCadastro) return null
    try {
      const pagina = await seiPedidos.pedirAoSei(documento.linkCadastro)
      const formulario = seiPedidos.lerHtml(pagina.html).getElementById('frmDocumentoCadastro')
      if (!formulario) return null
      const valor = nome => seiPedidos.valorDoCampo(formulario, '#' + nome)
      if (valor('hdnIdDocumento') !== documento.id) return null
      const lista = nome => {
        const doCampo = regras.lerListaDoCampo(valor('hdn' + nome))
        const daTela = [...formulario.querySelectorAll(`#sel${nome} option`)].map(opcao => ({ id: opcao.getAttribute('value') || '', nome: opcao.textContent.trim() }))
        return regras.semRepetidos(doCampo.length ? doCampo : daTela)
      }
      const marcado = formulario.querySelector('input[name="rdoNivelAcesso"][checked]')
      const hipotese = formulario.querySelector('#selHipoteseLegal option[selected]')
      const idHipotese = hipotese ? hipotese.getAttribute('value') : ''
      return {
        idSerie: valor('hdnIdSerie'),
        descricao: valor('txtDescricao'),
        listas: { Interessados: lista('Interessados'), Destinatarios: lista('Destinatarios'), Assuntos: lista('Assuntos') },
        nivel: marcado ? marcado.getAttribute('value') : valor('hdnStaNivelAcessoLocal'),
        hipotese: idHipotese && idHipotese !== 'null' ? idHipotese : valor('hdnIdHipoteseLegal')
      }
    } catch (erro) { return null }
  }

  // ---------- Vários de uma vez (v0.61.0, spec melhorias-pequenas-sei, etapa 7; V1, V5) ----------
  menuDocumento.registrar({
    nome: 'duplicar-varios',
    ordem: 10,
    ligada: () => opcoes.duplicarVarios,
    doProcesso: () => sei.processoAbertoNaPagina(document) ? [{ texto: 'Duplicar vários documentos', aoClicar: () => duplicarVarios().catch(erro => log.erro('duplicar vários:', erro && erro.message)) }] : []
  })

  async function duplicarVarios () {
    const arvore = seiPedidos.arvoreAberta() // lida uma vez: a janela pergunta por cada documento a cada clique
    if (!arvore) return janela.mensagemRapida('Abra um processo e espere a árvore aparecer.')
    const escolha = await escolherNaArvore({
      titulo: 'Duplicar vários documentos',
      textoDoBotao: n => n === 1 ? 'Duplicar 1 documento' : `Duplicar ${n} documentos`,
      estado: documento => ({ motivo: regras.podeDuplicar(arvore, documento) || regras.podeDuplicarExterno(arvore, documento) ? '' : 'Este documento não pode ser duplicado.' })
    })
    if (!escolha) return
    const { lida, documentos, janela: aberta } = escolha
    let parou = false
    aberta.aoCancelar = () => { parou = true }
    const criados = [] // na ordem em que foram criados: { id, link, urlEditor, externo }
    let duvida = ''
    const resultado = await umPorVez(aberta, documentos, 'Duplicando', async documento => {
      if (!documento.feitoNoSei) {
        const salvo = await seiPedidos.criarCopiaDoExterno(lida, documento)
        criados.push({ ...salvo, externo: true })
        return
      }
      if (duvida) throw new Error(`Não foi criado: antes, confira no processo a cópia de ${duvida}.`)
      try { criados.push(await copiarDoSei(lida, documento)) } catch (erro) {
        if (erro.duvida) duvida = documento.rotulo
        throw erro
      }
    }, () => parou)
    const total = documentos.length
    log('duplicados', resultado.feitos, 'de', total, '- falhas:', resultado.falhas.length)
    const quantos = resultado.feitos === 1 ? '1 cópia criada' : `${resultado.feitos} cópias criadas`
    aberta.mostrarAviso(`${quantos}, de ${total}${resultado.parou ? ' (parado)' : ''}.`, resultado.feitos === total ? 'verde' : 'amarelo',
      resultado.falhas.map(falha => criar('p', { className: 'apoio', textContent: falha })))
    // × durante as cópias: as criadas ficam; nada é aberto sozinho.
    if (aberta.cancelada) return
    if (criados.length) await abrirPrimeiro(lida, criados)
    else if (duvida) seiPedidos.recarregarArvore()
  }

  // Cópia de um documento feito no SEI, sem abrir telas. Envia UMA vez; confirma na árvore. erro.duvida: não se
  // sabe se o SEI criou.
  async function copiarDoSei (lida, documento) {
    const cadastro = await lerCadastro(documento)
    const nivel = regras.nivelACopiar(cadastro)
    if (!cadastro) throw new Error('Não consegui ler o cadastro. Duplique este documento sozinho.')
    if (!nivel || (nivel === 'restrito' && !cadastro.hipotese)) throw new Error('O nível de acesso não pode ser copiado. Duplique este documento sozinho.')
    const { incluir, tipo } = await tipoNoIncluir(await seiPedidos.abrirIncluir(lida), cadastro, documento)
    if (!tipo) throw new Error('O tipo não aparece em "Incluir Documento" nesta unidade.')
    const { pagina, formulario } = await seiPedidos.formularioDoTipo(incluir, tipo.id)
    if (!formulario.querySelector('#optProtocoloDocumentoTextoBase')) throw new Error(`O SEI não deixa usar um documento como modelo no tipo "${tipo.nome}".`)
    if (documentosPagamento.numeroObrigatorio(pagina.html)) throw new Error(`O tipo "${tipo.nome}" pede o campo "Número". Duplique este documento sozinho.`)
    const temNulo = nome => Boolean(formulario.querySelector(`select[name="${nome}"] option[value="null"]`))
    const codigo = nivel === 'restrito' ? '1' : '0'
    const novos = {
      hdnIdSerie: tipo.id,
      rdoTextoInicial: 'D',
      txtProtocoloDocumentoTextoBase: regras.numeroDoDocumento(documento.rotulo),
      txtDescricao: cadastro.descricao,
      // Vão mesmo vazios: senão ficam as sugestões do formulário.
      hdnInteressados: regras.listaDoCampo(cadastro.listas.Interessados),
      hdnDestinatarios: regras.listaDoCampo(cadastro.listas.Destinatarios),
      hdnAssuntos: regras.listaDoCampo(cadastro.listas.Assuntos),
      rdoNivelAcesso: codigo,
      hdnStaNivelAcessoLocal: codigo,
      selHipoteseLegal: nivel === 'restrito' ? cadastro.hipotese : (temNulo('selHipoteseLegal') ? 'null' : undefined),
      selGrauSigilo: temNulo('selGrauSigilo') ? 'null' : undefined
    }
    const arvoreAntes = await seiPedidos.lerArvoreAtual(lida)
    if (!arvoreAntes) throw Object.assign(new Error('A sessão do SEI terminou.'), { pararTudo: true })
    const antes = arvoreAntes.documentos.map(doc => doc.id)
    let links = null
    try { links = (await documentoNovo.salvar(formulario, pagina.endereco, novos, tipo.nome)).links } catch (erro) {
      if (erro.recusado) throw erro
      log.erro('cópia enviada sem resposta:', erro && erro.message)
    }
    // Confere na árvore, sem enviar de novo.
    let depois = []
    try { depois = (await seiPedidos.lerArvoreAtual(lida)).documentos.map(doc => doc.id) } catch (erro) { log.erro('não consegui reler a árvore:', erro && erro.message) }
    const novosNaArvore = sei.novosNaArvore(antes, depois)
    const id = links && links.idDocumento && depois.includes(links.idDocumento) ? links.idDocumento : (novosNaArvore.length === 1 ? novosNaArvore[0] : '')
    log('cópia de documento feito no SEI:', JSON.stringify({ documento: documento.rotulo, id, novosNaArvore: novosNaArvore.length, editor: Boolean(links && links.urlEditor) }))
    if (!id) throw Object.assign(new Error('Não sei se o SEI criou a cópia. Confira no processo antes de tentar de novo.'), { duvida: true })
    return { id, urlEditor: links && links.urlEditor }
  }

  // Abre só a primeira cópia (V5): feita no SEI, o editor dela; externa, na árvore (e o "Alterar", se ligado).
  async function abrirPrimeiro (lida, criados) {
    const [primeiro] = criados
    await seiPedidos.abrirIncluido(lida, criados)
    if (primeiro.externo) {
      if (opcoes.duplicarExternoAlterar && primeiro.id) await seiPedidos.abrirAlterarExterno(primeiro.id)
    } else if (primeiro.urlEditor) {
      const resposta = await recadoFundo.pedir({ tipo: 'abrirEditorDoSei', url: new URL(primeiro.urlEditor, location.href).href })
      if (!resposta || !resposta.ok) log.erro('não abri o editor da primeira cópia:', resposta && resposta.erro)
    }
  }

  // ---------- Abrir o formulário ----------
  // Um novo clique cancela o anterior.
  let cancelarAnterior = () => {}
  // v0.44.0 (spec folha-encaminhamento): aoInterromper (opcional) roda quando a duplicação para sem criar a cópia
  // (×, Esc, Cancelar ou erro); quem pediu a duplicação apaga o que guardou para depois.
  // v0.55.2 (Folha com modelo de outro processo): sem o cadastro do original, padrao.nivel ('publico') é marcado em vez de
  // deixar o nível em branco (o que mantinha o formulário aberto).
  async function duplicar (lida, documento, aoInterromper = () => {}, padrao = null) {
    cancelarAnterior()
    let cancelado = false
    let terminar = () => {}
    const marca = document.documentElement.dataset
    const aberta = janela.abrir({
      titulo: TITULO,
      conteudo: [criar('p', { textContent: `Abrindo o formulário do SEI para duplicar ${documento.rotulo}…` })],
      botoes: [{ texto: 'Cancelar', aoClicar: j => j.cancelar() }],
      aoCancelar: () => { cancelado = true; terminar(); aoInterromper() },
      aoFechar: () => { cancelado = true; terminar() }
    })
    cancelarAnterior = () => { cancelado = true; terminar(); aberta.fechar(); aoInterromper() }
    const mostrarAviso = texto => {
      aoInterromper()
      aberta.mostrarAviso(texto)
    }
    try {
      const [primeiro, cadastro] = await Promise.all([seiPedidos.abrirIncluir(lida), lerCadastro(documento)])
      if (cancelado) return
      const { incluir, tipo } = await tipoNoIncluir(primeiro, cadastro, documento)
      if (cancelado) return
      if (!tipo) { mostrarAviso(`O tipo de "${documento.rotulo}" não aparece em "Incluir Documento" nesta unidade. Nada foi aberto.`); return }
      const { pagina, formulario } = await seiPedidos.formularioDoTipo(incluir, tipo.id)
      if (cancelado) return
      if (!formulario.querySelector('#optProtocoloDocumentoTextoBase')) { mostrarAviso(`O SEI não deixa usar um documento como modelo no tipo "${tipo.nome}". Nada foi aberto.`); return }
      // O processo pode ter sido trocado enquanto o SEI respondia.
      const agora = seiPedidos.arvoreAberta()
      const quadro = seiPedidos.quadroDoDocumento()
      if (!agora || agora.idProcesso !== lida.idProcesso || !quadro) { mostrarAviso('O processo aberto mudou. Abra-o de novo e tente outra vez.'); return }

      const destino = new URL(documentoExterno.ehDocumentoInternoNovo(pagina.endereco) ? pagina.endereco : formulario.getAttribute('action'), pagina.endereco).href

      marca.extensaoIftoDuplicar = destino
      const abertura = seiPedidos.abrirNoQuadro(quadro, destino, { limite: ESPERA_FORMULARIO, oQue: 'o formulário', conferir: dentro => {
        const campo = dentro && dentro.getElementById('hdnIdProcedimento')
        const serie = dentro && dentro.getElementById('hdnIdSerie')
        const certo = campo && campo.value === lida.idProcesso && serie && serie.value === tipo.id && dentro.getElementById('optProtocoloDocumentoTextoBase')
        if (!certo) throw new Error('O SEI não abriu o formulário do documento. Confira se a sessão do SEI ainda está aberta.')
        // D3, D8: documento-externo.js não marca Público neste formulário (antes e depois de ele carregar).
        dentro.documentElement.dataset.extensaoIftoDuplicado = '1'
        return dentro
      } })
      terminar = abertura.cancelar
      let documentoDoQuadro
      try { documentoDoQuadro = await abertura.carregou } finally { delete marca.extensaoIftoDuplicar }
      terminar = () => {}
      if (!documentoDoQuadro || cancelado) return
      aberta.fechar()
      cancelarAnterior = () => {}
      try { await preencher(documentoDoQuadro, documento, cadastro, padrao) } catch (erro) {
        documentoExterno.avisarNoFormulario(documentoDoQuadro, 'A extensão não conseguiu preencher tudo: confira cada campo antes de salvar.', 'erro', 'duplicar-documento')
      }
    } catch (erro) {
      if (!cancelado) mostrarAviso(erro.message)
    }
  }

  // ---------- Preencher ----------
  async function preencher (pagina, documento, cadastro, padrao) {
    const formulario = pagina.getElementById('frmDocumentoCadastro')
    const campo = id => pagina.getElementById(id)
    const avisos = []
    // O clique roda as funções do próprio SEI (mostra o campo do número).
    campo('optProtocoloDocumentoTextoBase').click()
    campo('txtProtocoloDocumentoTextoBase').value = regras.numeroDoDocumento(documento.rotulo)

    if (!cadastro && padrao && padrao.nivel === 'publico' && campo('optPublico') && !campo('optPublico').disabled) {
      campo('optPublico').click()
      log('sem o cadastro do original: nível de acesso Público marcado')
    } else if (!cadastro) {
      desmarcarNivel(campo)
      avisos.push('Não consegui ler o cadastro do documento original: confira a descrição, os interessados e os assuntos e escolha o nível de acesso.')
    } else {
      if (campo('txtDescricao')) campo('txtDescricao').value = cadastro.descricao
      for (const [nome, itens] of Object.entries(cadastro.listas)) seiPedidos.porLista(pagina, nome, itens)
      const nivel = regras.nivelACopiar(cadastro)
      const opcao = nivel && campo(nivel === 'publico' ? 'optPublico' : 'optRestrito')
      if (!opcao || opcao.disabled) {
        desmarcarNivel(campo)
        avisos.push('O nível de acesso do original não pôde ser copiado: escolha-o antes de salvar.')
      } else {
        if (opcao.checked) opcao.dispatchEvent(new Event('change', { bubbles: true }))
        else opcao.click()
        if (nivel === 'restrito' && !(await escolherHipotese(pagina, cadastro.hipotese))) {
          avisos.push('A hipótese legal do original não pôde ser copiada: escolha-a antes de salvar.')
        }
      }
    }
    if (!formulario.isConnected) return
    // v0.38.0 (#355, usuário, 27/11/2026): com tudo copiado, a extensão clica no Salvar do próprio SEI, que
    // confere os campos, cria o documento e abre o editor (como no documento novo feito à mão). Se algo não
    // pôde ser copiado, o formulário fica aberto para a pessoa conferir.
    const salvar = campo('btnSalvar')
    if (!avisos.length && salvar) {
      salvar.click()
      return
    }
    for (const texto of avisos) documentoExterno.avisarNoFormulario(pagina, texto, 'dica', 'duplicar-documento')
    documentoExterno.avisarNoFormulario(pagina, `Cópia de ${documento.rotulo}, preenchida pela extensão: confira e clique em Salvar.`, 'feito', 'duplicar-documento')
  }

  // D8: o SEI pode ter sugerido um nível: a escolha fica com a pessoa.
  function desmarcarNivel (campo) {
    for (const id of ['optSigiloso', 'optRestrito', 'optPublico']) if (campo(id)) campo(id).checked = false
  }

  // A sugestão do SEI pode vir marcada: se a do original não estiver na lista, fica sem escolha.
  async function escolherHipotese (pagina, id) {
    const pronta = await ajudas.esperarAte(() => {
      const lista = pagina.getElementById('selHipoteseLegal')
      if (!lista || !pagina.defaultView || !pagina.getElementById('optRestrito').checked) return { semLista: true }
      return [...lista.options].some(opcao => opcao.value && opcao.value !== 'null') ? { lista } : null
    }, { limite: ESPERA_HIPOTESE, passo: 300 })
    if (!pronta) return false
    if (pronta.semLista) return true
    const { lista } = pronta
    const tem = id && [...lista.options].some(opcao => opcao.value === id)
    lista.value = tem ? id : 'null'
    lista.dispatchEvent(new Event('change', { bubbles: true }))
    // A lista pode chegar do SEI mais uma vez (com a sugestão dele): confere por 3 segundos.
    const escolhida = lista.selectedOptions[0]
    for (let vez = 0; vez < 10; vez++) {
      await ajudas.esperar(300)
      if (escolhida && !escolhida.isConnected) lista.value = tem ? id : 'null'
    }
    return Boolean(tem)
  }
})()
