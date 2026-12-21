// v0.31.0 (spec copia-editor-sei): salvamento automático do documento (neste computador, não no SEI) na janela do editor do SEI (a cada 30 s, uma
// por documento, só neste computador) e os botões "Copiar conteúdo" / "Colar conteúdo". A cópia é o mesmo
// conteúdo que o SEI envia ao salvar (texto com toda a formatação, tabelas, imagens, links) mais os
// comentários. A parte que mexe no editor roda dentro da página (sites/sei/editor-salvamento.js). NUNCA salva.
(async function () {
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const navegador = globalThis.browser || globalThis.chrome
  const { configuracoes, caixaEditor, salvamentoAutomatico: regras } = globalThis.ExtensaoIFTO
  const { criar, pedirAoFundo } = caixaEditor
  const log = globalThis.ExtensaoIFTO.registro.criar('salvamento automático') // v0.49.0 (spec mensagens-console, etapa 4): só tamanhos e números, nunca o texto do documento
  const opcoes = await configuracoes.lerConfiguracoes()
  const automatica = Boolean(opcoes.salvamentoAutomatico)
  const manual = Boolean(opcoes.copiarColarConteudo)
  if (!automatica && !manual) return
  const id = regras.idDoEndereco(location.href)
  if (!id) return
  const armazem = navegador.storage.local
  const { esperar } = globalThis.ExtensaoIFTO.sei // v0.43.2 (refactor): ajuda comum (comum/sei.js)
  const titulo = document.title.replace(/^SEI\S*\s*-\s*/, '').trim() || 'documento ' + id
  const minhaJanela = Math.random().toString(36).slice(2)

  let base = null // conteúdo que o SEI tem (ao abrir, ou depois de salvar): igual a ele, não há o que guardar
  let pendente = false // cópia anterior esperando a escolha da pessoa: a cópia automática fica parada
  let protegida = false // a cópia restaurada não ficou igual no editor: a cópia guardada não é trocada
  let guardando = false
  let parado = false // v0.31.1: a opção foi desligada (ou os dados apagados) com esta janela aberta

  // --- Indicador perto do botão Salvar (não faz parte do documento) ---
  const barra = criar('span')
  barra.dataset.extensaoIfto = 'copia'
  // v0.31.3 (T195): texto curto e discreto ao lado do Salvar; a frase inteira aparece ao passar o mouse.
  barra.style.cssText = 'display:inline-flex;align-items:center;gap:6px;margin:0 6px;font:11px/1.3 system-ui,sans-serif;white-space:nowrap;opacity:.85;'
  const texto = criar('span')
  barra.append(texto)
  let aoClicarTexto = null
  texto.addEventListener('click', () => { if (aoClicarTexto) aoClicarTexto() })
  function porBarra () {
    if (barra.isConnected) return
    const salvar = document.querySelector('button.salvar__buttonview')
    if (salvar) { salvar.after(barra); barra.style.position = '' } else {
      barra.style.cssText += 'position:fixed;left:8px;bottom:8px;z-index:100000;background:#FFFFFF;padding:2px 6px;border:1px solid #D5DBD7;border-radius:4px;'
      document.body.append(barra)
    }
  }
  function indicar (frase, tipo = '', clique = null, curta = '') {
    porBarra()
    texto.textContent = curta || frase
    texto.title = frase
    // v0.43.0: cores da lista única (comum/quadro.js)
    const { CORES } = globalThis.ExtensaoIFTO.quadro
    const cores = { erro: CORES['--erro'], aviso: CORES['--pendente'] }
    texto.style.color = cores[tipo] || CORES['--texto-2']
    // Erro com frase curta: o clique mostra a frase inteira.
    if (!clique && curta && tipo === 'erro') clique = () => window.alert(frase)
    texto.style.cursor = clique ? 'pointer' : ''
    texto.style.textDecoration = clique ? 'underline' : ''
    aoClicarTexto = clique
  }

  // v0.43.3 (T212, D3): extensão recarregada com o editor aberto: só fechar e abrir resolve; nada a clicar.
  function indicarErro (lido) {
    log.erro('com erro:', lido.erro)
    if (lido.semExtensao) return indicar('⚠ Feche e abra o editor de novo.', 'erro')
    indicar('O salvamento automático não funcionou: ' + lido.erro, 'erro', null, '⚠ Salvamento automático com erro (clique para ver)')
  }

  // --- Guardar e apagar cópias ---
  const lerIndice = async () => (await armazem.get(regras.INDICE))[regras.INDICE] || {}
  const lerCopia = async () => (await armazem.get(regras.chave(id)))[regras.chave(id)] || null
  async function apagar (doc) {
    const indice = await lerIndice()
    delete indice[doc]
    await armazem.remove(regras.chave(doc))
    await armazem.set({ [regras.INDICE]: indice })
  }
  async function guardar (copia) {
    const gravar = async () => {
      if (parado) return
      const indice = await lerIndice()
      indice[id] = copia.salvaEm
      await armazem.set({ [regras.chave(id)]: copia, [regras.INDICE]: indice })
    }
    try { await gravar(); return true } catch (erro) {
      // D10: pouco espaço: apaga as cópias mais antigas de outros documentos e tenta de novo.
      for (const outro of regras.maisAntigas(await lerIndice(), id)) {
        await apagar(outro)
        try { await gravar(); return true } catch (e) { /* ainda sem espaço: apaga a próxima */ }
      }
      return false
    }
  }
  async function trazerAntigas () {
    const antigo = (await armazem.get(regras.ANTIGOS.indice))[regras.ANTIGOS.indice]
    if (!antigo) return
    const copias = await armazem.get(Object.keys(antigo).map(doc => regras.ANTIGOS.prefixo + doc))
    const { gravar, apagar } = regras.mudarNomes(antigo, copias, await lerIndice())
    await armazem.set(gravar)
    await armazem.remove(apagar)
  }
  async function limparVencidas () {
    for (const doc of regras.vencidas(await lerIndice(), Date.now())) if (doc !== id) await apagar(doc)
  }

  async function copiarAgora () {
    if (!automatica || parado || pendente || protegida || !base || guardando) return
    guardando = true
    try {
      const lido = await pedirAoFundo('salvamentoLer', { desde: true })
      if (!lido.ok) return indicarErro(lido)
      if (!lido.mudou) return
      if (regras.mesmoConteudo(lido, base)) {
        if (await lerCopia()) await apagar(id)
        return indicar('Salvamento automático ligado (nada mudou desde a última vez)', '', null, 'Salvamento automático ligado')
      }
      const agora = Date.now()
      const ok = await guardar({ id, titulo, versaoSei: base.versaoSei, salvaEm: agora, secoes: lido.secoes, comentarios: lido.comentarios })
      if (ok) log('cópia guardada neste computador:', lido.secoes ? Object.keys(lido.secoes).length : 0, 'seção(ões)')
      else log.erro('não guardei a cópia: pouco espaço no navegador')
      if (ok) indicar('Salvo neste computador ' + regras.quandoFoiGuardada(agora))
      else indicar('Não foi possível salvar neste computador: pouco espaço no navegador.', 'erro', null, '⚠ Pouco espaço para salvar (clique para ver)')
    } finally {
      guardando = false
    }
  }

  // --- Pôr outro conteúdo no editor (restaurar, colar) e conferir se ficou igual ---

  // Quantos parágrafos e comentários ficaram diferentes entre o que se queria pôr e o que o editor mostra.
  function contarDiferencas (esperado, lido) {
    let paragrafos = 0
    const nomes = new Set([...Object.keys(esperado.secoes || {}), ...Object.keys(lido.secoes || {})])
    for (const nome of nomes) paragrafos += regras.diferencas((esperado.secoes || {})[nome], (lido.secoes || {})[nome]).length
    const comentarios = JSON.stringify(regras.comentariosNormais(esperado.comentarios)) !== JSON.stringify(regras.comentariosNormais(lido.comentarios))
    return { paragrafos, comentarios }
  }

  const lerEditor = () => pedirAoFundo('salvamentoLer', { desde: false })

  // Troca o texto do editor por "conteudo" e lê o que ficou. Devolve { ok: false, erro, mensagem, perdido } ou
  // { ok: true, antes, depois, dif }: "antes" é o texto de antes da troca (o "Desfazer" o põe de volta), "depois" o que o
  // editor mostra agora (null se a leitura falhou) e "dif" quantos parágrafos e comentários ficaram diferentes de "conteudo".
  async function colocarTexto (conteudo) {
    const antes = await lerEditor()
    if (!antes.ok) { log.erro('não consegui ler o editor antes de pôr o texto:', antes.erro); return { ok: false, erro: antes.erro, mensagem: 'Não consegui ler o editor: ' + antes.erro } }
    const feito = await pedirAoFundo('salvamentoRestaurar', { copia: conteudo })
    if (!feito.ok) {
      log.erro('não consegui pôr o texto no editor:', feito.erro)
      // v0.55.1: o editor não voltou: o texto de antes fica guardado para "Colar conteúdo".
      if (!feito.perdido) return { ok: false, erro: feito.erro, mensagem: 'Não consegui pôr o texto no editor. ' + feito.erro }
      await armazem.set({ copiaManual: { id, titulo, salvaEm: Date.now(), secoes: antes.secoes, comentarios: antes.comentarios } })
      const recado = 'Atualize a página (F5) e clique em "Colar conteúdo" para recuperar o texto.'
      return { ok: false, perdido: true, erro: recado, mensagem: 'Não consegui pôr o texto no editor. ' + recado }
    }
    // O editor foi montado de novo: as ajudas que ficam nele se ligam de novo (o que já puseram no texto vem junto).
    await caixaEditor.editorRemontado()
    await esperar(1500)
    const depois = await lerEditor()
    const dif = depois.ok ? contarDiferencas(conteudo, depois) : { paragrafos: -1, comentarios: false }
    log('texto posto no editor; parágrafos diferentes:', dif.paragrafos, '; comentários diferentes:', dif.comentarios)
    return { ok: true, antes, depois: depois.ok ? depois : null, dif }
  }

  // v0.56.4 (spec desfazer-refazer-correcao-automatica, etapa 2): depois de restaurar ou colar, o aviso mostra a frase
  // "✓ …" com "Desfazer" (cinza) e, depois de desfeito, "Refazer" (verde). D9 e D10: se a pessoa escreveu no editor depois,
  // pergunta antes de trocar o texto. "config": nome, passageiro, explicacaoFeita, explicacaoDesfeita, feito, desfeito,
  // perguntaDesfazer, extras (botões só do estado desfeito), atencao e conflito (só do Restaurar), conteudo() (o texto do
  // Refazer), aoFeito, aoComecarDesfazer, aoFalharDesfazer, aoDesfeito.
  // v0.57.2: o que não vem no "config" fica vazio (antes, cada chamada repetia os campos vazios).
  const SEM_EXTRAS = { extras: [], atencao: '', conflito: '', aoFeito () {}, aoComecarDesfazer () {}, aoFalharDesfazer () {}, aoDesfeito () {} }
  function montarTroca (primeira, recebido) {
    const config = { ...SEM_EXTRAS, ...recebido }
    let atual = primeira // a troca mais recente: o "antes" do Desfazer e o "depois" da conferência (D10)
    let aposDesfazer = null // o que o editor mostrava logo depois do Desfazer (D9)
    const caixa = caixaEditor.criarCaixa(config.nome, config.explicacaoFeita, 'Desfazer', { passageiro: config.passageiro })
    const explicacao = caixa.corpo.firstChild
    const conferido = criar('p', { textContent: 'Conferido: texto, formatação e comentários iguais aos da versão salva.' })
    const resultado = criar('p', { className: 'erro' })
    const atencao = config.atencao ? criar('p', { className: 'erro', textContent: config.atencao }) : null
    caixa.corpo.replaceChildren(explicacao, conferido, ...(atencao ? [atencao] : []), resultado, caixa.botao, ...config.extras)
    // O vermelho e o amarelo ficam à vista junto do botão (D2); o que só vale depois do "Desfazer" (D7) aparece só então.
    const aoMudar = desfeita => {
      explicacao.textContent = desfeita ? config.explicacaoDesfeita : config.explicacaoFeita
      for (const extra of config.extras) extra.hidden = !desfeita
      if (atencao) atencao.hidden = !desfeita
      resultado.hidden = desfeita || !resultado.textContent
      conferido.hidden = desfeita || Boolean(resultado.textContent)
    }
    // Confere se o editor ficou igual ao texto posto; senão, avisa e protege a cópia guardada.
    function conferir (troca) {
      const { paragrafos, comentarios } = troca.dif
      protegida = paragrafos !== 0 || comentarios
      if (!protegida) { resultado.textContent = ''; return }
      const partes = []
      if (paragrafos > 0) partes.push(paragrafos + ' parágrafo(s)')
      if (comentarios) partes.push('os comentários')
      const motivo = paragrafos < 0 ? 'Não consegui conferir o resultado.' : 'O editor não ficou igual à versão salva em ' + partes.join(' e ') + '.'
      resultado.textContent = motivo + ' A versão salva neste computador não será trocada até você salvar o documento no SEI. Confira o texto com atenção.'
      indicar('Versão salva protegida: confira o texto antes de salvar.', 'aviso', null, 'Confira o texto antes de salvar')
    }
    conferir(primeira)
    caixaEditor.avisoDeDesfazer(caixa, {
      feito: config.feito,
      desfeito: config.desfeito,
      aoMudar,
      desfazer: async () => {
        // D10: o que a pessoa escreveu depois de restaurar ou colar (ou de "Refazer") sai do editor: pergunta antes.
        const agora = await lerEditor()
        if (!(agora.ok && atual.depois && regras.mesmoConteudo(agora, atual.depois)) && !window.confirm(config.perguntaDesfazer)) return { cancelou: true }
        config.aoComecarDesfazer()
        const volta = await colocarTexto(atual.antes)
        if (!volta.ok) { config.aoFalharDesfazer(); return { ok: false, erro: volta.erro, semBotao: volta.perdido } }
        aposDesfazer = volta.depois
        protegida = false
        config.aoDesfeito()
        return { ok: true }
      },
      refazer: async () => {
        // D9: o que a pessoa escreveu depois de desfazer sai do editor; junto vai a pergunta do documento salvo no SEI depois.
        const agora = await lerEditor()
        const mudou = !(agora.ok && aposDesfazer && regras.mesmoConteudo(agora, aposDesfazer))
        const perguntas = [config.conflito, mudou && 'O que você escreveu depois de desfazer sai do editor.'].filter(Boolean)
        if (perguntas.length && !window.confirm(perguntas.join(' ') + ' Refazer mesmo assim?')) return { cancelou: true }
        const refeito = await colocarTexto(await config.conteudo())
        if (!refeito.ok) return { ok: false, erro: refeito.erro, semBotao: refeito.perdido }
        atual = refeito
        conferir(refeito)
        config.aoFeito()
        return { ok: true }
      }
    })
    config.aoFeito()
    return caixa
  }

  // Primeira troca (restaurar ou colar): põe o texto e deixa o aviso com "Desfazer". Devolve o aviso novo, ou null se falhou.
  async function trocarTexto (caixa, conteudo, config) {
    caixa.mostrar('aviso', 'Pondo o texto no editor…')
    const feito = await colocarTexto(conteudo)
    if (!feito.ok) { caixa.mostrar('erro', feito.mensagem); return null }
    return montarTroca(feito, config)
  }

  // --- Janela "Ver diferenças" ---
  function mostrarDiferencas (copia) {
    // v0.43.0 (spec quadro-unico-e-cores, etapa 4): quadro de comum/quadro.js (IFTO, –, ×, Esc, foco, cores).
    // v0.31.3 (T195): abaixo dos botões do editor, sem fundo escuro. v0.43.0: à direita, como todas (nunca sobre a caixa da extensão).
    const quadro = globalThis.ExtensaoIFTO.quadro.criarQuadro({
      titulo: 'Diferenças entre o documento no SEI e a versão salva neste computador',
      recolher: true,
      estilo: `
        .janela { z-index: 100001; top: 100px; right: 16px; width: min(440px, calc(100vw - 32px)); max-height: calc(100vh - 116px); font-size: 13px; line-height: 1.45; }
        .legenda { margin: 0 0 10px; color: var(--texto-2); }
        .item { border-top: 1px solid var(--linha); padding: 8px 0 6px; }
        .rotulo { font-weight: 600; margin-bottom: 4px; }
        .sai { background: var(--erro-fundo); color: var(--erro); text-decoration: line-through; padding: 2px 4px; margin: 2px 0; }
        .entra { background: var(--ok-fundo); color: var(--ok); padding: 2px 4px; margin: 2px 0; }
        .nota { color: var(--pendente); }
      `
    })
    quadro.hospedeiro.dataset.extensaoIfto = 'diferencas'
    const lista = quadro.corpo
    lista.append(criar('p', { className: 'legenda', textContent: 'Carregando…' }))

    pedirAoFundo('salvamentoLer', { desde: false }).then(atual => {
      lista.replaceChildren()
      if (!atual.ok) { lista.append(criar('p', { className: 'nota', textContent: 'Não consegui ler o editor: ' + atual.erro })); return }
      lista.append(criar('p', { className: 'legenda', textContent: 'Verde: está na versão salva e não no SEI. Vermelho riscado: está no SEI e sai se você restaurar a versão salva. Números = posição do parágrafo.' }))
      const nomes = [...new Set([...Object.keys(atual.secoes || {}), ...Object.keys(copia.secoes || {})])]
      let total = 0
      nomes.forEach((nome, indice) => {
        const difs = regras.diferencas((atual.secoes || {})[nome], (copia.secoes || {})[nome])
        for (const d of difs) {
          if (++total > 300) return
          const item = criar('div', { className: 'item' })
          const onde = (nomes.length > 1 ? 'Parte ' + (indice + 1) + ', ' : '') + 'parágrafo ' + d.numero
          const tipos = { novo: 'só na versão salva', removido: 'só no SEI' }
          const tipo = tipos[d.tipo] || (d.soFormatacao ? 'mesmo texto, formatação ou imagem diferente' : 'mudou')
          item.append(criar('div', { className: 'rotulo', textContent: onde + ' – ' + tipo }))
          if (d.antes && !d.soFormatacao) item.append(criar('div', { className: 'sai', textContent: d.antes }))
          if (d.depois) item.append(criar('div', { className: 'entra', textContent: d.depois }))
          if (!d.antes && !d.depois) item.append(criar('div', { className: 'nota', textContent: '(parágrafo sem texto: imagem, tabela ou linha em branco)' }))
          lista.append(item)
        }
      })
      if (total > 300) lista.append(criar('p', { className: 'nota', textContent: 'Mostrando as 300 primeiras diferenças de ' + total + '.' }))
      const comentariosIguais = JSON.stringify(regras.comentariosNormais(atual.comentarios)) === JSON.stringify(regras.comentariosNormais(copia.comentarios))
      if (!comentariosIguais) lista.append(criar('p', { className: 'nota', textContent: 'Comentários diferentes: ' + (atual.comentarios || []).length + ' no SEI e ' + (copia.comentarios || []).length + ' na versão salva.' }))
      if (!total && comentariosIguais) lista.append(criar('p', { textContent: 'Não há diferenças: o documento no SEI está igual à versão salva.' }))
    })
  }

  // --- Cópia anterior encontrada ao abrir o documento ---
  let avisoDaVersao = null // o aviso de restaurar (a oferta, depois "Desfazer" e "Refazer")
  function oferecer (copia, atual) {
    pendente = true
    // v0.56.4: o texto ao lado do Salvar abre o aviso como ele está (depois de desfazer, com "Refazer", não volta ao "Restaurar").
    const lembrar = () => indicar('Salvamento automático parado: há uma versão salva antes. Clique aqui para escolher.', 'aviso', () => {
      if (avisoDaVersao && avisoDaVersao.item.isConnected) avisoDaVersao.aparecer()
      else oferecer(copia, atual)
    }, 'Há uma versão salva: clique para escolher')
    lembrar()
    // Salvo no SEI depois da cópia (por outra pessoa ou outra janela): restaurar apagaria isso.
    const conflito = Boolean(copia.versaoSei && atual.versaoSei && copia.versaoSei !== atual.versaoSei)
    const oferta = 'Há uma versão deste documento salva automaticamente neste computador (' + regras.quandoFoiGuardada(copia.salvaEm) + ') que não foi salva no SEI. Você pode continuar a partir dela.'
    const caixa = caixaEditor.criarCaixa('salvamento-automatico', oferta, 'Restaurar versão salva neste computador')
    avisoDaVersao = caixa
    const salvoDepois = 'documento foi salvo no SEI depois desta versão. Restaurar apaga o que foi salvo no SEI depois.'
    const apagaDepois = 'O ' + salvoDepois
    const atencao = 'Atenção: o ' + salvoDepois + ' Veja as diferenças antes.'
    if (conflito) caixa.botao.before(criar('p', { className: 'erro', textContent: atencao }))
    const ver = criar('button', { type: 'button', className: 'secundario', textContent: 'Ver diferenças' })
    const descartar = criar('button', { type: 'button', className: 'secundario', textContent: 'Descartar versão salva' })
    caixa.corpo.append(ver, descartar)
    const maisNova = async () => (await lerCopia()) || copia
    ver.addEventListener('click', async () => mostrarDiferencas(await maisNova()))
    caixa.botao.addEventListener('click', async () => {
      if (conflito && !window.confirm(apagaDepois + ' Restaurar mesmo assim?')) return
      const nova = await trocarTexto(caixa, copia, {
        nome: 'salvamento-automatico',
        passageiro: false,
        explicacaoFeita: 'Pronto: a versão salva voltou ao editor. Confira o texto e clique em Salvar. Ela só é apagada deste computador depois que o SEI salvar.',
        explicacaoDesfeita: oferta,
        feito: '✓ Versão salva restaurada.',
        desfeito: 'Restauração desfeita.',
        perguntaDesfazer: 'O que você escreveu depois de restaurar sai do editor. Desfazer mesmo assim?',
        extras: [ver, descartar], // D7: depois de desfazer, "Refazer" ocupa o lugar de "Restaurar…" e estes dois continuam
        atencao: conflito ? atencao : '',
        conflito: conflito ? apagaDepois : '',
        conteudo: maisNova, // D8: a versão mais nova guardada neste computador
        aoFeito: () => {
          pendente = false
          if (!protegida) indicar('Versão restaurada: confira e clique em Salvar.', '', null, 'Versão restaurada: confira e salve')
        },
        aoComecarDesfazer: () => { pendente = true },
        aoFalharDesfazer: () => { pendente = false }, // senão o salvamento automático ficava parado
        aoDesfeito: lembrar
      })
      if (nova) avisoDaVersao = nova
    })
    descartar.addEventListener('click', async () => {
      if (!window.confirm('A versão salva neste computador será apagada e não poderá ser recuperada. Apagar?')) return
      await apagar(id)
      const lido = await pedirAoFundo('salvamentoLer', { desde: false })
      if (lido.ok) base = lido
      pendente = false
      avisoDaVersao.mostrar('ok', 'A versão salva foi apagada. O salvamento automático voltou a funcionar.')
      indicar('Salvamento automático ligado')
    })
  }

  // --- Cópia automática ---
  async function iniciarAutomatica () {
    await trazerAntigas().catch(() => {})
    await limparVencidas()
    const trava = (await armazem.get(regras.chaveJanela(id)))[regras.chaveJanela(id)]
    if (regras.janelaViva(trava, minhaJanela, Date.now())) {
      indicar('Salvamento automático parado: este documento está aberto em outra janela.', 'aviso', null, 'Parado: aberto em outra janela')
      // v0.43.0: só informa: sem botão, a primeira frase fica à vista e a explicação no (?).
      const caixa = caixaEditor.criarCaixa('salvamento-automatico', 'Documento aberto também em outra janela do editor.', '')
      caixa.botao.replaceWith(criar('p', { textContent: 'Só a outra janela faz o salvamento automático. Para não perder trabalho, feche uma das duas.' }))
      return
    }
    const travar = () => armazem.set({ [regras.chaveJanela(id)]: { janela: minhaJanela, vivo: Date.now() } }).catch(() => {})
    await travar()
    window.addEventListener('pagehide', () => { armazem.remove(regras.chaveJanela(id)).catch(() => {}) })
    // Antes de Salvar, guarda o que está na tela (se o SEI der erro ao salvar, nada se perde).
    document.addEventListener('extensao-ifto-salvando', () => { copiarAgora() })
    document.addEventListener('extensao-ifto-salvou', async () => {
      while (guardando) await esperar(100)
      protegida = false
      if (pendente) return // a cópia anterior continua lá: a pessoa ainda não escolheu
      await apagar(id)
      const lido = await pedirAoFundo('salvamentoLer', { desde: false })
      if (lido.ok) base = lido
      indicar('Salvo no SEI ' + regras.quandoFoiGuardada(Date.now()) + '. A versão deste computador foi apagada.', '', null, 'Salvo no SEI ' + regras.quandoFoiGuardada(Date.now()))
    })
    // O editor e as outras ajudas da extensão terminam de abrir antes da primeira leitura.
    await esperar(5000)
    const lido = await pedirAoFundo('salvamentoLer', { desde: false })
    if (!lido.ok) return indicarErro(lido)
    base = lido
    const copia = await lerCopia()
    if (copia && regras.mesmoConteudo(copia, lido)) await apagar(id)
    else if (copia) oferecer(copia, lido)
    if (!pendente) indicar('Salvamento automático ligado')
    const relogio = setInterval(() => { travar(); copiarAgora() }, 30000)
    // v0.31.1: opção desligada ou "Apagar todos os dados" com esta janela aberta: para de salvar aqui, para não
    // gravar de novo o que a pessoa acabou de apagar.
    navegador.storage.onChanged.addListener((mudou, area) => {
      if (parado || area !== 'local' || !('configuracoes' in mudou)) return
      if (configuracoes.comPadroes(mudou.configuracoes.newValue).salvamentoAutomatico) return
      parado = true
      clearInterval(relogio)
      indicar('Salvamento automático desligado nas configurações. Continue clicando em Salvar.', 'aviso', null, 'Salvamento automático desligado')
    })
  }

  // --- Botões "Copiar conteúdo" e "Colar conteúdo" (etapa 4) ---
  function iniciarManual () {
    const estilo = 'font:12px system-ui,sans-serif;padding:2px 8px;border:1px solid #1E5E33;border-radius:4px;background:#E7F2EA;color:#1E5E33;cursor:pointer;'
    const copiar = criar('button', { type: 'button', textContent: 'Copiar conteúdo', title: 'Guarda neste computador o documento inteiro (texto, formatação, tabelas, imagens e comentários), para colar em outra janela deste mesmo documento.' })
    const colar = criar('button', { type: 'button', textContent: 'Colar conteúdo', title: 'Põe nesta janela o conteúdo copiado deste mesmo documento. Você confere e clica em Salvar.' })
    copiar.style.cssText = estilo
    colar.style.cssText = estilo
    porBarra()
    barra.append(copiar, colar)
    copiar.addEventListener('click', async () => {
      copiar.disabled = true
      const lido = await pedirAoFundo('salvamentoLer', { desde: false })
      copiar.disabled = false
      const caixa = caixaEditor.criarCaixa('copia-manual', '', 'Fechar', { passageiro: true })
      caixa.botao.addEventListener('click', () => caixa.remover())
      if (!lido.ok) return caixa.mostrar('erro', 'Não consegui copiar: ' + lido.erro, caixa.botao)
      try {
        await armazem.set({ copiaManual: { id, titulo, salvaEm: Date.now(), secoes: lido.secoes, comentarios: lido.comentarios } })
        caixa.mostrar('ok', 'Conteúdo copiado ' + regras.quandoFoiGuardada(Date.now()) + '. Para colar, abra este documento em outra janela do editor e clique em "Colar conteúdo".', caixa.botao)
      } catch (erro) {
        caixa.mostrar('erro', 'Não consegui copiar: pouco espaço no navegador.', caixa.botao)
      }
    })
    colar.addEventListener('click', async () => {
      const { copiaManual } = await armazem.get('copiaManual')
      const caixa = caixaEditor.criarCaixa('copia-manual', '', 'Fechar', { passageiro: true })
      caixa.botao.addEventListener('click', () => caixa.remover())
      if (!copiaManual) return caixa.mostrar('aviso', 'Não há conteúdo copiado. Clique antes em "Copiar conteúdo" na outra janela deste documento.', caixa.botao)
      if (copiaManual.id !== id) return caixa.mostrar('aviso', 'O conteúdo copiado é de outro documento (' + copiaManual.titulo + '). Só é possível colar no mesmo documento.', caixa.botao)
      const atual = await pedirAoFundo('salvamentoLer', { desde: false })
      if (atual.ok && regras.mesmoConteudo(copiaManual, atual)) return caixa.mostrar('ok', 'Esta janela já tem o mesmo conteúdo copiado.', caixa.botao)
      if (!window.confirm('Trocar o texto desta janela pelo conteúdo copiado ' + regras.quandoFoiGuardada(copiaManual.salvaEm) + '? Depois você confere e clica em Salvar (há o botão Desfazer).')) return caixa.remover()
      await trocarTexto(caixa, copiaManual, {
        nome: 'copia-manual',
        passageiro: true,
        explicacaoFeita: 'Pronto: o conteúdo copiado está no editor. Confira o texto e clique em Salvar.',
        explicacaoDesfeita: 'O texto de antes voltou ao editor. Clique em "Refazer" para colar de novo o conteúdo copiado.',
        feito: '✓ Conteúdo colado.',
        desfeito: 'Colagem desfeita.',
        perguntaDesfazer: 'O que você escreveu depois de colar sai do editor. Desfazer mesmo assim?',
        conteudo: async () => copiaManual // D8: o mesmo conteúdo colado da primeira vez
      })
    })
  }

  if (manual) iniciarManual()
  if (automatica) await iniciarAutomatica()
})()
