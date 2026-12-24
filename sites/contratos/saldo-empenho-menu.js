// v0.60.1 (spec consulta-direta-saldo-empenho, etapa 4, D10 a D12): item "Consultar Saldo Empenho" no menu lateral do
// contratos.comprasnet.gov.br. A pessoa digita o número, a extensão procura nas Minutas de Empenho (todas as UGs
// emitentes, a do campus primeiro), pega o id pelo "autocomplete" do site e o fundo lê o saldo. Só consulta.
// v0.60.3: também numa barra da extensão no alto à direita, porque o menu do site muda com o perfil da pessoa.
(async function (raiz) {
  if (window.top !== window) return
  const { saldoEmpenho: regras, trocarUasg: uasgs, recadoFundo, ajudas, quadroContratos, configuracoes } = raiz.ExtensaoIFTO
  const navegador = raiz.browser || raiz.chrome
  // Todo perfil tem o menu lateral; sem ele, a pessoa não entrou no site.
  if (!document.querySelector('.sidebar-menu') || document.querySelector('[data-extensao-ifto="barra"]')) return
  if (!(await configuracoes.lerConfiguracoes()).consultarSaldoEmpenho) return
  const { criar } = quadroContratos
  const log = raiz.ExtensaoIFTO.registro.criar('saldo do empenho')
  const CHAVE = 'saldoEmpenhoPendente' // número a procurar outra vez depois de trocar a UG
  const CHAVE_BARRA = 'barraContratos' // { left, top, recolhida }
  const VALIDADE_MS = 2 * 60 * 1000
  const reais = saldo => saldo == null ? 'saldo não lido' : 'R$ ' + ajudas.valorDeCentavos(saldo)
  const ugDaPagina = () => uasgs.uasgDaPagina(document)

  // Pedidos ao próprio site, com o código de segurança da página (o mesmo das telas dele). Só consultas.
  async function pedirAoSite (caminho, corpo) {
    const token = (document.querySelector('meta[name="csrf-token"]') || {}).content || ''
    const resposta = await fetch(location.origin + caminho, { method: 'POST', credentials: 'include', signal: AbortSignal.timeout(30000), headers: { 'X-CSRF-TOKEN': token, 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(corpo).toString() })
    if (!resposta.ok) throw Object.assign(new Error(`${caminho.split('?')[0]} respondeu ${resposta.status}`), { semAcesso: resposta.status === 403 })
    return resposta.json()
  }
  // Cada célula vem em HTML: só o texto (DOMParser não roda os scripts que o site põe na primeira).
  const textoDaCelula = html => {
    const doc = new DOMParser().parseFromString(String(html == null ? '' : html), 'text/html')
    doc.querySelectorAll('script, style').forEach(el => el.remove())
    return doc.body.textContent.replace(/\s+/g, ' ').trim()
  }
  async function procurarNasMinutas (numero) {
    const resposta = await pedirAoSite(`/empenho/minuta/search?ano_criacao=${numero.slice(0, 4)}`, { draw: '1', start: '0', length: '100', 'search[value]': numero })
    if (!Array.isArray(resposta && resposta.data)) throw new Error('a busca de minutas veio num formato inesperado')
    const linhas = resposta.data.map(celulas => Object.values(celulas).map(textoDaCelula))
    const achados = regras.empenhosDasMinutas(linhas, numero)
    log('minutas com', numero, ':', linhas.length, '· empenhos:', achados.map(item => item.ug).join(', ') || 'nenhum', linhas.length && !achados.length ? `· colunas: ${linhas[0].length}` : '')
    return achados
  }

  let q = null
  let trocar = null
  let pedido = 0 // cada procura ou escolha nova faz a anterior não escrever mais na janela
  const pararLeitura = () => recadoFundo.avisar({ tipo: 'saldoEmpenhoParar' })

  const h2 = () => criar('h2', { textContent: 'Saldo do empenho' })
  const campo = criar('input', { type: 'text', maxLength: 20, ariaLabel: 'Número do empenho' })
  campo.addEventListener('keydown', evento => { if (evento.key === 'Enter') procurar() })
  const verLista = criar('div', {}) // o botão que mostra e esconde a lista, logo acima dela
  const resultado = criar('div', {})
  const saldoNaTela = criar('div', {})
  const acoes = criar('div', {})
  function telaInicial () {
    const botao = q.botao('Procurar', () => procurar(), true)
    q.mostrar(h2(), campo, q.ladoALado([botao]), verLista, resultado, saldoNaTela, acoes)
  }

  // v0.60.3: "Limpar" deixa a janela como ao abrir; "Procurar" já procura outra vez.
  function mostrarAcoes () {
    const limpar = q.botao('Limpar', () => { limparTela(); campo.focus() })
    limpar.classList.add('perigo')
    acoes.replaceChildren(q.ladoALado([trocar.botaoTrocar(), limpar]))
  }
  function limparTela () {
    pedido++
    pararLeitura()
    campo.value = regras.comecoDoEmpenho() // o ano atual; a pessoa digita só o resto
    for (const parte of [verLista, resultado, saldoNaTela, acoes]) parte.replaceChildren()
    resultado.hidden = false
  }
  // Empenho escolhido: a lista some, e com mais de um empenho fica o botão que a mostra.
  function escolher (item, total) {
    resultado.hidden = true
    if (total > 1) verLista.replaceChildren(q.ladoALado([ajudas.botaoDaLista({ total, className: 'acao', aoMudar: aberta => { resultado.hidden = !aberta } })]))
    mostrarAcoes()
    campo.focus() // o botão clicado sumiu: sem o foco na janela, o Esc não a fecharia
    mostrarSaldo(item)
  }

  async function procurar () {
    const meu = ++pedido
    pararLeitura()
    saldoNaTela.replaceChildren()
    verLista.replaceChildren()
    acoes.replaceChildren()
    resultado.hidden = false
    const numero = regras.numeroDigitado(campo.value)
    if (!numero) { resultado.replaceChildren(q.aviso(`Digite o número como ${regras.comecoDoEmpenho()}123.`)); return }
    resultado.replaceChildren(criar('p', { textContent: 'Procurando…' }))
    let achados
    try { achados = await procurarNasMinutas(numero) } catch (erro) {
      log.erro('não consegui procurar nas minutas:', erro.message)
      if (meu === pedido) resultado.replaceChildren(q.aviso(erro.semAcesso ? 'Seu usuário não tem acesso às Minutas de Empenho do site.' : 'Não consegui procurar no site. Entre novamente e clique em "Procurar".'))
      return
    }
    if (meu !== pedido || q.parado) return
    if (!achados.length) {
      resultado.replaceChildren(q.aviso(`Não encontrei o ${ajudas.empenhoCurto(numero)} na UG ${ugDaPagina() || 'em uso'}.`))
      mostrarAcoes()
      return
    }
    if (achados.length === 1) { escolher(achados[0], 1); return }
    const botoes = achados.map(item => q.botao(`${ajudas.empenhoCurto(numero)} · UG ${item.ug} - ${item.nomeUg} · ${item.fornecedor}`, () => escolher(item, achados.length)))
    resultado.replaceChildren(criar('p', { textContent: 'Escolha o empenho:' }), q.botoes(botoes), criar('p', { textContent: 'Não é nenhum destes? Troque a UG.' }))
    mostrarAcoes()
  }

  async function mostrarSaldo (item) {
    const meu = ++pedido
    const titulo = criar('p', {}, [criar('strong', { textContent: `${ajudas.empenhoCurto(item.numero)} · UG ${item.ug} - ${item.nomeUg}` }), criar('br'), item.fornecedor])
    const mostrar = (...filhos) => { if (meu === pedido && !q.parado) saldoNaTela.replaceChildren(titulo, ...filhos.filter(Boolean)) }
    mostrar(criar('p', { textContent: 'Lendo o saldo…' }))
    let id = ''
    try {
      // unidade_id é o código da UG emitente; o site devolve só os empenhos desse credor nela.
      const resposta = await pedirAoSite('/api/empenho/autocomplete/select2', { fornecedor: item.credor, unidade_id: item.ug, query: item.numero })
      id = regras.idDoAutocomplete(resposta, item.numero)
      log(item.numero, 'UG', item.ug, ': id', id || 'não encontrado (ou mais de um)')
    } catch (erro) { log.erro('não consegui pegar o id do empenho:', erro.message) }
    if (meu !== pedido) return
    if (!id) { mostrar(q.aviso('Não consegui identificar este empenho no site: não mostro o saldo.')); return }
    const lido = await recadoFundo.comAcordado(() => recadoFundo.pedir({ tipo: 'saldoEmpenhoLer', id, numero: item.numero }))
    if (meu !== pedido) return
    if (!lido || !lido.ok) { mostrar(...falhaDoSaldo(lido, item)); return }
    const linhas = lido.subs.length > 1 ? criar('ul', {}, lido.subs.map(sub => criar('li', { textContent: `${sub.texto}: ${reais(sub.saldo)}` }))) : lido.subs[0] && criar('p', { textContent: lido.subs[0].texto })
    mostrar(
      criar('p', {}, [criar('strong', { textContent: lido.saldo == null ? 'Saldo não lido' : `Saldo: ${reais(lido.saldo)}` })]),
      linhas,
      lido.semSiafi ? q.aviso('O SIAFI pode estar fora do ar. Tente mais tarde.') : null,
      lido.saldo == null ? q.botoes([q.botao('Ler novamente', () => mostrarSaldo(item))]) : null)
  }

  function falhaDoSaldo (lido, item) {
    const motivo = lido && lido.motivo
    const deNovo = q.botoes([q.botao('Ler novamente', () => mostrarSaldo(item))])
    if (motivo === 'permissao') return [q.aviso('Falta a permissão: nas configurações, marque novamente "Consultar Saldo Empenho".'), q.botoes([q.botao('Abrir configurações', () => recadoFundo.avisar({ tipo: 'abrirConfiguracoes' }))]), deNovo]
    const entrar = criar('p', {}, [criar('a', { href: 'https://contratos.sistema.gov.br/inicio', target: '_blank', textContent: 'Abrir o contratos.sistema.gov.br' })])
    if (motivo === 'entrada') return [q.aviso('Entre no contratos.sistema.gov.br e clique em "Ler novamente".'), entrar, deNovo]
    return [criar('p', {}, [criar('strong', { textContent: 'Saldo não lido' })]), entrar, deNovo]
  }

  function abrir (numero = '') {
    if (q) q.parar() // v0.60.3: o menu com a janela aberta (ou recolhida) começa uma consulta nova
    q = quadroContratos.abrirQuadro('saldo-empenho', () => { pedido++; pararLeitura(); barra.esconder(false); return esquecerNumero() }, 'Consultar Saldo Empenho')
    barra.esconder(true)
    trocar = raiz.ExtensaoIFTO.trocarUasgJanela({
      q,
      botaoDeNovo: () => q.botao('Voltar', () => { esquecerNumero(); telaInicial() }),
      uasgAtual: ugDaPagina,
      depois: 'Depois da troca, a procura recomeça.',
      qualUasg: 'do empenho',
      // A nota da troca é da lista de contratos; aqui fica só o número, e a página recarrega.
      depoisDaTroca: async () => { await navegador.storage.local.remove('trocaUasgPendente'); await anotarNumero(); location.reload() }
    })
    // Se a troca cair na página "Mudar UG", o número já está anotado quando o site volta.
    const botaoTrocar = trocar.botaoTrocar
    trocar.botaoTrocar = () => { const botao = botaoTrocar(); botao.addEventListener('click', anotarNumero); return botao }
    limparTela()
    if (numero) campo.value = numero
    telaInicial()
    campo.focus()
    if (numero) procurar()
  }
  const anotarNumero = () => navegador.storage.local.set({ [CHAVE]: { numero: campo.value, quando: Date.now() } })
  const esquecerNumero = () => navegador.storage.local.remove(CHAVE)

  // A barra lembra o lugar e se estava recolhida: o site recarrega a página inteira a cada clique.
  const { [CHAVE_BARRA]: inicio } = await navegador.storage.local.get(CHAVE_BARRA)
  // No alto à direita, na altura da linha do título da página (a do caminho "Contratos.gov.br > …"), sempre no mesmo lugar.
  function lugar () {
    const linha = document.querySelector('section.content-header')
    const topo = linha ? linha.getBoundingClientRect().top + window.scrollY : 50 // sem a linha: logo abaixo do cabeçalho
    return { top: Math.round(topo + 4) + 'px', right: '12px', zIndex: '1031' } // cabeçalho do site: 1030; janelas dele: 1050
  }
  const barra = raiz.ExtensaoIFTO.criarBarra({ lugar, inicio, aoMudar: estado => navegador.storage.local.set({ [CHAVE_BARRA]: estado }) })
  barra.botao('saldo-empenho', { texto: 'Consultar Saldo Empenho', aoClicar: () => abrir() })
  barra.mostrar('saldo-empenho', true)

  // No menu lateral, só para quem tem o módulo "Gestão orçamentária".
  const acimaDe = document.querySelector('.sidebar-menu a[href$="/execfin/empenho"]')
  if (acimaDe) {
    const item = criar('li', {}, [criar('a', { href: '#' }, [criar('i', { className: 'fa fa-search' }), ' ', criar('span', { textContent: 'Consultar Saldo Empenho' })])])
    item.dataset.extensaoIfto = 'menu-saldo'
    item.addEventListener('click', evento => { evento.preventDefault(); abrir() })
    acimaDe.closest('li').after(item)
  }

  // Volta da troca de UG: abre a janela e procura outra vez.
  navegador.storage.local.get(CHAVE).then(async ({ [CHAVE]: pendente }) => {
    if (!pendente || location.pathname.startsWith('/mudar-ug')) return
    await esquecerNumero()
    if (Date.now() - pendente.quando < VALIDADE_MS) abrir(pendente.numero)
  })
})(globalThis)
