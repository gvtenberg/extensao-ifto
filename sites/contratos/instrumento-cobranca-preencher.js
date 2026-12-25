// v0.41.0 (spec instrumento-cobranca-preencher, etapas 4b e 4c, F1): na tela "Cadastrar instrumento de cobrança",
// quando ela abre pelo botão "Instrumento de Cobrança" do SEI (nota escolhida e conferida há menos de 2 horas), a
// extensão preenche sozinha as 6 abas e mostra um quadro com o que preencheu e o que falta. NUNCA salva.
// O preenchimento em si (jQuery, select2, flatpickr do site) roda no fundo, na página (fundo/preencher-ic.js).
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Instrumento de Cobrança') // v0.49.0 (spec mensagens-console)
  if (window.top !== window) return
  const { instrumentoCobranca: regras, configuracoes, impressao } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const id = regras.idDaTelaDeCadastro(location.href)
  if (!id || document.querySelector('[data-extensao-ifto="preencher-ic"]')) return
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.instrumentoCobranca) { log('cadastro do contrato', id + ': não preencho, porque o Instrumento de Cobrança está desligado nas configurações.'); return }
  if (await impressao.acessoRevogado(navegador, 'contratos')) { log('acesso ao Contratos.gov.br revogado nas configurações; não preencho'); return }
  // v0.41.0: lista de pacotes (uma nota por aba); esta aba leva o do seu contrato e deixa os outros.
  const { icPreencher: guardados } = await navegador.storage.local.get('icPreencher')
  const { pacote } = regras.tirarPacote(guardados, id)
  // Aberta pela extensão há menos de 3 minutos, mas sem os dados da nota: diz o motivo (antes ficava em branco).
  const { icAbrindo } = await navegador.storage.local.get('icAbrindo')
  const abertaAgora = icAbrindo && String(icAbrindo.id) === String(id) && Date.now() - (icAbrindo.quando || 0) < 3 * 60 * 1000
  // v0.53.0 (spec documentos-vazios-ic, R6): esta tela veio de um "Salvar" que o site recusou (a mesma tela com os erros):
  // a nota está anotada em icSubmetido; mostra o motivo e para por aqui (a próxima nota só abre depois de salvar esta).
  const { icSubmetido } = await navegador.storage.local.get('icSubmetido')
  const recusado = icSubmetido && String(icSubmetido.id) === String(id) && Date.now() - (icSubmetido.quando || 0) < 5 * 60 * 1000 && !pacote
  // v0.54.6 (spec bugs-compras-ic-descentralizar, etapa 2): esta saída era muda; agora diz por que não preenche.
  if (!pacote && !abertaAgora && !recusado) {
    const idadeS = icAbrindo && icAbrindo.quando ? Math.round((Date.now() - icAbrindo.quando) / 1000) : null
    log('cadastro do contrato', id + ': não preencho, esta tela não veio de uma nota da extensão. Dados da nota guardados para este contrato:', pacote ? 'sim' : 'não',
      '· outros contratos com dados guardados:', (guardados || []).map(item => item.contratoId).join(', ') || 'nenhum',
      '· abertura anotada pela extensão:', icAbrindo ? `contrato ${icAbrindo.id}, há ${idadeS} s` : 'nenhuma', '· recusa do site anotada:', icSubmetido ? `contrato ${icSubmetido.id}` : 'nenhuma')
    return
  }
  log('cadastro do contrato', id + ': dados da nota guardados:', pacote ? 'sim (nota ' + ((pacote.nota || {}).numero || '?') + ')' : 'não', '· aberta pela extensão há menos de 3 minutos:', abertaAgora ? 'sim' : 'não', '· recusado pelo site:', recusado ? 'sim' : 'não')
  if (icSubmetido) await navegador.storage.local.remove('icSubmetido')
  if (abertaAgora) await navegador.storage.local.remove('icAbrindo')

  const { criarElemento: criar } = globalThis.ExtensaoIFTO.ajudas
  // v0.53.0 (R6): o título diz de qual nota é a tela ("Instrumento de Cobrança – Nota 798").
  const numeroDaTela = pacote ? pacote.nota.numero : recusado ? icSubmetido.numero : ''
  const tituloDaJanela = titulo => numeroDaTela ? `${titulo} – Nota ${numeroDaTela}` : titulo
  // v0.43.0 (spec quadro-unico-e-cores, etapa 5): quadro de comum/quadro.js (IFTO, –, ×, Esc, foco, cores); o título
  // do quadro muda a cada fase. v0.43.0 (D8): fechar (×, Esc ou "Fechar") faz o que a fase pede (aoFechar).
  let aoFecharAtual = null
  const janela = globalThis.ExtensaoIFTO.quadro.criarQuadro({
    titulo: tituloDaJanela('Instrumento de Cobrança'),
    recolher: true,
    pai: null,
    aoCancelar: () => { if (aoFecharAtual) aoFecharAtual() },
    estilo: `
      /* v0.43.2 (usuário, 05/12/2026): no cadastro do IC a janela fica no canto esquerdo de baixo desde o início. */
      .janela { left: 16px; bottom: 16px; width: min(420px, calc(100vw - 32px)); max-height: 80vh; }
      p { margin: 0 0 8px; }
      ul { margin: 0 0 8px; padding-left: 18px; }
      .falta { color: var(--erro); } .confira { color: var(--pendente); } .feito { color: var(--ok); }
      .corpo button { min-height: 32px; padding: 0 12px; border-radius: 6px; border: 1px solid var(--marca); background: var(--ok-fundo); color: var(--marca); font: inherit; cursor: pointer; }
      .corpo button.principal { background: var(--marca); color: var(--cartao); }
      /* v0.57.0: lista "Empenhos do campus"; o saldo 0,00 em cinza, o empenho que se pode escolher é um botão. */
      .lista-empenhos { list-style: none; padding-left: 0; }
      .lista-empenhos li { margin: 0 0 4px; }
      .corpo button.empenho { width: 100%; text-align: left; }
      .zero { color: var(--texto-2); }
      .corpo button.empenho.zero { background: var(--cartao); border-color: var(--borda-forte); }
    `
  })
  janela.hospedeiro.dataset.extensaoIfto = 'preencher-ic'
  document.body.append(janela.hospedeiro)
  janela.focar()
  const fecharJanela = () => janela.cancelar()
  // v0.60.4: passo do preenchimento (ic-pagina.js avisa por um evento) e aviso quando um passo passa de 60 s.
  let relogioDoPasso
  const mostrar = (titulo, filhos, aoFechar) => {
    clearTimeout(relogioDoPasso) // tela nova: o aviso de demora do passo anterior não vale mais
    aoFecharAtual = aoFechar || null
    janela.titulo.textContent = tituloDaJanela(titulo)
    janela.corpo.replaceChildren(...filhos)
    janela.barra.replaceChildren(criar('button', { type: 'button', className: 'acao', textContent: 'Fechar', onclick: () => fecharJanela() }))
  }

  // v0.41.2 (usuário, 03/12/2026, F18 e F21): ao clicar em criar, se a unidade não for a 158336 ou algum valor (item,
  // Referência, Empenho) não der o da nota, pede confirmação antes de o site salvar. Escutar na captura, antes do site.
  // v0.59.1: ligada antes de preencher (preenchimento parado ou com erro também confere) e na tela que voltou recusada.
  const valoresDe = grupo => [...document.querySelectorAll(`[name^="${grupo}["]`)].filter(el => /\]\[(valortotal_faturado|valorref)\]$/.test(el.name) && !el.name.includes('[-1]')).map(el => el.value)
  const vigiarSalvar = (valorNota, numero) => document.addEventListener('submit', evento => {
    const unidade = document.querySelector('[name="unidade_id"]')
    const problemas = regras.problemasAoSalvar({
      unidade: unidade ? ((unidade.options[unidade.selectedIndex] || {}).textContent || '') : '',
      valorNota,
      grupos: [{ rotulo: 'Valor total do item', valores: valoresDe('contratofaturasitem') }, { rotulo: 'Valor da Referência', valores: valoresDe('contratofaturasmesano') }, { rotulo: 'Valor do Empenho', valores: valoresDe('contratofaturasempenhos') }]
    })
    // v0.53.0 (R6): anota a nota que está sendo salva; se o site recusar e voltar a esta tela, ela explica (ver o começo do arquivo).
    // v0.60.4: salvou = os dados da nota deste cadastro não preenchem outro (mesmo com o preenchimento parado). Quem
    // apaga é o fundo, que continua ligado enquanto a página muda.
    const anotar = () => {
      navegador.storage.local.set({ icSubmetido: { id, numero, valor: valorNota, quando: Date.now() } })
      if (pacote) globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'icPacoteUsado', contratoId: pacote.contratoId, quando: pacote.quando })
    }
    if (!problemas.length) { anotar(); return }
    log.erro('confirmação ao criar o Instrumento de Cobrança:', problemas)
    if (!window.confirm('Confira antes de criar:\n\n- ' + problemas.join('\n- ') + '\n\nCriar o Instrumento de Cobrança mesmo assim?')) { evento.preventDefault(); evento.stopImmediatePropagation() } else anotar()
  }, true)

  if (recusado) {
    vigiarSalvar(icSubmetido.valor || '', icSubmetido.numero)
    const erros = regras.errosDoFormulario(document.documentElement.outerHTML)
    log.erro('o site não salvou a nota', icSubmetido.numero, '-', erros.length ? erros.join(' | ') : 'sem mensagem de erro na tela')
    mostrar('Não salvei', [criar('p', { className: 'falta', textContent: `Não salvei a nota ${icSubmetido.numero}${erros.length ? ': ' + erros.join('; ') : ': o site não aceitou o cadastro'}.` }), criar('p', { textContent: 'Corrija no site e salve de novo. O cadastro da próxima nota só abre depois que esta for salva.' })])
    return
  }
  if (!pacote) {
    log.erro('Cadastro do Instrumento de Cobrança sem os dados da nota:', icAbrindo)
    mostrar('Não preenchi o cadastro', [criar('p', { className: 'falta', textContent: `Os dados da nota não chegaram a esta tela${icAbrindo.motivo ? ': ' + icAbrindo.motivo : ''}. Nada foi preenchido nem salvo.` }), criar('p', { textContent: 'Volte ao SEI e clique de novo no botão "Instrumento de Cobrança". Se repetir, copie esta mensagem para o suporte da extensão.' })])
    return
  }
  // Cabeçalho do contrato (o mesmo em todas as abas): o primeiro de cada campo.
  const cabecalho = regras.cabecalhoDaPagina(document)
  const salvo = (opcoes.contratosIc || []).find(item => String(item.id) === String(id) && regras.mesmoProcesso(item.processo, pacote.processo)) || {}
  // D13: UASG aberta no site diferente da do contrato salvo: avisa e não preenche nada.
  if (salvo.uasg && cabecalho.uasg && salvo.uasg !== cabecalho.uasg) {
    mostrar('Não preenchi o cadastro', [criar('p', { textContent: `Este contrato é da UASG ${salvo.uasg}, mas o site está na UASG ${cabecalho.uasg}. Troque a unidade no site e clique de novo no botão "Instrumento de Cobrança" do SEI.` })])
    return
  }

  // v0.43.0 (revisão): fechar (×, Esc, Fechar) para o preenchimento e apaga os recados guardados.
  const pararPreenchimento = () => {
    document.dispatchEvent(new CustomEvent('extensao-ifto-ic-parar'))
    globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'icCancelar' })
    log('janela fechada pela pessoa; preenchimento parado e recados apagados.')
  }
  const textoDoPasso = criar('p', {})
  const avisoDeDemora = criar('p', { className: 'confira' })
  mostrar('Preenchendo o cadastro…', [criar('p', { textContent: 'Aguarde: a extensão está preenchendo as abas. Ela não salva nada.' }), textoDoPasso, avisoDeDemora], pararPreenchimento)
  const passo = nome => {
    clearTimeout(relogioDoPasso)
    textoDoPasso.textContent = `Passo: ${nome}.`
    avisoDeDemora.textContent = ''
    log('passo do preenchimento:', nome)
    relogioDoPasso = setTimeout(() => {
      avisoDeDemora.textContent = 'Este passo está demorando. Se quiser, termine à mão e salve sem fechar esta janela: a extensão busca o PDF depois.'
      log.erro('passo demorando há mais de 60 s:', nome)
    }, 60000)
  }
  document.addEventListener('extensao-ifto-ic-passo', evento => passo(String(evento.detail)))
  // v0.60.4 (bug: preenchimento travado, a pessoa salvou e o PDF não foi ao SEI): a espera do PDF e a conferência do
  // salvar valem desde já, sem depender de o preenchimento terminar.
  const dadosDoPlano = regras.planoDoCadastro(pacote, salvo)
  vigiarSalvar(dadosDoPlano.valor, pacote.nota.numero)
  globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'icEsperar', espera: { contratoId: id, numero: pacote.nota.numero, valor: pacote.nota.valor || null, processo: pacote.processo } })
  passo('esperando a tela do site carregar')
  const { esperar } = globalThis.ExtensaoIFTO.ajudas // v0.43.3 (spec juntar-ajudas)
  // O site carrega a tela por uns 2 segundos depois de abrir e costuma ser lento (usuário, 02/12/2026): espera a página
  // terminar, as listas do site ficarem prontas (select2) e mais 3 segundos; até 90 segundos no total.
  const pronta = () => document.readyState === 'complete' && document.querySelector('[name="emissao"]') &&
    document.querySelector('select[name="unidade_id"].select2-hidden-accessible, select[name="unidade_id"][data-initialized]') &&
    document.querySelector('select[name="contratohistorico_id"].select2-hidden-accessible, select[name="contratohistorico_id"][data-initialized]')
  let tentativa = 0
  for (; tentativa < 360 && !pronta(); tentativa++) await esperar(250)
  if (!pronta()) {
    mostrar('Não preenchi o cadastro', [criar('p', { className: 'falta', textContent: 'A tela do Contratos.gov.br não terminou de carregar em 90 segundos: o site pode estar lento ou fora do ar. Recarregue a página (F5) para a extensão tentar de novo.' })])
    return
  }
  await esperar(3000)

  // v0.43.0 (spec unidade-descentralizada-ic, D1): antes de preencher qualquer campo, a UASG 158336 tem de estar na
  // lista "Unidade". Sem ela, nada é preenchido: aviso vermelho com o botão que a cadastra no contrato (D2–D5); depois
  // de conferido, a página recarrega e a extensão confere de novo e preenche com o mesmo pacote (D6).
  const seletorUnidade = document.querySelector('select[name="unidade_id"]')
  const textosUnidade = seletorUnidade ? [...seletorUnidade.options].map(opcao => opcao.textContent.trim()) : []
  log(`unidade descentralizada: contrato ${id}: lista Unidade da tela com ${textosUnidade.length} opções; UASG ${regras.UG_CAMPUS} ${regras.unidadeNosTextos(textosUnidade) ? 'está nela' : 'NÃO está nela: nada será preenchido'}`)
  if (!regras.unidadeNosTextos(textosUnidade)) {
    // D8: fechar para o fluxo e apaga o que o SEI guardou (inclusive o pacote desta nota).
    const parar = () => {
      globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'icCancelar' })
      log('unidade descentralizada: janela fechada pela pessoa; fluxo parado e recados apagados.')
    }
    mostrar('Não preenchi o cadastro', globalThis.ExtensaoIFTO.unidadeDescentralizada.avisoComBotao({
      criar,
      contratoId: id,
      classeAviso: 'falta',
      aoAdicionar: () => { log('unidade descentralizada: conferida; recarregando a tela para preencher.'); location.reload() }
    }), parar)
    return
  }

  const plano = dadosDoPlano
  // v0.59.1 (spec empenho-mais-antigo-com-saldo, D3 e D4): tipo Empenho e exceções pelo número do contrato do alto da tela.
  plano.tipoEmpenho = plano.tipoEmpenho || regras.contratoTipoEmpenho({ numero: cabecalho.contrato })
  plano.excecao = !plano.tipoEmpenho && regras.excecaoDoContrato(cabecalho.contrato, opcoes.contratosSemMaisAntigo)
  if (plano.excecao) log('empenho: contrato', cabecalho.contrato || '(número não lido)', 'sem a regra do empenho mais antigo')
  // v0.47.0 (spec ic-produtos-da-nota, D2): contrato do tipo Empenho (número do instrumento = empenho): uma linha, como antes.
  if (plano.produtos && regras.contratoTipoEmpenho({ numero: cabecalho.contrato })) {
    log('contrato do tipo Empenho', cabecalho.contrato, ': item com uma linha só (os produtos da nota não dividem o item)')
    plano.produtos = null
  }
  passo('preenchendo as abas')
  let resposta
  // v0.46.1 (usuário, 03/12/2026): o preenchimento passa de 1 minuto (empenho, subelemento) e o Firefox desligava o
  // fundo da extensão no meio; um recado a cada 20 s o mantém ligado até a resposta chegar.
  // v0.60.16: recadoFundo.pedir faz isso em toda espera.
  const inicio = Date.now()
  try {
    resposta = await globalThis.ExtensaoIFTO.recadoFundo.pedir({ tipo: 'icPreencher', plano, arquivo: pacote.arquivo }) // v0.44.0: comum/recado-fundo.js (sem limite, D4)
  } catch (erro) {
    resposta = { ok: false, erro: erro.message }
  } finally {
    log(`preenchimento do Instrumento de Cobrança levou ${Math.round((Date.now() - inicio) / 1000)} s`)
  }
  // v0.54.6 (revisão): relê a lista (outra nota pode ter sido guardada durante o preenchimento) e tira só este pacote.
  // v0.64.0 (D11): o saldo que o preenchimento leu fica guardado para as próximas conferências.
  if (resposta && resposta.saldosUsados) {
    const { saldosDosEmpenhos } = await navegador.storage.local.get('saldosDosEmpenhos')
    await navegador.storage.local.set({ saldosDosEmpenhos: globalThis.ExtensaoIFTO.saldoEmpenho.saldosParaGuardar(saldosDosEmpenhos, resposta.saldosUsados) })
  }
  if (resposta && resposta.ok) await navegador.storage.local.set({ icPreencher: regras.semPacote((await navegador.storage.local.get('icPreencher')).icPreencher, pacote) })
  if (!resposta || !resposta.ok) {
    mostrar('Não consegui preencher', [criar('p', { className: 'falta', textContent: 'Algo deu errado ao preencher o cadastro: ' + ((resposta && resposta.erro) || 'sem resposta') + '. Preencha à mão; nada foi salvo.' }), criar('p', { textContent: 'O processo, a nota e o valor estão no SEI.' })])
    log.erro('Preenchimento do Instrumento de Cobrança:', resposta)
    return
  }

  let itens = [...resposta.itens]
  for (const aviso of pacote.avisos || []) itens.push({ campo: 'Leitura da nota no SEI', nome: '', ok: true, nivel: 'amarelo', motivo: 'não consegui ' + aviso })
  for (const aviso of pacote.avisosVermelhos || []) itens.push({ campo: 'Nota fiscal', nome: '', ok: true, nivel: 'vermelho', motivo: aviso }) // v0.49.0 (ateste-valores, V5)
  for (const aviso of pacote.avisosAmarelos || []) itens.push({ campo: 'Nota fiscal', nome: '', ok: true, nivel: 'amarelo', motivo: aviso }) // v0.60.10
  if (pacote.optanteSemFonte) itens.push({ campo: 'Optante pelo Simples', nome: 'optante_simples', ok: true, nivel: 'amarelo', motivo: 'não encontrei na Consulta nem na nota: pus "Não"' })
  // Campos que faltam: borda vermelha no próprio campo até a pessoa mexer nele.
  const alvoDoCampo = nome => { const el = document.querySelector(`[name="${nome}"]`); return { el, alvo: el && (el.closest('[bp-field-wrapper]') || el) } }
  const marcarFaltas = lista => {
    for (const item of lista.filter(outro => !outro.ok)) {
      const { el, alvo } = alvoDoCampo(item.nome)
      if (!alvo) continue
      alvo.style.outline = '2px solid #9B1C1C' // v0.43.0: vermelho da lista única
      ;(el || alvo).addEventListener('change', () => { alvo.style.outline = '' }, { once: true })
    }
  }
  marcarFaltas(itens)
  const lista = (nivel, classe, titulo) => {
    const dos = itens.filter(item => (item.ok ? item.nivel : 'vermelho') === nivel)
    return dos.length ? [criar('p', { className: classe, textContent: titulo }), criar('ul', {}, dos.map(item => criar('li', { className: classe, textContent: item.campo + (item.motivo && nivel !== 'verde' ? ': ' + item.motivo : '') })))] : []
  }
  // v0.57.0 (spec consulta-direta-saldo-empenho): lista dos empenhos do campus com o saldo; a troca por clique devolve as
  // linhas novas do empenho, que entram no lugar das antigas (e saem as bordas vermelhas dos campos agora preenchidos).
  const empenhos = globalThis.ExtensaoIFTO.icEmpenhosJanela.criarBloco({
    criarEl: criar,
    pedir: globalThis.ExtensaoIFTO.recadoFundo.pedir,
    regras,
    valorDaNota: plano.valor,
    saldosUsados: resposta.saldosUsados || {},
    aoRemover: indices => { itens = itens.filter(item => !indices.some(indice => String(item.nome).startsWith(`contratofaturasempenhos[${indice}]`))); mostrarResultado() },
    aoTrocar: novas => {
      const nomes = new Set(novas.map(item => item.nome))
      itens = [...itens.filter(item => !nomes.has(item.nome)), ...novas]
      for (const item of novas.filter(outro => outro.ok)) { const { alvo } = alvoDoCampo(item.nome); if (alvo) alvo.style.outline = '' }
      marcarFaltas(novas)
      mostrarResultado()
    }
  })
  function mostrarResultado () {
    mostrar('Cadastro preenchido (não salvo)', [
      criar('p', { textContent: 'Confira todas as abas e clique no botão de criar do site. A extensão não salva nada.' }),
      ...lista('vermelho', 'falta', 'Falta (campos com borda vermelha):'),
      ...lista('amarelo', 'confira', 'Confira:'),
      ...lista('verde', 'feito', 'Preenchido:'),
      empenhos.elemento
    ], empenhos.parar)
  }
  mostrarResultado()
  empenhos.iniciar()

  // D37 e F7: a escolha que a pessoa fizer no item fica guardada com o contrato, para a próxima nota.
  // v0.41.2 (usuário, 03/12/2026): o empenho não: um contrato pode ter vários, cada um de uma coordenação, e só a pessoa sabe qual é o da nota.
  const guardarEscolha = async (chave, valor) => {
    const atuais = await configuracoes.lerConfiguracoes()
    const antigo = (atuais.contratosIc || []).find(item => String(item.id) === String(id) && regras.mesmoProcesso(item.processo, pacote.processo))
    if (!antigo || !valor) return
    atuais.contratosIc = regras.guardarContrato(atuais.contratosIc, { ...antigo, [chave]: valor })
    await configuracoes.gravarConfiguracoes(atuais)
  }
  // O select2 do site avisa a mudança só pelo jQuery (a extensão não ouve): olha a lista a cada segundo.
  const vigiar = (nome, chave, tratar) => {
    const lido = () => { const el = document.querySelector(`[name="${nome}"]`); return el ? tratar(((el.options[el.selectedIndex] || {}).textContent || '').trim()) : '' }
    let ultimo = lido()
    const relogio = setInterval(() => {
      const atual = lido()
      if (atual !== ultimo) { ultimo = atual; guardarEscolha(chave, atual) }
    }, 1000)
    setTimeout(() => clearInterval(relogio), 30 * 60 * 1000)
  }
  vigiar('contratoitem_id', 'itemIc', texto => texto)
})()
