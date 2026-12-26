// v0.64.0 (spec dados-da-nota, etapa 7, D13): pede a conferência da nota no site oficial, no lugar escolhido nas
// configurações. "Dentro da página" (em teste): o site fica num quadro de uma janela da extensão; fechar a janela para o fluxo.
(function () {
  const ExtensaoIFTO = globalThis.ExtensaoIFTO = globalThis.ExtensaoIFTO || {}
  const log = ExtensaoIFTO.registro.criar('site da nota')
  const ESTILO = `
    .janela { width: min(660px, calc(100vw - 32px)); }
    iframe { display: block; width: 100%; height: 55vh; border: 1px solid var(--linha); margin-top: 8px; }
  `

  // Site em outra aba ou janela (v0.66.2): a janela do SEI deixa seguir ou parar mesmo quando o site nem abre.
  const textoDaEspera = (numero, onde) => `${numero ? `Nota ${numero}: resolva` : 'Resolva'} o desafio (captcha) no site que abriu em outra ${onde === 'janela' ? 'janela' : 'aba'}.`

  function abrirJanelaDoSite (chave, onde) {
    const { criarElemento } = ExtensaoIFTO.ajudas
    const { avisar } = ExtensaoIFTO.recadoFundo
    const numero = ExtensaoIFTO.chaveNota.camposDaChave(chave)?.numero || ''
    const { titulo, texto } = ExtensaoIFTO.portalNfe.textosDaConsulta(chave, numero)
    const parar = () => avisar({ tipo: 'portalCancelar' })
    const botoes = [
      { texto: 'Cancelar', aoClicar: j => j.cancelar() },
      { texto: 'Seguir sem conferir', aoClicar: j => { j.botoes[1].disabled = true; avisar({ tipo: 'portalPular' }) } }
    ]
    // A página do SEI saindo (F5, outro processo) para a conferência: ninguém mais receberia a nota.
    window.addEventListener('pagehide', parar)
    const aoFechar = () => window.removeEventListener('pagehide', parar)
    if (onde !== 'embutida') return ExtensaoIFTO.janela.abrir({ titulo, conteudo: [criarElemento('p', { textContent: textoDaEspera(numero, onde) })], botoes, aoCancelar: parar, aoFechar })
    const site = criarElemento('iframe', { title: titulo })
    site.addEventListener('load', () => {
      log('o quadro do site carregou')
      avisar({ tipo: 'portalQuadro' })
    })
    site.src = ExtensaoIFTO.portalNfe.enderecoDaConsulta(chave)
    const janela = ExtensaoIFTO.janela.abrir({
      titulo,
      conteudo: [
        criarElemento('p', { textContent: texto }),
        criarElemento('p', { className: 'apoio', textContent: 'Se o site não aparecer, feche esta janela e escolha outra opção em Configurações, "Notas fiscais".' }),
        site
      ],
      botoes,
      estilo: ESTILO,
      aoCancelar: parar,
      aoFechar
    })
    return janela
  }

  // Devolve a resposta do fundo: { portal }, { semPermissao }, { falhou } ou { cancelado }.
  async function conferir (chave) {
    const { siteDaNota: onde } = await ExtensaoIFTO.configuracoes.lerConfiguracoes()
    const { pedir } = ExtensaoIFTO.recadoFundo
    // Sem a permissão do site, nada é aberto (o fundo responde que falta a permissão).
    const permitido = Boolean((await pedir({ tipo: 'portalPermissao' }))?.permitido)
    const resposta = pedir({ tipo: 'portalConferir', chave, onde })
    const janela = permitido ? abrirJanelaDoSite(chave, onde) : null
    try { return await resposta } finally { if (janela) janela.fechar() }
  }

  ExtensaoIFTO.siteDaNota = { conferir }
})()
