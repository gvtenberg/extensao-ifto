// v0.40.0 (spec instrumento-cobranca, etapa 2, D26, D27): na lista de Instrumentos de Cobrança de um contrato
// (aba aberta pela busca do SEI), mostra todas as linhas, acha cada nota pelo número (empate: pelo valor), lê a
// página "Visualizar" de cada uma e monta o PDF com texto de verdade (D10). Nada é escrito no site.
(async function () {
  if (window.top !== window || globalThis.extensaoIftoBuscaIc) return
  globalThis.extensaoIftoBuscaIc = true
  const { instrumentoCobranca: regras, pdfTexto, sicaf } = globalThis.ExtensaoIFTO
  const { esperar, semZeros, noLimite } = globalThis.ExtensaoIFTO.ajudas
  // Firefox: content.fetch usa a sessão da página (o fetch do script da extensão pode ir sem ela).
  const buscar = globalThis.content && typeof globalThis.content.fetch === 'function' ? globalThis.content.fetch.bind(globalThis.content) : fetch

  // v0.40.1 (T351): criadas antes do primeiro await; usadas na busca logo abaixo (antes davam erro).
  const { linhasDaTabela, processando, titulosDaTabela, listaCarregada } = globalThis.ExtensaoIFTO.quadroContratos
  // v0.41.0: também antes do primeiro await (criadas depois, davam "can't access lexical declaration").
  const acharCaixa = () => document.querySelector('#crudTable_filter input[type="search"], input[type="search"][aria-controls="crudTable"]')
  const linhaTemNumero = (tr, chave) => [...tr.cells].some(td => semZeros(td.textContent).includes(chave))
  const pedido = await globalThis.ExtensaoIFTO.recadoFundo.pedirOuNada({ tipo: 'icQualBusca' }) // v0.44.0: comum/recado-fundo.js
  if (!pedido || pedido.fim) return
  // v0.41.1: pedido.salvo = a pessoa acabou de salvar o cadastro desta nota; o PDF vai para o SEI.
  const caixaDoAviso = aviso(pedido.salvo
    ? `Extensão IFTO: procurando o Instrumento de Cobrança da nota ${pedido.notas[0].numero} que você salvou, para levar o PDF ao SEI…`
    : `Extensão IFTO: procurando o Instrumento de Cobrança de ${pedido.notas.length === 1 ? 'nota ' + pedido.notas[0].numero : pedido.notas.length + ' notas'}. Não feche esta aba; se a nota ainda não tiver Instrumento de Cobrança, esta aba vira a tela de cadastro.`)
  const resposta = { tipo: 'icResultado', id: pedido.id, resultados: {} }
  try {
    const filtrada = location.search.replace(/^\?/, '') !== ''
    // v0.41.0 (usuário, 02/12/2026): procura cada nota pelo número na caixa "Pesquisar..." do site (a lista mostra só
    // uma página e o site é lento para mostrar todas). Sem a caixa, lê a lista inteira como antes.
    // v0.41.0 (usuário, 02/12/2026): não espera a lista carregar: digita assim que a caixa aparece.
    const caixa = await esperarCaixa()
    const todas = caixa ? null : await lerLinhasDaLista()
    for (const nota of pedido.notas) {
      const curta = caixa && semZeros(nota.numero).length < 3
      const achado = curta ? await acharCurta(caixa, nota) : acharNa(todas || await pesquisar(caixa, nota.numero), nota)
      if (achado.nenhum) { resposta.resultados[nota.notaId] = { nenhum: true, filtrada }; continue }
      if (achado.varios) { resposta.resultados[nota.notaId] = { erro: `Há ${achado.varios.length} Instrumentos de Cobrança com o número ${nota.numero} neste contrato. Confira no site qual é o da nota.` }; continue }
      try {
        resposta.resultados[nota.notaId] = await pdfDoIc(achado.ic, nota)
      } catch (erro) {
        resposta.resultados[nota.notaId] = { erro: erro.message }
      }
    }
  } catch (erro) {
    resposta.erro = erro.message
  }
  // v0.41.1 (usuário, 02/12/2026): a sessão pode vencer no meio da busca, e o site responde com a página de entrada
  // (a lista vazia pareceria "sem Instrumento"). Nesse caso recarrega a aba: o fundo vê a entrada, clica em
  // "Entrar com gov.br" e, depois da entrada, a busca deste contrato recomeça.
  if (await sessaoVencida()) { location.reload(); return }
  const entrega = await globalThis.ExtensaoIFTO.recadoFundo.pedirOuNada(resposta)
  if (pedido.salvo) {
    const numero = pedido.notas[0].numero
    caixaDoAviso.textContent = entrega && entrega.levado
      ? `Extensão IFTO: o PDF do Instrumento de Cobrança da nota ${numero} foi para o SEI. Confira lá e confirme para pôr no Anexo.`
      : entrega && entrega.semSei
        ? `Extensão IFTO: não encontrei o processo ${entrega.processo} aberto no SEI. Abra o processo no SEI e recarregue esta página (F5) para a extensão levar o PDF da nota ${numero}.`
        : `Extensão IFTO: não encontrei na lista o Instrumento de Cobrança da nota ${numero}${entrega && entrega.erro ? ' (' + entrega.erro + ')' : ''}. Se você ainda não salvou, salve; se salvou, recarregue esta página (F5).`
    setTimeout(() => caixaDoAviso.getRootNode().host.remove(), 20000)
  } else if (entrega && entrega.fim && pedido.total === 1 && Object.values(resposta.resultados).some(achado => achado.nenhum)) {
    // v0.60.5: esta aba espera o SEI ler a nota (com PDF em imagem demora) e abrir o cadastro; demorou = um botão.
    caixaDoAviso.textContent = 'Ainda não há Instrumento de Cobrança desta nota. Lendo a nota no SEI para abrir o cadastro…'
    setTimeout(() => {
      const abrir = globalThis.ExtensaoIFTO.ajudas.criarElemento('button', { type: 'button', className: 'acao', textContent: 'Abrir o cadastro sem preencher', onclick: () => { location.href = regras.enderecoCadastro(pedido.id) } })
      caixaDoAviso.replaceChildren('A leitura está demorando. Confira a aba do SEI. ', abrir)
    }, 90000)
  }

  function acharNa ({ linhas, cabecalhos }, nota) {
    return regras.acharIc(linhas.map(linha => regras.lerLinhaDaLista(linha.celulas, cabecalhos, linha.ver)), nota)
  }
  // v0.41.1 (usuário, 02/12/2026): a caixa "Pesquisar..." do site só pesquisa com 3 caracteres ou mais; nota de 1 a
  // 99 não era achada. Então limpa a caixa, filtra a Situação "Pendente" (poucas linhas) e lê a lista; sem a nota
  // ali (pode estar paga, analisada…), tira o filtro e lê a lista inteira. No fim, o filtro volta a "-".
  async function acharCurta (caixa, nota) {
    const situacao = document.getElementById('filter_situacao')
    if (caixa.value) { caixa.value = ''; for (const tipo of ['input', 'keyup', 'change']) caixa.dispatchEvent(new Event(tipo, { bubbles: true })); await esperarRecarga() }
    const filtrar = async valor => { if (!situacao || situacao.value === valor) return; situacao.value = valor; situacao.dispatchEvent(new Event('change', { bubbles: true })); await esperarRecarga() }
    try {
      if (situacao && [...situacao.options].some(opcao => opcao.value === 'PEN')) {
        await filtrar('PEN')
        const achado = acharNa(await lerLinhasDaLista(), nota)
        if (!achado.nenhum) return achado
      }
      await filtrar('')
      return acharNa(await lerLinhasDaLista(), nota)
    } finally {
      await filtrar('')
    }
  }
  // A caixa "Pesquisar..." (ou null quando a lista abriu sem ela: lê a lista inteira).
  async function esperarCaixa () {
    for (let vez = 0; vez < 240; vez++) {
      const caixa = acharCaixa()
      if (caixa) return caixa
      if (listaCarregada()) return null
      await esperar(500)
    }
    throw new Error('A lista de Instrumentos de Cobrança não terminou de abrir (2 minutos): o Contratos.gov.br pode estar lento ou fora do ar.')
  }
  // Digitada antes de a lista terminar de abrir, a primeira carga (sem filtro) pode chegar depois da pesquisa: só
  // lê quando todas as linhas têm o número procurado (ou não há linha); senão pesquisa de novo (a cada 10 s).
  async function pesquisar (caixa, numero) {
    const chave = semZeros(numero)
    const digitar = () => {
      caixa.value = String(numero)
      for (const tipo of ['input', 'keyup', 'change']) caixa.dispatchEvent(new Event(tipo, { bubbles: true }))
    }
    digitar()
    await esperarRecarga()
    for (let vez = 0; vez < 240; vez++) {
      await esperarTabela()
      const linhas = linhasDaTabela()
      if (!chave || linhas.every(tr => linhaTemNumero(tr, chave))) {
        await esperar(1000)
        if (!processando()) return linhasLidas()
      } else if (vez % 20 === 19) {
        caixa.value = ''
        digitar()
      }
      await esperar(500)
    }
    throw new Error('A lista de Instrumentos de Cobrança não respondeu à pesquisa (2 minutos): o Contratos.gov.br pode estar lento.')
  }
  function linhasLidas () {
    const cabecalhos = titulosDaTabela()
    const linhas = linhasDaTabela().map(tr => {
      const link = tr.querySelector('a[href*="/instrumento-cobranca/"][href$="/show"]')
      return { celulas: [...tr.cells].map(td => td.textContent.replace(/\s+/g, ' ').trim()), ver: link ? link.href : '' }
    })
    return { linhas, cabecalhos }
  }

  // A tabela vem do site depois de abrir (cada pedido dela demora uns 3 segundos). Mostra "Todos" e lê.
  async function lerLinhasDaLista () {
    await esperarTabela()
    const info = document.getElementById('crudTable_info')
    const total = info ? Number(((/de\s+([\d.]+)\s+registro/i.exec(info.textContent) || [])[1] || '').replace(/\./g, '')) : NaN
    const tamanho = document.querySelector('select[name="crudTable_length"]')
    if (tamanho && !(total <= linhasDaTabela().length) && [...tamanho.options].some(opcao => opcao.value === '-1') && tamanho.value !== '-1') {
      tamanho.value = '-1'
      tamanho.dispatchEvent(new Event('change', { bubbles: true }))
      await esperarRecarga()
    }
    return linhasLidas()
  }
  async function esperarTabela () {
    for (let vez = 0; vez < 240; vez++) {
      if (listaCarregada()) return
      await esperar(500)
    }
    throw new Error('A lista de Instrumentos de Cobrança não terminou de abrir (2 minutos): o Contratos.gov.br pode estar lento ou fora do ar.')
  }
  async function esperarRecarga () {
    let viu = false
    for (let vez = 0; vez < 240; vez++) {
      await esperar(500)
      if (processando()) viu = true
      else if (viu || vez >= 12) return esperar(500)
    }
    throw new Error('A lista de Instrumentos de Cobrança não respondeu à pesquisa (2 minutos): o Contratos.gov.br pode estar lento.')
  }

  async function sessaoVencida () {
    try {
      // Sessão vencida: o site manda para a página de entrada (/login).
      return /\/login\b/.test((await noLimite('O Contratos.gov.br', () => buscar(location.href, { credentials: 'include' }), 30000)).url)
    } catch (erro) { return false }
  }

  // Página "Visualizar": pares campo/valor da tabela principal; valor com tabela vira cabeçalho + linhas; links
  // (Baixar Arquivo, Editar) seguem para o PDF. v0.41.1: o PDF copia a impressão da página (paragrafosDoIc).
  async function pdfDoIc (ic, nota) {
    if (ic.ver && new URL(ic.ver, location.href).origin !== location.origin) ic.ver = '' // v0.55.1: só o próprio site
    if (!ic.ver) throw new Error(`Encontrei o Instrumento de Cobrança ${ic.numero}, mas sem o botão "Visualizar".`)
    // v0.66.2: com limite. O sinal não vai no pedido: o content.fetch do Firefox não aceita o da extensão.
    const texto = await noLimite('O Contratos.gov.br', async () => {
      const pagina = await buscar(ic.ver, { credentials: 'include' })
      if (!pagina.ok) throw new Error(`O Contratos.gov.br não abriu o Instrumento de Cobrança ${ic.numero} (erro ${pagina.status}).`)
      return pagina.text()
    })
    const html = new DOMParser().parseFromString(texto, 'text/html')
    const tabela = html.querySelector('main table.table')
    if (!tabela || !tabela.tBodies[0]) throw new Error(`Não consegui ler a página do Instrumento de Cobrança ${ic.numero}.`)
    const limpo = no => (no ? no.textContent : '').replace(/\s+/g, ' ').trim()
    const absoluto = href => { try { return new URL(href, ic.ver).href } catch (erro) { return '' } }
    const pares = [...tabela.tBodies[0].rows].filter(tr => tr.cells.length >= 2).map(tr => {
      const interna = tr.cells[1].querySelector('table')
      const links = [...tr.cells[1].querySelectorAll('a[href]')].filter(a => /^https?:/.test(absoluto(a.getAttribute('href')))).map(a => ({ texto: limpo(a), endereco: absoluto(a.getAttribute('href')) }))
      if (!interna) return { campo: limpo(tr.cells[0]), valor: limpo(tr.cells[1]), links }
      const cabecalho = [...interna.querySelectorAll('thead th')].map(limpo)
      const linhas = [...(interna.tBodies[0] || interna).rows].filter(linha => !linha.closest('thead')).map(linha => [...linha.cells].map(limpo)).filter(linha => linha.some(Boolean))
      return { campo: limpo(tr.cells[0]), valor: '', tabela: { cabecalho, linhas }, links }
    })
    if (!pares.some(par => /^N[úu]mero/i.test(par.campo))) throw new Error(`Não consegui ler a página do Instrumento de Cobrança ${ic.numero}.`)
    const editar = (pares.find(par => /^A[çc][õo]es/i.test(par.campo)) || { links: [] }).links.map(link => link.endereco).find(endereco => /\/edit\b/.test(endereco)) || ic.ver.replace(/\/show\b.*$/, '/edit')
    const cabecalho = [...html.querySelectorAll('.header-sign .header-title .header-title')].map(limpo).filter(Boolean)
    const lista = absoluto((html.querySelector('.br-breadcrumb .crumb:not(.home) a[href]') || { getAttribute: () => '' }).getAttribute('href'))
    const paragrafos = regras.paragrafosDoIc(pares, { endereco: ic.ver, editar, lista, cabecalho })
    const bytes = pdfTexto.gerarPdf(paragrafos, { titulo: 'Visualizar Instrumentos de cobrança :: Contratos.gov.br', ...regras.folhaDoPdfIc(ic.ver) })
    const valorDe = nome => { const par = pares.find(item => item.campo.replace(/:$/, '').trim() === nome); return par ? [].concat(par.valor).join(' ') : '' }
    return { arquivo: sicaf.paraBase64(bytes), nomeDoArquivo: regras.nomeDoArquivoIc(nota.numero), numero: ic.numero, situacao: ic.situacao || valorDe('Situação'), valor: valorDe('Valor Faturado') || ic.valor, ver: ic.ver }
  }

  function aviso (mensagem) {
    const caixa = globalThis.ExtensaoIFTO.avisoDoSite.criarAviso({ nome: 'aviso-ic', tipoParar: 'icCancelar', titulo: 'Instrumento de Cobrança', topo: true })
    caixa.textContent = mensagem
    return caixa
  }
})()
