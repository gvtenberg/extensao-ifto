// Janela do ícone: versão da extensão e aviso quando o SEI não foi reconhecido.
(async function () {
  const navegador = globalThis.browser || globalThis.chrome
  document.getElementById('versao').textContent = 'Versão ' + navegador.runtime.getManifest().version

  // v0.17.6 (pedido de 13/11/2026): mensagem de sucesso não aparece; só o aviso, com o motivo, quando o SEI
  // ainda não foi reconhecido ou está numa versão em que a extensão não foi testada.
  // v0.28.0 (spec aviso-versao-sei, D2): SEI não testado: desativar a extensão no SEI ou ativar de novo.
  const { sei } = globalThis.ExtensaoIFTO
  const caixa = document.getElementById('sei')
  const botaoDesativar = document.getElementById('desativar-sei')
  const botaoAtivar = document.getElementById('ativar-sei')
  async function mostrarSei () {
    const { seiVisto } = await navegador.storage.local.get('seiVisto')
    const { estado } = await sei.estadoAtualNoSei()
    caixa.className = 'aviso pendencia'
    caixa.hidden = false
    botaoDesativar.hidden = !seiVisto || estado === 'testado' || estado === 'desligada'
    botaoAtivar.hidden = estado !== 'desligada'
    if (!seiVisto) {
      caixa.textContent = 'A extensão ainda não reconheceu o SEI do IFTO: ele não foi aberto neste navegador desde a instalação. Abra o SEI e entre com sua senha.'
    } else if (estado === 'desligada') {
      caixa.textContent = `A extensão está desativada no SEI (versão ${seiVisto.versao}, ainda não testada). Para usar as funções dela de novo, clique em "Ativar de novo" e abra outra página do SEI.`
    } else if (estado !== 'testado') {
      caixa.textContent = `O SEI do IFTO mudou para a versão ${seiVisto.versao}, e a extensão foi testada na versão ${sei.VERSAO_SEI_TESTADA}. Algumas funções podem não funcionar: se notar algum erro, avise.`
    } else {
      caixa.hidden = true
    }
  }
  botaoDesativar.addEventListener('click', async () => {
    await sei.trocarEscolhaNoSei(false)
    mostrarSei()
  })
  botaoAtivar.addEventListener('click', async () => {
    await sei.trocarEscolhaNoSei(true)
    mostrarSei()
  })
  await mostrarSei()

  // v0.9.6: no Firefox, sem a licença permanente para o SEI, a extensão só age na página aberta quando a
  // pessoa clica no ícone, e some ao trocar de página (ex.: a lista de assinaturas ao abrir o processo).
  // Aqui confere a licença e, se faltar, oferece o botão que a pede (o clique da pessoa é obrigatório).
  const enderecosSei = navegador.runtime.getManifest().host_permissions || []
  const avisoAcesso = document.getElementById('acesso')
  const botaoPermitir = document.getElementById('permitir-sei')
  async function conferirAcesso () {
    let temAcesso = true
    try { temAcesso = await navegador.permissions.contains({ origins: enderecosSei }) } catch (erro) { temAcesso = true }
    avisoAcesso.hidden = temAcesso
    botaoPermitir.hidden = temAcesso
  }
  botaoPermitir.addEventListener('click', () => {
    navegador.permissions.request({ origins: enderecosSei }).then(conferirAcesso, conferirAcesso)
  })
  conferirAcesso()

  document.getElementById('abrir-configuracoes').addEventListener('click', () => {
    navegador.runtime.openOptionsPage()
    window.close()
  })

  // v0.1.3: procurar atualização na hora, na última versão publicada (ver comum/atualizacao.js).
  // v0.17.2 (pedido de 13/11/2026): instalar pela janela não funcionava; havendo versão nova, só aparece o
  // botão que abre a página da versão (lá a pessoa clica no arquivo). Também no Chrome (mesma página).
  const { atualizacao } = globalThis.ExtensaoIFTO
  const versaoInstalada = navegador.runtime.getManifest().version
  const botaoProcurar = document.getElementById('procurar-atualizacao')
  const avisoAtualizacao = document.getElementById('atualizacao')
  const botaoPagina = document.getElementById('pagina-atualizacao')
  let paginaDaVersao = ''

  function mostrarAviso (tipo, texto) {
    avisoAtualizacao.hidden = false
    avisoAtualizacao.className = 'aviso ' + tipo
    avisoAtualizacao.textContent = texto
  }

  botaoProcurar.addEventListener('click', async () => {
    botaoProcurar.disabled = true
    botaoPagina.hidden = true
    mostrarAviso('pendencia', 'Procurando atualização…')
    try {
      const release = await globalThis.ExtensaoIFTO.ajudas.noLimite('O site da atualização', async signal => {
        const resposta = await fetch(atualizacao.ENDERECO_ULTIMA_RELEASE, { cache: 'no-store', signal })
        return resposta.ok ? atualizacao.lerRelease(await resposta.json()) : null
      }, 20000)
      if (!release) {
        mostrarAviso('pendencia', 'Ainda não há versão para instalar. Tente de novo mais tarde.')
      } else if (atualizacao.compararVersoes(release.versao, versaoInstalada) > 0) {
        paginaDaVersao = release.pagina || atualizacao.ENDERECO_PAGINA_ULTIMA_VERSAO
        botaoPagina.textContent = `Abrir a página da versão ${release.versao}`
        botaoPagina.hidden = false
        mostrarAviso('sucesso', `Versão ${release.versao} disponível (você tem a ${versaoInstalada}).`)
      } else {
        mostrarAviso('sucesso', `Você já tem a versão mais nova (${versaoInstalada}).`)
      }
    } catch (erro) {
      mostrarAviso('pendencia', 'Não foi possível procurar atualização. Confira a internet e tente de novo.')
    }
    botaoProcurar.disabled = false
  })

  // v0.44.0 (spec mensagens-console, R6, R7): últimas linhas da extensão, com a versão e o navegador.
  const { configuracoes, registro } = globalThis.ExtensaoIFTO
  const botaoCopiar = document.getElementById('copiar-diagnostico')
  const botaoApagar = document.getElementById('apagar-diagnostico')
  const avisoDiagnostico = document.getElementById('diagnostico')
  const mostrarDiagnostico = texto => { avisoDiagnostico.textContent = texto; avisoDiagnostico.hidden = false }
  configuracoes.lerConfiguracoes().then(opcoes => { botaoCopiar.hidden = botaoApagar.hidden = !opcoes.diagnostico })
  botaoCopiar.addEventListener('click', async () => {
    const { [registro.CHAVE]: linhas = [] } = await navegador.storage.session.get(registro.CHAVE)
    const nomeDoNavegador = navegador.runtime.getBrowserInfo ? 'Firefox' : 'Chrome'
    if (await globalThis.ExtensaoIFTO.ajudas.copiarTexto(registro.textoDoDiagnostico(linhas, versaoInstalada, nomeDoNavegador))) {
      mostrarDiagnostico(linhas.length ? 'Diagnóstico copiado.' : 'Diagnóstico copiado (vazio).')
    } else {
      console.warn('Extensão IFTO: diagnóstico: não consegui copiar.')
      mostrarDiagnostico('Não consegui copiar.')
    }
  })
  botaoApagar.addEventListener('click', async () => {
    await navegador.storage.session.remove(registro.CHAVE)
    mostrarDiagnostico('Diagnóstico apagado.')
  })

  botaoPagina.addEventListener('click', () => {
    navegador.tabs.create({ url: paginaDaVersao || atualizacao.ENDERECO_PAGINA_ULTIMA_VERSAO })
    window.close()
  })
})()
