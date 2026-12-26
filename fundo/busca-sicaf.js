// v0.38.0 (saiu de fundo.js): busca no SICAF (v0.13.0): abre a aba do SICAF, ajuda no login do Compras.gov.br,
// pesquisa cada CNPJ e devolve os PDFs para a aba do SEI. Nada fica guardado: os PDFs ficam só durante a busca.
// ---------- Busca no SICAF (v0.13.0) ----------
const CHAVE_TAREFA = 'sicafTarefa'
const logSicaf = globalThis.ExtensaoIFTO.registro.criar('busca no SICAF') // v0.49.0 (spec mensagens-console, etapa 2)
// v0.18.2: memória antiga dos PDFs do dia (até v0.18.1) e das notas lidas (até v0.63.0, hoje em 'leituras'): apagada
// sempre que a extensão começa.
navegador.storage.local.remove(['sicafPdfs', 'simplesPdfs', 'notasLidas'])
// Busca que ficou pela metade (navegador fechado): os PDFs dela também saem.
apagarAoIniciar('sicafTarefa')
const temPermissao = () => navegador.permissions.contains({ origins: [...regras.ORIGENS_COMPRAS, ...simples.ORIGENS_SIMPLES], permissions: ['downloads'] })

const lerTarefa = () => lerTarefaGuardada(CHAVE_TAREFA)
// v0.66.5 (spec consultas-em-paralelo, R10): cada busca tem a sua chave. Um passo de busca que já acabou (pulada, cancelada)
// não grava nada: um relatório que chega no meio do "Pular" não traz a busca de volta. false = acabou.
const filaDaTarefa = globalThis.ExtensaoIFTO.ajudas.emFila()
const seForAMesma = (tarefa, gravar) => filaDaTarefa(async () => {
  const atual = await lerTarefa()
  if (!atual || atual.chave !== tarefa.chave) { logSicaf('passo de uma busca que já acabou; não gravo'); return false }
  await gravar()
  return true
})
const gravarTarefa = tarefa => seForAMesma(tarefa, () => gravarTarefaGuardada(CHAVE_TAREFA, tarefa))
const esquecerTarefa = tarefa => seForAMesma(tarefa, () => gravarTarefaGuardada(CHAVE_TAREFA, null))
const comecarTarefa = tarefa => filaDaTarefa(() => gravarTarefaGuardada(CHAVE_TAREFA, tarefa))

// v0.17.6: SICAF e Simples Nacional podem ter listas diferentes (cnpjs = SICAF; cnpjsSimples = Simples;
// sem cnpjsSimples, os mesmos do SICAF). Botões de um só ("Incluir SICAF", "Incluir Simples Nacional").
// v0.36.2: "pular" = sites que não responderam e a pessoa mandou pular.
// v0.55.0 (spec consulta-habilitacao-licitacao, D20): "extra" = dados que a consulta de habilitação põe na tarefa
// (tarefa.habilitacao); com ele, o fim da busca vai para a fila dela (busca-habilitacao.js), não para a aba do SEI.
async function iniciarBusca (cnpjs, abaSei, cnpjsSimples, pular, extra) {
  if (!await temPermissao()) { logSicaf.erro('sem a permissão dos sites do SICAF, Simples e downloads; busca não iniciada'); return { semPermissao: true } }
  const doSicaf = [...new Set(cnpjs.filter(regras.cnpjValido))]
  const doSimples = cnpjsSimples ? [...new Set(cnpjsSimples.filter(regras.cnpjValido))] : doSicaf
  const pedidos = [...new Set([...doSicaf, ...doSimples])]
  // v0.18.2: sempre busca de novo (nada de PDF guardado de outra hora).
  const faltam = doSicaf
  const simplesFaltam = doSimples
  const tarefa = {
    chave: `${Date.now()}-${Math.random()}`, // a consulta de habilitação põe a dela (extra)
    idAbaSei: abaSei.id, pedidos, doSicaf, doSimples, faltam, pdfs: {}, consultas: {}, posicao: 0, pesquisado: false, erros: {}, idAbaSicaf: null, foiAoLogin: false, cliqueiEntrar: false, idasAreaDeTrabalho: 0,
    // v0.17.2: Simples Nacional depois do SICAF ("fase"), com a matriz quando o site recusa a filial (D7).
    fase: faltam.length ? 'sicaf' : 'simples', simplesFaltam, simplesPosicao: 0, simplesPesquisado: false, simplesMatriz: false, simplesErros: {},
    ...(extra || {})
  }
  logSicaf('busca iniciada: SICAF', faltam.length, 'CNPJ(s); Simples Nacional', simplesFaltam.length, 'CNPJ(s); fase', tarefa.fase)
  if (!faltam.length && !simplesFaltam.length) return { ok: true, faltam: 0 }
  // v0.55.1: há uma memória só. A consulta de habilitação e a busca do SEI não passam uma por cima da outra.
  const emAndamento = await lerTarefa()
  // v0.60.0: a do e-mail também não é passada por cima (parada há mais que o prazo dela, não vale mais).
  const doEmail = emAndamento && emAndamento.emailEmpresa && Date.now() - emAndamento.ultimoPasso < LIMITE_SICAF_MS
  if (emAndamento && (emAndamento.habilitacao || doEmail || extra)) { logSicaf.erro('já há outra busca em andamento; não iniciei'); return { ocupado: true } }
  if (pular && pular.length) {
    logSicaf('sites pulados a pedido da pessoa:', pular)
    regras.pularAntes(tarefa, pular)
    if (!tarefa.faltam.length && !tarefa.simplesFaltam.length) {
      await comecarTarefa(tarefa)
      await terminar(tarefa)
      return { ok: true, faltam: 0 }
    }
  }
  const endereco = tarefa.fase === 'sicaf' ? regras.URL_CONSULTA_SICAF : simples.URL_CONSULTA_SIMPLES
  // v0.66.5 (R3): o Simples da consulta de habilitação trabalha atrás; o SICAF abre na frente, porque pode pedir o login.
  const aba = await navegador.tabs.create({ url: endereco, ...aoLadoDe(abaSei), active: !(tarefa.habilitacao && tarefa.habilitacao.soSimples) })
  tarefa.idAbaSicaf = aba.id
  await comecarTarefa(tarefa)
  return { ok: true, idAba: aba.id, faltam: tarefa.faltam.length + tarefa.simplesFaltam.length }
}

// v0.36.2 (pedido do usuário, 25/11/2026): os sites da busca respondem? Um pedido simples, sem a entrada da
// pessoa (credentials: 'omit') e com tempo limite; só diz se há resposta. Devolve { sicaf: true|false, … }.
async function sitesRespondem (sites) {
  const enderecos = { sicaf: regras.URL_INICIO_SICAF, simples: simples.URL_CONSULTA_SIMPLES }
  const pares = await Promise.all(sites.filter(site => enderecos[site]).map(async site => {
    const controle = new AbortController()
    const relogio = setTimeout(() => controle.abort(), regras.LIMITE_DA_RESPOSTA_MS)
    try {
      const resposta = await fetch(enderecos[site], { credentials: 'omit', cache: 'no-store', redirect: 'manual', signal: controle.signal })
      const respondeu = regras.siteRespondeu(resposta)
      logSicaf('o site', site, respondeu ? 'respondeu' : 'não respondeu bem', '- código', resposta.status)
      return [site, respondeu]
    } catch (erro) {
      logSicaf.erro('o site', site, 'não respondeu:', erro && erro.message)
      return [site, false]
    } finally {
      clearTimeout(relogio)
      controle.abort() // o texto da página não interessa
    }
  }))
  return Object.fromEntries(pares)
}

async function avisarEditores ({ documento }) {
  const abas = await navegador.tabs.query({ url: PAGINAS_DO_SEI })
  await Promise.all(abas.map(aba => Promise.resolve(navegador.tabs.sendMessage(aba.id, { tipo: 'editorConferirDeNovo', documento }, { frameId: 0 })).catch(() => {})))
  return { ok: true }
}

// v0.18.5 (pedido de 18/11/2026: o SICAF fora do ar travou a busca): a pessoa pode, a qualquer momento,
// pular o site da vez (segue para o Simples Nacional ou termina com o que já veio) ou cancelar tudo.
async function pularBusca () {
  const tarefa = await lerTarefa()
  if (!tarefa) return { ok: false }
  const site = tarefa.fase === 'sicaf' ? 'o SICAF' : 'o Simples Nacional'
  const fase = tarefa.fase
  logSicaf('a pessoa pulou', site)
  regras.pularFase(tarefa, `Não consultado: você pulou ${site}.`)
  if (fase === 'sicaf') await irParaOSimples(tarefa, tarefa.idAbaSicaf)
  else await terminar(tarefa)
  return { ok: true }
}
// Cancelar: esquece a busca, fecha a aba que a extensão abriu e volta ao SEI.
async function cancelarBusca () {
  const tarefa = await lerTarefa()
  logSicaf('busca cancelada pela pessoa', tarefa ? '(fase ' + tarefa.fase + ')' : '(nenhuma em andamento)')
  // v0.60.0: a janela "Avisar a empresa" fica sabendo e segue com os outros endereços.
  if (tarefa && tarefa.emailEmpresa) {
    tarefa.emailEmpresa.erro = 'A consulta foi cancelada.'
    await terminarEmailNoSicaf(tarefa)
    return { ok: true }
  }
  if (tarefa && await esquecerTarefa(tarefa)) await fecharAbaDaBusca(tarefa)
  return { ok: true }
}
// v0.55.1: × no aviso dos sites. Se a busca é da consulta de habilitação, a consulta inteira para.
async function cancelarBuscaPelaPessoa () {
  const tarefa = await lerTarefa()
  if (tarefa && tarefa.habilitacao) return cancelarHabilitacao()
  return cancelarBusca()
}
// v0.55.1: a consulta de habilitação acaba com a busca antes do fim, entregando o que já veio. como: 'prazo', 'pulou' ou 'cancelou'.
async function encerrarBusca (chave, como) {
  const tarefa = await lerTarefa()
  if (!tarefa || tarefa.chave !== chave || !await esquecerTarefa(tarefa)) return
  await fecharAbaDaBusca(tarefa)
  habilitacaoSicafTerminou(tarefa, como)
}
async function fecharAbaDaBusca (tarefa) {
  if (tarefa.habilitacao) { await habilitacaoVaiFechar(tarefa); await fecharAba(tarefa.idAbaSicaf); return }
  // A aba pode já ter sido fechada pela pessoa: nos dois casos, nada a fazer.
  await fecharAba(tarefa.idAbaSicaf)
  try { await navegador.tabs.update(tarefa.idAbaSei, { active: true }) } catch (erro) { /* aba já fechada */ }
}
// Aba do SEI fechada: a busca não tem para onde voltar e é esquecida.
navegador.tabs.onRemoved.addListener(async idDaAba => {
  const tarefa = await lerTarefa()
  if (!tarefa) return
  if (idDaAba === tarefa.idAbaSei) { logSicaf.erro('a aba do SEI foi fechada; busca esquecida'); await esquecerTarefa(tarefa); if (tarefa.habilitacao) await fecharAba(tarefa.idAbaSicaf); return }
  if (idDaAba !== tarefa.idAbaSicaf) return
  logSicaf.erro('a aba da busca foi fechada antes do fim (fase', tarefa.fase + ')')
  tarefa.idAbaSicaf = null
  if (tarefa.emailEmpresa) { tarefa.emailEmpresa.erro = 'A aba do SICAF foi fechada antes do fim.'; return terminar(tarefa) }
  const motivo = 'Não consultado: a aba do site foi fechada antes do fim.'
  if (regras.pularFase(tarefa, motivo) === 'simples') { tarefa.fase = 'simples'; regras.pularFase(tarefa, motivo) }
  await terminar(tarefa)
})

// Cada página do Compras/SICAF que termina de abrir na aba da busca (ou SICAF aberto pelo menu).
// v0.29.3 (T173): a Área de Trabalho é uma página que troca de endereço sem recarregar; a troca de endereço
// também conta (só para ela), e a aba é tratada uma vez só até sair da Área de Trabalho.
const areaEmAndamento = new Set()
// v0.37.0: quando cada aba saiu da Área de Trabalho (para reconhecer a página de entrada do SICAF).
const saiuDaArea = new Map()
navegador.tabs.onUpdated.addListener(async (idDaAba, mudanca, aba) => {
  if (mudanca.url && regras.paginaDoCompras(mudanca.url) !== 'areaDeTrabalho' && areaEmAndamento.delete(idDaAba)) saiuDaArea.set(idDaAba, Date.now())
  if (!aba.url) return
  if (mudanca.status !== 'complete' && !(mudanca.url && regras.paginaDoCompras(mudanca.url) === 'areaDeTrabalho')) return
  if (simples.ehSiteDoSimples(aba.url)) {
    const tarefa = await lerTarefa()
    if (tarefa && tarefa.fase === 'simples' && idDaAba === tarefa.idAbaSicaf) {
      await injetar(idDaAba, [...ARQUIVOS_REGRAS_SICAF, 'comum/simples-nacional.js', 'comum/pdf-texto.js', 'comum/janela-movel.js', 'comum/quadro.js', 'comum/aviso-do-site.js', 'sites/simples-nacional/consulta.js'])
    }
    return
  }
  const pagina = regras.paginaDoCompras(aba.url)
  if (!pagina) return
  const tarefa = await lerTarefa()
  if (!tarefa || tarefa.fase === 'simples') return
  if (tarefa.habilitacao && idDaAba === tarefa.idAbaSicaf && await habilitacaoSemSessao(tarefa, PAGINAS_SEM_SESSAO.includes(pagina) && !entrandoPelaArea(idDaAba, pagina))) return
  await tratarPaginaDoCompras(idDaAba, pagina, tarefa)
})
// v0.37.0 (T299): até 60 segundos depois do clique no menu da Área de Trabalho, uma página pública do SICAF pode ser a de
// entrada, ainda preparando a sessão.
const entrandoPelaArea = (idDaAba, pagina) => pagina === 'sicafPublico' && Date.now() - (saiuDaArea.get(idDaAba) || 0) < 60000
// Entrada do zero, quando a sessão se perdeu no meio da busca.
const LIMITE_SICAF_MS = 15 * 60 * 1000 // da busca inteira; na consulta de habilitação, contado depois do login
const ENTRADA_DO_ZERO = { fase: 'sicaf', foiAoLogin: false, cliqueiEntrar: false, idasAreaDeTrabalho: 0, nivel1Pesquisado: false }
const PEDIU_ENTRADA_OUTRA_VEZ = 'O SICAF pediu o login novamente.'

async function tratarPaginaDoCompras (idDaAba, pagina, tarefa) {
  // v0.55.0 (D9): no Nível I, só a página dele recebe o script (busca-habilitacao.js); as outras são ignoradas.
  // v0.60.0: na busca do e-mail, a entrada pedida no lugar do Nível I é seguida uma vez.
  if (tarefa.fase === 'nivel1') {
    if (idDaAba !== tarefa.idAbaSicaf) return
    if (pagina === 'nivel1') { await injetarNivel1(idDaAba); return }
    if (!tarefa.emailEmpresa || !PAGINAS_SEM_SESSAO.includes(pagina) || !await voltarAEntrada(tarefa)) return
  }
  logSicaf('página do Compras/SICAF:', pagina, '(aba', idDaAba + ')')
  if (idDaAba !== tarefa.idAbaSicaf) {
    // v0.29.3 (T173, usuário 19/11/2026): durante a busca, a Área de Trabalho em qualquer aba também vai ao SICAF.
    if (pagina !== 'consulta' && pagina !== 'sicaf' && pagina !== 'areaDeTrabalho') return
    // v0.21.6: o SICAF abriu em outra aba (pelo menu ou pela pessoa): tira o aviso "Abrindo o SICAF…" da anterior.
    if (tarefa.idAbaSicaf != null) {
      navegador.scripting.executeScript({ target: { tabId: tarefa.idAbaSicaf }, func: () => { const aviso = document.querySelector('[data-extensao-ifto="aviso-compras"]'); if (aviso) aviso.remove() } }).catch(() => {})
    }
    tarefa.idAbaSicaf = idDaAba
    habilitacaoMudouDeAba(tarefa)
    await gravarTarefa(tarefa)
  }
  // v0.17.3: sem login, vai à entrada do Compras e clica em "Entrar com Gov.br" (uma vez). Depois do login,
  // abre o SICAF pelo menu da Área de Trabalho (o endereço direto dá "Sessão expirada"). Cada passo tem
  // limite de vezes, para não ficar dando voltas; aí o aviso pede o passo à pessoa.
  // v0.37.0 (T299): na página de entrada, espera nela em vez de voltar ao login.
  if (entrandoPelaArea(idDaAba, pagina)) {
    await injetar(idDaAba, ARQUIVOS_CONSULTA_SICAF)
    return
  }
  if (pagina === 'acessoNegado' || pagina === 'sicafPublico') {
    if (!tarefa.foiAoLogin) {
      logSicaf('sem login: indo à entrada do Compras')
      tarefa.foiAoLogin = true
      await gravarTarefa(tarefa)
      await navegador.tabs.update(idDaAba, { url: regras.URL_LOGIN_COMPRAS })
    } else if ((tarefa.idasAreaDeTrabalho || 0) < 2) {
      tarefa.idasAreaDeTrabalho = (tarefa.idasAreaDeTrabalho || 0) + 1
      logSicaf('voltando à Área de Trabalho, tentativa', tarefa.idasAreaDeTrabalho)
      await gravarTarefa(tarefa)
      await navegador.tabs.update(idDaAba, { url: regras.URL_AREA_DE_TRABALHO })
    } else {
      logSicaf.erro('o SICAF não abriu depois de', tarefa.idasAreaDeTrabalho, 'tentativas pela Área de Trabalho; peço o passo à pessoa')
      await injetar(idDaAba, ARQUIVOS_AVISO_COMPRAS, { modo: 'naoAbriu' })
    }
  } else if (pagina === 'login') {
    const clicar = !tarefa.cliqueiEntrar
    logSicaf('página de login do Compras;', clicar ? 'clico em "Entrar com Gov.br"' : 'já cliquei antes, espero a pessoa')
    if (clicar) { tarefa.cliqueiEntrar = true; await gravarTarefa(tarefa) }
    await injetar(idDaAba, ARQUIVOS_AVISO_COMPRAS, { modo: 'login', clicar })
  } else if (pagina === 'loginGovBr') {
    // v0.21.2 / v0.21.3: ver clicarSerproId (fundo/base.js).
    await clicarSerproId(idDaAba, tarefa, () => gravarTarefa(tarefa))
  } else if (pagina === 'areaDeTrabalho') {
    // v0.21.6 (pedido do usuário em 18/11/2026: o menu não abria o SICAF): primeiro vai direto ao início do
    // SICAF na mesma aba; se o SICAF recusar e a aba voltar aqui, tenta pelo menu do usuário.
    // v0.26.10 (pedido de 19/11/2026, T94: o SICAF não abriu): espera 3 segundos a Área de Trabalho terminar
    // de entrar antes de ir ao SICAF, e tenta direto duas vezes antes do menu.
    // v0.29.3 (T173, 3º pedido): a própria página abre o endereço do SICAF (como um clique nela) só depois de
    // o login terminar (aparece o botão com o nome da pessoa); antes ia por fora, com tempo fixo de 3 segundos.
    // v0.37.0 (T299, decidido com o usuário em 26/11/2026): o SICAF só aceita a entrada pelo menu da Área de
    // Trabalho: o botão "SICAF" pede ao Compras um endereço de entrada de uso único e o abre numa aba nova. A
    // extensão clica nesse botão (a própria página faz os pedidos; a extensão não mexe no login) e o endereço
    // abre na mesma aba. Ir direto ao endereço do SICAF dava "Sessão expirada".
    if (areaEmAndamento.has(idDaAba)) return
    areaEmAndamento.add(idDaAba)
    // Página ainda carregando e o navegador recusou: tenta de novo quando ela terminar de abrir.
    if (!(await injetar(idDaAba, ARQUIVOS_AVISO_COMPRAS, { modo: 'areaDeTrabalho' }))) areaEmAndamento.delete(idDaAba)
  } else {
    await injetar(idDaAba, ARQUIVOS_CONSULTA_SICAF)
  }
}

// A página do SICAF pergunta qual CNPJ pesquisar.
async function qualCnpj (aba) {
  const tarefa = await lerTarefa()
  if (!tarefa || !aba || aba.id !== tarefa.idAbaSicaf) return { fim: true }
  const esperaEntrada = 1 + (tarefa.idasAreaDeTrabalho || 0)
  // v0.66.5 (R11): os relatórios já vieram; esta página só serve de entrada para voltar ao Nível I.
  if (tarefa.habilitacao && tarefa.habilitacao.voltarAoNivel1) return { cnpj: tarefa.faltam[0], posicao: 0, total: 1, esperaEntrada, soEntrada: true }
  if (tarefa.posicao >= tarefa.faltam.length) return { fim: true }
  // v0.37.0: espera na página de entrada do SICAF. v0.40.0 (pedido do usuário, 01/12/2026): 1 segundo, mais 1 a
  // cada "Sessão expirada" anterior (antes 3 e mais 3).
  return { cnpj: tarefa.faltam[tarefa.posicao], pesquisado: tarefa.pesquisado, posicao: tarefa.posicao, total: tarefa.faltam.length, esperaEntrada, relatorios: tarefa.habilitacao ? tarefa.habilitacao.relatorios : undefined, soEntrada: Boolean(tarefa.emailEmpresa), soEmail: Boolean(tarefa.emailEmpresa) }
}
async function marcarPesquisa (cnpj) {
  const tarefa = await lerTarefa()
  if (!tarefa || tarefa.faltam[tarefa.posicao] !== cnpj) return { ok: false }
  tarefa.pesquisado = true
  habilitacaoEntrou(tarefa)
  await gravarTarefa(tarefa)
  return { ok: true }
}

// PDF (ou erro) de um CNPJ: guarda, salva em Downloads (decisão D5) e passa para o próximo.
async function receberPdf (recado, aba) {
  const tarefa = await lerTarefa()
  if (!tarefa || !aba || aba.id !== tarefa.idAbaSicaf || tarefa.faltam[tarefa.posicao] !== recado.cnpj) return { fim: true }
  habilitacaoEntrou(tarefa)
  logSicaf(recado.arquivo ? 'PDF do SICAF recebido' : 'SICAF sem PDF', 'do CNPJ', recado.cnpj, recado.arquivo ? '' : '- ' + (recado.erro || 'sem motivo'))
  if (recado.arquivo) {
    const nomeDoArquivo = regras.nomeDoPdfSicaf(recado.cnpj)
    // v0.55.0: na consulta de habilitação, quem salva é a janela dela (no fim, na pasta da empresa).
    const salvo = tarefa.habilitacao ? false : await salvarSeConfigurado('copiaSicaf', recado.arquivo, nomeDoArquivo)
    tarefa.pdfs[recado.cnpj] = { nome: recado.nome || '', arquivo: recado.arquivo, nomeDoArquivo, salvo }
  } else {
    tarefa.erros[recado.cnpj] = recado.erro || 'O SICAF não devolveu o PDF.'
    if (tarefa.habilitacao) tarefa.habilitacao.semConsulta = Boolean(recado.semConsulta)
  }
  // v0.55.0: relatórios a mais pedidos pela consulta de habilitação (Ocorrências…), um resultado ou erro de cada.
  if (tarefa.habilitacao && recado.relatorios) tarefa.habilitacao.resultados = { ...(tarefa.habilitacao.resultados || {}), ...recado.relatorios }
  tarefa.posicao++
  tarefa.pesquisado = false
  if (tarefa.posicao < tarefa.faltam.length) {
    await gravarTarefa(tarefa)
    return { proximo: true }
  }
  // v0.55.0 (D9): com CPF pedido, a mesma aba vai ao Nível I antes do fim (busca-habilitacao.js).
  if (tarefa.habilitacao && tarefa.habilitacao.nivel1) { habilitacaoRelatoriosChegaram(tarefa); await irParaNivel1(tarefa, aba.id); return { fim: true } }
  await irParaOSimples(tarefa, aba.id)
  return { fim: true }
}

// Entrega os PDFs (os de hoje + erros) à aba do SEI e volta para ela.
async function terminar (tarefa) {
  if (tarefa.emailEmpresa) return terminarEmailNoSicaf(tarefa)
  if (tarefa.habilitacao) {
    logSicaf('busca da consulta de habilitação terminada; entrego à fila dela')
    if (!await esquecerTarefa(tarefa)) return
    await fecharAbaDaBusca(tarefa)
    return habilitacaoSicafTerminou(tarefa)
  }
  logSicaf('busca terminada: PDFs do SICAF', Object.keys(tarefa.pdfs || {}).length, '; consultas do Simples', Object.keys(tarefa.consultas || {}).length, '; erros', Object.keys(tarefa.erros || {}).length + Object.keys(tarefa.simplesErros || {}).length)
  // v0.66.7: "×" enquanto o último PDF era guardado: a busca já parou e não entrega nada.
  if (!await esquecerTarefa(tarefa)) return
  // v0.18.5: com algum CNPJ sem PDF (site fora do ar, pulado), a aba aberta pela extensão é fechada.
  // v0.21.6 (pedido do usuário em 18/11/2026): fechada também quando deu tudo certo (SICAF e Simples).
  await fecharAbaDaBusca(tarefa)
  const pdfs = tarefa.pdfs || {}
  const consultas = tarefa.consultas || {}
  const errosDoSimples = tarefa.simplesErros || {}
  // v0.17.2: cada resultado leva também a consulta do Simples Nacional (usada no SEI na etapa 3).
  // v0.17.6: só a parte pedida de cada CNPJ (SICAF, Simples ou os dois).
  const doSicaf = tarefa.doSicaf || tarefa.pedidos
  const doSimples = tarefa.doSimples || tarefa.pedidos
  const resultadoDoSicaf = cnpj => {
    if (!doSicaf.includes(cnpj)) return { semSicaf: true }
    const pdf = pdfs[cnpj]
    if (!pdf) return { erro: tarefa.erros[cnpj] || 'O SICAF não devolveu o PDF.' }
    return { nome: pdf.nome, arquivo: pdf.arquivo, nomeDoArquivo: pdf.nomeDoArquivo, salvo: pdf.salvo }
  }
  const resultadoDoSimples = cnpj => {
    if (!doSimples.includes(cnpj)) return null
    const consulta = consultas[cnpj]
    if (!consulta) return { erro: errosDoSimples[cnpj] || 'A consulta do Simples Nacional não foi feita.' }
    return { nome: consulta.nome, situacao: consulta.situacao, arquivo: consulta.arquivo, nomeDoArquivo: consulta.nomeDoArquivo, salvo: consulta.salvo }
  }
  const resultados = tarefa.pedidos.map(cnpj => ({ cnpj, ...resultadoDoSicaf(cnpj), simples: resultadoDoSimples(cnpj) }))
  if (!await entregar(tarefa.idAbaSei, { tipo: 'sicafPronto', resultados })) { logSicaf.erro('não consegui entregar os resultados à aba do SEI'); return }
  await trazerAbaParaFrente(tarefa.idAbaSei)
}
