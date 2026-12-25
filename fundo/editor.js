// v0.38.0 (saiu de fundo.js): código posto na página do editor do SEI (world MAIN) para cada ajuda do editor:
// tabelas, numeração, caixas, AGU, digitação, estilos, salvamento, espaçamento, MINUTA, conferir, data.
// v0.22.0 (spec minuta-edital): lê o texto do editor; com "remover", tira a marca MINUTA das seções editáveis
// e confere de novo. Nunca salva: a pessoa confere e clica em Salvar.
// Devolve { ok, erro, marcas, removidas, restou, trechos }.
// v0.23.0: roda uma das funções de editor-minuta.js na janela do editor de onde veio o recado (MINUTA e data).
function rodarNoEditor (remetente) {
  return rodarNoAlvo(abaQuePediu(remetente))
}
// v0.57.2: o mesmo, para uma aba que já se sabe qual é (alvo de executeScript: { tabId } ou o quadro).
function rodarNoAlvo (alvo) {
  return async (func, args = []) => {
    await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', files: ['comum/ajudas.js'] }) // v0.55.4: editor-minuta.js usa
    const [execucao] = await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', func, args })
    return (execucao && execucao.result) || { ok: false, semResposta: true, erro: 'O editor do SEI não respondeu.' }
  }
}

// v0.57.2: põe na página do editor (world MAIN) os arquivos pedidos. Antes deles vão, só se ainda não estiverem lá,
// a numeração (de onde vem acharEditor) e, com { caixas: true }, as caixas escondidas.
async function carregarNoEditor (alvo, arquivos, { caixas = false } = {}) {
  const [ja] = await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', func: () => { const e = globalThis.ExtensaoIFTO || {}; return { numeracao: Boolean(e.editorNumeracao), caixas: Boolean(e.editorCaixas && e.editorCaixas.destacar) } } })
  const tem = (ja && ja.result) || {}
  const antes = []
  if (!tem.numeracao) antes.push('comum/ajudas.js', 'sites/sei/editor-numeracao.js')
  if (caixas && !tem.caixas) antes.push('comum/numeracao-digitada.js', 'sites/sei/editor-caixas.js')
  await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', files: [...antes, ...arquivos] })
}

// v0.57.2: um pedido da página a um módulo do editor (caixas, AGU). "preparar" carrega o código antes; "ir" chama
// "irPara"; só vale o que está na lista "acoes". Nunca salva.
async function acaoNoEditor (remetente, { modulo, acoes, arquivos, caixas }, acao, dado) {
  if (!acoes.includes(acao)) return { ok: false, erro: 'Pedido desconhecido.' }
  if (acao === 'preparar') await carregarNoEditor(abaQuePediu(remetente), arquivos, { caixas })
  return rodarNoEditor(remetente)((nome, qual, valor) => {
    const alvo = globalThis.ExtensaoIFTO && globalThis.ExtensaoIFTO[nome]
    if (!alvo) return { ok: false, erro: 'A extensão ainda não estava pronta no editor. Feche o editor e abra de novo.' }
    return alvo[qual === 'ir' ? 'irPara' : qual](valor)
  }, [modulo, acao, dado === undefined ? null : dado])
}

// v0.57.2: a parte do documento com esse nome; e gravar as mudanças e ler o editor de novo (secoes = null se a leitura falhou).
const secaoPeloNome = (secoes, nome) => secoes.find(outra => outra.nome === nome)
async function gravarELer (rodar, mudancas, esperadas) {
  const gravado = await rodar(globalThis.ExtensaoIFTO.editorGravar, esperadas ? [mudancas, esperadas] : [mudancas])
  if (!gravado.ok) return { gravado, secoes: null }
  const depois = await rodar(globalThis.ExtensaoIFTO.editorLer)
  return { gravado, secoes: depois.ok ? depois.secoes : null }
}

// v0.24.0 (spec tabelas-editor): põe as regras das margens e o código das tabelas dentro da página do editor
// (world MAIN) e liga o que a pessoa deixou ligado nas configurações.
async function tabelasNoEditor (remetente, recado) {
  const alvo = abaQuePediu(remetente)
  await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', files: ['comum/ajudas.js', 'comum/tabelas-editor.js', 'sites/sei/editor-tabelas.js'] })
  return rodarNoEditor(remetente)(opcoes => globalThis.ExtensaoIFTO.editorTabelas.preparar(opcoes), [{ mover: Boolean(recado.mover), margens: Boolean(recado.margens), linhas: Boolean(recado.linhas) }])
}

// v0.25.0 (spec numeracao-edital): põe as regras e o código da numeração dentro da página do editor (world
// MAIN); "preparar" procura os itens quebrados e fica de olho nas mudanças, "corrigir" põe o bloco de estilo.
async function numeracaoNoEditor (remetente, corrigir) {
  const alvo = abaQuePediu(remetente)
  if (!corrigir) await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', files: ['comum/ajudas.js', 'comum/numeracao-edital.js', 'sites/sei/editor-numeracao.js'] })
  return rodarNoEditor(remetente)(fazer => fazer ? globalThis.ExtensaoIFTO.editorNumeracao.corrigir() : globalThis.ExtensaoIFTO.editorNumeracao.preparar(), [corrigir])
}

// v0.37.0 (spec numeracao-caixas-ocultas): põe na página do editor (world MAIN) as regras e o código das caixas
// escondidas e dos números digitados (reusa acharEditor da numeração). "preparar" procura e fica de olho nas
// mudanças; "tirar", "listar", "ir" e "converter" só com o clique da pessoa. Nunca salva.
const caixasNoEditor = (remetente, acao, dado) => acaoNoEditor(remetente, {
  modulo: 'editorCaixas',
  acoes: ['preparar', 'tirar', 'listar', 'ir', 'converter'],
  arquivos: ['comum/numeracao-digitada.js', 'sites/sei/editor-caixas.js']
}, acao, dado)

// v0.37.0 (spec remover-formatacao-agu): põe na página do editor (world MAIN) as regras e o código das marcas
// da AGU (reusa acharEditor da numeração e o destaque e as partes editáveis das caixas escondidas, sem carregar de
// novo o que já está lá). "preparar" procura e fica de olho nas mudanças; "listar", "ir" e "remover" só com o
// clique da pessoa. Nunca salva.
const aguNoEditor = (remetente, acao, dado) => acaoNoEditor(remetente, {
  modulo: 'editorAgu',
  acoes: ['preparar', 'listar', 'ir', 'remover'],
  arquivos: ['comum/formatacao-agu.js', 'sites/sei/editor-agu.js'],
  caixas: true
}, acao, dado)

// v0.38.0 (#355): ajustes de digitação no editor (valor por extenso, linha em branco, lista de estilos).
async function digitacaoNoEditor (remetente) {
  await carregarNoEditor(abaQuePediu(remetente), ['sites/sei/editor-digitacao.js'])
  return rodarNoEditor(remetente)(() => globalThis.ExtensaoIFTO.editorDigitacao.preparar(), [])
}

// v0.29.0 (spec todos-os-estilos): põe na página do editor (world MAIN) as regras e o código dos estilos extras
// (reusa acharEditor da numeração) e junta os estilos que faltam ao tipo de documento.
async function estilosNoEditor (remetente, aprendidos) {
  await carregarNoEditor(abaQuePediu(remetente), ['comum/todos-os-estilos.js', 'sites/sei/editor-estilos.js'])
  return rodarNoEditor(remetente)(lista => globalThis.ExtensaoIFTO.editorEstilos.preparar(lista), [aprendidos || {}])
}

// v0.31.0 (spec copia-editor-sei): põe na página do editor (world MAIN) o código da cópia; lê o texto e os
// comentários ou recarrega o editor com uma cópia (nunca salva).
async function salvamentoNoEditor (remetente, acao, dado) {
  const alvo = abaQuePediu(remetente)
  // v0.31.2: põe o código antes de toda leitura (nenhuma tela pedia "preparar", e o editor "não respondia";
  // o arquivo não se carrega duas vezes).
  await navegador.scripting.executeScript({ target: alvo, world: 'MAIN', files: ['comum/ajudas.js', 'sites/sei/editor-salvamento.js'] })
  const rodar = rodarNoEditor(remetente)
  if (acao === 'montar') return rodar((secoes, comentarios) => globalThis.ExtensaoIFTO.editorSalvamento.montar(secoes, comentarios), [dado.secoes || {}, dado.comentarios || []])
  return rodar(desde => globalThis.ExtensaoIFTO.editorSalvamento.ler(desde), [Boolean(dado)])
}

// v0.26.11 (spec conferir-documento, etapa 7): põe na página do editor (world MAIN) o código que mede as partes
// do documento e põe ou tira o bloco de estilo do espaçamento (reusa acharEditor e porBloco da numeração).
async function espacamentoNoEditor (remetente, acao, bloco = '', substituir = false) {
  if (acao === 'medir') await carregarNoEditor(abaQuePediu(remetente), ['comum/espacamento-documento.js', 'sites/sei/editor-espacamento.js'])
  return rodarNoEditor(remetente)((qual, texto, trocar) => globalThis.ExtensaoIFTO.editorEspacamento[qual](texto, trocar), [acao, bloco, Boolean(substituir)])
}

async function minutaNoEditor (remetente, remover) {
  const regrasMinuta = globalThis.ExtensaoIFTO.minutaEdital
  const rodar = rodarNoEditor(remetente)
  const contar = secoes => secoes.filter(secao => regrasMinuta.temMarcaMinuta(secao.html)).length
  const lido = await rodar(globalThis.ExtensaoIFTO.editorLer)
  if (!lido.ok) return { ok: false, erro: lido.erro }
  const marcas = contar(lido.secoes)
  if (!remover || !marcas) return { ok: true, marcas, removidas: 0, restou: marcas, trechos: [] }
  const mudancas = {}
  let removidas = 0
  for (const secao of lido.secoes) {
    if (!secao.editavel || !regrasMinuta.temMarcaMinuta(secao.html)) continue
    const limpo = regrasMinuta.tirarMarcaMinuta(secao.html)
    mudancas[secao.nome] = limpo.html
    removidas += limpo.removidas
  }
  if (!removidas) return { ok: false, erro: 'A marca está numa parte do documento que não é possível editar.', marcas }
  const { gravado, secoes: depois } = await gravarELer(rodar, mudancas)
  if (!gravado.ok) return { ok: false, erro: gravado.erro, marcas }
  const trechos = (depois || []).flatMap(secao => regrasMinuta.minutaNoTexto(secao.html)).slice(0, 3)
  return { ok: true, marcas, removidas, restou: depois ? contar(depois) : 0, trechos }
}

// v0.26.2 (spec conferir-documento): confere o texto do editor; com "qual" corrige só aquela parte e confere
// de novo. Nunca salva. 'processo': troca o número só na linha "Processo nº:". v0.26.5: 'cabecalho' e 'rodape'
// (só em unidades do Campus Palmas; dados da unidade em "Minhas unidades").
// v0.33.0: 'capa' (Data de Autuação, Tipo, Especificação e Interessados da Capa de Processo).
// v0.35.2: 'cargo' e 'italico'.
// Devolve { ok, erro, processo, cabecalho, rodape, capa, cargo, italico } (cada um null quando não há o que conferir).
async function conferirNoEditor (remetente, recado) {
  const regras = globalThis.ExtensaoIFTO.conferirDocumento
  const opcoes = await globalThis.ExtensaoIFTO.configuracoes.lerConfiguracoes()
  const sigla = regras.siglaDaUnidade(recado.sigla)
  const palmas = regras.ehUnidadePalmas(sigla)
  const unidade = regras.acharUnidade(opcoes.unidades, sigla)
  const rodar = rodarNoEditor(remetente)
  // v0.33.0: Capa de Processo contra os dados do processo guardados pela tela do processo (dados-processo.js).
  const dadosProcesso = globalThis.ExtensaoIFTO.dadosProcesso
  const conferirACapa = opcoes.conferirProcesso || opcoes.conferirAssunto
  const guardados = conferirACapa ? dadosProcesso.recentes((await navegador.storage.local.get(dadosProcesso.CHAVE))[dadosProcesso.CHAVE]) : {}
  const capaDe = secoes => {
    const capa = dadosProcesso.lerCapa(secoes)
    const dados = capa && guardados[regras.processoDaReferencia(secoes)]
    const conferido = dados ? dadosProcesso.conferirCapa(capa, dados, { processo: opcoes.conferirProcesso, assunto: opcoes.conferirAssunto }) : null
    return conferido ? { ...conferido, secao: capa.secao, avisos: dadosProcesso.avisosDaCapa(conferido), dados } : null
  }
  const conferir = secoes => ({
    processo: opcoes.conferirProcesso ? regras.conferirProcesso(secoes) : null,
    cabecalho: palmas && opcoes.conferirCabecalho ? regras.conferirCabecalho(secoes, unidade, sigla) : null,
    rodape: palmas && opcoes.conferirRodape ? regras.conferirRodape(secoes, unidade) : null,
    capa: conferirACapa ? capaDe(secoes) : null,
    // v0.35.3: o que dá para guardar em "Minhas unidades" (unidade sem cabeçalho ou sem rodapé guardado).
    sugestao: palmas ? regras.sugerirUnidade(secoes, unidade, { cabecalho: opcoes.conferirCabecalho, rodape: opcoes.conferirRodape }) : null,
    // v0.35.2: cargo da diretora-geral (só PAL/REI/IFTO) e "Campus"/"Campi" em itálico (toda unidade).
    cargo: opcoes.conferirCargo ? regras.conferirCargo(secoes, sigla, opcoes.cargosPorUnidade) : null,
    italico: opcoes.conferirItalico ? regras.conferirItalico(secoes) : null
  })
  const lido = await rodar(globalThis.ExtensaoIFTO.editorLer)
  if (!lido.ok) return { ok: false, erro: lido.erro }
  const antes = conferir(lido.secoes)
  const qual = recado.qual
  if (!qual || !antes[qual] || antes[qual].certo) return { ok: true, ...antes }
  let secao = null
  let novo = null
  if (qual === 'processo') {
    secao = secaoPeloNome(lido.secoes, antes.processo.secao)
    novo = secao && !antes.processo.link && regras.corrigirProcesso(secao.html, antes.processo.processo)
  } else if (qual === 'cabecalho') {
    secao = regras.secaoCom(lido.secoes, regras.ehDoCabecalho)
    novo = secao && regras.corrigirCabecalho(secao.html, antes.cabecalho.esperado)
  } else if (qual === 'capa') {
    secao = secaoPeloNome(lido.secoes, antes.capa.secao)
    novo = secao && dadosProcesso.corrigirCapa(secao.html, antes.capa.dados, antes.capa)
  } else if (qual === 'rodape') {
    secao = regras.secaoCom(lido.secoes, regras.ehDoRodape)
    novo = secao && regras.corrigirRodape(secao.html, unidade)
  }
  if (qual === 'cargo') {
    secao = secaoPeloNome(lido.secoes, antes.cargo.secao)
    novo = secao && regras.corrigirCargo(secao.html, antes.cargo)
  }
  // O itálico pode estar em várias partes do documento.
  let mudancas = {}
  if (qual === 'italico') mudancas = regras.corrigirItalico(lido.secoes)
  else if (secao && secao.editavel && novo) mudancas = { [secao.nome]: novo }
  if (!Object.keys(mudancas).length) return { ok: false, erro: 'Essa parte do documento não é possível mudar no editor.' }
  const { gravado, secoes: depois } = await gravarELer(rodar, mudancas)
  if (!gravado.ok) return { ok: false, erro: gravado.erro }
  const conferido = depois ? conferir(depois) : null
  const ficou = conferido && conferido[qual] && (conferido[qual].certo || (qual === 'italico' && conferido.italico.quantos === conferido.italico.travados))
  if (!ficou) return { ok: false, erro: 'O editor não ficou com o texto novo.' }
  return { ok: true, ...conferido }
}

// v0.43.0 (pedido do usuário, 03/12/2026): tira as linhas em branco do cabeçalho (unidades do Campus Palmas,
// com "Cabeçalho" ligado). Grava só se a seção não mudou desde a leitura (o espaçamento automático também
// escreve ao abrir o editor); se mudou, lê de novo (até 3 vezes). Nunca salva.
// Devolve { ok, erro, tiradas, secao, antes, depois } (antes/depois: HTML da seção, para "Desfazer").
async function vaziasDoCabecalhoNoEditor (remetente) {
  const regras = globalThis.ExtensaoIFTO.conferirDocumento
  const rodar = rodarNoEditor(remetente)
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const lido = await rodar(globalThis.ExtensaoIFTO.editorLer)
    if (!lido.ok) return { ok: false, erro: lido.erro }
    const secao = regras.secaoCom(lido.secoes, regras.ehDoCabecalho)
    if (!secao || !secao.editavel) return { ok: true, tiradas: 0 }
    const { html, tiradas } = regras.tirarLinhasVaziasDoCabecalho(secao.html)
    if (!tiradas) return { ok: true, tiradas: 0 }
    const { gravado, secoes: depois } = await gravarELer(rodar, { [secao.nome]: html }, { [secao.nome]: secao.html })
    if (gravado.mudou) { logFundo('cabeçalho mudou enquanto as linhas em branco eram tiradas; tentativa', tentativa); continue }
    if (!gravado.ok) return { ok: false, erro: gravado.erro }
    const agora = depois && secaoPeloNome(depois, secao.nome)
    return { ok: true, tiradas, secao: secao.nome, antes: secao.html, depois: agora ? agora.html : html }
  }
  return { ok: false, erro: 'O texto do editor mudou várias vezes enquanto a extensão trabalhava.' }
}
// v0.57.1: o texto de uma parte sem o bloco do espaçamento automático e sem o "data-c" (o editor troca sozinho).
const tirarEspacamento = html => globalThis.ExtensaoIFTO.espacamentoDocumento.tirarEspacamento(html)
const semBlocoEDataC = html => tirarEspacamento(html).replace(/ data-c="\d+"/g, '')
// "Desfazer": põe de volta o cabeçalho de antes, só se a pessoa não mexeu nele depois.
async function desfazerVaziasDoCabecalho (remetente, recado) {
  const rodar = rodarNoEditor(remetente)
  let gravado = await rodar(globalThis.ExtensaoIFTO.editorGravar, [{ [recado.secao]: recado.antes }, { [recado.secao]: recado.depois }])
  if (gravado.mudou) {
    // v0.43.2 (T411): o espaçamento automático põe o seu bloco <style> no cabeçalho logo depois da remoção. Se só
    // isso mudou, as linhas voltam e o bloco atual fica no mesmo lugar (o bloco antigo de "antes" sai).
    const lido = await rodar(globalThis.ExtensaoIFTO.editorLer)
    const atual = lido.ok && secaoPeloNome(lido.secoes, recado.secao)
    if (atual && semBlocoEDataC(atual.html) === semBlocoEDataC(recado.depois)) {
      const semBloco = tirarEspacamento(recado.antes)
      const achado = globalThis.ExtensaoIFTO.ajudas.blocoDaMarca(atual.html, globalThis.ExtensaoIFTO.espacamentoDocumento.MARCA)
      const antesDoBloco = achado ? atual.html.slice(0, achado.onde) : ''
      const novo = !achado ? semBloco : semBloco.startsWith(antesDoBloco) ? antesDoBloco + achado.bloco + semBloco.slice(antesDoBloco.length) : achado.bloco + semBloco
      logFundo('desfazer as linhas do cabeçalho: só o espaçamento automático mudou o cabeçalho; desfaço mantendo o espaçamento.')
      gravado = await rodar(globalThis.ExtensaoIFTO.editorGravar, [{ [recado.secao]: novo }, { [recado.secao]: atual.html }])
    }
  }
  if (gravado.mudou) return { ok: false, erro: 'O texto foi alterado depois. Use Ctrl+Z ou feche o editor sem salvar.' }
  return gravado
}
// v0.56.4 (spec desfazer-refazer-correcao-automatica): os avisos "Corrigir…" leem as partes do documento antes e depois de corrigir
// e, no "Desfazer", põem de volta só as partes que a correção mudou (cada uma só se não foi mexida depois).
async function secoesDoEditor (remetente) {
  const lido = await rodarNoEditor(remetente)(globalThis.ExtensaoIFTO.editorLer)
  return lido.ok ? { ok: true, secoes: lido.secoes.map(({ nome, html }) => ({ nome, html })) } : { ok: false, erro: lido.erro }
}
async function desfazerSecoes (remetente, recado) {
  for (const mudanca of recado.mudancas || []) {
    // v0.57.1: se só o bloco do espaçamento automático ou o número "data-c" (o editor troca sozinho) mudou nessa parte,
    // não é desta correção: fica como está (antes, a linha em branco perto de quem assina e o cabeçalho brigavam pela parte do bloco).
    if (semBlocoEDataC(mudanca.antes) === semBlocoEDataC(mudanca.depois)) continue
    const desfeito = await desfazerVaziasDoCabecalho(remetente, mudanca)
    if (!desfeito.ok) return desfeito
  }
  return { ok: true }
}

// v0.23.0 (spec data-documento): data do Ofício e da Portaria. v0.26.9 (spec conferir-documento, etapa 8):
// confere a data de todo documento (mês ou ano errado, dia que não chegou ou, v0.34.2, que já passou,
// fora do padrão). Com "trocar", corrige só essa data e confere de novo. Nunca salva.
// Devolve { ok, erro, conferido, nova }.
async function dataNoEditor (remetente, trocar, titulo) {
  const regras = globalThis.ExtensaoIFTO.dataDocumento
  const rodar = rodarNoEditor(remetente)
  const hoje = new Date()
  const conferir = secoes => regras.conferirData(secoes, hoje)
  const lido = await rodar(globalThis.ExtensaoIFTO.editorLer)
  if (!lido.ok) return { ok: false, erro: lido.erro }
  const conferido = conferir(lido.secoes)
  if (!trocar || !conferido || conferido.certo) return { ok: true, conferido }
  const secao = secaoPeloNome(lido.secoes, conferido.secao)
  const novo = secao && regras.corrigirData(secao.html, conferido)
  if (!novo) return { ok: false, erro: 'Não encontrei a data no texto do editor.' }
  const { gravado, secoes: depois } = await gravarELer(rodar, { [secao.nome]: novo })
  if (!gravado.ok) return { ok: false, erro: gravado.erro }
  const agora = depois ? conferir(depois) : null
  if (!depois || (agora && !agora.certo && agora.texto === conferido.texto)) return { ok: false, erro: 'O editor não ficou com a data nova.' }
  return { ok: true, conferido: agora, nova: conferido.nova }
}
