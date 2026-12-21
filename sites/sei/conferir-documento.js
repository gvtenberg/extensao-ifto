// v0.26.2 (spec conferir-documento): na janela do editor do SEI confere o documento. Número do processo (toda
// unidade): a linha "Processo nº:" do alto contra o processo em que ele está ("Referência: Processo nº …"),
// com o botão "Corrigir o número do processo" (no título do Edital, número em link do SEI, só avisa: D17).
// v0.26.5: cabeçalho e rodapé (unidades do Campus Palmas), com "Corrigir cabeçalho", "Corrigir rodapé" e "Guardar este
// cabeçalho como padrão da unidade". v0.43.0: linhas em branco do cabeçalho saem sozinhas, com "Desfazer". v0.33.0: Capa de Processo ("Corrigir a capa"). Nunca salva: a pessoa confere e clica em Salvar.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Conferir documento') // v0.49.0 (spec mensagens-console)
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { configuracoes, caixaEditor, conferirDocumento: regras, janelaAssinar, dataDocumento } = globalThis.ExtensaoIFTO
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.conferirProcesso && !opcoes.conferirCabecalho && !opcoes.conferirRodape && !opcoes.conferirData && !opcoes.conferirCargo && !opcoes.conferirItalico) return
  const sigla = regras.siglaDaUnidade(await caixaEditor.unidadeAberta())
  const verificar = () => caixaEditor.pedirAoFundo('conferirVerificar', { sigla })
  const corrigir = qual => caixaEditor.pedirAoFundo('conferirCorrigir', { sigla, qual })
  const DESFAZER = ' Confira e clique em Salvar no editor. Para desfazer, use Ctrl+Z ou feche o editor sem salvar.'

  // v0.26.3 (D2): "Assinar" do editor (botão e Ctrl+Shift+A). A conferência é pedida à parte de fundo (lê o
  // texto atual do editor); demorou ou falhou: o SEI assina normalmente (nunca trava a assinatura).
  const botaoAssinar = () => document.querySelector('button[data-cke-tooltip-text^="Assinar"]')
  let liberado = false
  let conferindo = false
  async function antesDeAssinar (evento) {
    if (liberado || !regras.confereAoAssinar(opcoes)) return
    const botao = botaoAssinar()
    if (!botao) return
    evento.preventDefault()
    evento.stopImmediatePropagation()
    if (conferindo) return
    conferindo = true
    const limite = new Promise(resolve => setTimeout(() => resolve(null), 10000))
    // v0.26.9 (etapa 8): também a data errada (a mesma conferência da caixa da data, sites/sei/data-documento.js).
    const [agora, data] = await Promise.all([
      Promise.race([verificar(), limite]),
      opcoes.conferirData ? Promise.race([caixaEditor.pedirAoFundo('dataVerificar', { titulo: document.title }), limite]) : null
    ])
    conferindo = false
    const problemas = []
    if (opcoes.conferirProcesso && agora && agora.ok && agora.processo && !agora.processo.certo) problemas.push(regras.fraseDoProcesso(agora.processo))
    if (data && data.ok && data.conferido && data.conferido.errada && dataDocumento) problemas.push(dataDocumento.fraseAntesDeAssinar(data.conferido))
    if (agora && agora.ok && agora.cargo && !agora.cargo.certo) problemas.push(regras.fraseDoCargo(agora.cargo))
    if (problemas.length) {
      const resposta = await janelaAssinar.perguntar(regras.perguntaAntesDeAssinar(problemas), problemas, 'Não, corrigir antes')
      if (resposta !== 'assinar') return
    }
    liberado = true
    try { botao.click() } finally { liberado = false }
  }
  document.addEventListener('click', evento => {
    if (evento.target && evento.target.closest && evento.target.closest('button[data-cke-tooltip-text^="Assinar"]')) antesDeAssinar(evento)
  }, true)
  window.addEventListener('keydown', evento => {
    if (evento.ctrlKey && evento.shiftKey && !evento.altKey && (evento.key === 'A' || evento.key === 'a')) antesDeAssinar(evento)
  }, true)

  // v0.36.2: confere de novo quando a pessoa clica em "Abrir o editor para corrigir" com o editor já aberto.
  // Devolve true (há aviso), false (nada a corrigir) ou null (não deu para conferir).
  const AVISOS = ['conferir-processo', 'conferir-capa', 'conferir-cargo', 'conferir-italico', 'conferir-cabecalho']
  async function conferirTudo (deNovo) {
    const verificado = await verificar()
    if (!verificado || !verificado.ok) return null
    for (const nome of AVISOS) caixaEditor.tirarAviso(nome)
    mostrarAvisos(verificado, deNovo)
    const { processo, capa, cargo, italico, cabecalho, rodape } = verificado
    return [processo, capa, cargo, italico, cabecalho, rodape].some(parte => parte && !parte.certo)
  }
  function mostrarAvisos (verificado, deNovo) {
    const { processo, cabecalho, rodape } = verificado

    // Número do processo: caixa no alto.
    if (processo && !processo.certo) {
      const caixa = caixaEditor.criarCaixa('conferir-processo', regras.avisoDoProcesso(processo), `Corrigir processo para ${processo.processo}`)
      if (processo.link || !processo.editavel) {
        caixa.botao.remove()
        caixa.corpo.append(caixaEditor.criar('p', {
          className: 'aviso',
          textContent: processo.link
            ? 'O número está num link do SEI: apague o link, coloque o do processo certo e clique em Salvar.'
            : 'Não é possível mudar essa parte do documento no editor.'
        }))
      } else {
        caixa.botao.addEventListener('click', async () => {
          caixa.botao.disabled = true
          caixa.botao.textContent = 'Corrigindo…'
          const resultado = await corrigir('processo')
          if (!resultado || !resultado.ok) return caixa.mostrar('erro', 'Não consegui corrigir. ' + ((resultado && resultado.erro) || '') + ' Nada foi salvo.')
          caixa.mostrar('ok', `Número do processo corrigido para ${processo.processo}.` + DESFAZER)
        })
      }
    }

    // v0.33.0: Capa de Processo com dados de outro processo (Data de Autuação, Tipo, Especificação, Interessados).
    const { capa } = verificado
    if (capa && !capa.certo) {
      const caixaCapa = caixaEditor.criarCaixa('conferir-capa', 'A capa não confere com os dados do processo:', 'Corrigir capa com os dados do processo')
      const itens = caixaEditor.criar('ul')
      for (const aviso of capa.avisos) itens.append(caixaEditor.criar('li', { textContent: aviso }))
      caixaCapa.botao.before(itens)
      caixaCapa.botao.addEventListener('click', async () => {
        caixaCapa.botao.disabled = true
        caixaCapa.botao.textContent = 'Corrigindo…'
        const resultado = await corrigir('capa')
        if (!resultado || !resultado.ok) return caixaCapa.mostrar('erro', 'Não consegui corrigir. ' + ((resultado && resultado.erro) || '') + ' Nada foi salvo.')
        caixaCapa.mostrar('ok', 'Capa corrigida com os dados do processo.' + DESFAZER)
      })
    }

    // v0.35.2: cargo da diretora-geral (Direção-geral) e "Campus"/"Campi" em itálico (toda unidade).
    function avisoComBotao (nome, texto, linhas, rotulo, qual, pronto, editavel) {
      const aviso = caixaEditor.criarCaixa(nome, texto, rotulo)
      const itens = caixaEditor.criar('ul')
      for (const linha of linhas) itens.append(caixaEditor.criar('li', { textContent: linha }))
      aviso.botao.before(itens)
      if (!editavel) {
        aviso.botao.replaceWith(caixaEditor.criar('p', { className: 'aviso', textContent: 'Não é possível mudar essa parte do documento no editor.' }))
        return
      }
      aviso.botao.addEventListener('click', async () => {
        aviso.botao.disabled = true
        aviso.botao.textContent = 'Corrigindo…'
        const resultado = await corrigir(qual)
        if (!resultado || !resultado.ok) return aviso.mostrar('erro', 'Não consegui corrigir. ' + ((resultado && resultado.erro) || '') + ' Nada foi salvo.')
        aviso.mostrar('ok', pronto + DESFAZER)
      })
    }
    const { cargo, italico } = verificado
    if (cargo && !cargo.certo) {
      avisoComBotao('conferir-cargo', 'O cargo abaixo do nome precisa de correção:', cargo.problemas, `Corrigir cargo para "${cargo.esperado}"`, 'cargo', 'Cargo corrigido.', cargo.editavel)
    }
    if (italico && !italico.certo) {
      const trechos = italico.quantos > italico.trechos.length ? [...italico.trechos, '…'] : italico.trechos
      avisoComBotao('conferir-italico', regras.avisoDoItalico(italico), trechos, 'Colocar "Campus" e "Campi" em itálico', 'italico', '"Campus" e "Campi" em itálico.', italico.quantos > italico.travados)
    }

    // v0.35.3: unidade sem cabeçalho ou rodapé guardado: oferece guardar os deste documento, só para a unidade aberta.
    // No clique lê o documento de novo (a pessoa pode ter mudado o texto depois do aviso).
    const { sugestao } = verificado
    // Só ao abrir o editor: ao conferir de novo não volta a pergunta que a pessoa já respondeu.
    if (sugestao && !deNovo) {
      const rotulo = sugestao.linhas && !sugestao.telefone && !sugestao.email ? `Guardar este cabeçalho como padrão da unidade ${sigla}` : `Guardar estes dados como padrão da unidade ${sigla}`
      const aviso = caixaEditor.criarCaixa('guardar-unidade', `A unidade ${sigla} ainda não tem estes dados em "Minhas unidades" (nas configurações da extensão). Ao guardar, a extensão passa a conferir os próximos documentos com eles:`, rotulo)
      const itens = caixaEditor.criar('ul')
      const mostrarItens = atual => itens.replaceChildren(...regras.linhasDaSugestao(atual).map(textContent => caixaEditor.criar('li', { textContent })))
      mostrarItens(sugestao)
      const erro = caixaEditor.criar('p', { className: 'erro' })
      aviso.botao.before(itens)
      aviso.botao.after(erro)
      aviso.botao.addEventListener('click', async () => {
        aviso.botao.disabled = true
        erro.textContent = ''
        try {
          const agora = await verificar()
          if (!agora || !agora.ok) throw new Error((agora && agora.erro) || '')
          if (!agora.sugestao) {
            erro.textContent = 'Este documento não tem mais dados para guardar.'
            return
          }
          mostrarItens(agora.sugestao)
          if (!window.confirm(`Guardar como padrão da unidade ${sigla}?\n\n${regras.linhasDaSugestao(agora.sugestao).join('\n')}`)) return
          const atuais = await configuracoes.lerConfiguracoes()
          const unidade = regras.acharUnidade(atuais.unidades, sigla) || { sigla }
          atuais.unidades = regras.limparUnidades([...atuais.unidades, { ...unidade, ...agora.sugestao }])
          await configuracoes.gravarConfiguracoes(atuais)
          aviso.mostrar('ok', `Guardado em "Minhas unidades" para a unidade ${sigla}. Para mudar, abra as configurações da extensão.`)
        } catch (falha) {
          erro.textContent = 'Não consegui guardar. ' + (falha.message || '')
        } finally {
          aviso.botao.disabled = false
        }
      })
    }

    // v0.26.5: cabeçalho e rodapé: uma caixa no canto de baixo, à esquerda (as outras caixas ficam à direita).
    const cabecalhoErrado = cabecalho && !cabecalho.certo
    const rodapeErrado = rodape && !rodape.certo
    if (!cabecalhoErrado && !rodapeErrado) return
    const partes = [cabecalhoErrado && 'cabeçalho', rodapeErrado && 'rodapé'].filter(Boolean).join(' e ')
    const caixa = caixaEditor.criarCaixa('conferir-cabecalho', `O ${partes} não confere com os dados da unidade ${sigla}:`, 'Corrigir')
    caixa.botao.remove()
    const lista = caixaEditor.criar('ul')
    for (const aviso of [...(cabecalhoErrado ? regras.avisosDoCabecalho(cabecalho) : []), ...(rodapeErrado ? rodape.avisos : [])]) lista.append(caixaEditor.criar('li', { textContent: aviso }))
    caixa.corpo.append(lista)
    const resultadoTexto = caixaEditor.criar('p')
    function botao (rotulo, acao) {
      const novo = caixaEditor.criar('button', { type: 'button', className: 'principal', textContent: rotulo })
      novo.addEventListener('click', () => acao(novo))
      caixa.corpo.append(novo)
      return novo
    }
    const faltam = new Set([cabecalhoErrado && 'cabecalho', rodapeErrado && 'rodape'].filter(Boolean))
    let botaoDoPadrao = null
    const corrigirParte = (qual, rotulo, pronto) => async elemento => {
      elemento.disabled = true
      elemento.textContent = 'Corrigindo…'
      const resultado = await corrigir(qual)
      if (!resultado || !resultado.ok) {
        elemento.textContent = rotulo
        elemento.disabled = false
        resultadoTexto.className = 'erro'
        resultadoTexto.textContent = 'Não consegui corrigir. ' + ((resultado && resultado.erro) || '') + ' Nada foi salvo.'
        return
      }
      elemento.remove()
      // v0.37.0 (T267): o cabeçalho corrigido é o que já está guardado: o botão de guardá-lo como padrão sai.
      if (qual === 'cabecalho' && botaoDoPadrao) botaoDoPadrao.remove()
      faltam.delete(qual)
      if (!faltam.size) caixa.resolver()
      resultadoTexto.className = 'ok'
      resultadoTexto.textContent = pronto + DESFAZER
    }
    const rotuloCabecalho = 'Corrigir cabeçalho'
    const rotuloRodape = 'Corrigir rodapé'
    if (cabecalhoErrado) botao(rotuloCabecalho, corrigirParte('cabecalho', rotuloCabecalho, 'Cabeçalho corrigido.'))
    if (rodapeErrado) botao(rotuloRodape, corrigirParte('rodape', rotuloRodape, 'Rodapé corrigido.'))
    // D3: as linhas do setor deste documento passam a ser as da unidade em "Minhas unidades" (com confirmação).
    if (cabecalhoErrado && !(sugestao && sugestao.linhas)) {
      botaoDoPadrao = botao(`Guardar este cabeçalho como padrão da unidade ${sigla}`, async elemento => {
        // No clique lê o documento como está agora (não o da primeira leitura).
        const lido = await caixaEditor.pedirAoFundo('conferirLinhasDoSetor')
        const linhas = (lido && lido.ok && lido.linhas) || []
        if (!linhas.length) {
          resultadoTexto.className = 'erro'
          resultadoTexto.textContent = 'Este cabeçalho não tem linhas do setor abaixo de "Campus Palmas".'
          return
        }
        const atuais = await configuracoes.lerConfiguracoes()
        const unidade = regras.acharUnidade(atuais.unidades, sigla) || { sigla }
        // v0.37.0 (T267): cabeçalho igual ao guardado (a pessoa já o corrigiu): nada a guardar.
        if (JSON.stringify(unidade.linhas || []) === JSON.stringify(linhas)) {
          elemento.remove()
          resultadoTexto.className = 'ok'
          resultadoTexto.textContent = `Este cabeçalho já é o padrão da unidade ${sigla}.`
          return
        }
        if (!window.confirm(`Guardar estas linhas como o cabeçalho da unidade ${sigla}?\n\n${linhas.join('\n')}`)) return
        atuais.unidades = regras.limparUnidades([...atuais.unidades, { ...unidade, linhas }])
        await configuracoes.gravarConfiguracoes(atuais)
        elemento.remove()
        resultadoTexto.className = 'ok'
        resultadoTexto.textContent = 'Guardado em "Minhas unidades". Feche e abra o editor para conferir de novo.'
      })
    }
    caixa.corpo.append(resultadoTexto)
  }
  // v0.43.0 (pedido do usuário, 03/12/2026): linhas em branco do cabeçalho saem sozinhas ao abrir o editor (antes,
  // um aviso pedia o clique); o aviso só oferece desfazer. Antes da conferência, para ela não as contar.
  // v0.56.4 (spec desfazer-refazer-correcao-automatica): "✓ … tiradas" com "Desfazer" cinza e, depois, "Refazer".
  async function tirarVazias () {
    if (!opcoes.conferirCabecalho || !regras.ehUnidadePalmas(sigla)) return
    let tirado = await caixaEditor.pedirAoFundo('cabecalhoTirarVazias')
    if (!tirado || !tirado.ok) { log('não consegui tirar as linhas em branco do cabeçalho:', tirado && tirado.erro); return }
    log('linhas em branco tiradas do cabeçalho:', tirado.tiradas)
    if (!tirado.tiradas) return
    const frase = tirado.tiradas === 1 ? 'A extensão tirou 1 linha em branco do cabeçalho.' : `A extensão tirou ${tirado.tiradas} linhas em branco do cabeçalho.`
    const caixa = caixaEditor.criarCaixa('cabecalho-vazias', frase + ' Confira e clique em Salvar no editor. Sem Salvar, nada muda no documento.', 'Desfazer')
    caixaEditor.avisoDeDesfazer(caixa, {
      feito: '✓ Linhas em branco tiradas do cabeçalho.',
      desfeito: 'Linhas em branco de volta ao cabeçalho.',
      desfazer: async () => {
        const desfeito = await caixaEditor.pedirAoFundo('cabecalhoDesfazerVazias', { secao: tirado.secao, antes: tirado.antes, depois: tirado.depois })
        log('desfazer linhas em branco do cabeçalho:', desfeito && desfeito.ok ? 'feito' : desfeito && desfeito.erro)
        return desfeito && desfeito.ok ? { ok: true } : { ok: false, erro: (desfeito && desfeito.erro) || '' }
      },
      // D5: tira as linhas do texto como está agora; cada vez volta um "antes" e um "depois" novos para o próximo "Desfazer".
      refazer: async () => {
        const refeito = await caixaEditor.pedirAoFundo('cabecalhoTirarVazias')
        log('refazer a remoção das linhas em branco do cabeçalho:', refeito && refeito.ok ? refeito.tiradas : refeito && refeito.erro)
        if (!refeito || !refeito.ok) return { ok: false, erro: (refeito && refeito.erro) || '' }
        if (!refeito.tiradas) return { ok: true, nada: true }
        tirado = refeito
        return { ok: true }
      }
    })
  }
  caixaEditor.quandoConferirDeNovo(() => conferirTudo(true))
  await tirarVazias()
  await conferirTudo(false)
})()
