// v0.17.2: consulta do Simples Nacional durante a busca pedida no SEI (posto pelo fundo a cada página que abre
// na aba da busca). Formulário: digita o CNPJ e clica em "Consultar" (a verificação do site, quando aparece,
// é resolvida pela pessoa). Resultado: abre "Mais informações", lê a página, faz o PDF em texto e entrega à
// extensão; depois volta ao formulário para o próximo CNPJ. Exemplos: ferramentas-de-teste/simples-nacional/.
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Simples Nacional') // v0.49.0 (spec mensagens-console)
  if (globalThis.extensaoIftoSimplesRodando) return
  globalThis.extensaoIftoSimplesRodando = true
  const { sicaf, simplesNacional: simples, pdfTexto } = globalThis.ExtensaoIFTO
  // v0.44.0 (spec juntar-pedir-ao-fundo): comum/recado-fundo.js; a falha continua virando erro, como antes.
  const { pedirOuErro: enviar } = globalThis.ExtensaoIFTO.recadoFundo
  const { esperar } = globalThis.ExtensaoIFTO.ajudas
  let saindo = false
  window.addEventListener('beforeunload', () => { saindo = true })

  try {
    let pedido = await enviar({ tipo: 'simplesQualCnpj' })
    while (pedido && !pedido.fim && pedido.cnpj && !saindo) {
      const titulo = `Extensão IFTO: consultando o Simples Nacional do CNPJ ${sicaf.formatarCnpj(pedido.cnpj)} (${pedido.posicao + 1} de ${pedido.total}). Não feche esta aba.`
      aviso(titulo)
      // v0.26.10 (pedido de 19/11/2026, T94): depois de "Consultar", o resultado pode demorar a aparecer;
      // espera até 8 segundos antes de concluir que o site recusou o CNPJ.
      if (pedido.pesquisado) {
        for (let vez = 0; vez < 16 && !saindo && !(document.getElementById('conteudo') && document.getElementById('hdnCnpj')) && !textoDoErro(); vez++) await esperar(500)
        if (saindo) return
      }
      const conteudo = document.getElementById('conteudo')
      const campo = document.getElementById('Cnpj')
      if (conteudo && document.getElementById('hdnCnpj')) {
        // Resultado: confere se é do CNPJ pedido (o site mostra a matriz; o escondido guarda o digitado).
        const digitado = sicaf.soDigitos(document.getElementById('hdnCnpj').value)
        if (digitado !== pedido.cnpj) { voltarAoFormulario(); return }
        const resposta = await entregarResultado(pedido)
        if (resposta && resposta.proximo) voltarAoFormulario()
        return
      }
      if (!campo) { voltarAoFormulario(); return }
      if (pedido.pesquisado) {
        // O site voltou ao formulário depois de "Consultar": recusou o CNPJ (com mensagem ou não).
        const doSite = textoDoErro()
        log.erro('Simples Nacional recusou a consulta do CNPJ', sicaf.formatarCnpj(pedido.cnpj), '- mensagem do site:', doSite || '(nenhuma)')
        const resposta = await enviar({ tipo: 'simplesResultado', fornecedor: pedido.fornecedor, cnpj: pedido.cnpj, recusado: true, erro: simples.explicarErro(doSite) })
        if (resposta && resposta.repetir) { pedido = await enviar({ tipo: 'simplesQualCnpj' }); continue }
        if (resposta && resposta.proximo) { voltarAoFormulario(); return }
        return
      }
      await consultar(pedido, titulo)
      return
    }
  } catch (erro) {
    aviso('Extensão IFTO: ' + erro.message)
  } finally {
    globalThis.extensaoIftoSimplesRodando = false
  }

  // ---------- Partes ----------
  function voltarAoFormulario () {
    location.href = simples.URL_CONSULTA_SIMPLES
  }

  // CNPJ no campo (só números) e "Consultar", como a pessoa faria. A verificação do site pode pedir
  // uma imagem: a extensão só avisa e espera a página do resultado abrir.
  async function consultar (pedido, titulo) {
    const campo = document.getElementById('Cnpj')
    const botao = document.querySelector('#consultarForm button.h-captcha, #consultarForm button[type="submit"], #consultarForm button')
    if (!botao) throw new Error('Não encontrei o botão "Consultar" na página do Simples Nacional.')
    campo.focus()
    globalThis.ExtensaoIFTO.ajudas.escreverNoCampo(campo, pedido.cnpj)
    await enviar({ tipo: 'simplesPesquisei', cnpj: pedido.cnpj })
    botao.click()
    // v0.66.5: na consulta de habilitação esta aba está atrás; vem para a frente quando precisa da pessoa.
    let chamou = false
    const chamarPessoa = () => { if (!chamou) { chamou = true; globalThis.ExtensaoIFTO.recadoFundo.avisar({ tipo: 'habilitacaoEspera', pessoa: true }) } }
    // Enquanto a página não muda: aviso da verificação; sem verificação e sem resposta, pede o clique.
    for (let segundos = 0; !saindo; segundos++) {
      await esperar(1000)
      if (saindo) return
      const verificacao = verificacaoAberta()
      if (verificacao || segundos >= 10) chamarPessoa()
      if (verificacao) aviso(titulo + ' Resolva a verificação para continuar.', true)
      else if (segundos >= 10) aviso(titulo + ' Se nada acontecer, clique em "Consultar".', true)
    }
  }

  // A janela de imagens do hCaptcha fica visível quando o site pede para resolver.
  function verificacaoAberta () {
    for (const quadro of document.querySelectorAll('iframe[title*="challenge" i], iframe[src*="hcaptcha"][src*="challenge"]')) {
      let elemento = quadro
      let visivel = true
      while (elemento && elemento !== document.body) {
        const estilo = getComputedStyle(elemento)
        if (estilo.visibility === 'hidden' || estilo.display === 'none' || Number(estilo.opacity) === 0) { visivel = false; break }
        elemento = elemento.parentElement
      }
      if (visivel && quadro.getBoundingClientRect().width > 50) return true
    }
    return false
  }

  function textoDoErro () {
    const textos = [...document.querySelectorAll('.text-danger, .validation-summary-errors, .alert-danger, .alert, [style*="color:red"], [style*="color: red"]')]
      .map(item => item.textContent.replace(/\s+/g, ' ').trim().replace(/^[×✕]\s*/, '')).filter(Boolean)
    // v0.43.0 (correção, 04/12/2026): o aviso do site vinha com o "×" do botão de fechar e repetido (o mesmo texto em
    // .alert e .alert-danger); fica só uma vez, sem o "×" (o trim vem antes: o texto começava com espaço e o "×" ficava).
    const unicos = [...new Set(textos)]
    return unicos.filter(texto => !unicos.some(outro => outro !== texto && outro.includes(texto))).join(' ')
  }

  // "Mais informações" (o site busca os dados à parte), leitura, PDF e entrega.
  async function entregarResultado (pedido) {
    const resposta = { tipo: 'simplesResultado', fornecedor: pedido.fornecedor, cnpj: pedido.cnpj }
    try {
      await abrirMaisInformacoes()
      const resultado = simples.lerResultado(document.getElementById('conteudo').outerHTML)
      if (!resultado.valido) throw new Error('Não consegui ler o resultado do Simples Nacional.')
      if (resultado.cnpj.slice(0, 8) !== pedido.cnpj.slice(0, 8)) throw new Error('O Simples Nacional mostrou outra empresa.')
      const bytes = pdfTexto.gerarPdf(simples.paragrafosDoPdf(resultado), { titulo: 'Consulta Optantes – ' + resultado.nomeEmpresarial })
      return await enviar({ ...resposta, nome: resultado.nomeEmpresarial, situacao: resultado.situacaoSimples, arquivo: sicaf.paraBase64(bytes) })
    } catch (erro) {
      return await enviar({ ...resposta, erro: erro.message })
    }
  }

  async function abrirMaisInformacoes () {
    const carregado = () => simples.maisInformacoesCarregadas(document.getElementById('conteudo').outerHTML)
    const botao = document.getElementById('btnMaisInfo')
    if (!botao || carregado()) return
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      botao.click()
      for (let vez = 0; vez < 60; vez++) {
        await esperar(500)
        if (carregado()) return
        const erro = document.getElementById('spnMsgErro')
        if (erro && erro.offsetParent !== null && erro.textContent.trim()) break
      }
      await esperar(2000)
    }
    throw new Error('O Simples Nacional não abriu "Mais informações". Tente de novo mais tarde.')
  }

  function aviso (mensagem, destaque) {
    globalThis.ExtensaoIFTO.avisoDoSite.criarAviso({ nome: 'aviso-simples', tipoParar: 'sicafCancelar', titulo: 'Consulta do Simples Nacional', destaque: Boolean(destaque) }).textContent = mensagem
  }
})()
