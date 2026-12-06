// v0.18.4: a janela de assinatura aberta de dentro do editor tem "id_documento" antes de "acao" no endereço.
// v0.1.1: senha reconhecida pelo navegador na tela de entrada do SEI e na assinatura de documentos.
// O SEI 5 usa o MaskedPassword: o campo visível vira texto com "●" e a senha vai para um campo escondido,
// e o Firefox deixa de oferecer (e de guardar) a senha. Aqui trocamos os dois por um campo de senha comum,
// igual ao do SEI antigo: mesmo id e nome "pwdSenha", então o SEI continua lendo e enviando a senha.
(async function () {
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  const { sei, configuracoes } = globalThis.ExtensaoIFTO
  const { senhaReconhecidaPeloNavegador } = await configuracoes.lerConfiguracoes()
  if (!senhaReconhecidaPeloNavegador) return

  function consertarCampo () {
    const visivel = document.querySelector('input#pwdSenha.masked:not([type="password"])')
    if (!visivel) return false
    const caixa = visivel.parentNode
    const escondido = caixa.querySelector('input[type="password"][name]')
    const nome = (escondido && escondido.name) || 'pwdSenha'

    // Campo novo (sem os ouvintes do MaskedPassword); o "onkeypress" do SEI (Enter assina) é mantido.
    const campo = document.createElement('input')
    for (const [atributo, valor] of sei.atributosDoCampoDeSenha(visivel.attributes, nome)) {
      campo.setAttribute(atributo, valor)
    }
    const estavaEmFoco = document.activeElement === visivel
    if (escondido) escondido.remove()
    visivel.replaceWith(campo)
    if (estavaEmFoco) campo.focus()
    console.log('Extensão IFTO: campo de senha trocado por um campo comum (o navegador pode oferecer a senha guardada).') // v0.49.0 (spec mensagens-console): comum/registro.js ainda não está neste grupo do manifest.json; a senha nunca entra nas linhas
    return true
  }

  // O SEI monta o campo quando a página termina de abrir; se ainda não montou, espera (até 15 segundos).
  if (consertarCampo()) return
  const observador = new MutationObserver(() => {
    if (consertarCampo()) observador.disconnect()
  })
  observador.observe(document.documentElement, { childList: true, subtree: true })
  setTimeout(() => { observador.disconnect(); console.log('Extensão IFTO: campo de senha: o SEI não montou o campo em 15 s; nada trocado.') }, 15000)
})()
