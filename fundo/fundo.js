// v0.11.0: parte da extensão que roda por trás (Firefox: página de fundo; Chrome: service worker).
// SICAF automático: menu do botão direito "Buscar SICAF deste CNPJ" (também no leitor de PDF do
// navegador, onde a extensão não entra na página) e recado do CNPJ escolhido para a página do SEI.
// v0.13.0: busca no SICAF: abre a aba do SICAF, ajuda no login do Compras.gov.br, pesquisa cada CNPJ,
// devolve os PDFs para a aba do SEI (cópia em Downloads só se a configuração pedir).
// v0.18.2: nada fica guardado na extensão: cada clique busca de novo nos sites; os PDFs ficam só durante a
// busca (dentro da tarefa) e são apagados no fim.
// v0.17.2: depois do SICAF, a mesma aba consulta o Simples Nacional de cada fornecedor (spec consulta-simples).
// v0.38.0: dividida em partes, uma por assunto (base, busca-sicaf, busca-simples, copia-downloads, compras-ifto,
// editor); aqui ficam só o menu do botão direito e a distribuição dos recados.
/* global importScripts */
if (typeof importScripts === 'function' && !(globalThis.ExtensaoIFTO && globalThis.ExtensaoIFTO.simplesNacional)) {
  importScripts('/comum/registro.js', '/comum/ajudas.js', '/comum/sei.js', '/comum/enviar-email.js', '/comum/minuta-edital.js', '/comum/conferir-documento.js', '/comum/dados-processo.js', '/comum/data-documento.js', '/comum/configuracoes.js', '/comum/todos-os-estilos.js', '/comum/espacamento-documento.js', '/comum/sicaf-cnpj.js', '/comum/sicaf-ateste.js', '/comum/sicaf-arvore.js', '/comum/sicaf-inclusao.js', '/comum/sicaf-selecao.js', '/comum/sicaf.js', '/comum/simples-nacional.js', '/comum/compras-ifto.js', '/comum/impressao.js', '/comum/ic-contratos.js', '/comum/chave-nota.js', '/comum/ic-nota.js', '/comum/portal-nfe.js', '/comum/ic-preencher.js', '/comum/saldo-empenho.js', '/comum/instrumento-cobranca.js', '/comum/leituras.js', '/comum/folha-regras.js', '/comum/folha-encaminhamento.js', '/comum/tcu.js', '/comum/cnj.js', '/comum/habilitacao.js', '/bibliotecas/pdf-lib/pdf-lib.min.js', '/comum/pdf-relatorio.js', '/comum/titulo-vertical.js', '/sites/sei/editor-preencher.js', '/sites/sei/editor-minuta.js')
  importScripts('/fundo/base.js', '/fundo/busca-sicaf.js', '/fundo/busca-simples.js', '/fundo/busca-ic.js', '/fundo/busca-tcu.js', '/fundo/busca-cnj.js', '/fundo/busca-habilitacao.js', '/fundo/habilitacao-sicaf.js', '/fundo/habilitacao-frente.js', '/fundo/busca-email.js', '/comum/xml-nfe.js', '/fundo/ocr-chrome.js', '/fundo/busca-nota.js', '/fundo/copia-downloads.js', '/fundo/compras-ifto.js', '/fundo/editor.js', '/fundo/folha.js', '/fundo/impressao.js', '/fundo/preencher-ic.js', '/fundo/saldo-empenho.js', '/fundo/titulo-vertical.js', '/fundo/login-govbr.js')
}

// ---------- Menu do botão direito ----------
function criarMenu () {
  navegador.contextMenus.removeAll(() => {
    // v0.40.0 (spec documentos-do-cnpj, D7): o menu abre a mesma janela dos documentos do CNPJ.
    navegador.contextMenus.create({ id: MENU, title: 'Incluir documentos deste CNPJ', contexts: ['selection'], documentUrlPatterns: [SEI] })
  })
}
navegador.runtime.onInstalled.addListener(criarMenu)
// v0.40.0 (D4): instalação nova começa sem nenhum documento para o CNPJ selecionado (quem atualiza mantém os de antes).
navegador.runtime.onInstalled.addListener(async detalhes => {
  if (!detalhes || detalhes.reason !== 'install') return
  logFundo('extensão instalada agora; documentos do CNPJ começam em "nenhum"')
  const configuracoes = globalThis.ExtensaoIFTO.configuracoes
  const atuais = await configuracoes.lerConfiguracoes()
  if (!atuais.documentosCnpj) await configuracoes.gravarConfiguracoes({ ...atuais, documentosCnpj: 'nenhum' })
})
navegador.runtime.onStartup.addListener(criarMenu)

navegador.contextMenus.onClicked.addListener((info, aba) => {
  if (info.menuItemId !== MENU) return
  const achado = regras.cnpjDaSelecao(info.selectionText)
  logFundo('menu do botão direito: CNPJ', achado ? (achado.valido ? achado.cnpj + ' (válido)' : achado.cnpj + ' (inválido)') : 'nenhum na seleção')
  levarParaOSei({ tipo: 'sicafCnpj', cnpj: achado ? achado.cnpj : null, valido: Boolean(achado && achado.valido), texto: String(info.selectionText || '').slice(0, 60), origem: 'menu', endereco: info.frameUrl || info.pageUrl || '' }, aba)
})

// ---------- Recados ----------
// Resposta que demora (Promise): o Chrome precisa de "return true" e responder(); o Firefox aceita os dois.
navegador.runtime.onMessage.addListener((recado, remetente, responder) => {
  if (!recado || typeof recado !== 'object') return
  const resposta = tratarRecado(recado, remetente)
  if (resposta && typeof resposta.then === 'function') {
    resposta.then(responder, erro => { logFundo.erro('o recado', recado.tipo, 'falhou:', erro && erro.message); responder({ erro: erro.message }) })
    return true
  }
})
function tratarRecado (recado, remetente) {
  const aba = remetente.tab
  switch (recado.tipo) {
    case 'sicafCnpj': return levarParaOSei({ ...recado, valido: regras.cnpjValido(recado.cnpj) }, aba)
    // v0.44.0 (spec mensagens-console, etapa 1): linha de uma página para o diagnóstico (comum/registro.js).
    case 'registroLinha': globalThis.ExtensaoIFTO.registro.guardarLinha(recado.linha); return
    // v0.64.1 (spec serproid-sempre): o que a página de login do Gov.br fez nesta aba.
    case 'serproIdAnotar': return anotarLoginGovBr(recado, remetente)
    case 'sicafPermissao': return temPermissao().then(sim => ({ permitido: sim }))
    // v0.43.2 (teste no navegador T427): o Chrome bloqueia o clique da extensão no link "javascript:" da pasta da
    // árvore; a função do próprio SEI (abrirFecharPasta) é chamada na página, no quadro da árvore.
    case 'abrirPastaSei': return navegador.scripting.executeScript({
      target: { tabId: aba.id, allFrames: true },
      world: 'MAIN',
      func: pasta => { if (typeof globalThis.abrirFecharPasta === 'function' && document.getElementById('anchor' + pasta)) { globalThis.abrirFecharPasta(pasta); return true } return false },
      args: [recado.pasta]
    }).then(resultados => ({ ok: resultados.some(r => r.result === true) }))
    // v0.63.0 (spec enviar-financeiro): os tipos de processo são lidos por uma aba do SEI.
    case 'buscarTiposDeProcesso': return entregarAUmaAbaDoSei({ tipo: 'lerTiposDeProcesso' }, { url: PAGINAS_DO_SEI, recentesPrimeiro: true }).then(aba => ({ ok: Boolean(aba) }))
    case 'abrirConfiguracoes': return abrirConfiguracoes(recado.grupo || 'sicaf')
    case 'sicafBuscar': return anotarAbertura(iniciarBusca(recado.cnpjs || [], aba, recado.cnpjsSimples, recado.pular)) // v0.66.6: fundo/base.js
    case 'sitesRespondem': return sitesRespondem(recado.sites || [])
    // v0.36.2: "Abrir o editor para corrigir" com o editor já aberto: avisa o editor daquele documento.
    case 'editorConferirDeNovo': return avisarEditores(recado)
    // v0.61.0 (spec melhorias-pequenas-sei, etapa 6): "Baixar vários documentos".
    case 'downloadsPermitidos': return navegador.permissions.contains({ permissions: ['downloads'] }).then(sim => ({ permitido: sim }))
    case 'salvarArquivo': return navegador.permissions.contains({ permissions: ['downloads'] }).then(sim => sim
      ? gravarEmDownloads(recado.base64, recado.nome, { tipo: recado.tipoDoArquivo, esperar: true })
      : { ok: false, motivo: 'Falta permitir os downloads.' })
    // v0.61.0 (etapa 7): o editor da primeira cópia de "Duplicar vários": só abre a janela (não escreve nada).
    case 'abrirEditorDoSei': return abrirEditorDoSei(recado.url)
    case 'sicafCancelar': return depoisDeAbrir(cancelarBuscaPelaPessoa)
    // v0.60.0 (spec certidoes-sicaf): o e-mail da empresa no Nível I.
    case 'emailSicaf': return anotarAbertura(buscarEmailNoSicaf(recado, aba))
    case 'emailSicafEntrou': return emailEntrouNoSicaf(aba)
    case 'emailSicafCancelar': return depoisDeAbrir(() => cancelarEmailNoSicaf(recado))
    case 'sicafAndamento': return lerTarefa().then(tarefa => regras.andamentoDaBusca(tarefa))
    case 'sicafPular': return depoisDeAbrir(pularBusca)
    case 'sicafQualCnpj': return qualCnpj(aba)
    case 'sicafPesquisei': return marcarPesquisa(recado.cnpj)
    case 'sicafPdf': return receberPdf(recado, aba)
    case 'simplesQualCnpj': return simplesQualCnpj(aba)
    case 'simplesPesquisei': return simplesPesquisei(recado.cnpj)
    case 'simplesResultado': return receberSimples(recado, aba)
    // v0.40.0 (spec instrumento-cobranca, etapa 2): PDF do Instrumento de Cobrança já cadastrado.
    case 'icBuscar': return anotarAbertura(iniciarBuscaIc(recado.pedidos || [], aba, recado.aba))
    case 'icQualBusca': return icQualBusca(aba)
    case 'icResultado': return receberIc(recado, aba)
    case 'icAbrirLista': return anotarAbertura(abrirListaContratos(aba))
    // v0.41.0 (etapas 4b e 4c): preencher o cadastro do Instrumento de Cobrança (nunca salva).
    case 'icPreencher': return preencherIc(remetente, recado)
    case 'icEsperar': return esperarSalvarIc(remetente, recado)
    case 'icPacoteUsado': return tirarPacoteUsadoIc(recado)
    case 'icEmpenhos': return listarEmpenhosIc(remetente)
    case 'icTrocarEmpenho': return trocarEmpenhoIc(remetente, recado)
    case 'icSaldoSubelemento': return saldoDoSubelementoIc(remetente, recado)
    case 'contratosMostrarColuna': return mostrarColunaContratos(remetente, recado)
    // v0.46.1 (usuário, 03/12/2026): recado periódico da página durante tarefas longas; o Firefox desliga o fundo após
    // ~30 s sem recados e a resposta do preenchimento se perdia ("Receiving end does not exist").
    case 'manterAcordado': return Promise.resolve({ ok: true })
    case 'icAbrirCadastro': return anotarAbertura(abrirCadastroIcNumaAba(recado))
    case 'icFecharAba': return fecharAbaIc(recado)
    case 'icPular': return depoisDeAbrir(pularIc)
    case 'icCancelar': return depoisDeAbrir(cancelarFluxoIc)
    case 'icContratoEmpenho': return levarContratoDoEmpenho(recado, aba)
    case 'icAndamento': return andamentoIc()
    case 'contratosLer': return lerContratosDoSite(recado)
    // v0.60.1 (spec consulta-direta-saldo-empenho, etapa 4): menu "Consultar Saldo Empenho" (só consulta).
    case 'saldoEmpenhoLer': return lerSaldoDoEmpenho(recado, remetente)
    case 'saldoEmpenhoParar': return Promise.resolve(pararSaldoDoEmpenho(remetente))
    // v0.40.0 (etapa 2b, D43): Consulta Consolidada do TCU.
    // v0.55.0 (spec consulta-habilitacao-licitacao): fila da consulta de habilitação, a janela dela e as páginas que ela abre.
    case 'habilitacaoIniciar': return iniciarHabilitacao(recado, aba)
    case 'habilitacaoEstado': return Promise.resolve(estadoDaHabilitacao(recado.numero))
    case 'habilitacaoSalvar': return salvarHabilitacao(recado.acao, recado.numero)
    case 'habilitacaoArquivos': return Promise.resolve(arquivosDaHabilitacao(recado.nomes, recado.numero))
    case 'habilitacaoRepetir': return Promise.resolve(repetirHabilitacao(recado.ids, recado.numero))
    case 'habilitacaoPular': return Promise.resolve(pularHabilitacao(recado.id, recado.numero))
    case 'habilitacaoCancelar': return cancelarHabilitacao(recado.numero)
    case 'habilitacaoQualPagina': return Promise.resolve(habilitacaoQualPagina(aba))
    case 'habilitacaoEspera': return Promise.resolve(habilitacaoEspera(recado, aba))
    case 'habilitacaoPaginaPronta': return Promise.resolve(habilitacaoPaginaPronta(recado, aba))
    case 'nivel1QualCnpj': return nivel1QualCnpj(aba)
    case 'nivel1Pesquisei': return nivel1Pesquisei()
    case 'nivel1Resultado': return nivel1Resultado(recado, aba)
    case 'tcuBuscar': return buscarTcu(recado.cnpjs || [], recado.id)
    case 'tcuCancelar': return cancelarTcu(recado.id)
    case 'tcuPular': return cancelarTcu(recado.id, true)
    // v0.54.0 (spec nota-imagem, etapa 3): conferência da NF-e no Portal da NF-e (aba, janela ou quadro aberto pela extensão).
    case 'portalConferir': return conferirNoPortalNaAba(recado.chave, aba, recado.onde)
    case 'portalPermissao': return navegador.permissions.contains({ origins: portalNfe.ORIGENS_PORTAL }).then(permitido => ({ permitido }))
    case 'portalQuadro': return porLeitorNoQuadro(aba)
    case 'portalLido': case 'portalFalhou': case 'portalCancelar': case 'portalPular': case 'portalEsperando': return Promise.resolve(receberDoPortal(recado, aba))
    // v0.19.0 (spec compras-ifto-no-sei): peças do Compras IFTO e o editor do SEI.
    case 'comprasPeca': return receberPeca(recado.peca, remetente)
    case 'comprasPreencher': return anotarAbertura(abrirEditor(recado, aba))
    case 'comprasCancelar': return depoisDeAbrir(cancelarEditor)
    // v0.43.0 (spec folha-encaminhamento, etapa 3): escrever a Folha nova na cópia aberta no editor (sem salvar).
    case 'folhaNoEditor': return folhaNoEditor(remetente)
    case 'comprasConfiguracoes': return abrirConfiguracoes('compras')
    // v0.22.0 (spec minuta-edital): marca MINUTA dos editais, no editor do SEI de onde veio o recado.
    case 'minutaVerificar': return minutaNoEditor(remetente, false)
    case 'minutaRemover': return minutaNoEditor(remetente, true)
    // v0.23.0 (spec data-documento): data de hoje no Ofício e na Portaria.
    case 'dataVerificar': return dataNoEditor(remetente, false, recado.titulo)
    case 'dataAtualizar': return dataNoEditor(remetente, true, recado.titulo)
    // v0.24.0 (spec tabelas-editor): tabelas no editor (recortar e colar, margens).
    case 'tabelasPreparar': return tabelasNoEditor(remetente, recado)
    // v0.25.0 (spec numeracao-edital): números longos dos itens de edital.
    case 'numeracaoPreparar': return numeracaoNoEditor(remetente, false)
    case 'numeracaoCorrigir': return numeracaoNoEditor(remetente, true)
    case 'caixasNoEditor': return caixasNoEditor(remetente, recado.acao, recado.dado)
    // v0.37.0 (spec remover-formatacao-agu).
    case 'aguNoEditor': return aguNoEditor(remetente, recado.acao, recado.dado)
    // v0.26.11 (spec conferir-documento, etapa 7): espaço entre as partes do documento.
    case 'estilosPreparar': return estilosNoEditor(remetente, recado.aprendidos)
    case 'digitacaoPreparar': return digitacaoNoEditor(remetente)
    // v0.29.2 (R7): opção desligada: o documento já tem o bloco dos estilos extras?
    // v0.31.0 (spec copia-editor-sei): salvamento automático e Copiar/Colar conteúdo no editor.
    case 'salvamentoPreparar': return salvamentoNoEditor(remetente, 'preparar')
    case 'salvamentoLer': return salvamentoNoEditor(remetente, 'ler', recado.desde)
    case 'salvamentoRestaurar': return salvamentoNoEditor(remetente, 'montar', recado.copia)
    case 'estilosVerificar': return rodarNoEditor(remetente)(globalThis.ExtensaoIFTO.editorLer).then(lido => lido.ok ? { ok: true, usa: (lido.secoes || []).some(secao => globalThis.ExtensaoIFTO.todosOsEstilos.temBloco(secao.html)) } : lido)
    case 'espacamentoMedir': return espacamentoNoEditor(remetente, 'medir')
    case 'espacamentoPor': return espacamentoNoEditor(remetente, 'por', recado.bloco, recado.substituir)
    // v0.35.3: linhas em branco antes e depois de quem assina (só com o clique da pessoa).
    case 'espacamentoLinhas': return espacamentoNoEditor(remetente, 'porLinhas', recado.linhas)
    case 'espacamentoDesfazer': return espacamentoNoEditor(remetente, 'tirar')
    // v0.26.2 (spec conferir-documento): conferir o documento no editor (número do processo).
    case 'conferirVerificar': return conferirNoEditor(remetente, { sigla: recado.sigla })
    case 'conferirCorrigir': return conferirNoEditor(remetente, recado)
    // v0.43.0: tira sozinho as linhas em branco do cabeçalho ao abrir o editor; "desfazer" as põe de volta.
    case 'cabecalhoTirarVazias': return vaziasDoCabecalhoNoEditor(remetente)
    case 'cabecalhoDesfazerVazias': return desfazerVaziasDoCabecalho(remetente, recado)
    case 'editorSecoesLer': return secoesDoEditor(remetente)
    case 'editorDesfazerSecoes': return desfazerSecoes(remetente, recado)
    // v0.26.5 (D3): linhas do setor do cabeçalho aberto no editor, para "Usar este cabeçalho como padrão da unidade".
    case 'conferirLinhasDoSetor': return rodarNoEditor(remetente)(globalThis.ExtensaoIFTO.editorLer).then(lido => lido.ok ? { ok: true, linhas: globalThis.ExtensaoIFTO.conferirDocumento.linhasDoSetor(lido.secoes) } : lido)
    // v0.54.0 (spec nota-imagem): chave de acesso pelo código de barras ou QR de uma nota em imagem (no Firefox só aqui).
    // v0.54.5 (etapa 5): imagem da página da nota para o OCR da página escondida do Chrome.
    case 'ocrImagem': return ocrNoOffscreen(recado)
    case 'lerTextoImagem': return globalThis.ExtensaoIFTO.chaveImagem.lerTextoLocal(globalThis.ExtensaoIFTO.sicaf.deBase64(recado.base64)).then(texto => ({ texto })).catch(erro => ({ erro: erro && erro.message }))
    case 'lerChaveImagem': return globalThis.ExtensaoIFTO.chaveImagem ? globalThis.ExtensaoIFTO.chaveImagem.lerLocal(globalThis.ExtensaoIFTO.sicaf.deBase64(recado.base64), { ocr: recado.ocr }).then(chave => ({ chave })).catch(erro => ({ erro: erro && erro.message })) : Promise.resolve({ erro: 'Leitura de código de barras indisponível.' })
    // v0.17.5: texto de um PDF pedido pela página do SEI (no Firefox o pdf.js só funciona aqui).
    case 'lerPdf': return globalThis.ExtensaoIFTO.pdfTexto ? globalThis.ExtensaoIFTO.pdfTexto.lerPdf(recado.base64 ? globalThis.ExtensaoIFTO.sicaf.deBase64(recado.base64) : recado.bytes, recado.paginas) : Promise.resolve({ erro: 'Leitura de PDF indisponível.' })
  }
}


// v0.57.2: abre a página de configurações no grupo pedido (antes escrito nos dois recados).
async function abrirEditorDoSei (endereco) {
  let url
  try { url = new URL(endereco) } catch (erro) { return { ok: false, erro: 'endereço do editor inválido' } }
  if (url.protocol !== 'https:' || url.hostname !== 'sei.ifto.edu.br' || url.searchParams.get('acao') !== 'editor_montar') return { ok: false, erro: 'endereço do editor inválido' }
  await navegador.windows.create({ url: url.href, type: 'popup', width: 1100, height: 820 })
  return { ok: true }
}
const abrirConfiguracoes = grupo => navegador.tabs.create({ url: navegador.runtime.getURL('configuracoes/index.html#' + grupo) }).then(() => ({ ok: true }))

// Leva o CNPJ para a página principal do SEI (quadro 0) da aba; se a aba não tem a página da extensão
// (PDF aberto sozinho numa aba), usa a aba do SEI usada por último e a traz para a frente.
async function levarParaOSei (recado, aba) {
  if (aba && aba.id >= 0 && await entregar(aba.id, recado)) return
  logFundo('a aba de origem não recebeu o recado', recado.tipo + '; tento as outras abas do SEI')
  const outra = await entregarAUmaAbaDoSei(recado, { url: PAGINAS_DO_SEI, recentesPrimeiro: true, sem: aba })
  if (!outra) return
  await navegador.tabs.update(outra.id, { active: true })
  if (outra.windowId !== undefined) await navegador.windows.update(outra.windowId, { focused: true })
}
