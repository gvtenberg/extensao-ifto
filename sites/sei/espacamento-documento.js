// v0.26.11 (spec conferir-documento, etapa 7, D1, D9, D21, D22–D24): ao abrir o editor do SEI, em todo tipo de documento
// ainda não assinado (v0.33.0: também com o espaçamento antigo, que é refeito se faltava alguma parte), a extensão põe uma linha de espaço entre as partes que estão
// grudadas (cabeçalho, número, data, "Processo nº", destinatário, nome de quem assina) e avisa numa caixa com o
// botão "Desfazer". Fica no documento só quando a pessoa clica em Salvar.
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  if (window.top !== window) return
  const { configuracoes, caixaEditor, espacamentoDocumento: regras } = globalThis.ExtensaoIFTO
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.espacamentoDocumento) return

  const log = globalThis.ExtensaoIFTO.registro.criar('espaçamento do documento') // v0.49.0 (spec mensagens-console, etapa 4)
  const curto = texto => texto.length > 60 ? texto.slice(0, 57) + '…' : texto
  // v0.37.0 (T272): o clique em "Adicionar" espera o espaço automático terminar; antes, clicando cedo, o espaço
  // antigo era posto depois da linha nova e os dois somavam.
  let automatico = Promise.resolve()

  // v0.35.3 (pedido do usuário, 24/11/2026): linha em branco antes e depois de quem assina, só onde não há
  // nenhuma e só com o clique. No clique mede de novo (a pessoa pode ter mudado o texto depois do aviso).
  // Depois o espaço automático é refeito, para não somar com a linha nova.
  function oferecerLinhas (faltam) {
    if (!faltam.length) return
    const rotulo = faltam.length > 1 ? 'Adicionar linhas em branco perto de quem assina' : 'Adicionar linha em branco perto de quem assina'
    const caixa = caixaEditor.criarCaixa('linhas-em-branco', 'Falta linha em branco perto de quem assina:', rotulo)
    const lista = caixaEditor.criar('ul')
    for (const linha of faltam) lista.append(caixaEditor.criar('li', { textContent: linha.antes ? `Entre "${curto(linha.antes)}" e "${curto(linha.depois)}"` : `Antes de "${curto(linha.depois)}"` }))
    caixa.botao.before(lista)
    // v0.57.1: depois do clique, "✓ Linha em branco adicionada." com "Desfazer" e "Refazer", como os outros avisos.
    caixaEditor.corrigirComDesfazer(caixa, {
      feito: '✓ Linha em branco adicionada.',
      desfeito: 'Linha em branco de volta como estava.',
      // v0.57.1: espera a vez do espaçamento automático (naFila), como o Desfazer e o Refazer dele.
      corrigir: () => naFila(async () => {
        await automatico
        const agora = await caixaEditor.pedirAoFundo('espacamentoMedir')
        const linhas = agora && agora.ok ? regras.linhasQueFaltam(agora.documento) : []
        if (agora && agora.ok && !linhas.length) return { ok: true, nada: true }
        const posto = agora && agora.ok ? await caixaEditor.pedirAoFundo('espacamentoLinhas', { linhas }) : agora
        if (!posto || !posto.ok) { log.erro('não consegui adicionar as linhas em branco:', posto && posto.erro); return { ok: false, erro: (posto && posto.erro) || '' } }
        const depois = await caixaEditor.pedirAoFundo('espacamentoMedir')
        if (depois && depois.ok && depois.jaTem) {
          const novo = regras.planejarEspacamento(depois.documento)
          if (!novo.lacunas.length) await caixaEditor.pedirAoFundo('espacamentoDesfazer')
          else if (!regras.mesmoEspacamento(depois.atual, novo)) await caixaEditor.pedirAoFundo('espacamentoPor', { bloco: novo.bloco, substituir: true })
        }
        log('linhas em branco adicionadas perto de quem assina')
        return { ok: true }
      })
    })
  }

  // v0.26.11 (D22): com o editor aberto o documento nunca está assinado (o SEI tira a assinatura ao abrir).
  // v0.33.0: o documento que já tem o espaço é conferido de novo; se o espaço novo for diferente (lacunas que
  // faltavam, como depois do cabeçalho e antes do destinatário), o bloco antigo é trocado pelo novo.
  // v0.54.6: roda ao abrir e de novo quando o estilo de um parágrafo muda (o espaço depende da classe dos parágrafos;
  // sem isso o bloco salvo ficava velho e ligava o Salvar ao abrir de novo).
  let desfeito = false
  let rodando = Promise.resolve()
  // v0.56.4 (spec desfazer-refazer-correcao-automatica): a conferência depois de mudar um estilo, "Desfazer" e "Refazer"
  // esperam a vez uns dos outros; antes uma conferência em andamento podia pôr o espaço de volta depois do "Desfazer".
  const naFila = tarefa => (rodando = rodando.catch(() => {}).then(tarefa))

  // Mede o documento e põe o espaço que falta. Devolve { ok: false, erro }, { ok: true, nada: true } (não havia o que
  // fazer) ou { ok: true, plano, jaTem } (posto: "jaTem" é o espaço antigo que foi trocado).
  async function porEspaco (primeira) {
    const medido = await caixaEditor.pedirAoFundo('espacamentoMedir')
    if (!medido || !medido.ok || !medido.documento) { log.erro('não consegui medir o documento:', medido && medido.erro); return { ok: false, erro: (medido && medido.erro) || '' } }
    if (primeira) oferecerLinhas(regras.linhasQueFaltam(medido.documento))
    const plano = regras.planejarEspacamento(medido.documento)
    if (medido.jaTem ? regras.mesmoEspacamento(medido.atual, plano) : !plano.lacunas.length) return { ok: true, nada: true }
    if (medido.jaTem && !plano.lacunas.length) return { ok: true, nada: true }
    automatico = caixaEditor.pedirAoFundo('espacamentoPor', { bloco: plano.bloco, substituir: medido.jaTem })
    const posto = await automatico
    if (!posto || !posto.ok) { log.erro('não consegui pôr o espaçamento automático:', posto && posto.erro); return { ok: false, erro: (posto && posto.erro) || '' } }
    if (posto.jaTinha) return { ok: true, nada: true }
    log('espaçamento automático posto antes de', plano.lacunas.length, 'seção(ões)')
    return { ok: true, plano, jaTem: medido.jaTem }
  }

  // v0.56.4: a frase fica à vista ("✓ Espaço entre seções ajustado."); a explicação e a lista ficam atrás do (?).
  function mostrarAviso ({ plano, jaTem }) {
    const frase = jaTem
      ? 'A extensão atualizou o espaçamento entre as seções do documento. Agora há uma linha de espaço antes de:'
      : 'As seções do documento estavam grudadas. A extensão colocou uma linha de espaço antes de:'
    const caixa = caixaEditor.criarCaixa('espacamento', frase, 'Desfazer')
    const lista = caixaEditor.criar('ul')
    const listar = lacunas => lista.replaceChildren(...lacunas.map(lacuna => caixaEditor.criar('li', { textContent: `"${curto(lacuna.depois)}"` })))
    listar(plano.lacunas)
    const dica = caixaEditor.criar('p', { textContent: 'Confira e clique em Salvar no editor. Sem Salvar, nada muda no documento.' })
    caixa.botao.before(lista, dica)
    caixaEditor.avisoDeDesfazer(caixa, {
      feito: '✓ Espaço entre seções ajustado.',
      desfeito: 'Espaço entre seções desfeito.',
      desfazer: () => naFila(async () => {
        desfeito = true
        const resultado = await caixaEditor.pedirAoFundo('espacamentoDesfazer')
        if (resultado && resultado.ok) return { ok: true }
        desfeito = false
        return { ok: false, erro: (resultado && resultado.erro) || '' }
      }),
      // D5: corrige o texto como está agora (o que a pessoa escreveu depois fica).
      refazer: () => naFila(async () => {
        const refeito = await porEspaco(false)
        if (!refeito.ok) return refeito
        desfeito = false
        if (refeito.nada) return { ok: true, nada: true }
        listar(refeito.plano.lacunas)
        return { ok: true }
      })
    })
  }

  async function aplicar (primeira) {
    const feito = await porEspaco(primeira)
    if (feito.ok && !feito.nada) mostrarAviso(feito)
  }
  rodando = aplicar(true)
  let espera = null
  document.addEventListener('extensao-ifto:estilos-mudaram', () => {
    clearTimeout(espera)
    espera = setTimeout(() => naFila(() => (desfeito ? null : aplicar(false))), 200)
  })
})()
