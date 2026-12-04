// v0.41.0 (spec instrumento-cobranca-preencher, etapas 4b e 4c, F1): na tela "Cadastrar instrumento de cobrança",
// quando ela abre pelo botão "Instrumento de Cobrança" do SEI (nota escolhida e conferida há menos de 2 horas), a
// extensão preenche sozinha as 6 abas e mostra um quadro com o que preencheu e o que falta. NUNCA salva.
// O preenchimento em si (jQuery, select2, flatpickr do site) roda no fundo, na página (fundo/preencher-ic.js).
(async function () {
  if (window.top !== window) return
  const { instrumentoCobranca: regras, configuracoes } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const id = regras.idDaTelaDeCadastro(location.href)
  if (!id || document.querySelector('[data-extensao-ifto="preencher-ic"]')) return
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.instrumentoCobranca) return
  // v0.41.0: lista de pacotes (uma nota por aba); esta aba leva o do seu contrato e deixa os outros.
  const { icPreencher: guardados } = await navegador.storage.local.get('icPreencher')
  const { pacote, resto } = regras.tirarPacote(guardados, id)
  // Aberta pela extensão há menos de 3 minutos, mas sem os dados da nota: diz o motivo (antes ficava em branco).
  const { icAbrindo } = await navegador.storage.local.get('icAbrindo')
  const abertaAgora = icAbrindo && String(icAbrindo.id) === String(id) && Date.now() - (icAbrindo.quando || 0) < 3 * 60 * 1000
  if (!pacote && !abertaAgora) return
  if (abertaAgora) await navegador.storage.local.remove('icAbrindo')

  const criar = (tag, propriedades = {}, filhos = []) => { const el = Object.assign(document.createElement(tag), propriedades); el.append(...filhos); return el }
  const hospedeiro = document.createElement('div')
  hospedeiro.dataset.extensaoIfto = 'preencher-ic'
  const raiz = hospedeiro.attachShadow({ mode: 'open' })
  const estilo = criar('style', { textContent: `
    :host { all: initial; }
    .quadro { position: fixed; z-index: 2147483000; left: 16px; bottom: 16px; width: min(420px, calc(100vw - 32px)); max-height: 80vh; overflow: auto;
      background: #fff; color: #1B2420; border: 1px solid #C9D1CC; border-radius: 10px; box-shadow: 0 4px 14px rgba(0,0,0,.18);
      font: 14px/1.45 system-ui, sans-serif; padding: 14px 16px; }
    .topo { cursor: move; user-select: none; display: flex; align-items: center; gap: 8px; }
    .topo h2 { flex: 1; }
    .topo .recolher { border: 0; background: none; font-size: 20px; line-height: 1; padding: 0 4px; color: #5B6660; }
    .quadro.recolhida > :not(.topo) { display: none; }
    .marca { display: inline-block; background: #1E5E33; color: #fff; font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
    h2 { font-size: 15px; margin: 6px 0; }
    p { margin: 0 0 8px; }
    ul { margin: 0 0 8px; padding-left: 18px; }
    .falta { color: #A61B1B; } .confira { color: #8A5A00; } .feito { color: #1E5E33; }
    .botoes { display: flex; justify-content: flex-end; margin-top: 8px; }
    button { padding: 6px 14px; border-radius: 6px; border: 1px solid #9AA6A0; background: #fff; font: inherit; cursor: pointer; }
    button.principal { background: #1E5E33; border-color: #1E5E33; color: #fff; }
    button:disabled { opacity: .6; cursor: default; }
    a { color: #1E5E33; }
  ` })
  const quadro = criar('div', { className: 'quadro' })
  raiz.append(estilo, quadro)
  document.body.append(hospedeiro)
  // v0.41.0 (regra do usuário): a janela se arrasta pelo topo, para não tampar o site.
  globalThis.ExtensaoIFTO.janelaMovel.tornarMovel(quadro, alvo => Boolean(alvo.closest('.topo')))
  // v0.43.0 (D8): aoFechar = o que parar quando a janela fecha (Fechar ou Esc).
  let fecharJanela = () => hospedeiro.remove()
  // v0.43.0 (revisão): o Esc que o site já usou (lista aberta, janela do site) não fecha a janela da extensão.
  document.addEventListener('keydown', evento => { if (evento.key === 'Escape' && !evento.defaultPrevented && hospedeiro.isConnected) fecharJanela() })
  const mostrar = (titulo, filhos, aoFechar) => {
    fecharJanela = () => { hospedeiro.remove(); if (aoFechar) aoFechar() }
    quadro.replaceChildren(criar('div', { className: 'topo', title: 'Arraste para mover' }, [criar('span', { className: 'marca', textContent: 'Extensão IFTO' }), criar('h2', { textContent: titulo }), globalThis.ExtensaoIFTO.janelaMovel.botaoRecolher(quadro)]), ...filhos, criar('div', { className: 'botoes' }, [criar('button', { type: 'button', textContent: 'Fechar', onclick: () => fecharJanela() })]))
  }

  if (!pacote) {
    console.warn('[extensão IFTO] Cadastro do Instrumento de Cobrança sem os dados da nota:', icAbrindo)
    mostrar('Não preenchi o cadastro', [criar('p', { className: 'falta', textContent: `Os dados da nota não chegaram a esta tela${icAbrindo.motivo ? ': ' + icAbrindo.motivo : ''}. Nada foi preenchido nem salvo.` }), criar('p', { textContent: 'Volte ao SEI e clique de novo no botão "Instrumento de Cobrança". Se repetir, copie esta mensagem para o suporte da extensão.' })])
    return
  }
  // Cabeçalho do contrato (o mesmo em todas as abas): o primeiro de cada campo.
  const campo = nome => ((document.querySelector(`[bp-field-name="${nome}"] span`) || {}).textContent || '').trim()
  const cabecalho = regras.lerCabecalho({ unidade: campo('unidade2'), contrato: campo('contrato2'), fornecedor: campo('fornecedor2') })
  const salvo = (opcoes.contratosIc || []).find(item => String(item.id) === String(id) && regras.mesmoProcesso(item.processo, pacote.processo)) || {}
  // D13: UASG aberta no site diferente da do contrato salvo: avisa e não preenche nada.
  if (salvo.uasg && cabecalho.uasg && salvo.uasg !== cabecalho.uasg) {
    mostrar('Não preenchi o cadastro', [criar('p', { textContent: `Este contrato é da UASG ${salvo.uasg}, mas o site está na UASG ${cabecalho.uasg}. Troque a unidade no site e clique de novo no botão "Instrumento de Cobrança" do SEI.` })])
    return
  }

  // v0.43.0 (revisão): fechar (×, Esc, Fechar) para o preenchimento e apaga os recados guardados.
  const pararPreenchimento = () => {
    document.dispatchEvent(new CustomEvent('extensao-ifto-ic-parar'))
    navegador.runtime.sendMessage({ tipo: 'icCancelar' }).catch(() => null)
    console.log('Extensão IFTO: Instrumento de Cobrança: janela fechada pela pessoa; preenchimento parado e recados apagados.')
  }
  mostrar('Preenchendo o cadastro…', [criar('p', { textContent: 'Aguarde: a extensão está preenchendo as abas. Ela não salva nada.' })], pararPreenchimento)
  const esperar = ms => new Promise(resolver => setTimeout(resolver, ms))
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
  console.log(`Extensão IFTO: unidade descentralizada: contrato ${id}: lista Unidade da tela com ${textosUnidade.length} opções; UASG ${regras.UG_CAMPUS} ${regras.unidadeNosTextos(textosUnidade) ? 'está nela' : 'NÃO está nela: nada será preenchido'}`)
  if (!regras.unidadeNosTextos(textosUnidade)) {
    // D8: fechar para o fluxo e apaga o que o SEI guardou (inclusive o pacote desta nota).
    const parar = () => {
      navegador.runtime.sendMessage({ tipo: 'icCancelar' }).catch(() => null)
      console.log('Extensão IFTO: unidade descentralizada: janela fechada pela pessoa; fluxo parado e recados apagados.')
    }
    mostrar('Não preenchi o cadastro', globalThis.ExtensaoIFTO.unidadeDescentralizada.avisoComBotao({
      criar,
      contratoId: id,
      classeAviso: 'falta',
      aoAdicionar: () => { console.log('Extensão IFTO: unidade descentralizada: conferida; recarregando a tela para preencher.'); location.reload() }
    }), parar)
    return
  }

  const plano = regras.planoDoCadastro(pacote, salvo)
  // v0.47.0 (spec ic-produtos-da-nota, D2): contrato do tipo Empenho (número do instrumento = empenho): uma linha, como antes.
  if (plano.produtos && regras.contratoTipoEmpenho({ numero: cabecalho.contrato })) {
    console.log('Extensão IFTO: contrato do tipo Empenho', cabecalho.contrato, ': item com uma linha só (os produtos da nota não dividem o item)')
    plano.produtos = null
  }
  let resposta
  // v0.46.1 (usuário, 03/12/2026): o preenchimento passa de 1 minuto (empenho, subelemento) e o Firefox desligava o
  // fundo da extensão no meio; um recado a cada 20 s o mantém ligado até a resposta chegar.
  const acordar = setInterval(() => navegador.runtime.sendMessage({ tipo: 'manterAcordado' }).catch(erro => console.warn('Extensão IFTO: o fundo da extensão não respondeu ao recado de manter ligado:', erro.message)), 20000)
  const inicio = Date.now()
  try {
    // v0.41.1: espera = a nota deste cadastro; depois de "Salvar", a lista do contrato leva o PDF ao SEI.
    const espera = { contratoId: id, numero: pacote.nota.numero, valor: pacote.nota.valor || null, processo: pacote.processo }
    resposta = await navegador.runtime.sendMessage({ tipo: 'icPreencher', plano, arquivo: pacote.arquivo, espera })
  } catch (erro) {
    resposta = { ok: false, erro: erro.message }
  } finally {
    clearInterval(acordar)
    console.log(`Extensão IFTO: preenchimento do Instrumento de Cobrança levou ${Math.round((Date.now() - inicio) / 1000)} s`)
  }
  if (resposta && resposta.ok) await navegador.storage.local.set({ icPreencher: resto })
  if (!resposta || !resposta.ok) {
    mostrar('Não consegui preencher', [criar('p', { className: 'falta', textContent: 'Algo deu errado ao preencher o cadastro: ' + ((resposta && resposta.erro) || 'sem resposta') + '. Preencha à mão; nada foi salvo.' }), criar('p', { textContent: 'O processo, a nota e o valor estão no SEI.' })])
    console.warn('[extensão IFTO] Preenchimento do Instrumento de Cobrança:', resposta)
    return
  }

  const itens = [...resposta.itens]
  for (const aviso of pacote.avisos || []) itens.push({ campo: 'Leitura da nota no SEI', nome: '', ok: true, nivel: 'amarelo', motivo: 'não consegui ' + aviso })
  if (pacote.optanteSemFonte) itens.push({ campo: 'Optante pelo Simples', nome: 'optante_simples', ok: true, nivel: 'amarelo', motivo: 'não encontrei na Consulta nem na nota: pus "Não"' })
  // Campos que faltam: borda vermelha no próprio campo até a pessoa mexer nele.
  for (const item of itens.filter(outro => !outro.ok)) {
    const el = document.querySelector(`[name="${item.nome}"]`)
    const alvo = el && (el.closest('[bp-field-wrapper]') || el)
    if (!alvo) continue
    alvo.style.outline = '2px solid #C62828'
    ;(el || alvo).addEventListener('change', () => { alvo.style.outline = '' }, { once: true })
  }
  const lista = (nivel, classe, titulo) => {
    const dos = itens.filter(item => (item.ok ? item.nivel : 'vermelho') === nivel)
    return dos.length ? [criar('p', { className: classe, textContent: titulo }), criar('ul', {}, dos.map(item => criar('li', { className: classe, textContent: item.campo + (item.motivo && nivel !== 'verde' ? ': ' + item.motivo : '') })))] : []
  }
  mostrar('Cadastro preenchido (não salvo)', [
    criar('p', { textContent: 'Confira todas as abas e clique no botão de criar do site. A extensão não salva nada.' }),
    ...lista('vermelho', 'falta', 'Falta (campos com borda vermelha):'),
    ...lista('amarelo', 'confira', 'Confira:'),
    ...lista('verde', 'feito', 'Preenchido:')
  ])

  // v0.41.2 (usuário, 03/12/2026, F18 e F21): ao clicar em criar, se a unidade não for a 158336 ou algum valor (item,
  // Referência, Empenho) não der o da nota, pede confirmação antes de o site salvar. Escutar na captura, antes do site.
  const valoresDe = grupo => [...document.querySelectorAll(`[name^="${grupo}["]`)].filter(el => /\]\[(valortotal_faturado|valorref)\]$/.test(el.name)).map(el => el.value)
  document.addEventListener('submit', evento => {
    const unidade = document.querySelector('[name="unidade_id"]')
    const problemas = regras.problemasAoSalvar({
      unidade: unidade ? ((unidade.options[unidade.selectedIndex] || {}).textContent || '') : '',
      valorNota: plano.valor,
      grupos: [{ rotulo: 'Valor total do item', valores: valoresDe('contratofaturasitem') }, { rotulo: 'Valor da Referência', valores: valoresDe('contratofaturasmesano') }, { rotulo: 'Valor do Empenho', valores: valoresDe('contratofaturasempenhos') }]
    })
    if (!problemas.length) return
    console.warn('Extensão IFTO: confirmação ao criar o Instrumento de Cobrança:', problemas)
    if (!window.confirm('Confira antes de criar:\n\n- ' + problemas.join('\n- ') + '\n\nCriar o Instrumento de Cobrança mesmo assim?')) { evento.preventDefault(); evento.stopImmediatePropagation() }
  }, true)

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
