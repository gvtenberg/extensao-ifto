// v0.5.0: "Assinar e próximo" da lista de assinaturas, dentro da janela de assinatura do SEI
// (acao=documento_assinar). Só age quando o painel acabou de pedir (listaAssinaturas.pendente, há menos de
// 1 minuto): se o Firefox já preencheu a senha guardada e o cargo está escolhido, clica em "Assinar" uma vez.
// Senão, deixa o cursor na senha para a pessoa digitar e apertar Enter. Em qualquer caso, quando a pessoa
// (ou a extensão) envia, marca "enviado" para o painel avançar depois que o SEI confirmar.
// A senha nunca é lida nem guardada pela extensão; só se confere se o campo está preenchido.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('assinar e próximo') // v0.49.0 (spec mensagens-console, etapa 3)
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  const navegador = globalThis.browser || globalThis.chrome
  const CHAVE = 'listaAssinaturas'
  const { [CHAVE]: lista } = await navegador.storage.local.get(CHAVE)
  const pendente = lista && lista.pendente
  if (!pendente || pendente.tipo !== 'assinar') return
  if (!pendente.enviado && Date.now() - pendente.desde > 60 * 1000) { log('o pedido da lista tem mais de 1 minuto; não clico em Assinar.'); return }

  // v0.54.6 (revisão de segurança): se a janela é de outro documento que o do pedido, não clica em Assinar.
  // v0.55.1: sem id_documento no endereço, vale o campo da própria janela; assinatura de bloco não é deste pedido.
  const campoDaJanela = id => (document.getElementById(id) || {}).value || ''
  const documentoDaJanela = new URL(location.href).searchParams.get('id_documento') || campoDaJanela('hdnIdDocumentos')
  if (campoDaJanela('hdnIdBlocos') || (pendente.documento && documentoDaJanela && pendente.documento !== documentoDaJanela)) {
    log.erro('a janela de assinatura é de outro documento que o do pedido; não clico em Assinar.')
    return
  }

  async function marcarEnviado () {
    const { [CHAVE]: atual } = await navegador.storage.local.get(CHAVE)
    if (!atual || !atual.pendente || atual.pendente.enviado) return
    atual.pendente.enviado = true
    await navegador.storage.local.set({ [CHAVE]: atual })
  }

  // v0.66.7: a página voltou depois do envio (senha errada, erro do SEI). Quando assina, o SEI fecha esta janela; se ela
  // continua aberta e com algo escrito, não assinou: o painel volta a esperar e "Assinar" não é clicado novamente.
  if (pendente.enviado) {
    setTimeout(async () => {
      const { [CHAVE]: atual } = await navegador.storage.local.get(CHAVE)
      if (!document.body?.innerText.trim() || !atual?.pendente?.enviado || atual.pendente.desde !== pendente.desde) return
      log.erro('o SEI não assinou: a janela de assinatura continua aberta.')
      Object.assign(atual.pendente, { enviado: false, jaTentou: true })
      await navegador.storage.local.set({ [CHAVE]: atual })
    }, 1500)
  }

  // A pessoa assinou por conta própria (botão Assinar ou Enter na senha).
  document.addEventListener('click', evento => {
    if (evento.target.closest && evento.target.closest('#btnAssinar')) marcarEnviado()
  }, true)
  document.addEventListener('keydown', evento => {
    if (evento.key === 'Enter' && evento.target && evento.target.id === 'pwdSenha') marcarEnviado()
  }, true)

  if (pendente.enviado || pendente.jaTentou) return // só a pessoa tenta novamente

  // Espera o Firefox preencher a senha e o SEI carregar o cargo (até 5 segundos).
  const inicio = Date.now()
  const conferir = setInterval(async () => {
    const senha = document.getElementById('pwdSenha')
    const cargo = document.getElementById('selCargoFuncao')
    const botao = document.getElementById('btnAssinar')
    const pronto = senha && senha.value && botao && (!cargo || cargo.value)
    if (pronto) {
      clearInterval(conferir)
      log('senha e cargo já preenchidos; clico em Assinar.')
      await marcarEnviado()
      botao.click()
      return
    }
    if (Date.now() - inicio > 5000) {
      clearInterval(conferir)
      log('a senha não foi preenchida em 5 s; espero a pessoa.')
      if (senha) senha.focus()
    }
  }, 250)
})()
