// v0.56.3: janela "Enviar Documento por Correio Eletrônico" (documento_enviar_email).
// - Avisa no topo quando a unidade não tem e-mail cadastrado (o SEI só reclama na hora de enviar).
// - Colar uma lista de e-mails (com ";", com "; ", com vírgula, ou a linha "Para :" de um e-mail enviado)
//   cria um e-mail separado para cada endereço.
// - Copiar os e-mails escolhidos: botão "Copiar e-mails" ou selecionar e Ctrl+C.
// Nunca clica em Enviar.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('enviar e-mail')
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  const { enviarEmail: regras, documentoExterno, ajudas } = globalThis.ExtensaoIFTO
  if (!document.getElementById('frmEmail')) return

  const opcoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  const remetente = document.getElementById('selDe')
  if (opcoes.emailAvisoSemRemetente && remetente && regras.unidadeSemEmail([...remetente.options].map(opcao => opcao.value))) {
    log('o campo Remetente não tem endereço: unidade sem e-mail cadastrado.')
    // O aviso aparece acima do Remetente e acima do Assunto e da Mensagem.
    for (const lugar of ['divDe', 'divAssuntoMensagem']) {
      const alvo = document.getElementById(lugar)
      if (alvo) documentoExterno.avisarNoFormulario(document, 'Esta unidade não tem e-mail cadastrado: não é possível enviar e-mail por ela.', 'erro', 'enviar-email-sem-remetente', alvo)
    }
  }

  const CAIXA = '#s2id_hdnDestinatario'
  const emailsEscolhidos = () => [...document.querySelectorAll(CAIXA + ' li.select2-search-choice > div')].map(div => div.textContent.trim()).filter(Boolean)

  // Colar: o próprio SEI separa os e-mails ao ver ";" no campo; a extensão só entrega a lista já limpa.
  if (opcoes.emailColarLista) document.addEventListener('paste', evento => {
    const campo = evento.target
    if (!campo || !campo.classList || !campo.classList.contains('select2-input') || !campo.closest(CAIXA)) return
    const texto = evento.clipboardData && evento.clipboardData.getData('text/plain')
    const emails = ajudas.extrairEmails(texto)
    if (!emails.length) return
    evento.preventDefault()
    campo.value = campo.value + emails.join(';') + ';'
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    log('colados', emails.length, 'e-mail(s).')
  }, true)

  // Ctrl+C com e-mails escolhidos selecionados: copia só os endereços, separados por "; ".
  if (opcoes.emailCopiarLista) document.addEventListener('copy', evento => {
    const selecao = document.getSelection()
    if (!selecao || selecao.isCollapsed || !selecao.rangeCount) return
    const intervalo = selecao.getRangeAt(0)
    const chips = [...document.querySelectorAll(CAIXA + ' li.select2-search-choice')].filter(chip => intervalo.intersectsNode(chip))
    if (!chips.length) return
    const emails = chips.map(chip => chip.querySelector('div').textContent.trim())
    evento.clipboardData.setData('text/plain', regras.listaParaCopiar(emails))
    evento.preventDefault()
    log('copiados', emails.length, 'e-mail(s) selecionados.')
  })

  const caixa = document.querySelector(CAIXA)
  if (!caixa || !opcoes.emailCopiarLista) return
  const botao = document.createElement('button')
  botao.type = 'button'
  botao.textContent = 'Copiar e-mails'
  botao.dataset.extensaoIfto = 'enviar-email-copiar'
  botao.style.margin = '4px 0'
  botao.addEventListener('click', async () => {
    const emails = emailsEscolhidos()
    if (!emails.length) { botao.textContent = 'Nenhum e-mail escolhido'; setTimeout(() => { botao.textContent = 'Copiar e-mails' }, 2000); return }
    try {
      await navigator.clipboard.writeText(regras.listaParaCopiar(emails))
      botao.textContent = 'Copiado.'
      log('copiados', emails.length, 'e-mail(s) pelo botão.')
    } catch (erro) {
      log.erro('o navegador não deixou copiar:', erro && erro.message)
      botao.textContent = 'Não consegui copiar'
    }
    setTimeout(() => { botao.textContent = 'Copiar e-mails' }, 2000)
  })
  caixa.insertAdjacentElement('afterend', botao)
})()
