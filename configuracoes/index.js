// Página de configurações: cada escolha grava na hora no navegador (sem botão Gravar) e fica guardada.
(async function () {
  const { lerConfiguracoes, gravarConfiguracoes } = globalThis.ExtensaoIFTO.configuracoes
  const configuracoes = await lerConfiguracoes()
  // v0.54.6 (revisão): grava só o que ESTA página mudou, sobre o que está guardado agora; antes gravava a cópia inteira
  // lida na abertura e desfazia o que o SEI ou outra aba tinha gravado com esta página aberta (ex.: "Ligar de novo os estilos").
  let base = JSON.parse(JSON.stringify(configuracoes))
  async function gravar () {
    const instantaneo = JSON.parse(JSON.stringify(configuracoes))
    const guardado = await lerConfiguracoes()
    for (const chave of Object.keys(instantaneo)) if (JSON.stringify(instantaneo[chave]) !== JSON.stringify(base[chave])) guardado[chave] = instantaneo[chave]
    await gravarConfiguracoes(guardado)
    base = instantaneo
  }
  const aviso = document.getElementById('gravado')

  // v0.55.1: rodapé com o responsável; a versão acompanha a do manifest.json.
  const versaoDaExtensao = (globalThis.browser || globalThis.chrome).runtime.getManifest().version
  document.getElementById('rodape').textContent = `Guntemberg Oliveira · CGOC IFTO Campus Palmas · v${versaoDaExtensao} · 2026`

  // v0.28.0 (spec aviso-versao-sei, D2): SEI numa versão não testada: estado e botão para desativar ou ativar
  // de novo a extensão no SEI. Versão testada: o cartão não aparece.
  const { sei } = globalThis.ExtensaoIFTO
  async function mostrarSei () {
    const { versao, estado } = await sei.estadoAtualNoSei()
    document.getElementById('cartao-sei').hidden = estado === 'testado'
    document.getElementById('desativar-sei').hidden = estado === 'testado' || estado === 'desligada'
    document.getElementById('ativar-sei').hidden = estado !== 'desligada'
    document.getElementById('estado-sei').textContent = estado === 'desligada'
      ? `Extensão desativada no SEI (versão ${versao}, ainda não testada). Nenhuma função da extensão age no SEI.`
      : `Extensão ligada no SEI. O SEI está na versão ${versao}, ainda não testada: algumas funções podem não funcionar.`
  }
  for (const [id, ligada] of [['desativar-sei', false], ['ativar-sei', true]]) {
    document.getElementById(id).addEventListener('click', async () => {
      await sei.gravarEscolhaNoSei((await sei.estadoAtualNoSei()).versao, ligada)
      mostrarSei()
      mostrarAviso()
    })
  }
  mostrarSei()
  // v0.26.0: o aviso "Configuração gravada" aparece no canto e some sozinho.
  let some
  const mostrarAviso = () => {
    aviso.hidden = false
    clearTimeout(some)
    some = setTimeout(() => { aviso.hidden = true }, 2500)
  }

  // v0.26.0 (spec conferir-documento, D8): menu ao lado, um grupo por vez; o endereço (#sicaf, #compras…)
  // abre o grupo certo, também quando o SEI manda para cá.
  const grupos = [...document.querySelectorAll('.grupo[id]')].filter(g => g.parentElement.tagName === 'MAIN')
  function abrirGrupo () {
    const pedido = location.hash.slice(1)
    const grupo = grupos.find(g => g.id === pedido) || grupos[0]
    for (const g of grupos) g.classList.toggle('ativo', g === grupo)
    for (const link of document.querySelectorAll('nav a')) {
      if (link.getAttribute('href') === '#' + grupo.id) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    window.scrollTo(0, 0)
  }
  window.addEventListener('hashchange', abrirGrupo)
  abrirGrupo()

  // v0.26.0: "Minhas unidades": grava a cada mudança (ao sair do campo), sem botão Gravar.
  const { limparUnidades } = globalThis.ExtensaoIFTO.conferirDocumento
  const listaUnidades = document.getElementById('listaUnidades')
  const modeloUnidade = document.getElementById('modeloUnidade')
  async function gravarUnidades () {
    const unidades = [...listaUnidades.children].map(bloco => {
      const unidade = {}
      for (const campo of bloco.querySelectorAll('[data-campo]')) unidade[campo.dataset.campo] = campo.value
      return unidade
    })
    configuracoes.unidades = limparUnidades(unidades)
    await gravar()
    mostrarAviso()
  }
  function mostrarUnidade (unidade) {
    const bloco = modeloUnidade.content.firstElementChild.cloneNode(true)
    for (const campo of bloco.querySelectorAll('[data-campo]')) {
      const valor = unidade[campo.dataset.campo]
      campo.value = Array.isArray(valor) ? valor.join('\n') : (valor || '')
      campo.addEventListener('change', gravarUnidades)
    }
    bloco.querySelector('[data-acao="remover"]').addEventListener('click', () => {
      const sigla = bloco.querySelector('[data-campo="sigla"]').value.trim()
      if (sigla && !confirm('Remover a unidade ' + sigla + '?')) return
      bloco.remove()
      gravarUnidades()
    })
    listaUnidades.append(bloco)
    return bloco
  }
  for (const unidade of configuracoes.unidades) mostrarUnidade(unidade)
  document.getElementById('novaUnidade').addEventListener('click', () => {
    mostrarUnidade({}).querySelector('[data-campo="sigla"]').focus()
  })

  // v0.3.0: escolhas de uma opção só (ex.: lista de assinaturas: automática, sempre, desligada).
  for (const escolha of document.querySelectorAll('input[type="radio"]')) {
    escolha.checked = configuracoes[escolha.name] === escolha.value
    escolha.addEventListener('change', async () => {
      if (!escolha.checked) return
      configuracoes[escolha.name] = escolha.value
      await gravar()
      mostrarAviso()
    })
  }

  // v0.13.0: permissão do SICAF (Compras.gov.br e Downloads). O pedido tem de sair direto do clique.
  // v0.17.2: mais o site da consulta do Simples Nacional. v0.40.0: e o da Consulta Consolidada do TCU.
  const navegador = globalThis.browser || globalThis.chrome
  const pedidoSicaf = { origins: [...globalThis.ExtensaoIFTO.sicaf.ORIGENS_COMPRAS, ...globalThis.ExtensaoIFTO.simplesNacional.ORIGENS_SIMPLES, ...globalThis.ExtensaoIFTO.tcu.ORIGENS_TCU], permissions: ['downloads'] }
  const botaoSicaf = document.getElementById('permitirSicaf')
  const permitido = document.getElementById('sicafPermitido')
  const mostrarPermissao = sim => { botaoSicaf.hidden = sim; permitido.hidden = !sim }
  navegador.permissions.contains(pedidoSicaf).then(mostrarPermissao)
  botaoSicaf.addEventListener('click', () => {
    navegador.permissions.request(pedidoSicaf).then(mostrarPermissao)
  })
  // v0.55.0 (spec consulta-habilitacao-licitacao, D5a): permissão da consulta de habilitação (os sites do SICAF, Simples e
  // TCU, mais CGU, Portal da Transparência, Receita, CNJ e Downloads). O pedido sai direto do clique.
  const pedidoHabilitacao = { origins: [...pedidoSicaf.origins, ...globalThis.ExtensaoIFTO.habilitacao.ORIGENS_HABILITACAO], permissions: ['downloads'] }
  const botaoHabilitacao = document.getElementById('permitirHabilitacao')
  const habilitacaoPermitido = document.getElementById('habilitacaoPermitido')
  const mostrarHabilitacao = sim => { botaoHabilitacao.hidden = sim; habilitacaoPermitido.hidden = !sim }
  navegador.permissions.contains(pedidoHabilitacao).then(mostrarHabilitacao)
  botaoHabilitacao.addEventListener('click', () => {
    navegador.permissions.request(pedidoHabilitacao).then(mostrarHabilitacao).catch(erro => console.warn('Extensão IFTO: configurações: o navegador não deu a permissão:', erro.message))
  })
  // v0.54.0 (spec nota-imagem, etapa 3, D12): permissão do Portal da NF-e (opcional; o pedido sai direto do clique).
  const pedidoNotaSite = { origins: globalThis.ExtensaoIFTO.portalNfe.ORIGENS_PORTAL }
  const botaoNotaSite = document.getElementById('permitirNotaSite')
  const notaSitePermitido = document.getElementById('notaSitePermitido')
  const mostrarNotaSite = sim => { botaoNotaSite.hidden = sim; notaSitePermitido.hidden = !sim }
  navegador.permissions.contains(pedidoNotaSite).then(mostrarNotaSite)
  botaoNotaSite.addEventListener('click', () => {
    navegador.permissions.request(pedidoNotaSite).then(mostrarNotaSite).catch(erro => console.warn('Extensão IFTO: configurações: o navegador não deu a permissão:', erro.message))
  })
  // v0.19.0: permissão do Compras IFTO (só quem usa o Compras IFTO pede; D2 da spec compras-ifto-no-sei).
  const pedidoCompras = { origins: globalThis.ExtensaoIFTO.comprasIfto.ORIGENS_COMPRAS }
  const botaoCompras = document.getElementById('permitirCompras')
  const comprasPermitido = document.getElementById('comprasPermitido')
  const mostrarCompras = sim => { botaoCompras.hidden = sim; comprasPermitido.hidden = !sim }
  const { temAcessoProprio, anotarAcessoProprio } = globalThis.ExtensaoIFTO.impressao
  temAcessoProprio(navegador, pedidoCompras.origins, 'comprasIfto').then(mostrarCompras)
  botaoCompras.addEventListener('click', async () => {
    const sim = await navegador.permissions.request(pedidoCompras).catch(erro => { console.warn('Extensão IFTO: configurações: o navegador não deu a permissão:', erro.message); return false })
    if (sim) await anotarAcessoProprio(navegador, 'comprasIfto', true)
    mostrarCompras(sim)
  })
  // v0.56.0 (spec nomes-situacoes-apropriacao): permissão do Contratos.gov.br para os nomes das situações (o pedido sai direto do clique).
  const origensContratos = globalThis.ExtensaoIFTO.instrumentoCobranca.ORIGENS_CONTRATOS
  const botaoApropriacao = document.getElementById('permitirApropriacao')
  const apropriacaoPermitida = document.getElementById('apropriacaoPermitida')
  const mostrarApropriacao = sim => { botaoApropriacao.hidden = sim; apropriacaoPermitida.hidden = !sim }
  temAcessoProprio(navegador, origensContratos, 'contratos').then(mostrarApropriacao)
  botaoApropriacao.addEventListener('click', async () => {
    const sim = await navegador.permissions.request({ origins: origensContratos }).catch(erro => { console.warn('Extensão IFTO: configurações: o navegador não deu a permissão:', erro.message); return false })
    if (sim) await anotarAcessoProprio(navegador, 'contratos', true)
    mostrarApropriacao(sim)
  })
  // v0.39.0: impressão em paisagem em todos os sites (permissão opcional; o pedido sai direto do clique).
  const pedidoImpressao = { origins: globalThis.ExtensaoIFTO.impressao.ORIGENS_TODOS }
  const botaoImpressao = document.getElementById('permitirImpressao')
  const impressaoPermitida = document.getElementById('impressaoPermitida')
  // v0.39.0 (revisão): "Remover de todos os sites" desfaz a permissão.
  const removerImpressao = document.getElementById('removerImpressao')
  const mostrarImpressao = sim => { botaoImpressao.hidden = sim; impressaoPermitida.hidden = !sim; removerImpressao.hidden = !sim }
  navegador.permissions.contains(pedidoImpressao).then(mostrarImpressao)
  botaoImpressao.addEventListener('click', () => {
    navegador.permissions.request(pedidoImpressao).then(mostrarImpressao)
  })
  removerImpressao.addEventListener('click', async () => {
    await navegador.permissions.remove(pedidoImpressao).catch(erro => console.warn('Extensão IFTO: configurações: não consegui tirar a permissão de impressão:', erro.message))
    mostrarImpressao(await navegador.permissions.contains(pedidoImpressao))
  })

  // v0.21.3: entrada com SerproID no Gov.br. Ligar pede o acesso à página de entrada do Gov.br (o pedido sai
  // direto do clique); sem a permissão a opção não liga. Desligar retira o acesso.
  const pedidoGovBr = { origins: globalThis.ExtensaoIFTO.sicaf.ORIGENS_GOVBR }
  const caixaSerpro = document.getElementById('entrarComSerproId')
  caixaSerpro.checked = Boolean(configuracoes.entrarComSerproId) && await temAcessoProprio(navegador, pedidoGovBr.origins, 'govBr')
  caixaSerpro.addEventListener('change', async () => {
    let ligar = caixaSerpro.checked
    if (ligar) ligar = await navegador.permissions.request(pedidoGovBr).catch(erro => { console.warn('Extensão IFTO: configurações: o navegador não deu a permissão:', erro.message); return false })
    else await navegador.permissions.remove(pedidoGovBr).catch(erro => console.warn('Extensão IFTO: configurações: não consegui tirar a permissão do Gov.br:', erro.message))
    await anotarAcessoProprio(navegador, 'govBr', ligar)
    caixaSerpro.checked = ligar
    configuracoes.entrarComSerproId = ligar
    await gravar()
    mostrarAviso()
  })

  // v0.40.0 (spec instrumento-cobranca): ligar pede o acesso ao Contratos.gov.br (o pedido sai direto do clique);
  // sem a permissão a opção não liga. Desligar não retira o acesso (o sistema.gov.br também serve à impressão).
  const { instrumentoCobranca: regrasIc } = globalThis.ExtensaoIFTO
  const caixaIc = document.getElementById('instrumentoCobranca')
  caixaIc.checked = Boolean(configuracoes.instrumentoCobranca)
  // v0.40.0 (spec documentos-do-cnpj, D2–D5): documentos ao selecionar um CNPJ. Ainda não escolhidos: os de antes
  // (como na CGOC; o SEI grava a escolha certa da unidade na primeira vez que abre).
  const regrasSicaf = globalThis.ExtensaoIFTO.sicaf
  const caixasCnpj = [...document.querySelectorAll('[data-documento-cnpj]')]
  // v0.40.0 (revisão): ainda sem escolha gravada (atualizou e não abriu o SEI): tudo desmarcado e um aviso, em vez
  // de mostrar um palpite que o primeiro clique gravaria. O clique grava exatamente o que está na tela.
  const avisoDocumentosCnpj = document.getElementById('avisoDocumentosCnpj')
  const mostrarDocumentosCnpj = () => {
    const semEscolha = !String(configuracoes.documentosCnpj || '').trim()
    avisoDocumentosCnpj.hidden = !semEscolha
    const lista = semEscolha ? [] : regrasSicaf.documentosDoCnpj(configuracoes, globalThis.ExtensaoIFTO.sei.UNIDADE_CGOC)
    for (const caixa of caixasCnpj) caixa.checked = lista.includes(caixa.dataset.documentoCnpj)
  }
  mostrarDocumentosCnpj()
  const gravarDocumentosCnpj = () => {
    configuracoes.documentosCnpj = regrasSicaf.documentosEmTexto(caixasCnpj.filter(caixa => caixa.checked).map(caixa => caixa.dataset.documentoCnpj))
    avisoDocumentosCnpj.hidden = true
  }
  // Ligar ou desligar o Instrumento de Cobrança (pede o acesso ao Contratos.gov.br na hora do clique).
  async function ligarIc (ligar) {
    if (ligar) ligar = await navegador.permissions.request({ origins: regrasIc.ORIGENS_CONTRATOS }).catch(erro => { console.warn('Extensão IFTO: configurações: o navegador não deu a permissão:', erro.message); return false })
    caixaIc.checked = ligar
    configuracoes.instrumentoCobranca = ligar
    // D5: a função desligada desmarca o Instrumento de Cobrança do CNPJ selecionado.
    const caixaIcCnpj = caixasCnpj.find(caixa => caixa.dataset.documentoCnpj === 'ic')
    if (!ligar && caixaIcCnpj.checked) { caixaIcCnpj.checked = false; gravarDocumentosCnpj() }
    return ligar
  }
  for (const caixa of caixasCnpj) {
    caixa.addEventListener('change', async () => {
      // D5: marcar o Instrumento de Cobrança aqui liga também a função dele.
      if (caixa.dataset.documentoCnpj === 'ic' && caixa.checked && !configuracoes.instrumentoCobranca) caixa.checked = await ligarIc(true)
      gravarDocumentosCnpj()
      await gravar()
      mostrarAviso()
    })
  }
  caixaIc.addEventListener('change', async () => {
    await ligarIc(caixaIc.checked)
    await gravar()
    mostrarAviso()
  })

  for (const caixa of document.querySelectorAll('input[type="checkbox"]:not(#entrarComSerproId):not(#instrumentoCobranca):not([data-documento-cnpj])')) {
    caixa.checked = Boolean(configuracoes[caixa.id])
    caixa.addEventListener('change', async () => {
      configuracoes[caixa.id] = caixa.checked
      await gravar()
      mostrarAviso()
    })
  }

  // v0.27.0 (spec base-e-sei, etapa 2): campos de texto e listas (data-config = nome da opção); grava ao sair
  // do campo. "externoRegras" fica guardada como lista ({ contem, tipo }) e aparece uma regra por linha.
  const { lerRegras, regrasEmTexto } = globalThis.ExtensaoIFTO.documentoExterno
  for (const campo of document.querySelectorAll('[data-config]')) {
    const chave = campo.dataset.config
    // v0.38.0 (#355): "cargosPorUnidade" também é lista ({ unidade, nome, cargo }), uma pessoa por linha.
    const listas = {
      externoRegras: [regrasEmTexto, lerRegras],
      cargosPorUnidade: [globalThis.ExtensaoIFTO.conferirDocumento.cargosEmTexto, globalThis.ExtensaoIFTO.conferirDocumento.lerCargos],
      // v0.40.0: contratos do Instrumento de Cobrança; a descrição (contrato, empresa) vem da tela do site e fica guardada.
      contratosIc: [regrasIc.contratosEmTexto, texto => regrasIc.lerContratos(texto, configuracoes.contratosIc)],
      // v0.42.0 (spec trocar-uasg-contratos, R3): só números de 6 dígitos ficam, sem repetir.
      // v0.56.0 (etapa 5, D6): nome da empresa de cada NP/DD, uma linha por código.
      nomesApropriacao: [globalThis.ExtensaoIFTO.nomesApropriacao.nomesEmTexto, globalThis.ExtensaoIFTO.nomesApropriacao.lerNomes],
      uasgsContratos: [texto => texto || '', texto => globalThis.ExtensaoIFTO.trocarUasg.uasgsEmTexto(globalThis.ExtensaoIFTO.trocarUasg.lerUasgs(texto))]
    }
    campo.value = listas[chave] ? listas[chave][0](configuracoes[chave]) : (configuracoes[chave] || '')
    campo.addEventListener('change', async () => {
      configuracoes[chave] = listas[chave] ? listas[chave][1](campo.value) : campo.value.trim()
      await gravar()
      mostrarAviso()
    })
  }

  // v0.35.0: "Escolher quem assina", no SEI, grava com esta página aberta: acompanha, para não gravar o antigo por cima.
  navegador.storage.onChanged.addListener((mudou, area) => {
    const novas = area === 'local' && mudou.configuracoes && mudou.configuracoes.newValue
    if (!novas) return
    // v0.35.3: unidade guardada pelo editor do SEI com esta página aberta (o mesmo cuidado).
    if (JSON.stringify(novas.unidades || []) !== JSON.stringify(configuracoes.unidades)) {
      configuracoes.unidades = novas.unidades || []
      listaUnidades.replaceChildren()
      for (const unidade of configuracoes.unidades) mostrarUnidade(unidade)
    }
    // v0.40.0: contrato salvo na tela do Contratos.gov.br com esta página aberta.
    if (JSON.stringify(novas.contratosIc || []) !== JSON.stringify(configuracoes.contratosIc)) {
      configuracoes.contratosIc = novas.contratosIc || []
      document.querySelector('[data-config="contratosIc"]').value = regrasIc.contratosEmTexto(configuracoes.contratosIc)
    }
    // v0.56.0 (etapa 5): nome dado pelo botão "Nomear" da janela do Contratos.gov.br com esta página aberta.
    if (JSON.stringify(novas.nomesApropriacao || []) !== JSON.stringify(configuracoes.nomesApropriacao || [])) {
      configuracoes.nomesApropriacao = novas.nomesApropriacao || []
      document.querySelector('[data-config="nomesApropriacao"]').value = globalThis.ExtensaoIFTO.nomesApropriacao.nomesEmTexto(configuracoes.nomesApropriacao)
    }
    // v0.42.0: UASG acrescentada pela janela do Contratos.gov.br com esta página aberta.
    if (typeof novas.uasgsContratos === 'string' && novas.uasgsContratos !== configuracoes.uasgsContratos) {
      configuracoes.uasgsContratos = novas.uasgsContratos
      document.querySelector('[data-config="uasgsContratos"]').value = novas.uasgsContratos
    }
    // v0.40.0 (revisão): o SEI gravou a escolha da unidade com esta página aberta e ela ainda estava sem escolha.
    if (novas.documentosCnpj && !String(configuracoes.documentosCnpj || '').trim()) {
      configuracoes.documentosCnpj = novas.documentosCnpj
      mostrarDocumentosCnpj()
    }
    for (const campo of document.querySelectorAll('[data-config^="direcao"]')) {
      const chave = campo.dataset.config
      if (!(chave in novas) || novas[chave] === configuracoes[chave]) continue
      configuracoes[chave] = novas[chave]
      campo.value = novas[chave]
    }
  })

  // v0.31.1: configurações apagadas em outra aba (voltar ao padrão, apagar dados): recarrega esta, para ela não
  // gravar de novo as escolhas antigas que ainda tem na memória.
  navegador.storage.onChanged.addListener((mudou, area) => {
    if (area === 'local' && mudou.configuracoes && mudou.configuracoes.newValue === undefined) location.reload()
  })
  // v0.31.0: voltar às configurações padrão (só as escolhas desta página) e apagar tudo o que a extensão guardou.
  document.getElementById('voltarPadrao').addEventListener('click', async () => {
    if (!confirm('Voltar todas as escolhas desta página às do início? "Minhas unidades" e as regras do tipo de documento também serão apagadas. Se quiser guardar as atuais, clique antes em Cancelar e use "Baixar cópia das configurações".')) return
    await navegador.storage.local.remove('configuracoes')
    location.reload()
  })
  document.getElementById('apagarDados').addEventListener('click', async () => {
    if (!confirm('Apagar todos os dados da extensão neste navegador? Serão apagadas as configurações, as versões dos documentos salvas automaticamente (o que não foi salvo no SEI será perdido), o conteúdo copiado, a lista de assinaturas, a lista para a direção, as listas enviadas e o restante. Feche antes as janelas do editor do SEI. Não é possível desfazer.')) return
    await navegador.storage.local.clear()
    if (navegador.storage.session) await navegador.storage.session.clear().catch(erro => console.warn('Extensão IFTO: configurações: não consegui apagar os dados da sessão:', erro.message))
    location.reload()
  })

  // v0.27.2 (spec base-e-sei, etapa 5): baixar e carregar a cópia das configurações. Lê do navegador na hora
  // (pega também o que outra aba gravou). Nada muda antes da confirmação.
  const { paraArquivo, doArquivo, nomeDoArquivo } = globalThis.ExtensaoIFTO.configuracoes
  document.getElementById('baixarCopia').addEventListener('click', async () => {
    const texto = paraArquivo(await lerConfiguracoes(), navegador.runtime.getManifest().version)
    const endereco = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = endereco
    link.download = nomeDoArquivo()
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(endereco), 10000)
  })
  const arquivoCopia = document.getElementById('arquivoCopia')
  const copiaErro = document.getElementById('copiaErro')
  document.getElementById('carregarCopia').addEventListener('click', () => { arquivoCopia.value = ''; arquivoCopia.click() })
  arquivoCopia.addEventListener('change', async () => {
    const arquivo = arquivoCopia.files[0]
    copiaErro.hidden = true
    if (!arquivo) return
    let lido
    try {
      if (arquivo.size > 1024 * 1024) throw new Error('Este arquivo é grande demais para ser uma cópia das configurações.')
      lido = doArquivo(await arquivo.text())
    } catch (erro) {
      // v0.43.0 (spec quadro-unico-e-cores, etapa 6): erros também no console.
      console.warn('Extensão IFTO: configurações: não consegui carregar a cópia:', erro.message)
      copiaErro.textContent = erro.message
      copiaErro.hidden = false
      return
    }
    const quando = lido.data && !isNaN(new Date(lido.data)) ? ' (baixada em ' + new Date(lido.data).toLocaleDateString('pt-BR') + ')' : ''
    const aviso = lido.ignoradas.length ? ' Algumas escolhas do arquivo não servem nesta versão da extensão e voltam ao padrão.' : ''
    if (!confirm('Trocar as suas configurações pelas desta cópia' + quando + '? As escolhas atuais desta página serão substituídas.' + aviso)) return
    // A entrada com SerproID só fica ligada se este navegador já deu o acesso ao Gov.br.
    if (lido.configuracoes.entrarComSerproId && !(await globalThis.ExtensaoIFTO.impressao.temAcessoProprio(navegador, pedidoGovBr.origins, 'govBr'))) lido.configuracoes.entrarComSerproId = false
    await gravarConfiguracoes(lido.configuracoes)
    location.reload()
  })
})()
