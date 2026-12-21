// v0.55.0 (spec consulta-habilitacao-licitacao, etapa 6, D16): Comprovante de Inscrição e de Situação Cadastral da Receita,
// aberto pela fila da consulta de habilitação. Digita o CNPJ; a pessoa resolve o captcha (hCaptcha) e clica em Consultar;
// na página do comprovante, lê os dados (a extensão monta o PDF, D13). Não tenta resolver o captcha e não lê o porte:
// quem confere é a pessoa, no arquivo.
(async function () {
  if (globalThis.extensaoIftoReceitaRodando) return
  globalThis.extensaoIftoReceitaRodando = true
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const { ajudas: { esperar } } = ExtensaoIFTO
  const log = ExtensaoIFTO.registro.criar('habilitação, Receita')
  const pedido = await ExtensaoIFTO.recadoFundo.pedir({ tipo: 'habilitacaoQualPagina' })
  if (!pedido || pedido.fim || !pedido.documento) return
  const mostrado = ExtensaoIFTO.regrasSicafCnpj.formatarCnpj(pedido.documento)
  ExtensaoIFTO.avisoDoSite.criarAviso({ nome: 'aviso-receita', tipoParar: 'habilitacaoCancelar', titulo: 'Consulta de habilitação' }).textContent = `Extensão IFTO: o CNPJ ${mostrado} já está no campo. Resolva o desafio (captcha) e clique em "Consultar". Não feche esta aba.`
  const { entregarPagina } = ExtensaoIFTO.recadoFundo

  const fim = Date.now() + (pedido.esperaMs || 300000)
  let digitou = false
  while (Date.now() < fim) {
    const comprovante = document.querySelector('app-cnpj-comprovante table.main-table')
    if (comprovante) {
      await esperar(1000) // a página termina de montar o comprovante
      const secoes = lerSecoes(document.querySelector('app-cnpj-comprovante'))
      log('comprovante lido:', secoes.length, 'campos')
      return entregarPagina({ secoes, endereco: location.href })
    }
    const campo = document.querySelector('app-emissao-comprovante-inscricao input[type="text"]')
    if (campo && !digitou && !campo.value) { ExtensaoIFTO.ajudas.escreverNoCampo(campo, mostrado); digitou = true; log('CNPJ digitado; espero o captcha') }
    await esperar(500)
  }
  log.erro('passou do tempo de espera')
  return entregarPagina({ erro: 'Passou do tempo de espera. Resolva o desafio (captcha) e clique em "Consultar" mais depressa, ou tente de novo.' })

  // Cada quadro do comprovante: título e linhas. A página repete o comprovante para a impressão (folhas 1/3, 2/3, 3/3):
  // vale a primeira vez de cada título. Os códigos de barras e QR não entram.
  function lerSecoes (raiz) {
    const celulas = [...raiz.querySelectorAll('td.section')]
      .map(celula => ({ celula, titulo: ((celula.querySelector('.section-title') || {}).textContent || '').replace(/\s+/g, ' ').trim() }))
      .filter(({ titulo }) => titulo && !/C[ÓO]DIGO (QR|DE BARRAS)/i.test(titulo))
    const secoes = ExtensaoIFTO.ajudas.semRepetir(celulas, item => item.titulo).map(({ celula, titulo }) => ({
      titulo,
      linhas: [...celula.querySelectorAll('.section-data')].flatMap(dado => (dado.innerText || dado.textContent || '').split('\n')).map(linha => linha.replace(/\s+/g, ' ').trim()).filter(Boolean)
    }))
    const emissao = (raiz.textContent || '').replace(/\s+/g, ' ').match(/Emitido no dia\s*\d{2}\/\d{2}\/\d{4}\s*às\s*\d{2}:\d{2}:\d{2}\s*\(data e hora de Brasília\)/)
    if (emissao) secoes.push({ titulo: 'EMISSÃO', linhas: [emissao[0]] })
    return secoes
  }
})()
