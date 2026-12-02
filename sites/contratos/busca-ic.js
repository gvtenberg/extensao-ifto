// v0.40.0 (spec instrumento-cobranca, etapa 2, D26, D27): na lista de Instrumentos de Cobrança de um contrato
// (aba aberta pela busca do SEI), mostra todas as linhas, acha cada nota pelo número (empate: pelo valor), lê a
// página "Visualizar" de cada uma e monta o PDF com texto de verdade (D10). Nada é escrito no site.
(async function () {
  if (window.top !== window || globalThis.extensaoIftoBuscaIc) return
  globalThis.extensaoIftoBuscaIc = true
  const { instrumentoCobranca: regras, pdfTexto, sicaf } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))
  // Firefox: content.fetch usa a sessão da página (o fetch do script da extensão pode ir sem ela).
  const buscar = globalThis.content && typeof globalThis.content.fetch === 'function' ? globalThis.content.fetch.bind(globalThis.content) : fetch

  // v0.40.1 (T351): criadas antes do primeiro await; usadas na busca logo abaixo (antes davam erro).
  const linhasDaTabela = () => [...document.querySelectorAll('#crudTable tbody tr')].filter(tr => !tr.querySelector('.dataTables_empty') && tr.cells.length > 3)
  const processando = () => { const caixa = document.getElementById('crudTable_processing'); return Boolean(caixa && caixa.offsetParent !== null && getComputedStyle(caixa).display !== 'none') }
  const pedido = await navegador.runtime.sendMessage({ tipo: 'icQualBusca' }).catch(() => null)
  if (!pedido || pedido.fim) return
  aviso(`Extensão IFTO: procurando o Instrumento de Cobrança de ${pedido.notas.length === 1 ? 'nota ' + pedido.notas[0].numero : pedido.notas.length + ' notas'}. Não feche esta aba; no fim ela fecha sozinha.`)
  const resposta = { tipo: 'icResultado', id: pedido.id, resultados: {} }
  try {
    const { linhas, cabecalhos } = await lerLinhas()
    const lidas = linhas.map(linha => regras.lerLinhaDaLista(linha.celulas, cabecalhos, linha.ver))
    const filtrada = location.search.replace(/^\?/, '') !== ''
    for (const nota of pedido.notas) {
      const achado = regras.acharIc(lidas, nota)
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
  await navegador.runtime.sendMessage(resposta).catch(() => null)

  // A tabela vem do site depois de abrir (cada pedido dela demora uns 3 segundos). Mostra "Todos" e lê.
  async function lerLinhas () {
    await esperarTabela()
    const info = document.getElementById('crudTable_info')
    const total = info ? Number(((/de\s+([\d.]+)\s+registro/i.exec(info.textContent) || [])[1] || '').replace(/\./g, '')) : NaN
    const tamanho = document.querySelector('select[name="crudTable_length"]')
    if (tamanho && !(total <= linhasDaTabela().length) && [...tamanho.options].some(opcao => opcao.value === '-1') && tamanho.value !== '-1') {
      tamanho.value = '-1'
      tamanho.dispatchEvent(new Event('change', { bubbles: true }))
      await esperarRecarga()
    }
    const cabecalhos = [...document.querySelectorAll('#crudTable thead th')].map(th => th.textContent.replace(/\s+/g, ' ').trim())
    const linhas = linhasDaTabela().map(tr => {
      const link = tr.querySelector('a[href*="/instrumento-cobranca/"][href$="/show"]')
      return { celulas: [...tr.cells].map(td => td.textContent.replace(/\s+/g, ' ').trim()), ver: link ? link.href : '' }
    })
    return { linhas, cabecalhos }
  }
  async function esperarTabela () {
    for (let vez = 0; vez < 120; vez++) {
      if (document.getElementById('crudTable') && !processando() && (linhasDaTabela().length || document.querySelector('#crudTable .dataTables_empty'))) return
      await esperar(500)
    }
    throw new Error('A lista de Instrumentos de Cobrança não terminou de abrir (60 segundos).')
  }
  async function esperarRecarga () {
    let viu = false
    for (let vez = 0; vez < 120; vez++) {
      await esperar(500)
      if (processando()) viu = true
      else if (viu || vez >= 12) return esperar(500)
    }
    throw new Error('A lista de Instrumentos de Cobrança não mostrou todas as linhas (60 segundos).')
  }

  // Página "Visualizar": pares campo/valor da tabela principal; valor com tabela vira uma linha por linha dela.
  async function pdfDoIc (ic, nota) {
    if (!ic.ver) throw new Error(`Achei o Instrumento de Cobrança ${ic.numero}, mas sem o botão "Visualizar".`)
    const pagina = await buscar(ic.ver, { credentials: 'include' })
    if (!pagina.ok) throw new Error(`O Contratos.gov.br não abriu o Instrumento de Cobrança ${ic.numero} (erro ${pagina.status}).`)
    const html = new DOMParser().parseFromString(await pagina.text(), 'text/html')
    const tabela = html.querySelector('main table.table')
    if (!tabela || !tabela.tBodies[0]) throw new Error(`Não consegui ler a página do Instrumento de Cobrança ${ic.numero}.`)
    const pares = [...tabela.tBodies[0].rows].filter(tr => tr.cells.length >= 2).map(tr => {
      const interna = tr.cells[1].querySelector('table')
      const valor = interna
        ? [...interna.rows].map(linha => [...linha.cells].map(celula => celula.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' – ')).filter(Boolean)
        : tr.cells[1].textContent.replace(/\s+/g, ' ').trim()
      return { campo: tr.cells[0].textContent.replace(/\s+/g, ' ').trim(), valor }
    })
    if (!pares.some(par => /^N[úu]mero/i.test(par.campo))) throw new Error(`Não consegui ler a página do Instrumento de Cobrança ${ic.numero}.`)
    const bytes = pdfTexto.gerarPdf(regras.paragrafosDoIc(pares, { endereco: ic.ver }), { titulo: 'Instrumento de Cobrança ' + ic.numero })
    const valorDe = nome => { const par = pares.find(item => item.campo.replace(/:$/, '').trim() === nome); return par ? [].concat(par.valor).join(' ') : '' }
    return { arquivo: sicaf.paraBase64(bytes), nomeDoArquivo: regras.nomeDoArquivoIc(nota.numero), numero: ic.numero, situacao: ic.situacao || valorDe('Situação'), valor: valorDe('Valor Faturado') || ic.valor, ver: ic.ver }
  }

  function aviso (mensagem) {
    const hospedeiro = document.createElement('div')
    hospedeiro.dataset.extensaoIfto = 'aviso-ic'
    const caixa = document.createElement('div')
    hospedeiro.attachShadow({ mode: 'open' }).append(caixa)
    caixa.textContent = mensagem
    caixa.setAttribute('style', 'position:fixed;z-index:2147483000;bottom:12px;left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 32px));padding:12px 14px;border-radius:10px;background:#fff;color:#1B2420;border:2px solid #1E5E33;box-shadow:0 6px 20px rgba(0,0,0,.2);font:14px/1.5 system-ui,sans-serif;')
    document.documentElement.append(hospedeiro)
  }
})()
