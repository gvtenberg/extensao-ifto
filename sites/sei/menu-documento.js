// v0.36.0: opções da extensão no menu do ícone do documento na árvore (saiu de lista-direcao.js, para servir
// também a "Duplicar documento"). Cada função registra { nome, primeira, ligada(), opcoes(lida, documento) },
// e opcoes devolve [{ texto, aoClicar }]. v0.61.0: doProcesso() devolve as opções do menu do ícone do PROCESSO,
// na ordem do campo "ordem". Só na página principal do SEI.
(function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('Menu do documento') // v0.49.0 (spec mensagens-console)
  if (window.top !== window) return
  const ExtensaoIFTO = globalThis.ExtensaoIFTO
  const funcoes = []

  // Documentos de pastas fechadas não vêm com a árvore. v0.41.0 (usuário, 02/12/2026): "Abrir todas as Pastas"
  // demorava muito nos processos grandes; agora abre só as pastas fechadas logo antes da aberta (até 2), uma por vez,
  // com o mesmo pedido que o SEI faz ao clicar na pasta (só leitura). pasta: abrir só esta (número).
  const PASTAS_ANTERIORES = 2
  // As pastas do processo (número → endereço e documentos), pelo script do quadro da árvore; null se não der para ler.
  function lerPastasDaArvore (html) {
    let documentoDaArvore
    try { documentoDaArvore = html ? ExtensaoIFTO.seiPedidos.lerHtml(html) : document.getElementById('ifrArvore').contentDocument } catch (erro) { return null }
    if (!documentoDaArvore) return null
    return { documentoDaArvore, pastas: ExtensaoIFTO.sei.lerPastasDoDocumento(documentoDaArvore) }
  }
  const numerosDasPastas = () => Object.keys((lerPastasDaArvore() || {}).pastas || {}).map(Number).sort((a, b) => a - b)
  // Pastas do processo sem nenhum documento na árvore lida.
  const pastasFechadas = documentos => {
    const abertas = new Set(documentos.map(doc => ExtensaoIFTO.sei.numeroDaPasta(doc.pasta)))
    return numerosDasPastas().filter(numero => !abertas.has(numero))
  }
  // Documento sem pasta vai para o fim.
  const posicaoDaPasta = doc => ExtensaoIFTO.sei.numeroDaPasta(doc.pasta) || Infinity

  // v0.59.0 (spec ordens-bancarias-pendentes): desde = abre da pasta N até o fim, todas as que faltam; aqui uma pasta
  // que não abre (ou a árvore que não dá para ler) para a leitura. html: página da árvore lida de novo no SEI.
  // aoAbrir(numero da vez, total, pasta); continua() falso: devolve null.
  async function arvoreCompleta (lida, pasta = null, { desde = 0, html = '', aoAbrir = () => {}, continua = () => true } = {}) {
    const daArvore = lerPastasDaArvore(html)
    if (!daArvore) {
      if (desde) throw new Error('não consegui ler as pastas do processo')
      return lida
    }
    const { documentoDaArvore, pastas } = daArvore
    const { sei, seiPedidos, documentosPagamento } = ExtensaoIFTO
    const jaAbertas = new Set(lida.documentos.map(posicaoDaPasta))
    const numeros = desde
      ? Object.keys(pastas).map(Number).filter(numero => numero >= desde && !jaAbertas.has(numero)).sort((a, b) => b - a)
      : pasta ? [pasta] : sei.pastasParaAbrir(Object.keys(pastas), lida.documentos.filter(doc => doc.link).map(doc => doc.pasta), PASTAS_ANTERIORES)
    const campoArvore = documentoDaArvore.getElementById('hdnArvore')
    let documentos = lida.documentos
    for (const [i, numero] of numeros.entries()) {
      if (!continua()) return null
      if (!pastas[numero] || !pastas[numero].link) {
        if (desde) throw new Error(`o SEI não deu o endereço da pasta ${numero} do processo`)
        continue
      }
      aoAbrir(i + 1, numeros.length, numero)
      const corpo = documentosPagamento.montarCorpo([['hdnPastaAtual', 'PASTA' + numero], ['hdnProtocolos', pastas[numero].protocolos], ['hdnArvore', campoArvore ? campoArvore.value : '']])
      const { html } = await seiPedidos.pedirAoSei(pastas[numero].link, corpo)
      if (!/infraArvoreNo\(/.test(html)) throw new Error(`o SEI não abriu a pasta ${numero} do processo`)
      // A resposta da pasta pode vir com as aspas em código de página (&#39;, &quot;): o SEI a lê já convertida.
      const texto = html.replace(/\r/g, '').replace(/&#0*39;|&apos;/g, "'").replace(/&quot;/g, '"') + '\n'
      // Documento que já estava na árvore sem o endereço do arquivo fica com o da pasta (nota 9583, 02/12/2026).
      const daPasta = sei.lerArvore(texto).documentos.map(doc => documentos.find(outro => outro.id === doc.id && outro.link) || doc)
      const semEndereco = daPasta.find(doc => !doc.link)
      if (semEndereco) {
        const posicao = texto.indexOf('"' + semEndereco.id + '"')
        log.erro(`a pasta ${numero} veio sem o endereço do arquivo de "${semEndereco.rotulo}". Trecho da resposta do SEI:`, texto.slice(Math.max(0, posicao - 60), posicao + 900).replace(/infra_hash=\w+/g, 'infra_hash=…'))
      }
      documentos = [...daPasta, ...documentos.filter(doc => !daPasta.some(outro => outro.id === doc.id))]
    }
    // Pela ordem das pastas (a que já estava aberta pode ser mais antiga que uma lida agora).
    if (desde) documentos = [...documentos].sort((a, b) => posicaoDaPasta(a) - posicaoDaPasta(b) || 0)
    return { ...lida, documentos }
  }
  // v0.62.0 (spec enviar-empenhos-fornecedores): abre uma pasta e devolve a árvore com os documentos dela, na ordem das
  // pastas; null se ela não abriu (arvoreCompleta pula em silêncio a pasta sem endereço e a árvore que não dá para ler).
  async function abrirPasta (lida, numero) {
    const nova = await arvoreCompleta(lida, numero)
    if (!nova.documentos.some(doc => posicaoDaPasta(doc) === numero && doc.link)) return null
    return { ...nova, documentos: [...nova.documentos].sort((a, b) => posicaoDaPasta(a) - posicaoDaPasta(b) || 0) }
  }

  async function acharDocumento (id) {
    let lida = ExtensaoIFTO.seiPedidos.arvoreAberta()
    if (!lida) return null
    // v0.55.7: o menu também vale no documento cancelado.
    const achar = () => [...lida.documentos, ...(lida.cancelados || [])].find(doc => doc.id === id)
    let documento = achar()
    if (!documento) {
      // O documento clicado está numa pasta que a pessoa abriu na árvore: abre só essa pasta.
      let pasta = null
      try {
        const div = document.getElementById('ifrArvore').contentDocument.getElementById('anchor' + id).closest('[id^="divPASTA"]')
        pasta = div ? Number(div.id.replace('divPASTA', '')) || null : null
      } catch (erro) { pasta = null }
      lida = await arvoreCompleta(lida, pasta)
      documento = achar()
    }
    return documento ? { lida, documento } : null
  }

  function opcaoDoMenu ({ texto, aoClicar }, nome, documentoDaArvore, menu) {
    const opcao = documentoDaArvore.createElement('a')
    opcao.href = '#'
    opcao.className = 'list-group-item d-flex flex-row clipboard-icon-focus'
    opcao.dataset.extensaoIfto = nome
    const marca = documentoDaArvore.createElement('span')
    marca.textContent = 'IFTO'
    // v0.43.0 (D10): etiqueta IFTO igual à das janelas (comum/quadro.js): 10 px, cantos de 4 px.
    marca.style.cssText = 'background:#1E5E33;color:#FFFFFF;font-size:10px;font-weight:700;line-height:1.4;padding:1px 4px;border-radius:4px;margin-right:4px;align-self:center'
    const rotulo = documentoDaArvore.createElement('span')
    rotulo.className = 'align-self-center'
    rotulo.textContent = texto
    opcao.append(marca, rotulo)
    opcao.addEventListener('click', evento => {
      evento.preventDefault()
      const fechar = menu.querySelector('.serialtip-close')
      if (fechar) fechar.click()
      aoClicar()
    })
    return opcao
  }
  function porNoProcesso (menu, grupo, documentoDaArvore) {
    for (const funcao of funcoes.filter(funcao => funcao.doProcesso && funcao.ligada())) {
      if (grupo.querySelector(`[data-extensao-ifto="${funcao.nome}"]`)) continue
      for (const opcao of funcao.doProcesso()) {
        const nova = opcaoDoMenu(opcao, funcao.nome, documentoDaArvore, menu)
        nova.dataset.ordem = funcao.ordem
        const depois = [...grupo.querySelectorAll('a[data-ordem]')].find(outra => Number(outra.dataset.ordem) > funcao.ordem)
        grupo.insertBefore(nova, depois || grupo.querySelector('.li-fechar'))
      }
    }
  }
  async function porOpcoes (menu, documentoDaArvore) {
    const doProcesso = menu.querySelector('.list-group[tipo="PROCESSO"]')
    if (doProcesso) return porNoProcesso(menu, doProcesso, documentoDaArvore)
    const grupo = menu.querySelector('.list-group[tipo="DOCUMENTO"]')
    const achado = /anchorImg(\d+)$/.exec(menu.getAttribute('data-serialtip-target') || '')
    if (!grupo || !achado) return
    // Cada função entra uma vez em cada menu (uma ligada depois entra na próxima vez que o menu abrir).
    const postas = new Set((menu.dataset.extensaoIftoMenu || '').split(' ').filter(Boolean))
    const novas = funcoes.filter(funcao => funcao.opcoes && funcao.ligada() && !postas.has(funcao.nome))
    if (!novas.length) return
    const marcar = () => { menu.dataset.extensaoIftoMenu = [...postas].join(' ') }
    for (const funcao of novas) postas.add(funcao.nome)
    marcar()
    let encontrado = null
    try { encontrado = await acharDocumento(achado[1]) } catch (erro) { log.erro('Menu do documento:', erro.message) }
    // Não deu para ler agora (SEI lento): tenta de novo na próxima vez que o menu abrir.
    if (!encontrado) {
      const agora = new Set((menu.dataset.extensaoIftoMenu || '').split(' ').filter(Boolean))
      for (const funcao of novas) agora.delete(funcao.nome)
      menu.dataset.extensaoIftoMenu = [...agora].join(' ')
      return
    }
    for (const funcao of novas) {
      const antes = (funcao.primeira && grupo.querySelector('a[data-extensao-ifto]')) || grupo.querySelector('.li-fechar')
      for (const opcao of funcao.opcoes(encontrado.lida, encontrado.documento)) grupo.insertBefore(opcaoDoMenu(opcao, funcao.nome, documentoDaArvore, menu), antes)
    }
  }

  let vigiando = false
  function registrar (funcao) {
    funcoes.push(funcao)
    const quadro = document.getElementById('ifrArvore')
    if (!quadro || vigiando) return
    vigiando = true
    const preparar = () => {
      let arvore = null
      try { arvore = quadro.contentDocument } catch (erro) { /* quadro em outra página */ }
      if (!arvore || !arvore.documentElement || arvore.documentElement.dataset.extensaoIftoMenu) return
      arvore.documentElement.dataset.extensaoIftoMenu = '1'
      // O menu só é montado quando a pessoa clica no ícone (também nos documentos de pastas abertas depois).
      const aoChegar = evento => {
        const icone = evento.target.closest && evento.target.closest('[data-serialtip]')
        if (!icone || !funcoes.some(funcao => funcao.ligada())) return
        const alvo = icone.getAttribute('data-serialtip')
        const menu = [...arvore.querySelectorAll('[data-serialtip-target]')].find(m => m.getAttribute('data-serialtip-target') === alvo)
        if (menu) porOpcoes(menu, arvore)
      }
      arvore.addEventListener('mousedown', aoChegar, true)
      arvore.addEventListener('click', aoChegar, true)
    }
    quadro.addEventListener('load', preparar)
    preparar()
  }

  // v0.55.2: árvore com as pastas de antes abertas; se o SEI não abrir, a mesma árvore (usado por Sicaf, Folha e empenhos).
  const arvoreCompletaOuMesma = lida => arvoreCompleta(lida).catch(erro => { log.erro('não consegui abrir as pastas fechadas:', erro && erro.message); return lida })

  // v0.57.2: processo longo sem Folha de Encaminhamento na pasta aberta: abre as pastas de antes (Sicaf e Folha).
  // abrir: como abrir (a árvore completa); o padrão volta a mesma árvore se o SEI não abrir.
  async function arvoreComFolha (lida, ehFolha, abrir = arvoreCompletaOuMesma) {
    if (!lida || !lida.linkAbrirPastas || lida.documentos.some(ehFolha)) return lida
    return { ...lida, documentos: (await abrir(lida)).documentos }
  }

  // v0.60.19: abre as pastas fechadas, da mais nova para a mais antiga, até achar o documento. O código interno só cresce:
  // pasta com todos os documentos anteriores a ele = ele não está no processo, e a procura para ali.
  async function arvoreAteDocumento (lida, id) {
    let atual = lida
    const achou = () => atual.documentos.some(doc => doc.id === id)
    const daPasta = numero => atual.documentos.filter(doc => posicaoDaPasta(doc) === numero)
    for (const numero of numerosDasPastas().reverse()) {
      if (achou()) break
      if (!daPasta(numero).some(doc => doc.link)) { atual = await arvoreCompleta(atual, numero); log('pasta', numero, 'aberta para achar o documento', id) }
      if (daPasta(numero).length && daPasta(numero).every(doc => Number(doc.id) < Number(id))) break
    }
    return atual
  }

  // v0.63.0: o mesmo, com as pastas abertas uma vez por árvore (Sicaf e "Enviar Processo"); se o SEI não abrir, a árvore.
  let ultimaCompleta = null
  async function arvoreComFolhaUmaVez (lida, ehFolha, registro = log) {
    const abrirUmaVez = async daArvore => {
      const chave = daArvore.idProcesso + ':' + daArvore.documentos.map(doc => doc.id).join(',')
      if (!ultimaCompleta || ultimaCompleta.chave !== chave) {
        ultimaCompleta = { chave, leitura: arvoreCompleta(daArvore).then(completa => completa.documentos) }
        ultimaCompleta.leitura.catch(() => { ultimaCompleta = null })
      }
      try {
        return { documentos: await ultimaCompleta.leitura }
      } catch (erro) {
        registro.erro('Não consegui abrir as pastas da árvore:', erro && erro.message)
        throw erro
      }
    }
    try { return await arvoreComFolha(lida, ehFolha, abrirUmaVez) } catch (erro) { return lida }
  }

  ExtensaoIFTO.menuDocumento = { registrar, posicaoDaPasta, arvoreComFolhaUmaVez, abrirPasta, arvoreAteDocumento, arvoreCompleta, numerosDasPastas, pastasFechadas, arvoreCompletaOuMesma, arvoreComFolha }
})()
