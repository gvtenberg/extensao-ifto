// v0.56.3: esconde o ícone "Enviar Documento por Correio Eletrônico" (e o do processo) da barra da árvore nas
// unidades sem e-mail cadastrado. A extensão pede ao SEI a mesma janela de e-mail que o ícone abriria (só lê,
// nunca envia) e olha o campo Remetente: sem nenhum endereço = unidade sem e-mail. Na dúvida (erro, sessão
// vencida) o ícone fica. Nada é guardado no navegador. Ligar/desligar nas configurações vale na hora.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('esconder e-mail')
  const { sei, configuracoes, enviarEmail: regras } = globalThis.ExtensaoIFTO
  if (!(await sei.ligadaNoSei())) return
  const ID = 'extensao-ifto-esconder-email'
  let semEmail = null
  let consulta = null

  // Uma consulta por página aberta (a unidade não muda sem recarregar a página).
  function descobrir () {
    if (!consulta) {
      consulta = (async () => {
        const link = regras.linkDoEmail(document.documentElement.innerHTML, 'procedimento_enviar_email')
        if (!link) { log('a página não tem o endereço da janela de e-mail: ícone mantido.'); return }
        try {
          semEmail = await regras.perguntarSemEmail(link, async destino => {
            const endereco = new URL(destino, location.href)
            if (endereco.origin !== location.origin) throw new Error('endereço fora do SEI')
            const resposta = await fetch(endereco, { credentials: 'same-origin', signal: AbortSignal.timeout(20000) })
            if (!resposta.ok) throw new Error('resposta ' + resposta.status)
            return resposta.text() // só o campo Remetente interessa (letras sem acento): a codificação não importa
          })
          log(semEmail === null ? 'resposta sem o campo Remetente: ícone mantido.' : semEmail ? 'unidade sem e-mail cadastrado.' : 'unidade com e-mail cadastrado.')
        } catch (erro) {
          log.erro('não consegui consultar a janela de e-mail:', erro && erro.message)
        }
      })()
    }
    return consulta
  }

  async function aplicar (ligado) {
    const antigo = document.getElementById(ID)
    if (!ligado) { if (antigo) antigo.remove(); return }
    await descobrir()
    if (semEmail !== true || document.getElementById(ID)) return
    const estilo = document.createElement('style')
    estilo.id = ID
    estilo.dataset.extensaoIfto = 'esconder-email'
    estilo.textContent = 'a[onclick^="enviarEmailDocumento"], a[onclick^="enviarEmailProcedimento"] { display: none !important; }'
    document.head.append(estilo)
    log('ícone de e-mail escondido.')
  }

  configuracoes.quandoMudarem(novas => aplicar(novas.esconderEmailSemRemetente))
  aplicar((await configuracoes.lerConfiguracoes()).esconderEmailSemRemetente)
})()
