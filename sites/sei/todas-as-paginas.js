// Em toda página do SEI: guarda a versão e o endereço do SEI, para a janela do ícone mostrar
// (e para as próximas etapas saberem com que SEI estão lidando).
(function () {
  const { sei } = globalThis.ExtensaoIFTO
  const log = globalThis.ExtensaoIFTO.registro.criar('páginas do SEI') // v0.49.0 (spec mensagens-console, etapa 5)
  const navegador = globalThis.browser || globalThis.chrome
  // v0.22.0: número e nome da unidade aberta, para a janela do editor (que não mostra a unidade) saber
  // em que unidade está. Grava só quando muda.
  const campoUnidade = document.getElementById('lnkInfraUnidade')
  const numero = campoUnidade && sei.numeroDaUnidade(campoUnidade.getAttribute('onclick'))
  if (numero) {
    const nome = campoUnidade.textContent.trim()
    navegador.storage.local.get('unidadesSei').then(({ unidadesSei = {} }) => {
      if (unidadesSei[numero] !== nome) navegador.storage.local.set({ unidadesSei: { ...unidadesSei, [numero]: nome } })
    })
  }
  const script = document.querySelector('script[src^="js/sei.js?"]')
  if (!script) return
  const versao = sei.versaoDoSei(script.getAttribute('src'))
  if (!versao) return
  navegador.storage.local.set({
    seiVisto: { versao, endereco: location.origin, vistoEm: new Date().toISOString() }
  })

  // v0.28.0 (spec aviso-versao-sei, D1): SEI numa versão não testada e a pessoa ainda não escolheu: caixa no
  // alto à direita, só nas páginas principais (com a unidade), não nas janelas pequenas do SEI.
  if (window.top !== window || !campoUnidade) return
  if (sei.estadoNoSei(versao, null) !== 'perguntar') return
  sei.estadoAtualNoSei().then(({ estado }) => { if (estado === 'perguntar') mostrarAviso() })

  // v0.43.0 (spec quadro-unico-e-cores, etapa 4, D11): quadro de comum/quadro.js com o aviso numa faixa amarela
  // dentro (antes: borda laranja). Sem ×: fica até a pessoa escolher. Abre sozinha, então não tira o foco do SEI.
  function mostrarAviso () {
    log('SEI na versão não testada', versao, '(testada:', sei.VERSAO_SEI_TESTADA + '): pergunto à pessoa')
    const quadro = globalThis.ExtensaoIFTO.quadro.criarQuadro({
      titulo: 'Aviso da extensão', fechar: false, focar: false, pai: null,
      estilo: '.janela { top: 70px; right: 16px; width: min(380px, calc(100vw - 32px)); }'
    })
    const { hospedeiro } = quadro
    hospedeiro.dataset.extensaoIfto = 'aviso-versao-sei'
    quadro.janela.setAttribute('role', 'alertdialog')
    const texto = document.createElement('p')
    texto.className = 'aviso amarelo'
    texto.textContent = `O SEI do IFTO mudou para a versão ${versao.split('.').slice(0, 3).join('.')}, e a extensão foi testada na versão ${sei.VERSAO_SEI_TESTADA}. Algumas funções da extensão podem não funcionar. Se preferir, desative a extensão no SEI; para ligar de novo, clique no ícone da extensão.`
    quadro.corpo.append(texto)
    const botao = (rotulo, escolha, classe) => globalThis.ExtensaoIFTO.ajudas.criarElemento('button', { type: 'button', className: classe, textContent: rotulo, value: escolha })
    quadro.barra.append(botao('Desativar a extensão no SEI', 'desativar', 'acao'), botao('Continuar usando', 'continuar', 'acao principal'))
    quadro.barra.addEventListener('click', async evento => {
      const escolhido = evento.target.closest('button')
      if (!escolhido) return
      const ligada = escolhido.value === 'continuar'
      log('escolha da pessoa para o SEI', versao + ':', ligada ? 'continuar usando' : 'desativar a extensão')
      await sei.gravarEscolhaNoSei(versao, ligada)
      if (ligada) return quadro.fechar()
      // Não recarrega a página (o SEI poderia pedir para reenviar um formulário): as funções somem na próxima.
      texto.textContent = 'A extensão foi desativada no SEI. As funções dela somem quando você abrir outra página do SEI. Para ligar de novo, clique no ícone da extensão e em "Ativar de novo".'
      quadro.barra.replaceChildren()
      setTimeout(() => quadro.fechar(), 12000)
    })
    document.body.append(hospedeiro)
  }
})()
