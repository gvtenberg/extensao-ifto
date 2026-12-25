// v0.64.1 (spec serproid-sempre): login do Gov.br que a própria pessoa abriu, com a opção "Também quando eu mesmo
// abrir o login do Gov.br" (o fundo já conferiu as opções e o acesso: fundo/login-govbr.js). Clica uma vez em
// SerproID; o QR code, o código e as verificações de imagem são da pessoa. De volta ao login, ou com o clique
// recusado, não clica sozinho: mostra o aviso com o botão "Usar SerproID".
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { serproId, recadoFundo } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('SerproID sempre')
  // Só a página com o botão: as etapas do CPF podem usar o mesmo endereço.
  if (!serproId.botao()) { log('página de login sem o botão SerproID; não faço nada'); return }
  const dados = globalThis.extensaoIftoAviso || {}
  // Guardado na própria página: o navegador pode trazê-la de volta como estava.
  const pagina = globalThis.extensaoIftoSerproSempre = globalThis.extensaoIftoSerproSempre || { esperando: false, clicou: false }
  if (!pagina.ouvindo) {
    pagina.ouvindo = true
    window.addEventListener('pageshow', evento => { if (evento.persisted) pagina.clicou = false })
  }

  // Quem já clicou ou digitou escolheu outro jeito de entrar. Vale também o que foi feito antes de a extensão
  // chegar; o clique da própria extensão não conta. Sem essa informação do navegador, não clica.
  const usouAPagina = () => !navigator.userActivation || navigator.userActivation.hasBeenActive
  // O fundo guarda o que aconteceu nesta aba (volta ao login). Sem a resposta dele, não há clique.
  async function anotar (passo) {
    const resposta = await recadoFundo.pedir({ tipo: 'serproIdAnotar', passo })
    if (resposta && resposta.ok) return true
    log.erro('não consegui anotar "' + passo + '"; não clico:', (resposta && resposta.erro) || 'sem resposta')
    return false
  }

  // × só fecha: este aviso não para busca nenhuma. Não pega o cursor, que o Gov.br põe no campo do CPF.
  function mostrarAviso (mensagem) {
    const botao = ExtensaoIFTO.ajudas.criarElemento('button', { type: 'button', className: 'acao principal', textContent: 'Usar SerproID', onclick: usar })
    ExtensaoIFTO.avisoDoSite.criarAviso({ nome: 'aviso-serpro', titulo: 'Login do Gov.br', recolher: true, focar: false, botao }).textContent = mensagem
  }
  async function clicarEConferir (botao) {
    pagina.clicou = true
    log('clico em SerproID')
    if (!await serproId.clicar(botao)) return
    log.erro('o Gov.br mostrou o erro da verificação (hCaptcha)')
    mostrarAviso('O Gov.br não aceitou o clique. Tente novamente.')
  }
  // O botão do aviso: o clique é da pessoa; anota como o automático.
  let usando = false
  async function usar () {
    if (usando) return
    usando = true
    try {
      const botao = await serproId.esperarBotao()
      if (await anotar('clicou')) await clicarEConferir(botao)
    } finally { usando = false }
  }

  async function clicarSozinho () {
    const botao = await serproId.esperarBotao(() => !usouAPagina())
    // A anotação vem antes do clique (a página pode fechar com ele). A pessoa pode mexer enquanto se anota.
    if (!usouAPagina() && !await anotar('clicou')) return
    if (usouAPagina()) {
      log('a pessoa já clicou ou digitou na página; não clico em SerproID')
      await anotar('desistiu')
      return
    }
    await clicarEConferir(botao)
  }

  if (dados.voltou) {
    // O aviso de "página aberta" pode chegar em dobro, na própria página que acabou de clicar: não é volta.
    if (!pagina.clicou) mostrarAviso('Entre de outro jeito ou abra um novo QR code.')
    return
  }
  // Uma espera por página, mesmo que o navegador avise duas vezes que ela terminou de abrir.
  if (pagina.esperando) return
  pagina.esperando = true
  clicarSozinho()
})()
