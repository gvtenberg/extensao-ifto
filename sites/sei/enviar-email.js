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

  // O próprio SEI separa os e-mails ao ver ";" no campo.
  const acrescentarEmails = (campo, emails) => {
    campo.value = campo.value + emails.join(';') + ';'
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  }

  // Colar: o próprio SEI separa os e-mails ao ver ";" no campo; a extensão só entrega a lista já limpa.
  if (opcoes.emailColarLista) document.addEventListener('paste', evento => {
    const campo = evento.target
    if (!campo || !campo.classList || !campo.classList.contains('select2-input') || !campo.closest(CAIXA)) return
    const texto = evento.clipboardData && evento.clipboardData.getData('text/plain')
    const emails = ajudas.extrairEmails(texto)
    if (!emails.length) return
    evento.preventDefault()
    acrescentarEmails(campo, emails)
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

  await preencherDoAviso()

  const caixa = document.querySelector(CAIXA)
  if (!caixa || !opcoes.emailCopiarLista) return
  const botao = ajudas.criarElemento('button', { type: 'button', textContent: 'Copiar e-mails' })
  botao.dataset.extensaoIfto = 'enviar-email-copiar'
  botao.style.margin = '4px 0'
  // Mostra o resultado no próprio botão por 2 segundos.
  const mostrar = texto => { botao.textContent = texto; setTimeout(() => { botao.textContent = 'Copiar e-mails' }, 2000) }
  botao.addEventListener('click', async () => {
    const emails = emailsEscolhidos()
    if (!emails.length) return mostrar('Nenhum e-mail escolhido')
    if (await ajudas.copiarTexto(regras.listaParaCopiar(emails))) {
      log('copiados', emails.length, 'e-mail(s) pelo botão.')
      return mostrar('Copiado.')
    }
    log.erro('o navegador não deixou copiar.')
    mostrar('Não consegui copiar')
  })
  caixa.insertAdjacentElement('afterend', botao)

  // v0.60.0 (spec certidoes-sicaf): o que a janela "Avisar a empresa" deixou para o Sicaf desta janela. Usado uma
  // vez; sem nada (janela aberta à mão), nada é preenchido. Nunca clica em Enviar.
  async function preencherDoAviso () {
    const navegador = globalThis.browser || globalThis.chrome
    const entrega = (await navegador.storage.local.get('emailCertidao')).emailCertidao
    const id = ajudas.idDoDocumentoNoEndereco(document.getElementById('frmEmail').getAttribute('action'))
    if (!entrega) return
    const vale = regras.entregaVale(entrega, Date.now())
    if (vale && entrega.documento !== id) return
    await navegador.storage.local.remove('emailCertidao') // v0.60.20: os vencidos saem mesmo na tela de outro documento
    if (!vale) return log('dados do aviso à empresa vencidos: nada preenchido.')
    // O SEI monta o campo dos destinatários quando a página termina de abrir.
    if (document.readyState !== 'complete') await new Promise(pronto => window.addEventListener('load', pronto, { once: true }))
    // O campo vivo é o último (a página salva do teste traz uma cópia parada antes dele).
    const campoDoDestinatario = () => [...document.querySelectorAll(CAIXA + ' .select2-input')].pop()
    await ajudas.esperarAte(campoDoDestinatario, { limite: 5000, passo: 250 })

    for (const [nome, valor] of [['txtAssunto', entrega.assunto], ['txaMensagem', entrega.texto]]) {
      const campo = document.getElementById(nome)
      if (!campo) { log.erro('não encontrei o campo', nome); continue }
      campo.value = valor
      for (const evento of ['input', 'change']) campo.dispatchEvent(new Event(evento, { bubbles: true }))
      log('preenchido:', nome)
    }
    const faltando = () => {
      // v0.60.20: endereço inteiro ("x@a.com" não está em "x@a.com.br").
      const escolhidos = ajudas.extrairEmails(emailsEscolhidos().join(' ')).map(email => email.toLowerCase())
      return entrega.destinatarios.filter(email => !escolhidos.includes(email.toLowerCase()))
    }
    const destinatario = campoDoDestinatario()
    if (destinatario && entrega.destinatarios.length) acrescentarEmails(destinatario, entrega.destinatarios)
    await ajudas.esperarAte(() => !faltando().length, { limite: 3000, passo: 250 })
    log('destinatários preenchidos:', entrega.destinatarios.length - faltando().length, 'de', entrega.destinatarios.length)
    const avisoNaTela = (texto, nome, lugar) => {
      const alvo = document.getElementById(lugar) || document.getElementById('frmEmail')
      documentoExterno.avisarNoFormulario(document, texto, 'erro', nome, alvo)
    }
    if (entrega.semEmpresa) avisoNaTela('Digite o e-mail da empresa em "Destinatários".', 'enviar-email-sem-empresa', 'divAssuntoMensagem')
    if (faltando().length) avisoNaTela(`Digite em "Destinatários": ${faltando().join('; ')}`, 'enviar-email-sem-destinatario', 'divAssuntoMensagem')

    // v0.62.0 (spec enviar-empenhos-fornecedores): os outros anexos, escritos como a lupa do SEI escreve.
    if (entrega.anexos) return anexar(entrega.anexos, avisoNaTela)
    // O SEI já traz o Sicaf anexado; aqui só se confere.
    const lista = document.getElementById('selDocumentos')
    const anexado = lista && [...lista.options].some(opcao => opcao.value === id) &&
      new RegExp(`(^|\\D)${id}\\D`).test(document.getElementById('hdnDocumentos')?.value || '')
    log(anexado ? 'o Sicaf está anexado.' : 'o Sicaf não está anexado.')
    if (!anexado) avisoNaTela('O Sicaf não foi anexado: anexe pela lupa antes de enviar.', 'enviar-email-sem-sicaf', 'lblDocumentos')
  }

  // anexos: [{ id (documento), texto ("número SEI - nome"), nome (como o aviso o diz) }]. Formato dos campos: o
  // infraLupaSelect.atualizar do próprio SEI (InfraLupas.js): selDocumentos e hdnDocumentos "id±texto¥id±texto".
  function anexar (anexos, avisoNaTela) {
    const lista = document.getElementById('selDocumentos')
    const guardados = document.getElementById('hdnDocumentos')
    const itens = () => (guardados?.value || '').split('¥').filter(Boolean)
    const temGuardado = id => itens().some(item => item.split('±')[0] === id)
    if (lista && guardados) {
      for (const { id, texto } of anexos) {
        const limpo = texto.replace(/[±¥]/g, ' ')
        if (![...lista.options].some(opcao => opcao.value === id)) lista.add(new Option(limpo, id))
        if (!temGuardado(id)) guardados.value = [...itens(), `${id}±${limpo}`].join('¥')
      }
    }
    const faltam = anexos.filter(({ id }) => !(lista && [...lista.options].some(opcao => opcao.value === id) && temGuardado(id)))
    log('anexos:', anexos.length - faltam.length, 'de', anexos.length)
    if (faltam.length) avisoNaTela(`Anexe pela lupa antes de enviar: ${faltam.map(anexo => anexo.nome).join(', ')}.`, 'enviar-email-sem-anexo', 'lblDocumentos')
  }
})()
