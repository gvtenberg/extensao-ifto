// v0.63.0 (spec enviar-financeiro): grupo "Enviar processo": um cartão por envio e a lista de tipos de processo,
// lida do SEI por uma aba aberta (sites/sei/enviar-processo.js grava; aqui só se acompanha o que foi guardado).
(function () {
  const ESPERA_DO_SEI = 150000
  // gravar, mostrarAviso e blocoDaLista são os da página (configuracoes/index.js).
  globalThis.ExtensaoIFTO.paginaDeEnvios = async function ({ configuracoes, gravar, mostrarAviso, blocoDaLista, navegador }) {
    const { ajudas, enviarProcesso, recadoFundo, regrasSicafCnpj: { normalizar } } = globalThis.ExtensaoIFTO
    const { criarElemento: criar } = ajudas
    const lista = document.getElementById('listaEnvios')
    const modelo = document.getElementById('modeloEnvio')
    const situacao = document.getElementById('situacaoDosTipos')
    const botao = document.getElementById('buscarTipos')
    let guardado = (await navegador.storage.local.get('tiposDeProcesso')).tiposDeProcesso || null

    const marcados = bloco => [...bloco.querySelectorAll('[data-tipo]:checked')].map(caixa => caixa.dataset.tipo)
    const lerBloco = bloco => {
      const texto = campo => bloco.querySelector(`[data-campo="${campo}"]`).value.trim()
      return { id: bloco.dataset.id, nome: texto('nome'), setor: texto('setor'), tipos: marcados(bloco), destino: texto('destino'), soComFolha: bloco.querySelector('[data-campo="soComFolha"]').checked }
    }
    function dizerOQueFalta (bloco) {
      const falta = enviarProcesso.faltaNoEnvio(lerBloco(bloco))
      const aviso = bloco.querySelector('.falta')
      aviso.hidden = !falta.length
      aviso.textContent = falta.length ? `Sem botão no SEI. Falta: ${falta.join(', ')}.` : ''
    }
    async function gravarEnvios () {
      const blocos = [...lista.children]
      blocos.forEach(dizerOQueFalta)
      configuracoes.envios = blocos.map(lerBloco)
      await gravar()
      mostrarAviso()
    }

    // Marcados primeiro; o marcado que não está na lista do SEI (ou sem lista) continua à vista.
    function mostrarTipos (bloco, escolhidos) {
      const jaTem = new Set(escolhidos.map(normalizar))
      const outros = ((guardado && guardado.tipos) || []).filter(tipo => !jaTem.has(normalizar(tipo)))
      bloco.querySelector('.tipos').replaceChildren(...[...escolhidos, ...outros].map((tipo, posicao) => {
        const caixa = criar('input', { type: 'checkbox', checked: posicao < escolhidos.length })
        caixa.dataset.tipo = tipo
        caixa.addEventListener('change', gravarEnvios)
        return criar('label', { className: 'opcao' }, [caixa, criar('span', { textContent: tipo })])
      }))
      filtrar(bloco)
    }
    function filtrar (bloco) {
      const procurado = normalizar(bloco.querySelector('[data-busca]').value)
      for (const rotulo of bloco.querySelectorAll('.tipos label')) rotulo.hidden = !normalizar(rotulo.textContent).includes(procurado)
    }

    function mostrarEnvio (envio) {
      const bloco = blocoDaLista(lista, modelo, {
        preencher: novo => {
          novo.dataset.id = envio.id
          for (const campo of ['nome', 'setor', 'destino']) novo.querySelector(`[data-campo="${campo}"]`).value = envio[campo] || ''
          novo.querySelector('[data-campo="soComFolha"]').checked = Boolean(envio.soComFolha)
        },
        pergunta: este => { const nome = lerBloco(este).nome; return nome && `Remover o envio "${nome}"?` },
        aoMudar: gravarEnvios
      })
      mostrarTipos(bloco, envio.tipos || [])
      bloco.querySelector('[data-busca]').addEventListener('input', () => filtrar(bloco))
      dizerOQueFalta(bloco)
      return bloco
    }
    for (const envio of configuracoes.envios) mostrarEnvio(envio)
    document.getElementById('novoEnvio').addEventListener('click', () => {
      mostrarEnvio({ id: 'envio-' + Date.now().toString(36), tipos: [] }).querySelector('[data-campo="nome"]').focus()
    })

    // ---------- Tipos de processo do SEI ----------
    let relogio = null
    const dizerDaLista = () => {
      situacao.textContent = guardado ? `Lista de ${guardado.tipos.length} tipos, lida em ${ajudas.diaEHora(guardado.em)}.` : 'A lista do SEI ainda não foi lida.'
    }
    function fimDaEspera (texto) {
      clearTimeout(relogio)
      botao.disabled = false
      if (texto) situacao.textContent = texto
      else dizerDaLista()
    }
    dizerDaLista()
    navegador.storage.onChanged.addListener((mudou, area) => {
      if (area !== 'local') return
      if (mudou.tiposDeProcesso && mudou.tiposDeProcesso.newValue) {
        guardado = mudou.tiposDeProcesso.newValue
        for (const bloco of lista.children) mostrarTipos(bloco, marcados(bloco))
        fimDaEspera()
      }
      if (mudou.tiposDeProcessoErro && mudou.tiposDeProcessoErro.newValue) fimDaEspera(mudou.tiposDeProcessoErro.newValue.texto)
    })
    botao.addEventListener('click', async () => {
      botao.disabled = true
      situacao.textContent = 'Buscando no SEI…'
      clearTimeout(relogio)
      relogio = setTimeout(() => fimDaEspera('O SEI não respondeu. Tente novamente.'), ESPERA_DO_SEI)
      const resposta = await recadoFundo.pedir({ tipo: 'buscarTiposDeProcesso' })
      if (!resposta || !resposta.ok) fimDaEspera('Abra o SEI em outra aba e tente novamente.')
    })
  }
})()
