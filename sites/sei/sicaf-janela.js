// v0.11.0: janela da extensão no meio da página do SEI (SICAF automático): título, conteúdo e botões.
// Fica numa "shadow root" para o estilo do SEI não mudar a janela (e vice-versa).
// v0.17.3: a janela não bloqueia mais o SEI (sem fundo escuro): dá para clicar na árvore e ver a nota com ela
// aberta. Fica à direita, arrasta pelo título e o "–" a recolhe até só o título (v0.43.0: quadro de comum/quadro.js).
(function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Janela da busca') // v0.49.0 (spec mensagens-console)
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { CORES } = ExtensaoIFTO.quadro

  // v0.43.0 (spec quadro-unico-e-cores, etapa 2): o quadro (topo, etiqueta, –, ×, botões, cores, foco) vem de
  // comum/quadro.js; aqui só o lugar, a largura e as peças de dentro das janelas do SEI.
  const ESTILO = `
    .janela { top: 70px; right: 16px; width: min(420px, calc(100vw - 32px)); /* v0.31.1 (T186): mais estreita, para não tampar a nota */ max-height: calc(100vh - 90px); }
    .linha { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
    button.pequeno { flex: none; min-height: 28px; padding: 0 10px; border-radius: 6px; border: 1px solid var(--marca); background: var(--ok-fundo); color: var(--marca); font: inherit; font-size: 13px; cursor: pointer; }
    /* v0.17.5: texto comprido quebra a linha; nunca barra de rolagem para o lado */
    .corpo { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
    /* v0.43.0 (D7): notas e itens em lista simples, com linha fina entre eles, sem moldura (antes: cartões com borda). */
    .cartao { padding: 8px 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .cartao + .cartao { border-top: 1px solid var(--linha); }
    /* v0.18.5: nota desmarcada (não será consultada) fica apagada */
    .cartao.desmarcada { opacity: .55; }
    /* v0.31.1 (T186): e o nome da nota riscado */
    .cartao.desmarcada h2 { text-decoration: line-through; }
    /* v0.26.10 (T76): cartão das notas compacto; o clique no cartão marca ou desmarca. */
    .cartao.compacto { padding: 5px 0; gap: 3px; }
    .cartao.compacto h2 { font-size: 13px; flex: 1; }
    .cartao.compacto .linha { justify-content: flex-start; }
    .cartao.compacto .detalhe { font-size: 12px; color: var(--texto-2); }
    .cartao.compacto .aviso { padding: 3px 8px; font-size: 12px; }
    .cartao.compacto label.escolha { font-size: 13px; }
    .cartao.compacto button.pequeno { min-height: 22px; padding: 0 8px; font-size: 12px; }
    /* v0.29.3 (T160): caixa de marcar maior e o CNPJ numa linha só */
    .cartao.compacto input.marcar { width: 18px; height: 18px; margin: 0; flex: none; cursor: pointer; accent-color: var(--marca); }
    .cartao.compacto .linha.empenho { flex-wrap: wrap; gap: 4px 10px; justify-content: flex-start; }
    .cartao.compacto .linha.empenho .aviso { margin: 0; }
    .cartao.compacto .linha.empenho input[type="text"] { padding: 2px 6px; font-size: 13px; width: 24ch; }
    .cartao.compacto .linha.cnpj { flex-wrap: wrap; gap: 4px 10px; font-size: 13px; }
    .cartao.compacto .linha.cnpj input[type="text"] { padding: 2px 6px; font-size: 13px; width: 19ch; }
    .corpo:has(> .cartao.compacto) { gap: 5px; }
    .cartao.clicavel { cursor: pointer; }
    .cartao.clicavel:hover { background: var(--fundo); }
    .cartao h2 { font-size: 15px; margin: 0; font-weight: 600; min-width: 0; }
    label { display: grid; gap: 4px; font-size: 13px; }
    label.escolha { display: flex; gap: 8px; align-items: center; font-size: 14px; }
    /* v0.41.0: "De qual contrato é cada nota?": um bloco por nota, lista na largura da janela */
    label.nota-contrato { margin: 12px 0; font-size: 14px; }
    label.nota-contrato select { width: 100%; box-sizing: border-box; min-width: 0; }
    /* v0.41.1: janela das notas com caixas e lista simples, como a janela do CNPJ selecionado */
    .caixas { display: grid; gap: 6px; margin-bottom: 4px; }
    .caixas p { margin: 0; }
    .cartao.lista { padding: 4px 0; }
    .cartao.lista h2 { font-size: 14px; font-weight: 400; }
    .cartao.lista input.marcar, label.escolha input[type="checkbox"] { width: 16px; height: 16px; margin: 0; accent-color: var(--marca); }
    .guardado { margin: 0 0 12px; font-size: 12px; color: var(--texto-2); }
    input[type="text"], select { font: inherit; padding: 6px 8px; border: 1px solid var(--borda-forte); border-radius: 6px; background: var(--cartao); color: var(--texto); }
    /* v0.35.0: botões pequenos do fim da linha (lista para a direção) ficam juntos */
    .setas { flex: none; white-space: nowrap; }
    ul { margin: 0; padding-left: 20px; }
  `

  // v0.37.0 (T274, janelas-extensao-frente-barra-botoes-sei.htm): as janelas da extensão abrem no alto da área que
  // mostra o processo e os documentos (#divArvoreConteudoIfr, dentro do quadro da direita, ifrConteudoVisualizacao),
  // abaixo da barra de botões do SEI, para não cobrir os botões. v0.43.0 (usuário, 04/12/2026): no canto da DIREITA
  // dessa área (antes: à esquerda). Sem essa área: null (lugar antigo, à direita da tela).
  function lugarDasJanelas () {
    try {
      // A área fica dentro do quadro ifrConteudoVisualizacao da página do processo.
      const quadro = document.getElementById('ifrConteudoVisualizacao')
      const area = quadro && quadro.contentDocument && quadro.contentDocument.getElementById('divArvoreConteudoIfr')
      if (!area) return null
      const fora = quadro.getBoundingClientRect()
      const dentro = area.getBoundingClientRect()
      if (!dentro.width || !dentro.height) return null
      return { top: Math.round(fora.top + dentro.top + 8), right: Math.max(8, Math.round(window.innerWidth - (fora.left + dentro.right) + 8)) }
    } catch (erro) {
      return null
    }
  }
  const noLugar = elemento => {
    const lugar = lugarDasJanelas()
    if (lugar) Object.assign(elemento.style, { top: lugar.top + 'px', right: lugar.right + 'px', left: 'auto' })
  }

  // abrir({ titulo, conteudo: [nós], botoes: [{ texto, tipo: 'principal'|'perigo', aoClicar(janela) }] })
  // Devolve { fechar, corpo, botoes } . Esc ou × fecham (aoFechar é chamado) e, só nesses dois casos, chamam antes aoCancelar (parar o fluxo).
  // v0.37.0 (pedido do usuário, 26/11/2026: busca travada, páginas fechadas e busca de novo mostravam duas
  // janelas iguais): nunca duas janelas com o mesmo título na mesma página. A anterior é fechada antes (também
  // a aberta por outra cópia do script da extensão na página, pelo evento que ela escuta).
  function fecharRepetidas (titulo) {
    for (const outra of document.querySelectorAll('[data-extensao-ifto="janela"]')) {
      if (outra.dataset.titulo !== String(titulo)) continue
      outra.dispatchEvent(new CustomEvent('extensao-ifto-fechar'))
      outra.remove()
    }
  }

  // soSozinha: janela de apoio, que espera as outras fecharem para aparecer (v0.60.11, comum/quadro.js).
  function abrir ({ titulo, conteudo = [], botoes = [], aoFechar, aoCancelar, estilo = '', soSozinha = false }) {
    fecharRepetidas(titulo)
    // v0.43.0: quadro de comum/quadro.js (móvel pelo topo, –, ×, Esc, foco ao abrir); antes cada janela tinha o seu.
    const quadro = ExtensaoIFTO.quadro.criarQuadro({ titulo, recolher: true, aoCancelar: aoCancelar || null, aoFechar, estilo: ESTILO + estilo, pai: null, soSozinha })
    const { hospedeiro, janela, corpo, barra: barraDeBotoes } = quadro
    hospedeiro.dataset.extensaoIfto = 'janela'
    hospedeiro.dataset.titulo = String(titulo)
    corpo.append(...conteudo.filter(filho => filho != null))
    document.body.append(hospedeiro)

    const api = {
      corpo,
      botoes: [],
      // v0.41.2 (usuário, 03/12/2026): × ou Esc = a pessoa desistiu: para o fluxo que abriu a janela (aoCancelar) e fecha.
      // api.cancelada: o fluxo que espera esta janela confere depois de cada espera e para (nada de abrir abas ou escrever depois do ×).
      // api.aoCancelar pode ser trocado enquanto o fluxo avança (a janela serve a várias fases).
      get cancelada () { return quadro.cancelada },
      set cancelada (valor) { quadro.cancelada = valor },
      get aoCancelar () { return quadro.aoCancelar },
      set aoCancelar (funcao) { quadro.aoCancelar = funcao },
      cancelar () { quadro.cancelar() },
      fechar () { quadro.fechar() },
      trocarBotoes (lista) {
        // v0.43.0 (D5): um só botão verde cheio por janela; um segundo "principal" vira botão comum (contorno verde).
        let jaTemPrincipal = false
        const botoes = lista.map(({ texto, aoClicar, tipo }) => {
          if (tipo === 'principal') {
            if (jaTemPrincipal) { log.erro('janela "' + titulo + '" com dois botões principais; "' + texto + '" fica como botão comum.'); tipo = '' }
            jaTemPrincipal = true
          }
          const botao = criar('button', { className: 'acao' + (tipo ? ' ' + tipo : ''), textContent: texto, type: 'button' })
          botao.addEventListener('click', () => aoClicar(api))
          return botao
        })
        quadro.trocar(() => barraDeBotoes.replaceChildren(...botoes))
        api.botoes = botoes
      },
      // v0.65.1: como na abertura, o que não há (null) não entra; o replaceChildren escreveria "null" na janela.
      trocarConteudo (lista) { quadro.trocar(() => corpo.replaceChildren(...lista.filter(filho => filho != null))) },
      // v0.57.2: o fim de um fluxo: só a mensagem (vermelha por padrão, ou 'verde'), mais o que vier em depois, e o botão Fechar.
      mostrarAviso (texto, cor = 'vermelho', depois = []) {
        api.trocarConteudo([criar('p', { className: 'aviso ' + cor, textContent: texto }), ...depois])
        api.trocarBotoes([{ texto: 'Fechar', tipo: 'principal', aoClicar: j => j.fechar() }])
      }
    }
    hospedeiro.addEventListener('extensao-ifto-fechar', () => quadro.fechar())
    noLugar(janela)
    api.trocarBotoes(botoes)
    quadro.focar()
    return api
  }

  // criar('p', { className: 'apoio', textContent: '…' }, [filhos])
  const { criarElemento: criar } = globalThis.ExtensaoIFTO.ajudas

  // v0.36.1: mensagem rápida, que some sozinha (depois de incluir documentos, no lugar da janela com botão).
  let ultimaMensagem = null
  function mensagemRapida (texto, segundos = 6) {
    if (ultimaMensagem) ultimaMensagem.remove()
    // v0.37.0: também a mensagem igual posta por outra cópia do script.
    for (const outra of document.querySelectorAll('[data-extensao-ifto="mensagem"]')) if (outra.dataset.texto === String(texto)) outra.remove()
    const hospedeiro = document.createElement('div')
    ultimaMensagem = hospedeiro
    hospedeiro.dataset.extensaoIfto = 'mensagem'
    hospedeiro.dataset.texto = String(texto)
    hospedeiro.setAttribute('role', 'status')
    const raiz = hospedeiro.attachShadow({ mode: 'open' })
    const caixa = criar('div', { textContent: texto })
    Object.assign(caixa.style, {
      position: 'fixed', zIndex: '2147483000', right: '16px', top: '70px', maxWidth: 'min(420px, calc(100vw - 32px))', boxSizing: 'border-box',
      // v0.43.0: cores da lista única (comum/quadro.js)
      padding: '10px 14px', borderRadius: '8px', border: '1px solid ' + CORES['--marca'], background: CORES['--ok-fundo'], color: CORES['--ok'],
      font: '600 14px/1.4 system-ui, sans-serif', boxShadow: '0 4px 16px rgba(0,0,0,.2)', overflowWrap: 'anywhere', pointerEvents: 'none'
    })
    noLugar(caixa)
    raiz.append(caixa)
    document.body.append(hospedeiro)
    ExtensaoIFTO.quadro.evitarSobreposicao(caixa)
    setTimeout(() => hospedeiro.remove(), segundos * 1000)
  }

  // v0.65.0: campo de número SEI com o botão "Usar" (clique ou Enter); o botão espera a resposta.
  function campoNumeroSei ({ placeholder, aoUsar }) {
    const campo = criar('input', { type: 'text', placeholder })
    const usar = criar('button', { type: 'button', className: 'pequeno', textContent: 'Usar' })
    const clicou = async () => {
      if (!campo.value.trim() || usar.disabled) return
      usar.disabled = true
      try { await aoUsar(campo.value) } finally { usar.disabled = false }
    }
    usar.addEventListener('click', clicou)
    campo.addEventListener('keydown', evento => { if (evento.key === 'Enter') { evento.preventDefault(); clicou() } })
    return { campo, usar }
  }

  ExtensaoIFTO.janela = { abrir, criar, mensagemRapida, lugarDasJanelas, campoNumeroSei }
})()
