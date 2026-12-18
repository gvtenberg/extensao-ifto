// v0.56.0 (spec nomes-situacoes-apropriacao, etapa 5): na lista de faturas do Contratos.gov.br, a janela "Como deseja
// apropriar?" (botão "Apropriação de fatura") lista as apropriações anteriores só pelo código (2026NP001666). Aqui cada
// opção mostra "código - nome da empresa" (nome guardado pela pessoa, D6), os códigos com nome podem vir primeiro
// (D7) e o botão "Nomear" guarda o nome do código escolhido. O valor da opção, que o site envia, nunca muda.
// O site monta a lista de novo a cada vez que a janela abre, então os nomes são postos de novo a cada mudança.
(async function () {
  if (window.top !== window) return
  const { configuracoes, registro, nomesApropriacao: nomes, ajudas } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const log = registro.criar('janela de apropriação')
  let estado = await configuracoes.lerConfiguracoes()

  const lista = () => document.getElementById('select_padrao')
  // O código da opção: guardado na primeira vez, porque depois o texto já tem o nome.
  function codigoDaOpcao (opcao) {
    if (!opcao.dataset.codigoIfto && nomes.CODIGO.test(opcao.textContent.trim())) opcao.dataset.codigoIfto = opcao.textContent.trim()
    return opcao.dataset.codigoIfto || ''
  }
  const textoMudou = (elemento, texto) => { if (elemento.textContent === texto) return false; elemento.textContent = texto; return true }

  // Cada parte tem a sua proteção: se uma falhar, o erro vai para o console e as outras continuam (o botão "Nomear"
  // não pode sumir por causa de um detalhe da lista).
  const tentar = (passo, funcao) => { try { return funcao() } catch (erro) { log.erro(`${passo}: ${erro.message}`); return 0 } }
  function aplicar () {
    const seletor = lista()
    if (!seletor) return 0
    tentar('botão Nomear', () => montarNomear(seletor))
    return tentar('nomes nas opções', () => nomearOpcoes(seletor))
  }

  function nomearOpcoes (seletor) {
    let mudou = 0
    const opcoes = [...seletor.options]
    // D7: códigos com nome primeiro. As opções que não são código (o "Selecione…") ficam no começo.
    const fila = new Map()
    for (const opcao of opcoes) { const c = codigoDaOpcao(opcao); if (c) fila.set(c, [...(fila.get(c) || []), opcao]) }
    const ordem = nomes.ordenar(opcoes.map(codigoDaOpcao).filter(Boolean), estado.nomesApropriacao, estado.nomeadosPrimeiro).map(c => fila.get(c).shift())
    const desejada = [...opcoes.filter(o => !codigoDaOpcao(o)), ...ordem]
    if (desejada.some((opcao, i) => opcao !== seletor.options[i])) { seletor.append(...desejada); mudou++ }
    for (const opcao of seletor.options) {
      const codigo = codigoDaOpcao(opcao)
      if (codigo && textoMudou(opcao, nomes.textoComNome(codigo, estado.nomesApropriacao))) mudou++
    }
    // select2 (versão antiga) guarda o texto que leu: o item escolhido e a lista aberta são trocados aqui.
    const escolhida = seletor.selectedOptions[0]
    const visor = document.querySelector('#s2id_select_padrao .select2-chosen')
    if (visor && escolhida && codigoDaOpcao(escolhida) && textoMudou(visor, escolhida.textContent)) mudou++
    for (const item of document.querySelectorAll('.select2-result-label')) {
      const codigo = item.textContent.trim()
      if (nomes.CODIGO.test(codigo) && textoMudou(item, nomes.textoComNome(codigo, estado.nomesApropriacao))) mudou++
    }
    return mudou
  }

  // Botão "Nomear" e o campo do nome, dentro da própria janela (sem outra janela). Enter salva, Esc cancela.
  function montarNomear (seletor) {
    const existente = document.getElementById('nomear-apropriacao-ifto')
    if (existente && seletor.form && seletor.form.contains(existente)) return
    if (existente) existente.remove()
    const area = ajudas.criarElemento('div', { id: 'nomear-apropriacao-ifto', style: 'margin-top:8px' })
    const aviso = ajudas.criarElemento('span', { className: 'text-danger', style: 'margin-left:8px' })
    const botao = ajudas.criarElemento('button', { type: 'button', className: 'btn btn-default btn-sm', textContent: 'Nomear' })
    const campo = ajudas.criarElemento('input', { type: 'text', className: 'form-control', placeholder: 'Nome da empresa', style: 'display:inline-block;width:60%' })
    const salvar = ajudas.criarElemento('button', { type: 'button', className: 'btn btn-primary btn-sm', textContent: 'Salvar', style: 'margin-left:6px' })
    const cancelar = ajudas.criarElemento('button', { type: 'button', className: 'btn btn-default btn-sm', textContent: 'Cancelar', style: 'margin-left:6px' })
    const edicao = ajudas.criarElemento('div', { hidden: true }, [campo, salvar, cancelar])
    let codigo = ''
    const fechar = () => { edicao.hidden = true; botao.hidden = false; aviso.textContent = '' }
    botao.addEventListener('click', () => {
      const escolhida = seletor.selectedOptions[0]
      codigo = escolhida ? codigoDaOpcao(escolhida) : ''
      if (!codigo) { aviso.textContent = 'Escolha uma apropriação antes.'; return }
      aviso.textContent = ''
      campo.value = nomes.nomeDoCodigo(estado.nomesApropriacao, codigo)
      botao.hidden = true; edicao.hidden = false; campo.focus()
    })
    async function gravar () {
      const atuais = await configuracoes.lerConfiguracoes()
      atuais.nomesApropriacao = nomes.guardarNome(atuais.nomesApropriacao, codigo, campo.value)
      await configuracoes.gravarConfiguracoes(atuais)
      estado = atuais
      log('nome guardado para', codigo)
      fechar(); aplicar()
    }
    salvar.addEventListener('click', gravar)
    cancelar.addEventListener('click', fechar)
    campo.addEventListener('keydown', evento => {
      if (evento.key === 'Enter') { evento.preventDefault(); evento.stopPropagation(); gravar() } else if (evento.key === 'Escape') { evento.preventDefault(); evento.stopPropagation(); fechar() }
    })
    area.append(botao, edicao, aviso)
    // Logo depois do grupo da lista, não dentro dele: o site e o select2 refazem o que está dentro do grupo.
    const grupo = seletor.closest('.form-group') || seletor.parentElement
    grupo.after(area)
    log('botão Nomear posto na janela')
  }

  let espera = null
  const agendar = () => { clearTimeout(espera); espera = setTimeout(() => { const n = aplicar(); if (n) log('nomes postos em', n, 'itens') }, 150) }
  new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true })
  // O nome guardado nas configurações (ou o botão "Nomear" em outra aba) vale na hora.
  navegador.storage.onChanged.addListener(async (mudou, area) => { if (area === 'local' && mudou.configuracoes) { estado = await configuracoes.lerConfiguracoes(); agendar() } })
  log(`${lista() ? 'lista de apropriações achada' : 'janela ainda não montada'}; nomes postos em ${aplicar()} itens`)
})()
