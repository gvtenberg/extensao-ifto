// Conversa com o SEI sem abrir telas: pedir páginas, baixar arquivos e enviar formulários como o navegador
// faria. Saiu de documentos-pagamento.js na v0.10.0 para servir também ao SICAF automático.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const { montarCorpo, trocarCampos } = ExtensaoIFTO.documentosPagamento

  // v0.27.1 (spec base-e-sei, etapa 3): o SEI pode estar lento ou fora do ar: tempo limite em cada pedido
  // (2 minutos; o envio de arquivo, 5 minutos), com aviso simples.
  const TEMPO_LIMITE = 120000
  const TEMPO_LIMITE_ARQUIVO = 300000
  const MENSAGEM_DEMOROU = 'O SEI demorou demais para responder: ele pode estar lento ou fora do ar. Tente de novo daqui a pouco.'
  async function buscar (endereco, opcoes, limite = TEMPO_LIMITE) {
    try {
      return await fetch(endereco, { credentials: 'same-origin', signal: AbortSignal.timeout(limite), ...opcoes })
    } catch (erro) {
      if (erro && (erro.name === 'TimeoutError' || erro.name === 'AbortError')) throw new Error(MENSAGEM_DEMOROU)
      throw new Error('Não consegui falar com o SEI: ele pode estar fora do ar, ou a internet caiu. Tente de novo daqui a pouco.')
    }
  }
  async function responder (endereco, opcoes) {
    const destino = new URL(endereco, location.href)
    if (destino.origin !== location.origin) throw new Error('Endereço fora do SEI.') // v0.55.1
    const resposta = await buscar(destino.href, opcoes)
    // v0.61.0: com redirect 'manual', o SEI que quer abrir outra tela não é seguido.
    if (resposta.type === 'opaqueredirect') throw new Error('o SEI quis abrir outra tela, e a extensão não seguiu')
    if (!resposta.ok) throw new Error('O SEI não respondeu (erro ' + resposta.status + '). Tente de novo.')
    return resposta
  }

  // O SEI responde em ISO-8859-1: lê os bytes e decodifica (o .text() leria como UTF-8).
  async function pedirAoSei (endereco, corpo, cache = 'default', extras = {}) {
    const resposta = await responder(endereco, {
      method: corpo ? 'POST' : 'GET',
      cache,
      headers: corpo ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {},
      body: corpo || undefined,
      ...extras
    })
    const html = await ExtensaoIFTO.sei.htmlDaResposta(resposta)
    return { endereco: resposta.url || endereco, html }
  }

  // v0.10.0: arquivo de um documento externo (link "documento_download_anexo" da árvore).
  // v0.41.0 (correção, 02/12/2026): no Firefox os bytes baixados ficam presos à página do SEI e qualquer .slice()
  // neles dá "Permission denied to access property constructor" (a nota não era lida; o SICAF não mostrava o erro
  // porque usa o nome do documento). Devolve uma cópia que é da extensão.
  async function baixarResposta (endereco) {
    const resposta = await responder(endereco, { method: 'GET' })
    const bruto = await resposta.arrayBuffer()
    const copia = new Uint8Array(bruto.byteLength)
    const origem = new Uint8Array(bruto)
    try { copia.set(origem) } catch (erro) { for (let i = 0; i < copia.length; i++) copia[i] = origem[i] }
    return { buffer: copia.buffer, disposicao: resposta.headers.get('content-disposition') || '', tipo: resposta.headers.get('content-type') || '', endereco: resposta.url }
  }
  const baixar = async endereco => (await baixarResposta(endereco)).buffer
  // Página do documento externo com o link do arquivo dentro: o endereço dele, ou ''.
  const linkDoAnexo = (html, endereco) => {
    const dentro = (/["'](controlador\.php\?acao=documento_download_anexo[^"']*)["']/.exec(html) || [])[1]
    return dentro ? new URL(dentro.replace(/&amp;/g, '&'), new URL(endereco, location.href)).href : ''
  }
  // v0.61.0: o arquivo de um documento externo, com o nome e o tipo que o SEI mandou.
  async function baixarArquivo (endereco) {
    let resposta = await baixarResposta(endereco)
    let bytes = new Uint8Array(resposta.buffer)
    if (!resposta.disposicao && /html/i.test(resposta.tipo)) {
      const dentro = linkDoAnexo(new TextDecoder('windows-1252').decode(bytes), endereco)
      if (dentro) { resposta = await baixarResposta(dentro); bytes = new Uint8Array(resposta.buffer) }
    }
    return { ...resposta, bytes }
  }

  // v0.17.3: PDF de um documento da árvore. Se o SEI devolve uma página (e não o PDF), procura nela o link
  // do arquivo (documento_download_anexo) e baixa esse; se não for PDF, explica o motivo.
  const ehPdf = bytes => ExtensaoIFTO.ajudas.ehPdf(bytes, 1024)
  async function baixarPdf (endereco) {
    // v0.41.0 (correção, 02/12/2026): sem endereço, o pedido ia para a própria página do SEI e o erro era só
    // "não devolveu um PDF" (nota 9583 do 23236.001586/2022-85, numa pasta fechada). Agora diz o motivo e o console
    // mostra o pedido e o que o SEI devolveu, para achar a causa.
    if (!endereco) throw new Error('a árvore do SEI não trouxe o endereço do arquivo deste documento')
    const bytes = await baixar(endereco)
    if (ehPdf(bytes)) return bytes
    const html = new TextDecoder('windows-1252').decode(bytes)
    const dentro = linkDoAnexo(html, endereco)
    if (dentro) {
      const outro = await baixar(dentro)
      if (ehPdf(outro)) return outro
    }
    const pagina = lerHtml(html)
    console.warn('Extensão IFTO: o SEI não devolveu um PDF.', { pedido: String(endereco).replace(/infra_hash=\w+/, 'infra_hash=…'), titulo: pagina.title, texto: (pagina.body ? pagina.body.textContent : html).replace(/\s+/g, ' ').trim().slice(0, 300), linkDeDentro: dentro || 'nenhum' })
    throw new Error(/pwdSenha|login\.php/i.test(html) ? 'a sessão do SEI terminou' : 'o SEI não devolveu um PDF')
  }

  const lerHtml = html => new DOMParser().parseFromString(html, 'text/html')
  // v0.57.2: o valor (atributo value) do campo do formulário pelo seletor; '' se o campo não existe.
  const valorDoCampo = (formulario, seletor) => { const campo = formulario.querySelector(seletor); return campo ? campo.getAttribute('value') || '' : '' }

  // Campos que o navegador enviaria ao clicar em Salvar (mesmas regras do envio de formulário).
  function camposDoFormulario (formulario) {
    const campos = []
    for (const campo of formulario.elements) {
      const nome = campo.getAttribute('name')
      if (!nome || campo.hasAttribute('disabled')) continue
      const tag = campo.tagName.toLowerCase()
      const tipo = (campo.getAttribute('type') || '').toLowerCase()
      if (tag === 'button' || ['button', 'submit', 'reset', 'image', 'file'].includes(tipo)) continue
      if (tag === 'select') {
        const opcoesDaLista = [...campo.options]
        let escolhidas = opcoesDaLista.filter(opcao => opcao.hasAttribute('selected'))
        if (!campo.multiple && !escolhidas.length && opcoesDaLista.length && !(Number(campo.getAttribute('size')) > 1)) escolhidas = [opcoesDaLista[0]]
        if (!campo.multiple) escolhidas = escolhidas.slice(-1)
        for (const opcao of escolhidas) campos.push([nome, opcao.getAttribute('value') !== null ? opcao.getAttribute('value') : opcao.textContent])
      } else if (tag === 'textarea') {
        campos.push([nome, campo.textContent])
      } else if (tipo === 'radio' || tipo === 'checkbox') {
        if (campo.hasAttribute('checked')) campos.push([nome, campo.getAttribute('value') || 'on'])
      } else {
        campos.push([nome, campo.getAttribute('value') || ''])
      }
    }
    return campos
  }
  async function enviar (formulario, enderecoDaPagina, novos, extras) {
    const destino = new URL(formulario.getAttribute('action'), enderecoDaPagina).href
    return pedirAoSei(destino, montarCorpo(trocarCampos(camposDoFormulario(formulario), novos)), 'default', extras)
  }

  // Inclui documentos externos um a um, enviando os formulários do SEI direto (v0.9.0, decisão D8 da spec
  // documentos-pagamento): Incluir Documento › Externo, uma vez; depois, para cada item, escolher o tipo
  // (o SEI devolve o formulário do tipo) e Salvar com data de hoje, Nato-digital e Público.
  // v0.14.0 (SICAF automático): item { tipo, nomeArvore, arquivo: { bytes, nome } }: "Nome na Árvore" e o
  // arquivo enviado como no "Anexar Arquivo..." do SEI. aoAvancar(posição) mostra o andamento;
  // deveParar() vê se a pessoa pediu para parar; incluidos recebe o tipo de cada documento salvo.
  // v0.27.1 (etapa 3 da spec base-e-sei, arquivos arrastados): item.data ("dd/mm/aaaa"; sem ela, hoje) e
  // arquivo.tipo (tipo do arquivo para o navegador; sem ele, PDF).
  const formularioDoExterno = pagina => lerHtml(pagina.html).getElementById('frmDocumentoCadastro')
  // Incluir Documento › Externo (escolher(-1) do SEI): devolve o formulário do documento externo novo (só lê:
  // nada é gravado no SEI antes do Salvar).
  async function abrirExternoNovo (lida) {
    const incluir = await abrirIncluir(lida)
    const emBranco = await enviar(incluir.escolherTipo, incluir.inicio.endereco, { hdnIdSerie: '-1' })
    if (!formularioDoExterno(emBranco)) throw new Error('O SEI não abriu o documento externo.')
    return emBranco
  }
  // Página "Incluir Documento" do processo: tipos e formulário de cada tipo (saiu de compras-ifto.js na v0.36.0).
  async function abrirIncluir (lida) {
    if (!lida.linkIncluir) throw new Error('Não encontrei "Incluir Documento" na árvore do processo.')
    const inicio = await pedirAoSei(lida.linkIncluir.replace(/&amp;/g, '&'))
    const escolherTipo = lerHtml(inicio.html).getElementById('frmDocumentoEscolherTipo')
    if (!escolherTipo) throw new Error('O SEI não abriu "Incluir Documento". Confira se a sessão do SEI ainda está aberta.')
    return { inicio, escolherTipo, tipos: ExtensaoIFTO.comprasIfto.lerTipos(inicio.html) }
  }
  // v0.56.3: a página abre só com os tipos já usados na unidade; "Exibir todos os tipos" (exibirSeries('T') do SEI)
  // reenvia o formulário com hdnFiltroSerie = T. Devolve o mesmo formato de abrirIncluir, com a lista completa.
  async function todosOsTiposDoIncluir (incluir) {
    const inicio = await enviar(incluir.escolherTipo, incluir.inicio.endereco, { hdnFiltroSerie: 'T' })
    const escolherTipo = lerHtml(inicio.html).getElementById('frmDocumentoEscolherTipo')
    if (!escolherTipo) throw new Error('O SEI não mostrou todos os tipos de documento. Confira se a sessão do SEI ainda está aberta.')
    return { inicio, escolherTipo, tipos: ExtensaoIFTO.comprasIfto.lerTipos(inicio.html) }
  }
  // Formulário do documento do tipo escolhido (o SEI só devolve a tela; nada é criado aqui).
  async function formularioDoTipo (incluir, idTipo) {
    const pagina = await enviar(incluir.escolherTipo, incluir.inicio.endereco, { hdnIdSerie: idTipo })
    const formulario = lerHtml(pagina.html).getElementById('frmDocumentoCadastro')
    if (!formulario) throw new Error('O SEI não abriu o formulário desse tipo de documento.')
    return { pagina, formulario }
  }
  // v0.27.1: nomes da lista "Tipo do Documento" do documento externo deste processo.
  async function tiposDoExterno (lida) {
    const lista = formularioDoExterno(await abrirExternoNovo(lida)).querySelector('#selSerie')
    return lista ? [...lista.options].filter(opcao => opcao.getAttribute('value') && opcao.getAttribute('value') !== 'null').map(opcao => opcao.textContent.trim()) : []
  }

  // v0.57.2: Incluir Documento › Externo e a escolha do tipo, igual para incluir e para duplicar. procurar(opcoes) recebe
  // a lista "Tipo do Documento" ([{ valor, texto }]) e devolve a opção certa (ou nada). Devolve { opcao, pagina } (a
  // página é o formulário do tipo), ou null se o tipo não está na lista.
  async function escolherTipoDoExterno (lida, procurar) {
    const paginaEmBranco = await abrirExternoNovo(lida)
    const emBranco = formularioDoExterno(paginaEmBranco)
    const lista = emBranco.querySelector('#selSerie')
    const opcao = lista && procurar([...lista.options].map(item => ({ valor: item.getAttribute('value'), texto: item.textContent })))
    if (!opcao) return null
    return { opcao, pagina: await enviar(emBranco, paginaEmBranco.endereco, { hdnIdSerie: opcao.valor, selSerie: opcao.valor }) }
  }

  async function incluirExternos (lida, itens, { aoAvancar = () => {}, deveParar = () => false, incluidos = [], salvos = [] } = {}) {
    const regras = ExtensaoIFTO.documentosPagamento
    const sicaf = ExtensaoIFTO.sicaf
    let antes // ids da árvore antes do primeiro Salvar (v0.66.7)

    for (let posicao = 0; posicao < itens.length; posicao++) {
      if (deveParar()) return
      const { tipo, nomeArvore, arquivo, data, emBranco: existente } = itens[posicao]
      aoAvancar(posicao)
      if (existente) {
        const doSei = await alterarExterno(existente, { tipo, nomeArvore, arquivo }, sicaf)
        // v0.43.2: com o link que o SEI devolve ao salvar, a árvore já abre neste documento (como no SEI).
        salvos.push({ ...(doSei && doSei.id === String(existente.id) ? { ...doSei, alterado: true } : { id: String(existente.id) }), pasta: existente.pasta })
        incluidos.push(tipo)
        continue
      }
      // v0.37.0 (T275, 4 arquivos arrastados, só o 1º entrava): um formulário novo do SEI para cada documento;
      // o mesmo formulário, usado de novo depois de salvar, o SEI não aceitava.
      // 1º: escolher o tipo (trocarSerie() do SEI), sempre a partir do formulário em branco.
      const escolhido = await escolherTipoDoExterno(lida, opcoes => regras.opcaoPeloNome(opcoes, tipo))
      if (!escolhido) throw new Error(`O tipo de documento "${tipo}" não aparece na lista do SEI.`)
      const { opcao, pagina } = escolhido
      const paginaDoTipo = lerHtml(pagina.html)
      const doTipo = paginaDoTipo.getElementById('frmDocumentoCadastro')
      // O tipo ficou se o SEI devolve o formulário com ele (no campo escondido ou marcado na lista).
      const serie = doTipo && doTipo.querySelector('#hdnIdSerie')
      const marcada = doTipo && doTipo.querySelector('#selSerie option[selected]')
      if (!doTipo || ((serie && serie.getAttribute('value')) !== opcao.valor && (marcada && marcada.getAttribute('value')) !== opcao.valor)) {
        throw new Error(`O SEI não aceitou o tipo "${tipo}".`)
      }
      // 2º: Salvar (confirmarDados() do SEI) com data de hoje, Nato-digital e Público; nível público limpa
      // grau de sigilo e hipótese legal (alterarNivelAcesso() do SEI).
      const novos = { hdnIdSerie: opcao.valor, selSerie: opcao.valor, txtDataElaboracao: data || ExtensaoIFTO.documentoExterno.dataDeHoje(), rdoFormato: 'N', rdoNivelAcesso: '0', hdnFlagDocumentoCadastro: '2' }
      for (const nome of ['selGrauSigilo', 'selHipoteseLegal']) {
        const listaNula = doTipo.querySelector(`select[name="${nome}"]`)
        if (listaNula && [...listaNula.options].some(item => item.getAttribute('value') === 'null')) novos[nome] = 'null'
      }
      if (nomeArvore) novos.txtNomeArvore = nomeArvore
      // v0.36.4: tipo que exige o Número: avisa antes de enviar o arquivo (o SEI não salvaria).
      if (regras.numeroObrigatorio(pagina.html)) throw new Error(`O tipo "${tipo}" exige o campo "Número" no SEI, que a extensão ainda não preenche. Inclua esse documento por "Incluir Documento › Externo".`)
      if (arquivo) novos.hdnAnexos = await enviarArquivo(paginaDoTipo, pagina, arquivo, sicaf)
      if (antes === undefined) antes = await ExtensaoIFTO.documentoNovo.idsNaArvore(lida)
      // v0.36.1: para abrir o primeiro documento no fim (a resposta traz o link da árvore com ele).
      const salvo = await salvarNovo(lida, antes, doTipo, pagina, novos, `o documento "${tipo}"`, 'incluiu o documento', tipo)
      if (antes) antes.push(salvo.id)
      salvos.push(salvo)
      incluidos.push(tipo)
    }
  }

  // v0.66.7: a tela de entrada ou a página de erro no lugar do que foi pedido: o motivo como erro (pararTudo: a sessão
  // terminou), ou null. recusado: não gravou; doSei: página de erro, confira na árvore. Antes, essas páginas depois do Salvar contavam como documento incluído.
  function erroNaResposta ({ html, endereco }) {
    if (ExtensaoIFTO.documentoHtml.sessaoTerminou(html, endereco)) return Object.assign(new Error('A sessão do SEI terminou.'), { pararTudo: true, recusado: true })
    const mensagem = ExtensaoIFTO.documentosPagamento.mensagemDoSei(html)
    return mensagem ? Object.assign(new Error(mensagem), { doSei: true }) : null
  }
  // v0.66.7 (usuário, 26/12/2026): Salvar de um externo novo, UMA vez. Sem a confirmação do SEI: procura na árvore.
  // Devolve { id, link } (sem link quando veio da árvore); erro.duvida: não se sabe se entrou.
  const salvarNovo = (lida, antes, formulario, pagina, novos, oQue, acao, tipo) => ExtensaoIFTO.documentoNovo.salvarOuProcurar(
    async () => conferirSalvar(await enviar(formulario, pagina.endereco, novos), pagina.html, novos, oQue, acao), lida, antes, acao, tipo)
  // A resposta do SEI ao Salvar de um documento externo: o link da árvore com ele, ou o erro. Página que a extensão não
  // conhece: não sabe se salvou (erro.duvida).
  function conferirSalvar (resposta, htmlAntes, enviados, oQue, acao) {
    // Se o SEI devolve o formulário de novo, não salvou.
    if (formularioDoExterno(resposta)) throw Object.assign(new Error(recusaDoSei(resposta, htmlAntes, enviados, oQue) || `O SEI não salvou ${oQue}.`), { recusado: true })
    const doSei = ExtensaoIFTO.sei.linkDaArvoreComDocumento(resposta.html)
    const erro = doSei ? null : erroNaResposta(resposta)
    if (erro) { console.warn(`Extensão IFTO: o SEI não salvou ${oQue}:`, erro.message); throw erro }
    if (!doSei) { console.warn(`Extensão IFTO: página desconhecida depois do Salvar de ${oQue}:`, lerHtml(resposta.html).title || '(sem título)'); throw ExtensaoIFTO.documentoNovo.naoSei(acao) }
    return doSei
  }

  // O SEI devolveu o formulário sem salvar: mostra no console o que veio (para achar a causa) e devolve a
  // mensagem do SEI, ou '' quando ele não mandou nenhuma. // v0.55.6: vale para incluir, alterar e duplicar.
  function recusaDoSei (resposta, htmlAntes, enviados, oQue) {
    const regras = ExtensaoIFTO.documentosPagamento
    const devolvida = lerHtml(resposta.html)
    const devolvido = devolvida.getElementById('frmDocumentoCadastro')
    const valor = seletor => { const campo = devolvido.querySelector(seletor); return campo ? (campo.getAttribute('value') || campo.textContent || '').trim() : '(não há)' }
    const campos = { data: valor('#txtDataElaboracao'), tipo: valor('#selSerie option[selected]'), formato: valor('input[name="rdoFormato"][checked]'), nome: valor('#txtNomeArvore'), flag: valor('#hdnFlagDocumentoCadastro'), anexos: valor('#hdnAnexos').slice(0, 80) }
    const mensagem = regras.mensagemDoSei(resposta.html) || regras.alertaNovo(resposta.html, htmlAntes)
    // Sem listas e scripts: a lista de tipos escondia a mensagem.
    for (const sobra of devolvida.querySelectorAll('select, script, style, noscript')) sobra.remove()
    console.warn(`Extensão IFTO: o SEI não salvou ${oQue}.`, JSON.stringify({ mensagem, devolvido: campos, enviados: Object.keys(enviados), titulo: devolvida.title, textoSemListas: (devolvida.body ? devolvida.body.textContent : '').replace(/\s+/g, ' ').trim().slice(0, 1500) }))
    return mensagem
  }

  // v0.16.0: documento externo em branco que já está na árvore (Sicaf, Consulta, Anexo): abre "Alterar
  // Documento Externo" e salva só com o nome na árvore e o arquivo; o resto fica como está. Consulta em
  // branco sem nome nem arquivo: nada a mudar.
  async function alterarExterno (existente, { tipo, nomeArvore, arquivo }, sicaf) {
    if (!nomeArvore && !arquivo) return
    const pagina = await pedirAoSei(existente.linkAlterar)
    const paginaLida = lerHtml(pagina.html)
    const formulario = paginaLida.getElementById('frmDocumentoCadastro')
    if (!formulario) throw erroNaResposta(pagina) || new Error(`O SEI não abriu o ${tipo} em branco (${existente.sei}) para alterar.`)
    const novos = { hdnFlagDocumentoCadastro: '2' }
    if (nomeArvore) novos.txtNomeArvore = nomeArvore
    if (arquivo) {
      // v0.66.7 (usuário, 26/12/2026): a tentativa anterior pode ter salvado antes de a internet cair; não repete o arquivo.
      if (valorDoCampo(formulario, '#hdnAnexos')) throw new Error(`O documento ${existente.sei || existente.id} já tem um arquivo. Confira no processo.`)
      novos.hdnAnexos = await enviarArquivo(paginaLida, pagina, arquivo, sicaf)
    }
    const acao = `salvou o documento ${existente.sei || existente.id}`
    const { resposta } = await ExtensaoIFTO.documentoNovo.salvarOuProcurar(async () => ({ resposta: await enviar(formulario, pagina.endereco, novos) }), null, null, acao)
    let doSei = null
    try { doSei = conferirSalvar(resposta, pagina.html, novos, `o ${tipo} ${existente.sei}`, acao) } catch (erro) {
      if (erro.recusado || !await cadastroMudou(existente, novos)) throw erro
    }
    console.log('Extensão IFTO: documento', existente.sei || existente.id, 'alterado; link da árvore na resposta do SEI:', doSei ? 'documento ' + doSei.id : 'nenhum')
    return doSei
  }

  // v0.66.7: página de erro ou desconhecida depois do Salvar: o cadastro, lido outra vez, já tem o arquivo (ou o nome) enviado?
  async function cadastroMudou (existente, { hdnAnexos, txtNomeArvore }) {
    const pagina = await pedirAoSei(existente.linkAlterar, null, 'no-store').catch(() => null)
    const agora = pagina && formularioDoExterno(pagina)
    return Boolean(agora) && (hdnAnexos ? valorDoCampo(agora, '#hdnAnexos') !== '' : valorDoCampo(agora, '#txtNomeArvore') === txtNomeArvore)
  }

  // v0.32.0: arquivo solto na página de um documento externo em branco: só anexa (tipo, data, acesso e nome
  // ficam como estão), pelo mesmo caminho do SICAF.
  const anexarAoExterno = (existente, arquivo) => alterarExterno(existente, { tipo: 'documento', arquivo }, ExtensaoIFTO.sicaf)

  // v0.14.0: arquivo do documento externo, como o "Anexar Arquivo..." do SEI (formulário frmAnexos, que o
  // SEI envia num quadro escondido). Devolve a linha do campo hdnAnexos para o Salvar.
  async function enviarArquivo (paginaDoTipo, pagina, arquivo, sicaf) {
    // v0.17.3: o endereço vem do script do SEI (o formulário lido sem abrir a tela não tem; dava erro 404).
    const acao = sicaf.enderecoDoUpload(pagina.html)
    if (!paginaDoTipo.getElementById('frmAnexos') || !acao) throw new Error('O SEI não mostrou o campo do arquivo.')
    const dados = new FormData()
    // Número do andamento do envio, sorteado como o próprio SEI faz (InfraUpload.js).
    dados.append('UPLOAD_IDENTIFIER', String(Math.floor(Math.random() * 999999)))
    dados.append('filArquivo', new Blob([arquivo.bytes], { type: arquivo.tipo || 'application/pdf' }), arquivo.nome)
    const destino = new URL(acao, pagina.endereco).href
    const resposta = await buscar(destino, { method: 'POST', body: dados }, TEMPO_LIMITE_ARQUIVO)
    if (!resposta.ok) throw new Error('O SEI não recebeu o arquivo (erro ' + resposta.status + ').')
    const html = new TextDecoder('windows-1252').decode(await resposta.arrayBuffer())
    const erro = erroNaResposta({ html, endereco: resposta.url })
    if (erro) throw erro
    const upload = sicaf.lerRespostaDoUpload(html)
    if (upload.erro) throw new Error('O SEI não aceitou o arquivo: ' + upload.erro)
    return sicaf.linhaDoAnexo(upload, sicaf.lerUsuarioDoUpload(pagina.html))
  }

  // Árvore do processo aberto (quadro ifrArvore), com o link "Incluir Documento". null se não carregou.
  function arvoreAberta () {
    let documentoDaArvore
    try { documentoDaArvore = document.getElementById('ifrArvore').contentDocument } catch (erro) { return null }
    return lerDocumentoDaArvore(documentoDaArvore, documentoDaArvore?.URL)
  }
  const lerDocumentoDaArvore = (...partes) => ExtensaoIFTO.sei.lerDocumentoDaArvore(...partes)
  async function lerArvoreAtual (lida) {
    const { html } = await pedirAoSei(lida.enderecoArvore, null, 'no-store')
    const atual = lerDocumentoDaArvore(lerHtml(html), lida.enderecoArvore)
    return atual?.idProcesso === lida.idProcesso ? { ...atual, html } : null
  }
  function recarregarArvore () {
    const quadro = document.getElementById('ifrArvore')
    try { quadro.contentWindow.location.reload() } catch (erro) { quadro.setAttribute('src', quadro.getAttribute('src')) }
  }

  // v0.36.1: depois de incluir, mostra a árvore nova e abre o primeiro documento incluído, para a pessoa conferir
  // sem procurar na árvore. O link do SEI já abre a pasta e escolhe o documento; se a página dele não abrir à
  // direita, clica no nome na árvore (espera o SEI terminar a escolha que ele mesmo faz, 300 ms depois).
  const { esperar } = globalThis.ExtensaoIFTO.ajudas
  async function abrirIncluido (lida, salvos) {
    const quadro = document.getElementById('ifrArvore')
    let velha = null
    try { velha = quadro.contentDocument } catch (erro) { /* só compara */ }
    const antes = lida.documentos.map(doc => doc.id)
    guardarPastas(lida.documentos)
    guardarPastas(salvos.filter(salvo => salvo?.id && !antes.includes(salvo.id)).map(salvo => ({ id: salvo.id, pasta: salvo.pasta || 'ultima' })))
    // O link de um documento que já existia só serve se foi ele que recebeu o arquivo.
    const certos = salvos.filter(salvo => salvo && salvo.link && (salvo.alterado || !antes.includes(salvo.id)))
    const primeiro = ExtensaoIFTO.sei.primeiroIncluido(certos, antes, [])
    const peloLink = Boolean(primeiro && primeiro.link)
    const rolagem = lerRolagemLateral(quadro) // v0.53.0 (R5): antes de a árvore recarregar
    console.log('Extensão IFTO: abrir o documento incluído:', JSON.stringify({ primeiro: primeiro && primeiro.id, peloLink }))
    if (peloLink) quadro.contentWindow.location.href = new URL(primeiro.link, location.href).href
    else recarregarArvore()
    await abrirNaArvoreNova(quadro, velha, lida.idProcesso, nova => {
      // v0.60.13 (usuário, 23/12/2026): abre sempre o primeiro da rodada, na ordem da árvore, tanto o criado agora como o
      // documento vazio que já existia e recebeu o arquivo.
      const ids = ExtensaoIFTO.sei.documentosIncluidos(salvos, antes, nova.documentos.map(doc => doc.id))
      return ids.length ? { id: ids[0], sempreClicar: ids[0] !== primeiro?.id } : null
    }, !peloLink, rolagem)
  }

  // Espera a árvore nova (até 20 s) e abre à direita o documento que acharAlvo(árvore nova) indicar.
  async function abrirNaArvoreNova (quadro, velha, idProcesso, acharAlvo, sempreClicar = false, rolagemAntes = null) {
    // v0.53.0 (spec documentos-vazios-ic, R5): a posição para o lado da árvore antes de a extensão mexer em algo.
    const rolagem = rolagemAntes || lerRolagemLateral(quadro)
    const nova = await ExtensaoIFTO.ajudas.esperarAte(() => {
      let arvore = null
      try { arvore = quadro.contentDocument } catch (erro) { return null }
      return arvore && arvore !== velha && arvore.readyState === 'complete' ? arvoreAberta() : null
    }, { limite: 20000, passo: 400 })
    if (!nova || nova.idProcesso !== idProcesso) return
    const alvo = acharAlvo(nova)
    if (!alvo) { console.log('Extensão IFTO: abrir o documento incluído: não encontrei qual abrir na árvore nova.'); return }
    await esperar(1000)
    // sempreClicar: a direita pode ainda mostrar o documento antes de o SEI trocar pelo último da árvore.
    if (!(sempreClicar || alvo.sempreClicar) && documentoADireita() === alvo.id) return
    let link = quadro.contentDocument && quadro.contentDocument.getElementById('anchor' + alvo.id)
    // v0.43.0 (usuário, 04/12/2026: o IC posto no Anexo em branco de uma pasta fechada não abria): o SEI só põe na
    // árvore os documentos de uma pasta fechada quando ela é aberta; abre a pasta (o mesmo clique da pessoa) e espera.
    if (!link) link = await abrirPastaDoDocumento(quadro, alvo.id)
    if (link) { rolarSoNaVertical(link); link.click(); manterRolagemLateral(quadro, rolagem, alvo.id) }
    console.log('Extensão IFTO: abrir o documento incluído:', alvo.id, link ? 'aberto pelo link da árvore' + (link.offsetParent ? '' : ' (o link estava escondido)') : 'não encontrei o link dele na árvore nem nas pastas')
  }

  // v0.57.2: id do documento (id_documento) que o quadro da direita mostra agora; null se não houver ou não puder ler.
  function documentoADireita () {
    try { return new URL(document.getElementById('ifrConteudoVisualizacao').contentWindow.location.href).searchParams.get('id_documento') } catch (erro) { return null }
  }
  // v0.57.2: clica no documento na árvore (abre à direita, sem recarregar a árvore); sem efeito se ele não está na árvore aberta.
  // v0.59.0: documento de pasta fechada: abre a pasta dele e clica.
  // v0.60.21: devolve (numa promessa) se conseguiu clicar.
  async function abrirNaArvore (id) {
    const quadro = document.getElementById('ifrArvore')
    let link = quadro?.contentDocument?.getElementById('anchor' + id)
    if (!link && quadro) link = await abrirPastaDoDocumento(quadro, id).catch(erro => console.warn('Extensão IFTO: não consegui abrir o documento', id, erro && erro.message))
    if (link) link.click()
    return Boolean(link)
  }

  // Abre a pasta fechada que tem o documento (Pastas[n]['protocolos'] do script da árvore) e espera o link dele (até 15 s).
  // v0.43.2 (usuário, 05/12/2026): scrollIntoView também rolava a árvore para o lado (nome longo) e escondia as pastas;
  // guarda a posição horizontal de cada parte que rola e a devolve depois.
  function rolarSoNaVertical (elemento) {
    const rolam = []
    for (let atual = elemento.parentElement; atual; atual = atual.parentElement) rolam.push([atual, atual.scrollLeft])
    elemento.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    for (const [atual, esquerda] of rolam) if (atual.scrollLeft !== esquerda) atual.scrollLeft = esquerda
  }
  // v0.53.0 (spec documentos-vazios-ic, R5): quando a extensão abre um documento sozinha, a árvore não pode andar para o
  // lado (nome longo, pastas escondidas). A posição para o lado (janela do quadro, raiz e cada parte que rola) é anotada
  // antes; depois do clique, da seleção do SEI e da recarga da árvore, é devolvida várias vezes, com uma linha no console.
  function lerRolagemLateral (quadro) {
    const rolagem = { janela: 0, raiz: 0, partes: {} }
    try {
      const doc = quadro.contentDocument
      rolagem.janela = quadro.contentWindow.scrollX || 0
      rolagem.raiz = (doc.scrollingElement || doc.documentElement).scrollLeft || 0
      for (const parte of doc.querySelectorAll('*')) if (parte.scrollLeft > 0) rolagem.partes[parte.id || parte.tagName] = parte.scrollLeft
    } catch (erro) { /* quadro ainda carregando: tudo em 0 */ }
    return rolagem
  }
  // Devolve a posição anotada; devolve o que mudou (para o console).
  function devolverRolagemLateral (quadro, rolagem, idDocumento) {
    const mudou = []
    try {
      const doc = quadro.contentDocument
      const janela = quadro.contentWindow
      if ((janela.scrollX || 0) !== rolagem.janela) { mudou.push('janela ' + janela.scrollX + '→' + rolagem.janela); janela.scrollTo(rolagem.janela, janela.scrollY) }
      const raiz = doc.scrollingElement || doc.documentElement
      if (raiz.scrollLeft !== rolagem.raiz) { mudou.push('raiz ' + raiz.scrollLeft + '→' + rolagem.raiz); raiz.scrollLeft = rolagem.raiz }
      for (let atual = (doc.getElementById('anchor' + idDocumento) || {}).parentElement; atual; atual = atual.parentElement) {
        const certo = rolagem.partes[atual.id || atual.tagName] || 0
        if (atual.scrollLeft !== certo) { mudou.push((atual.id || atual.tagName) + ' ' + atual.scrollLeft + '→' + certo); atual.scrollLeft = certo }
      }
    } catch (erro) { /* árvore recarregando: tenta de novo no próximo passo */ }
    return mudou
  }
  function manterRolagemLateral (quadro, rolagem, idDocumento) {
    const passos = [0, 150, 400, 800, 1500, 3000]
    console.log('Extensão IFTO: árvore: posição para o lado antes de abrir o documento', idDocumento + ':', JSON.stringify(rolagem))
    for (const espera of passos) {
      setTimeout(() => {
        const mudou = devolverRolagemLateral(quadro, rolagem, idDocumento)
        console.log('Extensão IFTO: árvore: posição para o lado', espera, 'ms depois do clique:', mudou.length ? 'o SEI mexeu (' + mudou.join('; ') + '), devolvi' : 'sem mudança')
      }, espera)
    }
  }
  // v0.60.13: Pastas[n]['protocolos'] traz outro número, não o do documento (em nenhuma das árvores salvas ele aparece):
  // a pasta vem da árvore lida antes. 'ultima' = documento criado agora, que vai para a última pasta.
  const pastasConhecidas = new Map() // id do documento → número da pasta ou 'ultima'
  function guardarPastas (documentos) {
    for (const { id, pasta } of documentos) if (pasta) pastasConhecidas.set(String(id), ExtensaoIFTO.sei.numeroDaPasta(pasta) || pasta)
  }
  async function abrirPastaDoDocumento (quadro, idDocumento) {
    const arvore = quadro.contentDocument
    if (!arvore) return null
    const pastas = ExtensaoIFTO.sei.lerPastasDoDocumento(arvore)
    const conhecida = pastasConhecidas.get(String(idDocumento))
    const numero = Object.keys(pastas).find(chave => pastas[chave].protocolos.split(',').includes(String(idDocumento))) ||
      (conhecida === 'ultima' ? Math.max(0, ...Object.keys(pastas).map(Number)) : conhecida)
    // Pasta já aberta e sem o documento: clicar nela só a fecharia.
    if (numero && arvoreAberta()?.documentos.some(doc => doc.pasta === 'PASTA' + numero)) {
      console.log('Extensão IFTO: abrir o documento incluído: o documento', idDocumento, 'não está na pasta', numero + ', que já está aberta.')
      return null
    }
    const pasta = numero && arvore.getElementById('anchorPASTA' + numero)
    console.log('Extensão IFTO: abrir o documento incluído: o documento', idDocumento, 'não está na árvore aberta;', numero ? 'está na pasta ' + numero + (pasta ? ', que vou abrir' : ', mas não encontrei o link dela') : 'não encontrei a pasta dele', JSON.stringify({ pastas: Object.keys(pastas).length }))
    if (!pasta) return null
    // v0.43.2 (teste no navegador T427): no Chrome o clique no link "javascript:" da pasta é bloqueado; o fundo chama
    // a função do SEI na página. No Firefox o clique funciona.
    if (navegador.runtime.getURL('').startsWith('moz-extension:')) pasta.click()
    else {
      const resposta = await globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'abrirPastaSei', pasta: 'PASTA' + numero }) // v0.44.0: comum/recado-fundo.js
      console.log('Extensão IFTO: abrir o documento incluído: pedi ao SEI para abrir a pasta', numero, JSON.stringify(resposta))
    }
    const link = await ExtensaoIFTO.ajudas.esperarAte(() => quadro.contentDocument && quadro.contentDocument.getElementById('anchor' + idDocumento), { limite: 15000 })
    if (!link) console.warn('Extensão IFTO: abrir o documento incluído: abri a pasta', numero, 'mas o documento', idDocumento, 'não apareceu em 15 s.')
    return link
  }

  // v0.37.0 (#355): depois de anexar o arquivo a um documento em branco, recarrega a árvore e abre esse mesmo
  // documento (o SEI, sozinho, abria o último da árvore, que nem sempre é o que recebeu o arquivo).
  async function abrirDepoisDeAnexar (idDocumento) {
    const quadro = document.getElementById('ifrArvore')
    const rolagem = lerRolagemLateral(quadro) // v0.53.0 (R5): antes de recarregar a árvore
    let velha = null
    try { velha = quadro.contentDocument } catch (erro) { /* só compara */ }
    const lida = arvoreAberta()
    recarregarArvore()
    if (lida) guardarPastas(lida.documentos)
    if (lida) await abrirNaArvoreNova(quadro, velha, lida.idProcesso, () => ({ id: String(idDocumento) }), true, rolagem)
  }

  // v0.38.0 (#355, usuário, 27/11/2026): "Duplicar documento" de um documento externo: lê o "Alterar Documento
  // Externo" do original e salva um externo novo do mesmo tipo, com os mesmos dados (nome na árvore, data de
  // hoje desde a v0.41.1, número, formato, remetente, interessados, classificação, observações, nível de acesso), sem o arquivo.
  // Depois abre o novo na árvore.
  async function duplicarExterno (lida, documento) {
    const salvo = await criarCopiaDoExterno(lida, documento)
    await abrirIncluido(lida, [salvo])
    return salvo
  }
  // v0.61.0 (etapa 7): só cria a cópia (sem o arquivo), sem abrir nada; devolve o link dela na árvore.
  async function criarCopiaDoExterno (lida, documento) {
    const regras = ExtensaoIFTO.duplicarDocumento
    const original = await pedirAoSei(documento.linkAlterar)
    const doOriginal = formularioDoExterno(original)
    if (!doOriginal) throw new Error(`O SEI não abriu o cadastro de ${documento.rotulo}.`)
    // v0.41.2: escolhas travadas (disabled) do original, que o leitor de formulário pula.
    const travados = {}
    for (const nome of regras.TRAVAVEIS) {
      const marcado = doOriginal.querySelector(`input[name="${nome}"][checked], select[name="${nome}"] option[selected]`)
      if (marcado && marcado.getAttribute('value') !== null && marcado.getAttribute('value') !== 'null') travados[nome] = marcado.getAttribute('value')
    }
    const copiar = regras.camposDoExterno(camposDoFormulario(doOriginal), ExtensaoIFTO.documentoExterno.dataDeHoje(), travados)
    console.info('Extensão IFTO: duplicar documento externo: dados da cópia.', JSON.stringify({ documento: documento.rotulo, tipo: copiar.hdnIdSerie, data: copiar.txtDataElaboracao, numero: copiar.txtNumero || '', formato: copiar.rdoFormato, conferencia: copiar.selTipoConferencia || '', nivel: copiar.rdoNivelAcesso || '', nivelLocal: copiar.hdnStaNivelAcessoLocal || '', hipotese: copiar.selHipoteseLegal || '', travados }))
    if (!copiar.hdnIdSerie) throw new Error(`Não consegui ler o tipo de ${documento.rotulo}.`)
    const escolhido = await escolherTipoDoExterno(lida, opcoes => opcoes.find(opcao => opcao.valor === copiar.hdnIdSerie))
    if (!escolhido) throw new Error(`O tipo de ${documento.rotulo} não aparece em "Incluir Documento › Externo" nesta unidade. Nada foi criado.`)
    const { pagina } = escolhido
    const doTipo = formularioDoExterno(pagina)
    if (!doTipo) throw new Error('O SEI não abriu o formulário do documento externo.')
    const novos = { ...copiar, selSerie: copiar.hdnIdSerie, hdnAnexos: '', hdnFlagDocumentoCadastro: '2' }
    const salvo = await salvarNovo(lida, await ExtensaoIFTO.documentoNovo.idsNaArvore(lida), doTipo, pagina, novos, 'a cópia do documento externo', 'criou a cópia', escolhido.opcao.texto)
    console.info('Extensão IFTO: duplicar documento externo: cópia salva pelo SEI.', JSON.stringify({ documento: documento.rotulo }))
    return salvo
  }

  // v0.41.2 (usuário, 03/12/2026): abre à direita o "Alterar Registro de Documento Externo" do documento (o mesmo
  // do ícone de alterar na árvore), para a pessoa mudar o nome na árvore e os outros dados. Espera a árvore nova
  // trazer o documento e a direita mostrar a página dele (até 20 s); depois troca só o quadro de dentro.
  async function abrirAlterarExterno (idDocumento) {
    let doc = null
    const dentro = await ExtensaoIFTO.ajudas.esperarAte(() => {
      const lida = arvoreAberta()
      doc = lida && lida.documentos.find(item => item.id === String(idDocumento))
      if (!doc || !doc.linkAlterar) return null
      const fora = document.getElementById('ifrConteudoVisualizacao')
      try {
        if (documentoADireita() === doc.id && fora.contentDocument.readyState === 'complete') return fora.contentDocument.getElementById('ifrVisualizacao')
      } catch (erro) { /* tenta de novo */ }
      return null
    }, { limite: 20000, passo: 400 })
    if (dentro) {
      // v0.41.2 (usuário, 03/12/2026): ao abrir, seleciona "Nome na Árvore" para a pessoa já digitar o nome novo
      // (300 ms depois do carregamento, para o SEI não levar o cursor para outro campo ao iniciar a página).
      dentro.addEventListener('load', () => setTimeout(() => {
        let campo = null
        try { campo = dentro.contentDocument.getElementById('txtNomeArvore') } catch (erro) { /* sem acesso */ }
        if (!campo) { console.warn('Extensão IFTO: duplicar documento externo: não encontrei o campo "Nome na Árvore" na página de alterar a cópia.', JSON.stringify({ pagina: (() => { try { return dentro.contentDocument.title } catch (erro) { return '(sem acesso)' } })() })); return }
        dentro.contentWindow.focus()
        campo.focus()
        campo.select()
        console.info('Extensão IFTO: duplicar documento externo: campo "Nome na Árvore" selecionado.', JSON.stringify({ nome: campo.value }))
      }, 300), { once: true })
      dentro.contentWindow.location.href = new URL(doc.linkAlterar, location.href).href
      console.info('Extensão IFTO: duplicar documento externo: página de alterar a cópia aberta.', JSON.stringify({ documento: doc.rotulo }))
      return true
    }
    console.warn('Extensão IFTO: duplicar documento externo: não consegui abrir a página de alterar a cópia.', JSON.stringify({ idDocumento: String(idDocumento || ''), naArvore: Boolean(doc), linkAlterar: Boolean(doc && doc.linkAlterar) }))
    return false
  }

  // v0.15.0 (saiu de sicaf.js na v0.27.1 para servir também aos arquivos arrastados): inclui os itens com a
  // janela da extensão aberta: andamento, botão Parar, árvore recarregada e o resumo no fim.
  // v0.55.4: abrirFolha = a pessoa marcou a Folha de Encaminhamento: com tudo incluído, a janela dela abre sozinha.
  // v0.60.0 (spec certidoes-sicaf): vencidas = empresas com certidão vencida e o item do Sicaf delas; com elas a
  // janela fica aberta no fim, com o botão "Avisar a empresa".
  async function incluirNaJanela (itens, aberta, nomeDoItem, { abrirFolha = false, avisos = [], vencidas = [] } = {}) {
    const { criar } = ExtensaoIFTO.janela
    const lida = arvoreAberta()
    if (!lida) { aberta.trocarConteudo([criar('p', { className: 'aviso vermelho', textContent: 'Não consegui ler a árvore do processo. Espere o processo abrir e tente de novo.' })]); return }
    const andamento = { parar: false }
    const incluidos = []
    const salvos = []
    const progresso = criar('p', { textContent: 'Incluindo…' })
    aberta.trocarConteudo([progresso])
    aberta.trocarBotoes([{ texto: 'Parar', aoClicar: () => { andamento.parar = true; progresso.textContent = 'Parando depois do documento da vez…' } }])
    let erro = null
    try {
      await incluirExternos(lida, itens, {
        incluidos,
        salvos,
        deveParar: () => andamento.parar || aberta.cancelada, // v0.55.1: × e Esc também param
        aoAvancar: posicao => { progresso.textContent = `Incluindo ${nomeDoItem(itens[posicao])} (${posicao + 1} de ${itens.length})…` }
      })
    } catch (falha) { erro = falha }
    if (incluidos.length) abrirIncluido(lida, salvos).catch(() => {})
    else if (erro && erro.duvida) recarregarArvore() // para a pessoa conferir
    if (aberta.cancelada) { console.info('Extensão IFTO: inclusão parada ao fechar a janela.', JSON.stringify({ incluidos: incluidos.length, pedidos: itens.length })); return }
    const feitos = incluidos.length ? 'Incluídos: ' + ExtensaoIFTO.ajudas.listaEmTexto(itens.slice(0, incluidos.length).map(nomeDoItem)) + '.' : (erro && erro.duvida ? '' : 'Nenhum documento foi incluído.')
    // v0.36.1: deu tudo certo: a janela fecha e só aparece a mensagem que some sozinha.
    // v0.44.0 (spec folha-encaminhamento, etapa 4): Sicaf e Consulta incluídos na CGOC: último passo é a Folha de
    // Encaminhamento (a pessoa clica; nada é criado sozinho).
    const passoFolha = ExtensaoIFTO.folhaEncaminhamentoPasso
    const irParaFolha = j => { j.fechar(); passoFolha.abrir() }
    // v0.60.20: "Inclusão parada" só quando faltou algum (o clique em "Parar" no último documento não para nada).
    const tudoIncluido = !erro && incluidos.length === itens.length
    const resumo = extras => {
      const situacao = tudoIncluido ? ['verde', 'Pronto.'] : ['vermelho', erro ? erro.message : 'Inclusão parada.']
      return [
        criar('p', { className: 'aviso ' + situacao[0], textContent: situacao[1] }),
        ...(feitos ? [criar('p', { textContent: feitos })] : []),
        ...[...avisos, ...extras].map(aviso => criar('p', { className: 'aviso amarelo', textContent: aviso }))
      ]
    }
    if (vencidas.length) {
      progresso.textContent = 'Conferindo o Sicaf incluído…'
      aberta.trocarBotoes([])
    }
    const certidao = vencidas.length ? await ExtensaoIFTO.avisarEmpresa.depoisDaInclusao({ lida, itens, feitos: incluidos.length, salvos, empresas: vencidas }) : null
    if (aberta.cancelada) return
    const ofereceFolha = tudoIncluido && passoFolha && passoFolha.quer(itens, lida)
    if (certidao) {
      const comFolha = tudoIncluido && passoFolha && (abrirFolha || ofereceFolha)
      aberta.trocarConteudo(resumo(certidao.linhas))
      aberta.trocarBotoes([
        { texto: 'Fechar', aoClicar: j => j.fechar() },
        ...(comFolha ? [{ texto: 'Criar Folha de Encaminhamento', aoClicar: irParaFolha }] : []),
        ...certidao.botoes
      ])
      return
    }
    if (tudoIncluido && abrirFolha && passoFolha) { irParaFolha(aberta); return }
    if (ofereceFolha) {
      aberta.trocarConteudo([...resumo([]), criar('p', { className: 'apoio', textContent: 'Falta só a Folha de Encaminhamento: a extensão copia a última e escreve os valores no editor, sem salvar.' })])
      aberta.trocarBotoes([
        { texto: 'Fechar', aoClicar: j => j.fechar() },
        { texto: 'Criar Folha de Encaminhamento', tipo: 'principal', aoClicar: irParaFolha }
      ])
      return
    }
    if (tudoIncluido && !avisos.length) {
      aberta.fechar()
      ExtensaoIFTO.janela.mensagemRapida(feitos)
      return
    }
    aberta.trocarConteudo(resumo([]))
    aberta.trocarBotoes([{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }])
  }

  // v0.44.0 (spec juntar-arvore-e-quadros): a árvore e os quadros do processo, num lugar só (antes, cópias em
  // lista-direcao.js, lista-assinaturas.js e ordem-bancaria.js).
  const log = ExtensaoIFTO.registro.criar('SEI')
  // A árvore deste processo, se for a aberta; na hora, sem esperar (a lista da direção chama sem await).
  function arvoreDoProcesso (processo) {
    const lida = arvoreAberta()
    return lida && (!processo || lida.numero === processo) ? lida : null
  }
  // A página acabou de abrir o processo, ou a árvore está recarregando depois de uma inclusão (v0.60.1, T394;
  // processo null = o que abrir): tenta a cada 0,5 s até "esperar" ms ou até continua() ficar falso.
  async function esperarArvore (processo, { esperar = 20000, continua = () => true } = {}) {
    const lida = await ExtensaoIFTO.ajudas.esperarAte(() => arvoreDoProcesso(processo), { limite: esperar, passo: 500, continua })
    if (lida) return lida
    if (continua()) log.erro('o processo não abriu a tempo:', processo || '(o aberto)')
    return null
  }
  // O SEI recarrega a árvore e a área da direita (que tem outro quadro dentro, v0.43.2) depois de assinar, reabrir…
  // aoCarregar({ id, visualizacao }) a cada "load"; cada quadro é vigiado uma vez.
  function vigiarQuadros (aoCarregar, { signal } = {}) {
    const vistos = new WeakSet()
    function vigiar (quadro, visualizacao = false) {
      if (!quadro || vistos.has(quadro)) return
      vistos.add(quadro)
      log('vigiando o quadro', quadro.id)
      quadro.addEventListener('load', () => {
        if (visualizacao) vigiarDentro(quadro)
        aoCarregar({ id: quadro.id, visualizacao })
      }, { signal })
    }
    function vigiarDentro (quadro) {
      let pagina = null
      try { pagina = quadro.contentDocument } catch (erro) { /* outro endereço */ }
      vigiar(pagina?.getElementById('ifrVisualizacao'), true)
    }
    const conteudo = document.getElementById('ifrConteudoVisualizacao')
    vigiar(document.getElementById('ifrArvore'))
    vigiar(document.getElementById('ifrVisualizacao'), true)
    vigiar(conteudo, true)
    if (conteudo) vigiarDentro(conteudo)
  }

  // v0.43.2 (Ordens Bancárias), v0.44.0 (aqui, para outras funções): reabrir ou concluir o processo pelo link do SEI
  // (acao "procedimento_reabrir" ou "procedimento_concluir"), conferindo depois na árvore; recusa = a mensagem do SEI.
  async function alterarSituacao (lida, acao) {
    const link = acao === 'procedimento_concluir' ? lida.linkConcluir : lida.linkReabrir
    if (!link) throw new Error('O SEI não mostrou o botão para esta ação.')
    const endereco = new URL(link, location.href)
    if (endereco.origin !== location.origin || endereco.pathname !== '/sei/controlador.php' ||
        endereco.searchParams.get('acao') !== acao || endereco.searchParams.get('id_procedimento') !== lida.idProcesso) {
      throw new Error('O SEI não mostrou a ação esperada para este processo.')
    }
    log('solicitando ao SEI:', acao, lida.numero)
    const resposta = await pedirAoSei(endereco.href)
    log('o SEI respondeu à ação:', acao, lida.numero)
    const atual = await lerArvoreAtual(lida)
    log('situação depois da ação:', lida.numero, atual?.processoAberto)
    if (!atual || atual.processoAberto !== (acao === 'procedimento_reabrir')) {
      const texto = lerHtml(resposta.html).querySelector('.infraExcecao, .infraErro')?.textContent.trim()
      log.erro('o SEI não fez a ação:', acao, lida.numero, texto || 'sem mensagem')
      throw new Error(texto || 'Não consegui confirmar a situação do processo. Confira no SEI.')
    }
    return atual
  }

  // v0.57.2: as linhas do ateste (documento da árvore), lidas do SEI. Antes, o mesmo pedido no Sicaf e na Folha de Encaminhamento.
  const lerAtesteDoSei = doc => pedirAoSei(doc.link).then(pagina => ExtensaoIFTO.sicaf.lerAteste(ExtensaoIFTO.ajudas.textoDoHtml(pagina.html, { linhas: true }), ExtensaoIFTO.sicaf.linksDoSei(pagina.html)))

  // v0.41.0 (correção, 02/12/2026): documento de pasta antiga pode estar na árvore sem o endereço do arquivo (nota 9583
  // do 23236.001586/2022-85, pasta 49): abre só a pasta dele no SEI (como o clique na pasta) e pega o endereço lá.
  // v0.57.2: saiu de sicaf.js para servir também à Folha de Encaminhamento.
  async function comEndereco (doc) {
    if (doc.link) return doc
    const lida = arvoreAberta()
    const pasta = ExtensaoIFTO.sei.numeroDaPasta(doc.pasta) || null
    log.erro('documento sem o endereço do arquivo na árvore; abrindo a pasta dele.', { documento: doc.rotulo, pasta: doc.pasta || 'nenhuma' })
    if (!lida) return doc
    const aberta = await ExtensaoIFTO.menuDocumento.arvoreCompleta(lida, pasta)
    const achado = aberta.documentos.find(outro => outro.id === doc.id && outro.link)
    if (achado) doc.link = achado.link
    return doc
  }
  // v0.54.0 (spec nota-imagem): PDF de um documento da árvore lido { texto, itens }; sem texto (só imagem) guarda também os bytes.
  // paginas: ver pdfTexto.lerPdf (v0.62.0).
  const leituraDoDocumento = (doc, paginas) => comEndereco(doc).then(comLink => baixarPdf(comLink.link)).then(bytes => ExtensaoIFTO.pdfTexto.lerPdf(bytes, paginas).then(leitura => leitura.texto.trim() ? leitura : { ...leitura, bytes }))

  function linkReabrirNaBarra (idProcesso) {
    const visualizacao = document.getElementById('ifrConteudoVisualizacao')?.contentDocument
    const interna = visualizacao?.getElementById('ifrVisualizacao')?.contentDocument
    for (const pagina of [interna, visualizacao]) {
      for (const link of pagina?.querySelectorAll('a[href*="acao=procedimento_reabrir"]') || []) {
        const endereco = new URL(link.href)
        if (endereco.searchParams.get('id_procedimento') === idProcesso) return endereco.href
      }
    }
    return ''
  }

  // v0.63.0: saíram de duplicar-documento.js para servir também a "Enviar Processo".
  // Quadro do documento: dentro de "ifrConteudoVisualizacao", o mesmo em que o SEI abre "Incluir Documento".
  function quadroDoDocumento () {
    const fora = document.getElementById('ifrConteudoVisualizacao')
    try { return (fora && fora.contentDocument && fora.contentDocument.getElementById('ifrVisualizacao')) || fora } catch (erro) { return fora }
  }
  // Abre o endereço no quadro e espera carregar, com limite de tempo. Devolve { carregou, cancelar }: carregou traz o
  // que conferir(documento do quadro, ou null) devolver, ou null se cancelado antes.
  function abrirNoQuadro (quadro, endereco, { limite, oQue, conferir }) {
    let cancelar = () => {}
    const carregou = new Promise((resolve, reject) => {
      const limpar = () => {
        clearTimeout(relogio)
        quadro.removeEventListener('load', aoAbrir)
      }
      const aoAbrir = () => {
        let dentro = null
        try { dentro = quadro.contentDocument } catch (erro) { /* quadro em outra página: confere quando ela abrir */ }
        limpar()
        try { resolve(conferir(dentro)) } catch (erro) { reject(erro) }
      }
      const relogio = setTimeout(() => { limpar(); reject(new Error(`O SEI demorou demais para abrir ${oQue}: ele pode estar lento ou fora do ar. Tente de novo daqui a pouco.`)) }, limite)
      cancelar = () => { limpar(); resolve(null) }
      quadro.addEventListener('load', aoAbrir)
      quadro.contentWindow.location.href = endereco
    })
    return { carregou, cancelar }
  }
  // A lista dada no lugar da que está no campo de vários itens do SEI (Interessados, Unidades…). O SEI envia o campo
  // escondido, que precisa ser igual à lista da tela.
  function porLista (pagina, nome, itens) {
    const lista = pagina.getElementById('sel' + nome)
    const escondido = pagina.getElementById('hdn' + nome)
    if (!lista || !escondido) return
    lista.replaceChildren(...itens.map(item => {
      const opcao = pagina.createElement('option')
      opcao.value = item.id
      opcao.textContent = item.nome
      return opcao
    }))
    escondido.value = ExtensaoIFTO.duplicarDocumento.listaDoCampo(itens)
  }

  ExtensaoIFTO.seiPedidos = { quadroDoDocumento, abrirNoQuadro, porLista, lerAtesteDoSei, leituraDoDocumento, comEndereco, alterarSituacao, linkReabrirNaBarra, arvoreDoProcesso, esperarArvore, vigiarQuadros, pedirAoSei, erroNaResposta, baixar, baixarArquivo, baixarPdf, lerHtml, valorDoCampo, camposDoFormulario, enviar, incluirExternos, anexarAoExterno, tiposDoExterno, abrirIncluir, todosOsTiposDoIncluir, formularioDoTipo, incluirNaJanela, arvoreAberta, lerArvoreAtual, recarregarArvore, abrirDepoisDeAnexar, abrirIncluido, duplicarExterno, criarCopiaDoExterno, abrirAlterarExterno, documentoADireita, abrirNaArvore, guardarPastas }
})()
