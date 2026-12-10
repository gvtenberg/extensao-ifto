// v0.13.0: página "Situação do Fornecedor" do SICAF, durante a busca pedida no SEI (posto pelo fundo a cada
// página que abre). Pesquisa o CNPJ, clica em "Situação do Fornecedor" e, quando o SICAF vai mandar o PDF,
// pega o arquivo (em vez de abri-lo) e entrega à extensão. Exemplos: ferramentas-de-teste/pagina-compras/.
(async function () {
  if (globalThis.extensaoIftoSicafRodando) return
  globalThis.extensaoIftoSicafRodando = true
  const regras = globalThis.ExtensaoIFTO.sicaf
  // v0.44.0 (spec juntar-pedir-ao-fundo): comum/recado-fundo.js; a falha continua virando erro, como antes.
  const enviar = recado => globalThis.ExtensaoIFTO.recadoFundo.pedir(recado).then(resposta => { if (resposta && resposta.recadoFalhou) throw new Error(resposta.erro); return resposta })
  const { esperar } = globalThis.ExtensaoIFTO.sei // v0.43.2 (refactor): ajuda comum (comum/sei.js)
  // v0.55.0 (spec consulta-habilitacao-licitacao, etapa 2): captura do PDF em sites/sicaf/relatorio.js (a mesma dos outros relatórios e do Nível I).
  const { textoDosErros, pegarPdf: capturar } = globalThis.ExtensaoIFTO.sicafRelatorio
  const pegarPdf = (linha, limiteMs) => capturar(linha.link, limiteMs)

  const pedido = await enviar({ tipo: 'sicafQualCnpj' })
  if (!pedido || pedido.fim || !pedido.cnpj) return
  const { cnpj } = pedido
  mostrarAviso(`Extensão IFTO: buscando o SICAF do CNPJ ${regras.formatarCnpj(cnpj)} (${pedido.posicao + 1} de ${pedido.total}). Não feche esta aba.`)

  if (regras.paginaDoCompras(location.href) !== 'consulta') {
    // v0.37.0 (T299, teste do usuário, 26/11/2026): a página de entrada do SICAF (aberta pelo menu da Área de
    // Trabalho) ainda está preparando a sessão; sair dela na hora dava "Sessão expirada". Espera a página
    // terminar de carregar e mais uns segundos (3, e mais 3 a cada tentativa que deu "Sessão expirada").
    if (document.readyState !== 'complete') await new Promise(pronto => window.addEventListener('load', pronto, { once: true }))
    // v0.40.0 (pedido do usuário, 01/12/2026): pausas de 1 segundo (antes 3 s, mais 3 a cada "Sessão expirada").
    const segundos = Number(pedido.esperaEntrada) || 1
    console.info('[extensão IFTO] SICAF: entrada em', location.href.slice(0, 90), '- esperando', segundos, 'segundos')
    await esperar(segundos * 1000)
    location.href = regras.URL_CONSULTA_SICAF
    return
  }

  // A pesquisa costuma recarregar a página: o script desta página para e o da próxima continua.
  let saindo = false
  window.addEventListener('beforeunload', () => { saindo = true })

  try {
    let linha = linhaDoCnpj()
    if (!linha && !pedido.pesquisado) {
      await pesquisar()
      // Se a pesquisa não recarregar a página, o resultado aparece aqui mesmo.
      for (let vez = 0; vez < 60 && !linha && !saindo; vez++) { await esperar(500); linha = linhaDoCnpj() }
      if (saindo) return
    }
    // v0.26.10 (pedido de 19/11/2026, T94): depois que a página recarrega, o resultado pode demorar a
    // aparecer; espera até 15 segundos (ou uma mensagem de erro do SICAF) antes de desistir.
    for (let vez = 0; vez < 30 && !linha && !saindo && !textoDosErros(); vez++) { await esperar(500); linha = linhaDoCnpj() }
    if (saindo) return
    if (!linha) throw new Error(textoDosErros() || 'O SICAF não encontrou este CNPJ.')
    // v0.37.0 (T274, SICAF-falha-sistema.html): clicando logo que o resultado aparece, o SICAF às vezes responde
    // "Não foi possível realizar a operação devido a falha do sistema". Espera como uma pessoa e, com essa falha,
    // tenta de novo mais duas vezes, cada vez esperando mais.
    let bytes = null
    // v0.40.0 (pedido do usuário, 01/12/2026): 1 segundo antes de cada tentativa (antes 2,5 s, 6 s e 12 s).
    const ESPERAS = [1000, 1000, 1000]
    for (const [vez, espera] of ESPERAS.entries()) {
      await esperar(espera)
      if (saindo) return
      try {
        bytes = await pegarPdf(linhaDoCnpj() || linha)
        break
      } catch (falha) {
        if (!falha.deNovo || vez === ESPERAS.length - 1) throw falha
      }
    }
    // v0.55.0 (spec consulta-habilitacao-licitacao, etapa 2): outros relatórios da mesma linha, só quando pedidos.
    const relatorios = pedido.relatorios && pedido.relatorios.length ? await relatoriosExtras(pedido.relatorios) : undefined
    await enviar({ tipo: 'sicafPdf', cnpj, nome: linha.nome, arquivo: regras.paraBase64(bytes), relatorios })
  } catch (erro) {
    await enviar({ tipo: 'sicafPdf', cnpj, erro: erro.message })
  } finally {
    globalThis.extensaoIftoSicafRodando = false
  }
  // Mais um CNPJ: volta à pesquisa.
  const proximo = await enviar({ tipo: 'sicafQualCnpj' })
  if (proximo && !proximo.fim) location.href = regras.URL_CONSULTA_SICAF

  // ---------- Partes ----------
  // v0.55.0: depois de "Situação do Fornecedor", a mesma linha mostra os outros relatórios (links com estes finais de id).
  // Cada um tem o seu resultado ou erro: um que falha não derruba os outros.
  const LINK_DO_RELATORIO = { 'sicaf-ativas': 'relatorioOcorrenciasLink', 'sicaf-impeditivas': 'relatorioOcorrenciasImpeditivasLicitarVigenteLink', 'sicaf-indiretos': 'impedimentosIndiretosLink' }
  async function relatoriosExtras (ids) {
    const resultados = {}
    for (const id of ids) {
      const sufixo = LINK_DO_RELATORIO[id]
      try {
        let link = null
        for (let vez = 0; vez < 30 && !link && !saindo; vez++) { link = document.querySelector(`a[id$=":${sufixo}"]`); if (!link) await esperar(500) }
        if (!link) throw new Error('Não achei este relatório na página do SICAF.')
        let bytes = null
        for (let tentativa = 0; tentativa < 3 && !bytes; tentativa++) {
          await esperar(1000)
          try { bytes = await pegarPdf({ link: document.querySelector(`a[id$=":${sufixo}"]`) || link }) } catch (falha) { if (!falha.deNovo || tentativa === 2) throw falha }
        }
        resultados[id] = { arquivo: regras.paraBase64(bytes) }
        console.info('Extensão IFTO: habilitação SICAF:', id, 'recebido')
      } catch (erro) {
        console.warn('Extensão IFTO: habilitação SICAF:', id, 'falhou:', erro.message)
        resultados[id] = { erro: erro.message }
      }
    }
    return resultados
  }

  // Linha do resultado com o CNPJ pedido: "14.159.957/0006-02 - NOME" e o link "Situação do Fornecedor".
  function linhaDoCnpj () {
    for (const tr of document.querySelectorAll('[id$="fornecedores_data"] tr')) {
      // v0.17.5: só a primeira coluna (CNPJ - Razão Social); a linha inteira trazia "Relatórios" e o script do SICAF no nome.
      const rotulo = tr.querySelector('label.informacao') || tr.querySelector('td')
      const lida = rotulo && regras.lerLinhaDoResultado(rotulo.textContent)
      const link = tr.querySelector('a[id$=":detalharLink"]')
      if (lida && lida.cnpj === cnpj && link) return { ...lida, link }
    }
    return null
  }

  // Pessoa Jurídica, CNPJ no campo e Pesquisar (como a pessoa faria).
  async function pesquisar () {
    // v0.37.0 (teste do usuário, 26/11/2026): logo depois do login, a página "Situação do Fornecedor" só funciona
    // um pouco depois de terminar de carregar; mexer antes dá erro. Espera a página e mais 1 segundo (usuário).
    if (document.readyState !== 'complete') await new Promise(pronto => window.addEventListener('load', pronto, { once: true }))
    console.info('[extensão IFTO] SICAF: página da consulta carregada, esperando 1 segundo antes do CNPJ')
    await esperar(1000)
    const juridica = document.getElementById('form:pesq:tipoPessoaPesquisa:0')
    if (juridica && !juridica.checked) { juridica.click(); await esperar(1000) }
    const campo = document.getElementById('form:pesq:cnpjPesquisa')
    const botao = document.getElementById('form:pesq:botoesPesqPessoaId:btnPesquisar')
    if (!campo || !botao) throw new Error('Não encontrei o campo CNPJ na página do SICAF.')
    // v0.37.0 (T271): o campo tem máscara do próprio SICAF, que ao receber o foco reescreve o campo um pouco
    // depois e podia apagar o número ("Campo CNPJ inválido" com o campo vazio). Espera a máscara, escreve e
    // confere; só pesquisa com o número certo no campo.
    campo.focus()
    await esperar(400)
    for (const valor of [regras.formatarCnpj(cnpj), cnpj]) {
      campo.value = valor
      campo.dispatchEvent(new Event('input', { bubbles: true }))
      campo.dispatchEvent(new Event('keyup', { bubbles: true }))
      campo.dispatchEvent(new Event('change', { bubbles: true }))
      await esperar(400)
      if (regras.soDigitos(campo.value) === cnpj) break
    }
    if (regras.soDigitos(campo.value) !== cnpj) throw new Error('O campo CNPJ da página do SICAF não aceitou o número. Tente de novo; se repetir, pesquise à mão.')
    await enviar({ tipo: 'sicafPesquisei', cnpj })
    botao.click()
  }

  function mostrarAviso (mensagem) {
    globalThis.ExtensaoIFTO.avisoDoSite.criar({ nome: 'aviso-sicaf', tipoParar: 'sicafCancelar', titulo: 'Consulta do SICAF' }).textContent = mensagem
  }
})()
