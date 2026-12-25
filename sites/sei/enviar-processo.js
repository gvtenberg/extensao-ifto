// v0.63.0 (spec enviar-financeiro): enviar o processo a outra unidade. A extensão só abre e preenche a tela do
// SEI: nunca clica em "Enviar".
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Enviar processo')
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const navegador = globalThis.browser || globalThis.chrome
  const { pesquisaProtocolo, enviarProcesso: regras, duplicarDocumento, regrasSicafArvore, seiPedidos, janela, barra, menuDocumento, configuracoes, sei, ajudas } = globalThis.ExtensaoIFTO

  // Tipos de processo para as configurações: os da "Pesquisa" do SEI (só lê). Guarda a lista ou o erro.
  async function guardarTiposDoSei () {
    try {
      const { formulario } = await pesquisaProtocolo.abrirPesquisa()
      const tipos = [...formulario.querySelectorAll('#selTipoProcedimentoPesquisa option')].map(opcao => opcao.textContent.trim()).filter(Boolean)
      if (!tipos.length) throw new Error('a tela de pesquisa veio sem a lista de tipos')
      log('tipos de processo lidos no SEI:', tipos.length)
      await navegador.storage.local.set({ tiposDeProcesso: { tipos, em: new Date().toISOString() } })
    } catch (erro) {
      log.erro('não consegui ler os tipos de processo:', erro && erro.message)
      await navegador.storage.local.set({ tiposDeProcessoErro: { texto: 'Não consegui ler os tipos no SEI. Confira se a sessão está aberta.', em: new Date().toISOString() } })
    }
  }
  navegador.runtime.onMessage.addListener((recado, remetente, responder) => {
    if (!recado || recado.tipo !== 'lerTiposDeProcesso' || !document.querySelector('a[link="protocolo_pesquisar"]')) return
    responder({ recebido: true })
    guardarTiposDoSei()
  })

  // ---------- Botão na barra ----------
  const unidade = sei.unidadeDaPagina()
  const quadroArvore = document.getElementById('ifrArvore')
  if (!barra || !unidade || !quadroArvore) return
  let opcoes = await configuracoes.lerConfiguracoes()
  const botoes = new Set()
  const idDoBotao = envio => 'enviar-processo-' + envio.id

  let vez = 0
  async function mostrarBotoes () {
    const minha = ++vez
    const lida = seiPedidos.arvoreAberta()
    const desejados = new Set(opcoes.envios.map(idDoBotao))
    for (const id of botoes) if (!desejados.has(id)) barra.mostrar(id, false)
    let comFolha = null
    for (const [posicao, envio] of opcoes.envios.entries()) {
      let mostra = regras.envioServe(envio, unidade, lida)
      if (mostra && envio.soComFolha) {
        // Processo longo: sem Folha na pasta aberta, lê as pastas de antes (até 2).
        comFolha = comFolha || await menuDocumento.arvoreComFolhaUmaVez(lida, regrasSicafArvore.ehFolha, log)
        if (minha !== vez) return
        mostra = regras.mostraBotao(envio, unidade, comFolha)
      }
      if (!mostra && !botoes.has(idDoBotao(envio))) continue
      botoes.add(idDoBotao(envio))
      const botao = barra.botao(idDoBotao(envio), { texto: envio.nome, titulo: '', ordem: 19 + posicao / 100, aoClicar: () => enviar(envio.id) })
      ajudas.trocarTexto(botao, ' ' + envio.nome)
      botao.title = `Abre "Enviar Processo" do SEI com ${envio.destino} escolhida`
      barra.mostrar(idDoBotao(envio), mostra)
    }
  }
  const atualizar = () => mostrarBotoes().catch(erro => log.erro('não consegui mostrar o botão:', erro && erro.message))
  quadroArvore.addEventListener('load', () => setTimeout(atualizar, 300))
  configuracoes.quandoMudarem(novas => {
    opcoes = novas
    atualizar()
  })
  atualizar()

  // ---------- Tela "Enviar Processo" preenchida ----------
  const TITULO = 'Enviar processo'
  const ESPERA_DA_TELA = 60000
  const NAO_ABRIU = 'O SEI não abriu a tela "Enviar Processo". Confira se a sessão do SEI ainda está aberta.'
  const janelaDeAviso = (texto, cor) => janela.abrir({ titulo: TITULO }).mostrarAviso(texto, cor)
  const aindaNoProcesso = lida => seiPedidos.arvoreAberta()?.idProcesso === lida.idProcesso

  // Um novo clique cancela o anterior.
  let cancelarAnterior = () => {}
  async function enviar (id) {
    cancelarAnterior()
    const envio = opcoes.envios.find(item => item.id === id)
    const lida = seiPedidos.arvoreAberta()
    if (!envio || !regras.envioServe(envio, unidade, lida)) {
      atualizar()
      return
    }
    let cancelado = false
    let abertura = null
    let aberta = null // a janela da leitura e dos avisos
    const parar = () => {
      cancelado = true
      if (abertura) abertura.cancelar()
    }
    cancelarAnterior = () => {
      parar()
      if (aberta) aberta.fechar()
    }
    const continua = () => !cancelado && aindaNoProcesso(lida)
    const falhou = erro => {
      log.erro('não preenchi a tela:', erro && erro.message)
      if (cancelado) return
      if (aberta) aberta.mostrarAviso(erro.message)
      else janelaDeAviso(erro.message)
    }
    const abrirTela = async () => {
      if (aberta) aberta.fechar()
      aberta = null
      if (!continua()) return log('o processo aberto mudou: a tela não foi aberta.')
      try {
        log('abrindo a tela do SEI; destino:', envio.destino)
        abertura = seiPedidos.abrirNoQuadro(seiPedidos.quadroDoDocumento(), new URL(lida.linkEnviar, location.href).href, { limite: ESPERA_DA_TELA, oQue: 'a tela "Enviar Processo"', conferir: dentro => ({ dentro }) })
        const tela = await abertura.carregou
        if (!cancelado && tela) await preencher(tela.dentro, envio, lida, continua)
      } catch (erro) { falhou(erro) }
    }
    if (!envio.soComFolha) return abrirTela()

    aberta = janela.abrir({ titulo: TITULO, conteudo: [janela.criar('p', { textContent: 'Lendo os documentos…' })], botoes: [{ texto: 'Cancelar', aoClicar: j => j.cancelar() }], aoCancelar: parar })
    try {
      const { documentos, inteiro } = await lerDocumentos(lida, continua)
      if (!continua()) return aberta.fechar()
      const avisos = regras.avisosDoPagamento(documentos, { inteiro })
      log('documentos lidos:', documentos.length, '- avisos:', avisos.map(aviso => aviso.id).join(', ') || 'nenhum')
      if (inteiro && !avisos.length) return abrirTela()
      aberta.trocarConteudo([
        ...(inteiro ? [] : [janela.criar('p', { className: 'aviso vermelho', textContent: 'Não consegui ler todas as pastas do processo.' })]),
        ...avisos.flatMap(aviso => [janela.criar('p', { className: 'aviso amarelo', textContent: aviso.titulo }), janela.criar('ul', {}, aviso.documentos.map(doc => janela.criar('li', { textContent: doc.rotulo })))])
      ])
      aberta.trocarBotoes([{ texto: 'Enviar mesmo assim', tipo: 'principal', aoClicar: abrirTela }, { texto: 'Cancelar', aoClicar: j => j.cancelar() }])
    } catch (erro) { falhou(erro) }
  }

  // A árvore de novo no SEI e as pastas fechadas, da mais nova para a mais antiga, até o começo do último bloco.
  // inteiro false: uma pasta não abriu; só entram os documentos das pastas lidas sem buraco.
  async function lerDocumentos (lida, continua) {
    let atual = await seiPedidos.lerArvoreAtual(lida)
    if (!atual) throw new Error('Não consegui ler o processo. Confira se a sessão do SEI ainda está aberta.')
    const { posicaoDaPasta } = menuDocumento
    let lidaAte = Infinity
    const lidos = () => atual.documentos.filter(doc => posicaoDaPasta(doc) >= lidaAte)
    for (const numero of menuDocumento.numerosDasPastas().reverse()) {
      if (!continua()) break
      if (!atual.documentos.some(doc => posicaoDaPasta(doc) === numero && doc.link)) {
        const nova = await menuDocumento.abrirPasta(atual, numero).catch(erro => log.erro('não consegui abrir a pasta', numero, '-', erro.message))
        if (!nova) return { documentos: lidos(), inteiro: false }
        atual = nova
      }
      lidaAte = numero
      if (regrasSicafArvore.ultimoBloco(lidos())?.inicio > 0) return { documentos: lidos(), inteiro: true }
    }
    return { documentos: atual.documentos, inteiro: true }
  }

  // Só o campo "Unidades"; os outros ficam como o SEI abriu. continua(): a pessoa não mudou de processo nem clicou de novo.
  async function preencher (pagina, envio, lida, continua) {
    if (!continua()) return log('o processo aberto mudou: nada foi preenchido.')
    const formulario = pagina && pagina.getElementById('frmAtividadeListar')
    if (!formulario) {
      // A pessoa abriu outra coisa no quadro antes de a tela chegar: para sem avisar.
      if (pagina && !pagina.getElementById('pwdSenha') && !/acao=procedimento_enviar&|login\.php/.test(pagina.URL)) return log('outra página abriu no lugar da tela "Enviar Processo".')
      throw new Error(NAO_ABRIU)
    }
    const protocolo = pagina.getElementById('hdnIdProtocolos')
    if (!protocolo || protocolo.value !== lida.idProcesso) throw new Error('A tela que abriu é de outro processo. Nada foi preenchido.')
    const naoAchei = `Não encontrei a unidade ${envio.destino}. Escolha no SEI.`
    const unidadeAchada = regras.unidadeDaBusca(await buscarUnidade(pagina, envio.destino), envio.destino)
    if (!continua() || !formulario.isConnected) return log('o processo ou a página mudou durante a busca da unidade.')
    if (!unidadeAchada) return janelaDeAviso(naoAchei, 'amarelo')
    const lista = regras.comUnidade(duplicarDocumento.lerListaDoCampo(pagina.getElementById('hdnUnidades')?.value), unidadeAchada)
    if (!lista) return log('a unidade já estava na lista do SEI.')
    seiPedidos.porLista(pagina, 'Unidades', lista)
    log('unidade de destino posta na tela do SEI.')
  }

  // A mesma busca do campo "Unidades" do SEI: endereço no script da tela; resposta em XML.
  async function buscarUnidade (pagina, destino) {
    const scripts = [...pagina.scripts].map(script => script.textContent).join('\n')
    const endereco = (/infraAjaxAutoCompletar\(\s*'hdnIdUnidade'\s*,\s*'txtUnidade'\s*,\s*'([^']+)'/.exec(scripts) || [])[1]
    if (!endereco) throw new Error('Não encontrei a busca de unidades na tela do SEI. Escolha a unidade no SEI.')
    const corpo = regras.corpoDaBusca(destino, pagina.getElementById('selOrgao')?.value)
    const { html } = await seiPedidos.pedirAoSei(new URL(endereco, pagina.URL).href, corpo, 'no-store')
    const resposta = new DOMParser().parseFromString(html, 'text/xml')
    if (resposta.documentElement.nodeName !== 'itens') throw new Error('O SEI não respondeu à busca de unidades. Confira se a sessão ainda está aberta.')
    const itens = [...resposta.querySelectorAll('item')].map(item => ({ id: item.getAttribute('id'), descricao: item.getAttribute('descricao') }))
    log('busca de unidade: resultados:', itens.length)
    return itens
  }
})()
