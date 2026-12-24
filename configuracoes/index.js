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
      await sei.trocarEscolhaNoSei(ligada)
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
  // v0.57.2: cada botão de permissão faz o mesmo (mostra "permitido" ou o botão, pede no clique, anota o acesso);
  // antes, os passos escritos à mão seis vezes.
  const { temAcessoProprio, anotarAcessoProprio } = globalThis.ExtensaoIFTO.impressao
  // O pedido tem de sair direto do clique. Devolve true ou false.
  const pedirPermissao = pedido => navegador.permissions.request(pedido).catch(erro => { console.warn('Extensão IFTO: configurações: o navegador não deu a permissão:', erro.message); return false })
  // v0.60.7: o mesmo botão permite e, depois de permitido, revoga (antes, só a impressão tinha como tirar o acesso). Dois
  // botões podem pedir o mesmo site (SICAF e habilitação): cada clique atualiza todos. `nome`: site com acesso anotado
  // à parte (comum/impressao.js). Devolve a função que pede o acesso, para as opções que dependem dele.
  const atualizacoes = []
  const atualizarPermissoes = () => Promise.all(atualizacoes.map(atualizar => atualizar()))
  function ligarBotaoDePermissao ({ pedido, botao, permitido, nome = null }) {
    const [rotulo, textoPermitido, principal] = [botao.textContent, permitido.textContent, botao.classList.contains('principal')]
    const anotar = sim => nome ? anotarAcessoProprio(navegador, nome, sim) : null
    let liberado = false
    async function mostrar () {
      liberado = await (nome ? temAcessoProprio(navegador, pedido.origins, nome) : navegador.permissions.contains(pedido))
      permitido.hidden = !liberado
      permitido.textContent = textoPermitido
      botao.textContent = liberado ? 'Revogar acesso' : rotulo
      botao.classList.toggle('principal', principal && !liberado)
    }
    async function permitir () {
      const sim = await pedirPermissao(pedido)
      if (sim) await anotar(true)
      await atualizarPermissoes()
      return sim
    }
    async function revogar () {
      await navegador.permissions.remove(pedido).catch(erro => console.warn('Extensão IFTO: configurações: não consegui revogar a permissão:', erro.message))
      await anotar(false)
      await atualizarPermissoes()
      console.log('Extensão IFTO: configurações: acesso revogado:', pedido.origins.join(', '), liberado ? '- o navegador ainda permite' : '')
      if (liberado) permitido.textContent = 'O navegador ainda permite este acesso. Se "Imprimir em paisagem" está liberado em todos os sites (grupo Geral), revogue lá também.'
    }
    botao.addEventListener('click', () => liberado ? revogar() : permitir())
    atualizacoes.push(mostrar)
    mostrar()
    return permitir
  }
  ligarBotaoDePermissao({ pedido: pedidoSicaf, botao: document.getElementById('permitirSicaf'), permitido: document.getElementById('sicafPermitido') })
  // v0.55.0 (spec consulta-habilitacao-licitacao, D5a): permissão da consulta de habilitação (os sites do SICAF, Simples e
  // TCU, mais CGU, Portal da Transparência, Receita, CNJ e Downloads).
  ligarBotaoDePermissao({ pedido: { origins: [...pedidoSicaf.origins, ...globalThis.ExtensaoIFTO.habilitacao.ORIGENS_HABILITACAO], permissions: ['downloads'] }, botao: document.getElementById('permitirHabilitacao'), permitido: document.getElementById('habilitacaoPermitido') })
  // v0.54.0 (spec nota-imagem, etapa 3, D12): permissão do Portal da NF-e (opcional).
  ligarBotaoDePermissao({ pedido: { origins: globalThis.ExtensaoIFTO.portalNfe.ORIGENS_PORTAL }, botao: document.getElementById('permitirNotaSite'), permitido: document.getElementById('notaSitePermitido') })
  // v0.19.0: permissão do Compras IFTO (só quem usa o Compras IFTO pede; D2 da spec compras-ifto-no-sei).
  const pedidoCompras = { origins: globalThis.ExtensaoIFTO.comprasIfto.ORIGENS_COMPRAS }
  ligarBotaoDePermissao({ pedido: pedidoCompras, botao: document.getElementById('permitirCompras'), permitido: document.getElementById('comprasPermitido'), nome: 'comprasIfto' })
  // v0.56.0 (spec nomes-situacoes-apropriacao): permissão do Contratos.gov.br para os nomes das situações.
  const origensContratos = globalThis.ExtensaoIFTO.instrumentoCobranca.ORIGENS_CONTRATOS
  const permitirContratos = ligarBotaoDePermissao({ pedido: { origins: origensContratos }, botao: document.getElementById('permitirApropriacao'), permitido: document.getElementById('apropriacaoPermitida'), nome: 'contratos' })
  // v0.39.0: impressão em paisagem em todos os sites (permissão opcional).
  ligarBotaoDePermissao({ pedido: { origins: globalThis.ExtensaoIFTO.impressao.ORIGENS_TODOS }, botao: document.getElementById('permitirImpressao'), permitido: document.getElementById('impressaoPermitida') })

  // v0.21.3: entrada com SerproID no Gov.br. Ligar pede o acesso à página de entrada do Gov.br (o pedido sai
  // direto do clique); sem a permissão a opção não liga. Desligar retira o acesso.
  const pedidoGovBr = { origins: globalThis.ExtensaoIFTO.sicaf.ORIGENS_GOVBR }
  const caixaSerpro = document.getElementById('entrarComSerproId')
  caixaSerpro.checked = Boolean(configuracoes.entrarComSerproId) && await temAcessoProprio(navegador, pedidoGovBr.origins, 'govBr')
  caixaSerpro.addEventListener('change', async () => {
    let ligar = caixaSerpro.checked
    if (ligar) ligar = await pedirPermissao(pedidoGovBr)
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
    if (ligar) ligar = await permitirContratos()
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
  // v0.60.3: sem a permissão do Contratos.gov.br a opção não liga; desligar não a retira (outras funções a usam).
  const caixaSaldo = document.getElementById('consultarSaldoEmpenho')
  caixaSaldo.checked = Boolean(configuracoes.consultarSaldoEmpenho)
  caixaSaldo.addEventListener('change', async () => {
    if (caixaSaldo.checked) caixaSaldo.checked = await permitirContratos()
    configuracoes.consultarSaldoEmpenho = caixaSaldo.checked
    await gravar()
    mostrarAviso()
  })

  for (const caixa of document.querySelectorAll('input[type="checkbox"]:not(#entrarComSerproId):not(#instrumentoCobranca):not(#consultarSaldoEmpenho):not([data-documento-cnpj])')) {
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
  const certidoes = globalThis.ExtensaoIFTO.sicafCertidoes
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
      // v0.59.1: linha fora do formato número/ano é dita e não entra; as outras são guardadas.
      contratosSemMaisAntigo: [texto => texto || '', texto => {
        const { lista, puladas } = regrasIc.lerExcecoes(texto)
        const aviso = document.getElementById('excecoesPuladas')
        aviso.hidden = !puladas.length
        aviso.textContent = puladas.length ? `${lista.length} guardado(s), ${puladas.length} linha(s) ignorada(s): ${puladas.map(linha => `"${linha}"`).join(', ')}. Escreva número/ano, como 63/2024.` : ''
        return lista.join('\n')
      }],
      uasgsContratos: [texto => texto || '', texto => globalThis.ExtensaoIFTO.trocarUasg.uasgsEmTexto(globalThis.ExtensaoIFTO.trocarUasg.lerUasgs(texto))],
      // v0.60.0 (spec certidoes-sicaf): o modelo igual ao original não é guardado; campo desconhecido é dito e o texto fica.
      emailCertidaoModelo: [texto => texto || certidoes.MODELO_DO_EMAIL, texto => {
        const desconhecidos = certidoes.camposDesconhecidos(texto)
        const aviso = document.getElementById('camposDoEmail')
        aviso.hidden = !desconhecidos.length
        aviso.textContent = desconhecidos.length ? `Campo desconhecido no modelo: ${desconhecidos.map(campo => `{${campo}}`).join(', ')}.` : ''
        return texto.trim() === certidoes.MODELO_DO_EMAIL ? '' : texto.trim()
      }]
    }
    campo.value = listas[chave] ? listas[chave][0](configuracoes[chave]) : (configuracoes[chave] || '')
    campo.addEventListener('change', async () => {
      configuracoes[chave] = listas[chave] ? listas[chave][1](campo.value) : campo.value.trim()
      await gravar()
      mostrarAviso()
    })
  }

  document.getElementById('modeloOriginal').addEventListener('click', async () => {
    configuracoes.emailCertidaoModelo = ''
    document.querySelector('[data-config="emailCertidaoModelo"]').value = certidoes.MODELO_DO_EMAIL
    document.getElementById('camposDoEmail').hidden = true
    await gravar()
    mostrarAviso()
  })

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
  const { paraArquivo, doArquivo, nomeDaCopia } = globalThis.ExtensaoIFTO.configuracoes
  document.getElementById('baixarCopia').addEventListener('click', async () => {
    const texto = paraArquivo(await lerConfiguracoes(), navegador.runtime.getManifest().version)
    const endereco = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = endereco
    link.download = nomeDaCopia()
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
