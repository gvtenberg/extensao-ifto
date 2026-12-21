// v0.6.0: documento externo novo (Incluir Documento › Externo): marca a data de hoje, o formato
// Nato-digital e o nível de acesso Público, só nos campos ainda vazios. Nunca clica em Salvar aqui.
// v0.22.2: documento interno novo (Incluir Documento › Edital, Despacho…): marca o nível Público, se nenhum
// nível estiver marcado (o Edital Gabinete vinha sem nível marcado).
// v0.33.0: processo novo (Iniciar Processo, Iniciar Processo Relacionado): também marca o nível Público.
// v0.56.3: janela de enviar documento por e-mail (documento_enviar_email): também marca o nível Público.
// v0.27.0 (spec base-e-sei, etapa 2): nível, hipótese legal, formato e tipo de conferência escolhidos nas
// configurações; ao escolher o arquivo: tipo e "Nome na Árvore" pelo nome do arquivo (D14, D7), "#" do
// nome trocado por "_" (D9) e aviso de tamanho com as dicas para diminuir (D10 a D13).
(async function () {
  const log = globalThis.ExtensaoIFTO.registro.criar('documento externo') // v0.49.0 (spec mensagens-console, etapa 3)
  // v0.28.0 (spec aviso-versao-sei): a pessoa desativou a extensão nesta versão do SEI.
  if (!(await globalThis.ExtensaoIFTO.sei.ligadaNoSei())) return
  const { documentoExterno: regras, configuracoes } = globalThis.ExtensaoIFTO
  // v0.33.0: o processo novo recebe o mesmo cuidado do documento interno novo (só o nível Público).
  const interno = regras.ehDocumentoInternoNovo(location.href) || regras.ehProcessoNovo(location.href) || regras.ehEnvioDeEmail(location.href)
  if (!interno && !regras.ehDocumentoExternoNovo(location.href)) return
  const opcoes = await configuracoes.lerConfiguracoes()

  if (interno) {
    // v0.56.3: a janela de e-mail tem a opção própria ("E-mail do SEI" nas configurações).
    const ligado = regras.ehEnvioDeEmail(location.href) ? opcoes.emailNivelPublico : opcoes.preencherDocumentoExterno
    if (!ligado || regras.ehDuplicado(window)) return
    const publico = document.getElementById('optPublico')
    const niveis = ['optPublico', 'optRestrito', 'optSigiloso'].map(id => document.getElementById(id)).filter(Boolean)
    if (!publico || publico.disabled || niveis.some(opcao => opcao.checked)) return
    publico.click()
    log('nível Público marcado.')
    // Na janela de e-mail o aviso fica logo acima do Nível de Acesso.
    mostrarAviso('Nível de acesso Público marcado pela extensão: confira antes de salvar.', 'feito', 'documento-externo', regras.ehEnvioDeEmail(location.href) ? document.getElementById('divNivelAcesso') : null)
    return
  }

  const formulario = document.getElementById('frmDocumentoCadastro')
  if (!formulario) return
  // O arquivo é conferido mesmo com o preenchimento desligado (o SEI recusaria o arquivo de qualquer jeito).
  window.addEventListener('change', aoEscolherArquivo, true)
  if (opcoes.preencherDocumentoExterno) preencherAoAbrir()

  function preencherAoAbrir () {
    const campoData = document.getElementById('txtDataElaboracao')
    const nato = document.getElementById('optNato')
    const digitalizado = document.getElementById('optDigitalizado')
    const publico = document.getElementById('optPublico')
    const restrito = document.getElementById('optRestrito')
    if (!campoData || !nato || !publico) return

    const niveis = ['optPublico', 'optRestrito', 'optSigiloso'].map(id => document.getElementById(id)).filter(Boolean)
    const falta = regras.oQuePreencher({
      data: campoData.value,
      formatoMarcado: nato.checked || (digitalizado && digitalizado.checked),
      nivelMarcado: niveis.some(opcao => opcao.checked)
    })
    if (!falta.data && !falta.formato && !falta.nivel) return

    if (falta.data) {
      campoData.value = regras.dataDeHoje()
      campoData.dispatchEvent(new Event('change', { bubbles: true }))
    }
    // O clique roda as funções do próprio SEI (mostrar/esconder o tipo de conferência, hipótese legal).
    if (falta.formato) {
      if (opcoes.externoFormato === 'digitalizado' && digitalizado) {
        digitalizado.click()
        escolherNaLista('selTipoConferencia', opcoes.externoConferencia, true)
      } else nato.click()
    }
    if (falta.nivel) {
      if (opcoes.externoNivel === 'restrito' && restrito && !restrito.disabled) {
        restrito.click()
        escolherHipoteseLegal()
      } else publico.click()
    }
    log('preenchido - data', falta.data, ', formato', falta.formato, ', nível', falta.nivel)
    mostrarAviso('Preenchido pela extensão: confira a data, o formato e o nível de acesso.')
  }

  // Opção de uma lista do SEI pelo nome (igual, ou só contendo o texto); devolve se escolheu.
  function escolherNaLista (id, texto, exato) {
    const lista = document.getElementById(id)
    if (!lista || !texto) return false
    const alvo = regras.textoParaComparar(texto)
    const opcao = [...lista.options].find(item => {
      const nome = regras.textoParaComparar(item.textContent)
      return item.value !== 'null' && (exato ? nome === alvo : nome.includes(alvo))
    })
    if (!opcao) return false
    lista.value = opcao.value
    lista.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }

  // A lista "Hipótese Legal" chega do SEI depois de marcar Restrito: espera até 10 segundos.
  function escolherHipoteseLegal () {
    if (!opcoes.externoHipoteseLegal) return
    const inicio = Date.now()
    const vez = setInterval(() => {
      if (escolherNaLista('selHipoteseLegal', opcoes.externoHipoteseLegal, false)) return clearInterval(vez)
      if (Date.now() - inicio < 10000) return
      clearInterval(vez)
      log.erro('a hipótese legal escolhida nas configurações não está na lista do SEI.')
      mostrarAviso(`Não encontrei a hipótese legal "${opcoes.externoHipoteseLegal}" na lista do SEI: escolha-a antes de salvar.`, 'dica')
    }, 400)
  }

  // Escolha do arquivo ("Anexar Arquivo..."): roda antes do envio do próprio SEI (onchange do campo).
  function aoEscolherArquivo (evento) {
    const campo = evento.target
    if (!campo || campo.id !== 'filArquivo' || !campo.files || !campo.files.length) return
    for (const velho of document.querySelectorAll('[data-extensao-ifto="documento-externo-arquivo"]')) velho.remove()
    let arquivo = campo.files[0]

    // Acima do limite o SEI recusa: a extensão não deixa enviar e mostra as dicas.
    const avisos = regras.avisosDoArquivo({ nome: arquivo.name, tamanho: arquivo.size })
    for (const aviso of avisos) mostrarAviso(aviso.partes, aviso.nivel, 'documento-externo-arquivo')
    log('tamanho', arquivo.size, 'bytes;', avisos.length, 'aviso(s)')
    if (avisos.some(aviso => aviso.nivel === 'erro')) {
      evento.stopImmediatePropagation()
      campo.value = ''
      return
    }

    if (opcoes.externoCorrigirNome) {
      const novoNome = regras.corrigirNomeDoArquivo(arquivo.name)
      if (novoNome !== arquivo.name) {
        try {
          const lista = new DataTransfer()
          lista.items.add(new File([arquivo], novoNome, { type: arquivo.type, lastModified: arquivo.lastModified }))
          campo.files = lista.files
          arquivo = campo.files[0]
          mostrarAviso(`O SEI não aceita "#" no nome do arquivo: a extensão trocou por "_" (${novoNome}).`, 'feito', 'documento-externo-arquivo')
        } catch (erro) {
          mostrarAviso('O SEI não aceita "#" no nome do arquivo. Renomeie o arquivo no computador, sem "#", e escolha de novo.', 'erro', 'documento-externo-arquivo')
          evento.stopImmediatePropagation()
          campo.value = ''
          return
        }
      }
    }
    if (opcoes.preencherDocumentoExterno) tipoENome(arquivo.name)
  }

  // D14: o tipo pelo nome do arquivo só entra se nenhum tipo foi escolhido ainda; nunca troca o escolhido.
  // O tipo vai direto na lista, sem recarregar a página (trocarSerie() do SEI recarrega e perderia o
  // arquivo escolhido); o SEI++ também salva assim (selSerie e hdnIdSerie).
  function tipoENome (nomeDoArquivo) {
    const lista = document.getElementById('selSerie')
    const escondido = document.getElementById('hdnIdSerie')
    const nomeArvore = document.getElementById('txtNomeArvore')
    if (!lista) return
    const opcoesDaLista = [...lista.options].filter(item => item.value && item.value !== 'null')
    const achado = regras.tipoPeloNome(nomeDoArquivo, opcoesDaLista.map(item => item.textContent.trim()), {
      regras: opcoes.externoRegras, padrao: opcoes.externoTipoPadrao
    })
    const feito = []
    if ((!lista.value || lista.value === 'null') && achado.tipo) {
      const opcao = opcoesDaLista.find(item => item.textContent.trim() === achado.tipo)
      lista.value = opcao.value
      if (escondido) escondido.value = opcao.value
      feito.push(`tipo "${achado.tipo}"`)
    }
    if (opcoes.externoNomeArvore && nomeArvore && !nomeArvore.value.trim() && achado.nomeArvore) {
      nomeArvore.value = achado.nomeArvore
      feito.push(`Nome na Árvore "${achado.nomeArvore}"`)
    }
    if ((!lista.value || lista.value === 'null') && achado.sugestoes) {
      mostrarAviso(`Escolha o tipo do documento. Os que combinam com o nome do arquivo: ${achado.sugestoes.join('; ')}.`, 'dica', 'documento-externo-arquivo')
    }
    log('tipo e nome pelo nome do arquivo -', feito.length ? 'escolhidos ' + feito.length : 'nada escolhido')
    if (feito.length) mostrarAviso(`Pelo nome do arquivo, a extensão escolheu ${feito.join(' e ')}: confira antes de salvar.`, 'feito', 'documento-externo-arquivo')
  }

  function mostrarAviso (texto, nivel = 'feito', marca = 'documento-externo', antesDe = null) {
    regras.avisarNoFormulario(document, texto, nivel, marca, antesDe)
  }
})()
