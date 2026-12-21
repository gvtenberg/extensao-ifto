// v0.51.0 (spec dividir-sicaf-comum): SICAF e pagamento: caixas escolhidas, SICAF no Compras.gov.br, inclusão dos documentos no SEI, envio (upload) e andamento da busca. Só mudou de lugar.
(function (raiz) {
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { soDigitos } = ajudas
  const { nomeNaArvore, doisDigitos: dois, escapar } = typeof module !== 'undefined' && module.exports ? require('./sei.js') : raiz.ExtensaoIFTO.sei
  const { normalizar, textoEmLinhas } = typeof module !== 'undefined' && module.exports ? require('./sicaf-cnpj.js') : raiz.ExtensaoIFTO.regrasSicafCnpj
  const { palavras, nomesParecidos, nomeNoTexto } = typeof module !== 'undefined' && module.exports ? require('./sicaf-ateste.js') : raiz.ExtensaoIFTO.regrasSicafAteste
  const { tipoNaArvore, numeroSei, trechoPendente, raizDoCnpj, SEM_NOME } = typeof module !== 'undefined' && module.exports ? require('./sicaf-arvore.js') : raiz.ExtensaoIFTO.regrasSicafArvore

  // Caixas guardadas por processo: [{ processo, sicaf, simples, tcu, anexo }]. escolhas null = esquece o processo.
  const mesmoProcessoSei = (a, b) => soDigitos(a).length === 17 && soDigitos(a) === soDigitos(b)
  const caixasDoProcesso = (lista, processo) => (lista || []).find(item => mesmoProcessoSei(item.processo, processo)) || null
  function guardarCaixas (lista, processo, escolhas) {
    const outros = (lista || []).filter(item => !mesmoProcessoSei(item.processo, processo))
    if (!escolhas || soDigitos(processo).length !== 17) return outros
    return [...outros, { processo, sicaf: Boolean(escolhas.sicaf), simples: Boolean(escolhas.simples), tcu: Boolean(escolhas.tcu), anexo: Boolean(escolhas.anexo) }]
  }

  // v0.40.0 (usuário, 01/12/2026): a escolha do processo é guardada sozinha ao buscar. Guarda a intenção: o botão
  // que a pessoa não tocou fica como estava guardado (ou o padrão: SICAF, Simples e Instrumento sim; TCU não), para
  // um botão que veio desmarcado só porque o documento já estava no processo não ficar desligado de vez.
  // Devolve null quando a escolha é igual ao padrão (nada a guardar; esquece o processo).
  const CAIXAS_PADRAO = { sicaf: true, simples: true, tcu: false, anexo: true }
  function caixasParaGuardar (escolhas, tocadas, salvas) {
    const base = salvas || CAIXAS_PADRAO
    const intencao = {}
    for (const chave of Object.keys(CAIXAS_PADRAO)) intencao[chave] = (tocadas || []).includes(chave) ? Boolean(escolhas[chave]) : Boolean(base[chave])
    return Object.keys(CAIXAS_PADRAO).every(chave => intencao[chave] === CAIXAS_PADRAO[chave]) ? null : intencao
  }

  // v0.40.0 (D14, D15): quantas confirmações os avisos pedem antes de seguir: vermelho de CNPJ ou valor = 2 (o
  // aviso aparece duas vezes); outro vermelho = 1; sem vermelho = 0.
  function confirmacoesNecessarias (avisos) {
    const vermelhos = (avisos || []).filter(aviso => aviso && aviso.nivel === 'vermelho')
    if (vermelhos.some(aviso => aviso.duplo)) return 2
    return vermelhos.length ? 1 : 0
  }

  // Um conjunto por fornecedor (CNPJ), na ordem das notas.
  function agruparPorFornecedor (notas) {
    const grupos = new Map()
    for (const nota of notas) {
      if (!nota.cnpj) continue
      if (!grupos.has(nota.cnpj)) grupos.set(nota.cnpj, { cnpj: nota.cnpj, nome: (nota.ateste && nota.ateste.empresa) || nota.fornecedor || '', notas: [] })
      grupos.get(nota.cnpj).notas.push(nota)
    }
    return [...grupos.values()]
  }

  // ---------- SICAF no Compras.gov.br (etapa 4) ----------
  // v0.13.0: endereços do SICAF e do Compras (acesso pedido só quando a opção é usada: permissão opcional).
  const URL_CONSULTA_SICAF = 'https://www3.comprasnet.gov.br/sicaf-web/private/geral/consultarSituacaoFornecedor.jsf'
  // v0.55.0 (spec consulta-habilitacao-licitacao, D9): Consulta > Níveis de Cadastramento > Nível I - Credenciamento.
  const URL_NIVEL1_SICAF = 'https://www3.comprasnet.gov.br/sicaf-web/private/consultas/consultarNivel1.jsf'
  // v0.21.6 (pedido do usuário em 18/11/2026): início do SICAF, aberto direto da Área de Trabalho na mesma aba.
  const URL_INICIO_SICAF = 'https://www3.comprasnet.gov.br/sicaf-web/private/index.jsf'
  const URL_LOGIN_COMPRAS = 'https://comprasnet.gov.br/seguro/loginPortalUASG.asp'
  // v0.17.3: o SICAF só aceita quem chega pela Área de Trabalho (menu do usuário › SICAF); ir direto ao
  // endereço do SICAF logo depois do login dá "Sessão expirada".
  const URL_AREA_DE_TRABALHO = 'https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-area-trabalho-web/seguro/governo/area-trabalho'
  const ORIGENS_COMPRAS = Object.freeze(['*://www3.comprasnet.gov.br/*', '*://comprasnet.gov.br/*', '*://www.comprasnet.gov.br/*', '*://cnetmobile.estaleiro.serpro.gov.br/*'])
  // v0.21.3: página de entrada do Gov.br (clique em SerproID), pedida à parte e só por quem liga a opção
  // "entrarComSerproId" (desligada por padrão: acesso a uma página de login pode assustar quem usa).
  const ORIGENS_GOVBR = Object.freeze(['https://sso.acesso.gov.br/*'])

  // Que página do Compras/SICAF está aberta (pelo endereço).
  function paginaDoCompras (endereco) {
    let url
    try { url = new URL(endereco) } catch (erro) { return null }
    const caminho = url.pathname.toLowerCase()
    if (url.hostname === 'www3.comprasnet.gov.br' && caminho.startsWith('/sicaf-web/')) {
      if (/acessonegado/.test(caminho)) return 'acessoNegado'
      if (/consultarsituacaofornecedor/.test(caminho)) return 'consulta'
      if (/consultarnivel1/.test(caminho)) return 'nivel1'
      if (caminho.startsWith('/sicaf-web/private/')) return 'sicaf'
      return 'sicafPublico'
    }
    if (/(^|\.)comprasnet\.gov\.br$/.test(url.hostname) && /loginportaluasg/.test(caminho)) return 'login'
    if (url.hostname === 'cnetmobile.estaleiro.serpro.gov.br' && /area-trabalho/.test(caminho)) return 'areaDeTrabalho'
    if (url.hostname === 'sso.acesso.gov.br' && caminho === '/login') return 'loginGovBr'
    return null
  }

  // Nome do PDF como o SICAF dá (decisão D5): consultarSituacaoFornecedor_<CNPJ>_<aaaa-mm-dd>.pdf
  function nomeDoPdfSicaf (cnpj, agora = new Date()) {
    return `consultarSituacaoFornecedor_${soDigitos(cnpj)}_${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}.pdf`
  }

  // Linha do resultado da pesquisa: "14.159.957/0006-02 - HM COMERCIO … LTDA." → { cnpj, nome }
  function lerLinhaDoResultado (texto) {
    const achado = /(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\s*-\s*(.+)/.exec(String(texto || '').replace(/\s+/g, ' ').trim())
    if (!achado) return null
    // v0.17.5: segurança se vier a linha inteira: o nome para antes da coluna "Relatórios".
    return { cnpj: soDigitos(achado[1]), nome: achado[2].split(/\s*Relatórios\b/)[0].trim() }
  }
  // PDF "Situação do Fornecedor": CNPJ e razão social.
  function lerPdfDoSicaf (texto) {
    const cnpj = (/CNPJ:\s*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})/.exec(texto || '') || [])[1]
    const razao = (/Raz[aã]o Social:\s*(.+?)\s*(?:\n|Nome Fantasia|$)/.exec(texto || '') || [])[1]
    return { cnpj: cnpj ? soDigitos(cnpj) : null, razaoSocial: razao ? razao.trim() : '' }
  }

  // Arquivo entre a página do SICAF, a extensão e o SEI: em texto (base64).
  function paraBase64 (bytes) {
    const lista = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
    let binario = ''
    for (let i = 0; i < lista.length; i += 0x8000) binario += String.fromCharCode.apply(null, lista.subarray(i, i + 0x8000))
    return btoa(binario)
  }
  function deBase64 (texto) {
    const binario = atob(texto || '')
    const lista = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i++) lista[i] = binario.charCodeAt(i)
    return lista
  }

  // ---------- Inclusão no SEI (etapa 5) ----------
  // Decisão D3: "Sicaf <razão social do SICAF>" (sem o ponto final de "LTDA.").
  const nomeDoSicaf = nome => nomeNaArvore(String(nome || '').replace(/\.\s*$/, ''))
  // Decisão D7: "Anexo Instrumento de Cobrança NF nº 63 CHC SOLUÇOES EM SERV. E COM. LTDA".
  // v0.37.0: Fatura (rótulo da nota começa com "Fatura") → "Instrumento de Cobrança Fatura nº …".
  const nomeDoAnexo = (numero, fornecedor, rotulo) => nomeNaArvore(`Instrumento de Cobrança ${/^FATURA\b/.test(normalizar(rotulo)) ? 'Fatura' : /^BOLETO\b/.test(normalizar(rotulo)) ? 'Boleto' : 'NF'} nº ${ajudas.numeroComMilhar(numero) || '?'} ${fornecedor || ''}`)

  // v0.38.0 (usuário, 27/11/2026): "Consulta Consolidada TCU <razão social>" (tipo Consulta do SEI).
  const nomeDoTcu = nome => nomeNaArvore('Consolidada TCU ' + String(nome || '').replace(/\.\s*$/, ''))

  // Documentos a incluir, na ordem: por fornecedor Sicaf (com o PDF) e Consulta; por nota um Anexo.
  // Só o Sicaf quando "soSicaf" (outras unidades, etapa 6). Notas com Anexo já feito ficam de fora.
  // v0.17.6 (pedido de 13/11/2026, um botão só): o que incluir depende do pedido. CGOC (notas): Sicaf com o
  // PDF, Consulta com o PDF do Simples Nacional ("Consulta Simples Nacional <nome>", fornecedor.nomeConsulta)
  // e um Anexo em branco por nota. Fora da CGOC: só o Sicaf ou só a Consulta, conforme o botão.
  // v0.18.6 (pedido de 18/11/2026, spec sicaf-em-branco): a ordem padrão da CGOC é Sicaf → Consulta → Anexo
  // e o SEI 5.0.4 não reordena. Na CGOC ("ordem": os três pedidos), site pulado ou com erro vira documento
  // sem PDF, com o nome completo, só quando um documento depois dele entra no mesmo clique (R1, R3). Sem
  // Sicaf e sem Consulta (nem no processo) não entra nada da empresa, nem o Anexo (R2). Já existente (com ou
  // sem PDF) ocupa o lugar: não cria outro. Empresa com Sicaf/Consulta sem PDF de outra unidade: nada (R8).
  // Campos do fornecedor: temPdf/temSimples (PDF obtido agora), jaTemSicaf/jaTemConsulta (com PDF no
  // processo), sicafSemPdf/consultaSemPdf (sem PDF no processo), outraUnidade.
  // v0.38.0 (usuário, 27/11/2026): janela das notas com 4 caixas (SICAF, Simples, Consulta consolidada do
  // TCU, Instrumento de Cobrança); "ordem" liga a regra acima para o que foi marcado. A Consulta do TCU ainda
  // não é buscada: entra sempre em branco (semPdf), uma por empresa, depois da do Simples (fornecedor.jaTemTcu:
  // já no processo). A regra R2 vale só quando SICAF ou Simples foi marcado.
  function documentosParaIncluir (fornecedores, { sicaf = true, simples = true, tcu = false, anexo = true, ordem = sicaf && simples && anexo } = {}) {
    const itens = []
    for (const fornecedor of fornecedores || []) {
      const nomeSicaf = nomeDoSicaf(fornecedor.nomeNoSicaf || fornecedor.nomeNoSimples || fornecedor.nome)
      if (fornecedor.outraUnidade) continue
      // v0.40.0 (D42): Anexo da nota já no processo, com nome e sem PDF, ocupa o lugar (não cria outro); só recebe
      // o PDF do Instrumento de Cobrança (nota.ic), mantendo o nome que tem.
      const anexosDe = () => (fornecedor.notas || []).filter(nota => !nota.anexoFeito && (!nota.anexoSemPdf || (nota.ic && nota.anexoSemPdf.linkAlterar))).map(nota => nota.anexoSemPdf
        ? { tipo: 'Anexo', nomeArvore: nota.anexoSemPdf.semNumero && nota.numero ? nomeDoAnexo(nota.numero, nota.fornecedor, nota.rotulo) : '', cnpj: fornecedor.cnpj, nota: nota.numero, notaId: nota.id, anexoDoProcesso: nota.anexoSemPdf }
        : { tipo: 'Anexo', nomeArvore: nomeDoAnexo(nota.numero, nota.fornecedor, nota.rotulo), cnpj: fornecedor.cnpj, nota: nota.numero, notaId: nota.id })
      // v0.40.0 (etapa 2b do Instrumento de Cobrança, D43): com o PDF do TCU (temTcu), entra com ele.
      const tcuDe = () => ({ tipo: 'Consulta', tcu: true, especies: ['Consolidada TCU', 'Consolidada', 'TCU - CNPJ', 'TCU'], empresas: nomesDoFornecedor(fornecedor), nomeArvore: nomeDoTcu(fornecedor.nomeNoTcu || fornecedor.nomeNoSicaf || fornecedor.nomeNoSimples || fornecedor.nome), cnpj: fornecedor.cnpj, semPdf: !fornecedor.temTcu })
      if (!ordem) {
        if (sicaf && fornecedor.temPdf) itens.push({ tipo: 'Sicaf', nomeArvore: nomeSicaf, cnpj: fornecedor.cnpj })
        if (simples && fornecedor.temSimples) itens.push({ tipo: 'Consulta', nomeArvore: fornecedor.nomeConsulta || '', cnpj: fornecedor.cnpj })
        if (tcu && !fornecedor.jaTemTcu) itens.push(tcuDe())
        if (anexo) itens.push(...anexosDe())
        continue
      }
      const temSicaf = fornecedor.temPdf || fornecedor.jaTemSicaf || fornecedor.sicafSemPdf
      const temConsulta = fornecedor.temSimples || fornecedor.jaTemConsulta || fornecedor.consultaSemPdf
      const base = (!sicaf && !simples) || fornecedor.jaTemSicaf || fornecedor.temPdf || fornecedor.jaTemConsulta || fornecedor.temSimples
      const anexos = anexo && base ? anexosDe() : []
      const tcuItem = tcu && base && !fornecedor.jaTemTcu ? tcuDe() : null
      const depois = Boolean(tcuItem || anexos.length)
      let consulta = null
      if (simples && fornecedor.temSimples) consulta = { tipo: 'Consulta', nomeArvore: fornecedor.nomeConsulta || '', cnpj: fornecedor.cnpj }
      else if (simples && !temConsulta && depois) consulta = { tipo: 'Consulta', nomeArvore: fornecedor.nomeConsulta || '', cnpj: fornecedor.cnpj, semPdf: true }
      let sicafItem = null
      if (sicaf && fornecedor.temPdf) sicafItem = { tipo: 'Sicaf', nomeArvore: nomeSicaf, cnpj: fornecedor.cnpj }
      else if (sicaf && !temSicaf && (consulta || depois)) sicafItem = { tipo: 'Sicaf', nomeArvore: nomeSicaf, cnpj: fornecedor.cnpj, semPdf: true }
      itens.push(...[sicafItem, consulta, tcuItem].filter(Boolean), ...anexos)
    }
    return itens
  }

  function semPdfNomeados (documentos) {
    const lista = documentos || []
    let ultimaFolha = -1
    lista.forEach((doc, posicao) => { if (tipoNaArvore(doc.rotulo) === 'folha') ultimaFolha = posicao })
    const achados = []
    lista.forEach((doc, posicao) => {
      const tipo = tipoNaArvore(doc.rotulo)
      if ((tipo !== 'sicaf' && tipo !== 'consulta') || doc.temArquivo || doc.feitoNoSei || SEM_NOME.test(String(doc.rotulo || '').trim())) return
      const outro = tipo === 'sicaf' ? lista[posicao + 1] : lista[posicao - 1]
      const vizinho = outro && outro.temArquivo && tipoNaArvore(outro.rotulo) === (tipo === 'sicaf' ? 'consulta' : 'sicaf') ? outro : null
      const nome = nomeDoDocumento(doc.rotulo)
      achados.push({ tipo, doc, vizinho, nome, antesDaFolha: posicao < ultimaFolha, outraUnidade: !doc.linkAlterar })
    })
    return achados
  }
  // Nome da empresa no rótulo da árvore: "Sicaf RG SEGURANCA LTDA (3400098)" → "RG SEGURANCA LTDA".
  const nomeDoDocumento = rotulo => String(rotulo || '').replace(/\s*\(?\d{6,}\)?\s*$/, '').replace(/^(Sicaf|Consulta)\s+(Simples Nacional\s+|Consolidada TCU\s+)?/i, '').trim()
  // v0.37.0 (decidido em 26/11/2026): Sicaf ou Consulta com PDF que não abriu conta pelo nome na árvore.
  // Vale a nota do trecho cujo rótulo, ateste ou texto do PDF tem esse nome (o rótulo da nota muitas vezes
  // não traz a empresa: "Nota fiscal nº 2026-1238 Outubro/2026"). Devolve os CNPJs dessas notas (ateste e
  // emitente); sem nome ou sem nota: []. notas: situacaoDoProcesso().notas (com atestes).
  function cnpjsPeloNome (doc, notas, { cnpjsDasNotas = {}, textosDasNotas = {} } = {}) {
    const nome = nomeDoDocumento(doc && doc.rotulo)
    if (!palavras(nome).length || SEM_NOME.test(String(doc.rotulo || '').trim())) return []
    const parecidas = (notas || []).filter(nota => (nota.fornecedor && nomesParecidos(nota.fornecedor, nome)) ||
      (nota.ateste && nota.ateste.empresa && nomesParecidos(nota.ateste.empresa, nome)) ||
      (textosDasNotas[nota.id] && nomeNoTexto(nome, textosDasNotas[nota.id])))
    return [...new Set(parecidas.flatMap(nota => [nota.cnpj, (cnpjsDasNotas[nota.id] || [])[0]]).filter(Boolean))]
  }
  // O Sicaf ou a Consulta sem PDF de um fornecedor: pelo CNPJ do vizinho (raiz, a Consulta vale para a
  // empresa toda) ou, sem ele, pelo nome. cnpjsDosVizinhos: { idDoVizinho: [CNPJs do PDF] }.
  // v0.55.3: nomes da empresa já lidos (sites, ateste, notas), para comparar com a árvore.
  const nomesDoFornecedor = fornecedor => [fornecedor.nomeNoTcu, fornecedor.nomeNoSicaf, fornecedor.nomeNoSimples, fornecedor.nome, ...(fornecedor.notas || []).map(nota => nota.fornecedor)].filter(Boolean)
  // v0.55.3 (pedido de 15/12/2026): documento externo vazio do processo, depois da última Folha, que serve para o item.
  // Vale para qualquer documento que a extensão inclui. O item diz: tipo (o do SEI, "Consulta"), especies (como o nome
  // começa na árvore: ['CGU - CNPJ']; a primeira que servir) e empresas (nomes possíveis). Vazio sem o nome da empresa
  // também serve; com o de outra empresa, não. usados: ids já escolhidos. Devolve { id, sei, linkAlterar } ou null.
  function vazioDoItem (documentos, { tipo, especies, empresas }, usados = []) {
    const limpo = texto => normalizar(texto).replace(/[^A-Z0-9]+/g, ' ').trim()
    const vazios = trechoPendente(documentos).filter(doc => !doc.temArquivo && !doc.feitoNoSei && doc.linkAlterar && !usados.includes(doc.id))
    for (const especie of especies || []) {
      const comeco = limpo(`${tipo} ${especie}`) + ' '
      const doc = vazios.find(({ rotulo }) => {
        const nome = limpo(String(rotulo || '').replace(/\s*\(?\d{6,}\)?\s*$/, '')) + ' '
        if (!nome.startsWith(comeco)) return false
        const daEmpresa = nome.slice(comeco.length).trim()
        return !daEmpresa || (empresas || []).some(empresa => nomesParecidos(empresa, daEmpresa))
      })
      if (doc) return { id: doc.id, sei: numeroSei(doc.rotulo), linkAlterar: doc.linkAlterar }
    }
    return null
  }
  function doFornecedor (nomeados, tipo, fornecedor, cnpjsDosVizinhos = {}) {
    const raiz = raizDoCnpj(fornecedor.cnpj)
    const nomes = nomesDoFornecedor(fornecedor)
    const doTipo = (nomeados || []).filter(achado => achado.tipo === tipo)
    return doTipo.find(achado => achado.vizinho && (cnpjsDosVizinhos[achado.vizinho.id] || []).some(cnpj => raizDoCnpj(cnpj) === raiz)) ||
      doTipo.find(achado => !(achado.vizinho && (cnpjsDosVizinhos[achado.vizinho.id] || []).length) && nomes.some(nome => nomesParecidos(nome, achado.nome))) || null
  }

  // v0.16.0 (decidido em 13/11/2026): Sicaf, Consulta e Anexo em branco depois da última Folha (criados pelo
  // botão "Incluir Sicaf, Consulta e Anexo") são aproveitados, na ordem da árvore, em vez de criar outros.
  // Só os que ainda não têm nome ("Sicaf (3385629)"): um em branco já nomeado é de outra nota.
  // v0.18.6: item com "semPdfDoProcesso" (Sicaf/Consulta sem PDF e com nome, do mesmo fornecedor) recebe o
  // PDF e o nome oficial nesse mesmo documento (R5).
  function aproveitarEmBranco (itens, documentos) {
    const livres = trechoPendente(documentos).filter(doc => !doc.temArquivo && !doc.feitoNoSei && doc.linkAlterar && SEM_NOME.test(String(doc.rotulo || '').trim()))
    const usados = []
    return itens.map(item => {
      // v0.53.0 (spec documentos-vazios-ic, R2): a pessoa mandou este PDF para um documento novo; o vazio fica como está.
      if (item.novo) return item
      if (item.anexoDoProcesso) return { ...item, emBranco: { id: item.anexoDoProcesso.id, sei: numeroSei(item.anexoDoProcesso.rotulo), linkAlterar: item.anexoDoProcesso.linkAlterar } }
      const nomeado = item.semPdfDoProcesso
      if (nomeado && !item.semPdf) return { ...item, emBranco: { id: nomeado.doc.id, sei: numeroSei(nomeado.doc.rotulo), linkAlterar: nomeado.doc.linkAlterar } }
      const vazio = vazioDoItem(documentos, item, usados)
      if (vazio) { usados.push(vazio.id); return { ...item, emBranco: vazio } }
      const posicao = livres.findIndex(doc => tipoNaArvore(doc.rotulo) === item.tipo.toLowerCase())
      if (posicao < 0) return item
      const [doc] = livres.splice(posicao, 1)
      return { ...item, emBranco: { id: doc.id, sei: numeroSei(doc.rotulo), linkAlterar: doc.linkAlterar } }
    })
  }

  // v0.53.0 (spec documentos-vazios-ic, R2): "Criar documento novo" por documento. novos: { sicaf, simples, ic: { [id da nota]: true } }.
  // Marca os itens (Sicaf, Consulta do Simples, Anexo da nota) que vão para um documento novo, sem usar o vazio.
  function marcarNovos (itens, novos = {}) {
    const ic = novos.ic || {}
    return (itens || []).map(item => {
      const novo = item.tipo === 'Sicaf' ? Boolean(novos.sicaf) : item.tipo === 'Consulta' ? Boolean(item.tcu ? novos.tcu : novos.simples) : item.tipo === 'Anexo' ? Boolean(ic[item.notaId]) : false
      return novo ? { ...item, novo: true, semPdfDoProcesso: null } : item
    })
  }
  // Notas escolhidas para "novo": sem o Anexo vazio da nota (o Anexo novo leva o nome da nota).
  const notasSemVazio = (notas, novos = {}) => (notas || []).map(nota => (novos.ic || {})[nota.id] ? { ...nota, anexoSemPdf: null } : nota)

  // v0.53.0 (spec documentos-vazios-ic, R3): texto da nota na janela do CNPJ, com o nome do documento.
  // "Nota 965 → vai para o Anexo vazio 3412492" ou "Nota 798 → novo documento "Anexo Instrumento de Cobrança NF nº 798 EMPRESA"".
  // destino: destinos.ic[nota.id] ({ vazio } | { novo } | { jaTem }); novo: a pessoa marcou "Criar documento novo".
  function anexoVazioDaNota (nota, destino) {
    if (destino && destino.vazio) return destino.vazio
    return nota.anexoSemPdf ? numeroSei(nota.anexoSemPdf.rotulo) || '' : ''
  }
  function textoDaNotaNoCnpj (nota, destino, novo, temDestinos = true) {
    const inicio = `Nota ${nota.numeroIc || nota.numero || '?'}`
    if (nota.enviadaNaFolha) return `${inicio} – já enviada na ${nota.enviadaNaFolha}`
    if (nota.anexoFeito) return inicio + ' – o Instrumento de Cobrança já está no processo'
    const vazio = anexoVazioDaNota(nota, destino)
    if (vazio && !novo) return `${inicio} → vai para o Anexo vazio ${vazio}`
    if (!temDestinos && !nota.anexoSemPdf) return inicio
    if (vazio || (destino && destino.novo)) return `${inicio} → novo documento "${nomeDoItem({ tipo: 'Anexo', nomeArvore: nomeDoAnexo(nota.numero, nota.fornecedor, nota.rotulo) })}"`
    return inicio
  }

  // Nome de cada documento na janela de inclusão (sicaf e instrumento-cobranca usam o mesmo; v0.43.2: veio de lá).
  // Anexo que já está no processo: o nome dele na árvore; com nome novo (Anexo vazio sem número), o nome novo.
  const nomeDoItem = item => item.anexoDoProcesso && !item.nomeArvore ? String(item.anexoDoProcesso.rotulo || 'Anexo').replace(/\s*\(\d+\)\s*$/, '') : item.tipo + (item.nomeArvore ? ' ' + item.nomeArvore : '')

  // v0.43.2 (usuário, 04/12/2026): na janela do CNPJ, antes da busca, para onde vai o PDF de cada documento marcado:
  // documento vazio que já está no processo ou documento externo novo. Mesmas regras da inclusão (documentosParaIncluir,
  // doFornecedor e aproveitarEmBranco), supondo que cada site devolve o PDF; sem abrir PDFs, o Sicaf e a Consulta vazios
  // da empresa são achados pelo nome. selecao: { cnpj, nome, notas }. Devolve { sicaf, simples, tcu, ic } com
  // { vazio: 'número SEI' } ou { novo: true }; ic: { [id da nota]: { vazio } | { novo } | { jaTem } }.
  function destinosNoProcesso (documentos, selecao, marcados = ['sicaf', 'simples', 'tcu', 'ic'], novos = {}) {
    const lista = documentos || []
    const notas = notasSemVazio(selecao.notas, novos).map(nota => ({ ...nota, ic: true }))
    const fornecedor = { cnpj: selecao.cnpj, nome: selecao.nome || '', notas: notas.filter(nota => !nota.anexoFeito), temPdf: true, temSimples: true, temTcu: true }
    const nomeados = semPdfNomeados(lista)
    fornecedor.sicafSemPdf = novos.sicaf ? null : doFornecedor(nomeados, 'sicaf', fornecedor)
    fornecedor.consultaSemPdf = novos.simples ? null : doFornecedor(nomeados, 'consulta', fornecedor)
    const oQue = { sicaf: marcados.includes('sicaf'), simples: marcados.includes('simples'), tcu: marcados.includes('tcu'), anexo: marcados.includes('ic'), ordem: true }
    const itens = marcarNovos(documentosParaIncluir([fornecedor], oQue).map(item => ({
      ...item,
      semPdfDoProcesso: item.tipo === 'Sicaf' ? fornecedor.sicafSemPdf : item.tipo === 'Consulta' && !item.tcu ? fornecedor.consultaSemPdf : null
    })), novos)
    const destino = item => item && item.emBranco ? { vazio: item.emBranco.sei || '' } : { novo: true }
    const comDestino = aproveitarEmBranco(itens, lista)
    const ic = {}
    for (const nota of notas) ic[nota.id] = nota.anexoFeito ? { jaTem: true } : destino(comDestino.find(item => item.tipo === 'Anexo' && item.notaId === nota.id))
    return {
      sicaf: destino(comDestino.find(item => item.tipo === 'Sicaf')),
      simples: destino(comDestino.find(item => item.tipo === 'Consulta' && !item.tcu)),
      tcu: destino(comDestino.find(item => item.tipo === 'Consulta' && item.tcu)),
      ic
    }
  }

  // Envio do arquivo ao SEI ("Anexar Arquivo..."): o SEI responde "nome_upload#nome#tipo#tamanho#data_hora#"
  // (InfraUpload.js do SEI 5.0.4) ou "ERRO#mensagem".
  function lerRespostaDoUpload (texto) {
    const limpo = textoEmLinhas(texto).replace(/\n/g, ' ').trim()
    const partes = limpo.split('#')
    if (partes[0] === 'ERRO') return { erro: partes[1] || 'O SEI não aceitou o arquivo.' }
    if (partes.length < 5) return { erro: 'O SEI não aceitou o arquivo.' }
    return { nomeUpload: partes[0], nome: partes[1], tipo: partes[2], tamanho: partes[3], dataHora: partes[4] }
  }
  // v0.17.3: endereço do "Anexar Arquivo..." do SEI. O formulário frmAnexos só ganha o endereço quando o
  // script do SEI roda (new infraUpload('frmAnexos','…')); lido sem abrir a tela, ele vem vazio (erro 404).
  function enderecoDoUpload (html) {
    const achado = /new\s+infraUpload\(\s*['"]frmAnexos['"]\s*,\s*['"]([^'"]+)['"]/.exec(html || '')
    if (achado) return achado[1].replace(/&amp;/g, '&')
    const formulario = /<form[^>]*id=["']frmAnexos["'][^>]*>/i.exec(html || '')
    const acao = formulario && /\saction=["']([^"']+)["']/i.exec(formulario[0])
    return acao ? acao[1].replace(/&amp;/g, '&') : null
  }
  // Usuário e unidade que a página do documento externo põe na tabela de anexos (funcaoConclusao do SEI).
  function lerUsuarioDoUpload (html) {
    const achado = /infraFormatarTamanhoBytes\(arr\['tamanho'\]\)\s*,\s*'([^']*)'\s*,\s*'([^']*)'/.exec(html || '')
    return achado ? { idUsuario: achado[1], sigla: achado[2] } : { idUsuario: '', sigla: '' }
  }
  // Tamanho como o SEI mostra na tabela (só aparece na tela; o SEI usa o nome_upload).
  function formatarTamanho (bytes) {
    const n = Number(bytes) || 0
    if (n < 1024) return n + ' bytes'
    if (n < 1048576) return Math.round(n / 1024) + ' Kb'
    return (n / 1048576).toFixed(2).replace('.', ',') + ' Mb'
  }
  // Linha do campo escondido hdnAnexos (infraTabelaDinamica: colunas separadas por "±").
  function linhaDoAnexo (upload, { idUsuario, sigla }) {
    return [upload.nomeUpload, upload.nome, upload.dataHora, upload.tamanho, formatarTamanho(upload.tamanho), idUsuario, sigla].map(escapar).join('±')
  }

  // v0.18.5 (pedido de 18/11/2026): o SICAF ou o Simples Nacional podem estar fora do ar. Sem nenhum passo
  // da busca por este tempo, a janela do SEI avisa e oferece pular o site ou cancelar (nunca cancela sozinha).
  const SEM_RESPOSTA_MS = 45000
  // Situação da busca para a janela do SEI: site da vez, CNPJ da vez e se está sem resposta.
  function andamentoDaBusca (tarefa, agora = Date.now()) {
    if (!tarefa) return { ativa: false }
    const noSicaf = tarefa.fase === 'sicaf'
    const lista = (noSicaf ? tarefa.faltam : tarefa.simplesFaltam) || []
    const posicao = (noSicaf ? tarefa.posicao : tarefa.simplesPosicao) || 0
    return {
      ativa: true,
      fase: noSicaf ? 'sicaf' : 'simples',
      cnpj: lista[posicao] || null,
      posicao: Math.min(posicao, lista.length),
      total: lista.length,
      semResposta: agora - (tarefa.ultimoPasso || agora) >= SEM_RESPOSTA_MS
    }
  }
  // Pula o resto do site da vez: cada CNPJ que faltava fica com o motivo (o documento não é incluído e a nota
  // continua pendente). Devolve 'simples' (ainda há Simples Nacional a consultar) ou 'fim'.
  function pularFase (tarefa, motivo) {
    if (tarefa.fase === 'sicaf') {
      for (const cnpj of tarefa.faltam.slice(tarefa.posicao)) tarefa.erros[cnpj] = motivo
      tarefa.posicao = tarefa.faltam.length
      tarefa.pesquisado = false
      return (tarefa.simplesFaltam || []).length ? 'simples' : 'fim'
    }
    for (const cnpj of (tarefa.simplesFaltam || []).slice(tarefa.simplesPosicao)) tarefa.simplesErros[cnpj] = motivo
    tarefa.simplesPosicao = (tarefa.simplesFaltam || []).length
    tarefa.simplesPesquisado = false
    tarefa.simplesMatriz = false
    return 'fim'
  }
  // v0.36.2 (pedido do usuário, 25/11/2026): antes de abrir as abas, a extensão confere se os sites respondem.
  // Qualquer resposta vale (até pedir login ou recusar a visita); erro do próprio site (500 a 599), não.
  const LIMITE_DA_RESPOSTA_MS = 10000
  function siteRespondeu (resposta) {
    return Boolean(resposta) && (resposta.type === 'opaqueredirect' || resposta.status < 500)
  }
  // Site que não respondeu e a pessoa escolheu pular antes da busca: nem abre, e cada CNPJ fica com o motivo.
  function pularAntes (tarefa, sites) {
    const motivo = nome => `Não consultado: o ${nome} não estava respondendo e você pulou.`
    if (sites.includes('sicaf')) {
      for (const cnpj of tarefa.faltam) tarefa.erros[cnpj] = motivo('SICAF')
      tarefa.faltam = []
      tarefa.fase = 'simples'
    }
    if (sites.includes('simples')) {
      for (const cnpj of tarefa.simplesFaltam) tarefa.simplesErros[cnpj] = motivo('Simples Nacional')
      tarefa.simplesFaltam = []
    }
    return tarefa
  }
  // Houve CNPJ sem PDF (site fora do ar, pulado, não encontrado): a aba aberta pela extensão é fechada.
  function buscaComErro (tarefa) {
    return Object.keys(tarefa.erros || {}).length + Object.keys(tarefa.simplesErros || {}).length > 0
  }

  // "1 nota sem SICAF" / "2 notas sem SICAF"
  // v0.37.0 (usuário, 26/11/2026, 2º pedido): botão da janela das notas: SICAF e Simples são por empresa (CNPJ),
  // o Instrumento de Cobrança é por nota. "Buscar SICAF e Simples de 1 empresa (2 notas)".
  // v0.38.0 (27/11/2026): com as caixas da janela, o texto diz o que foi marcado ("oQue"); sem SICAF nem
  // Simples marcados, não há busca: "Incluir TCU e Instrumento de Cobrança de 1 empresa (2 notas)".
  // v0.40.0 (etapa 2 do Instrumento de Cobrança): icNoSite = o Instrumento de Cobrança também é buscado no site.
  function textoDaBusca (marcadas, oQue = { sicaf: true, simples: true }) {
    const lista = marcadas || []
    const empresas = new Set(lista.map(nota => soDigitos(nota.cnpjEscolhido || nota.cnpj || '') || normalizar(nota.fornecedor) || nota.id)).size
    const deEmpresas = empresas === 1 ? 'de 1 empresa' : `de ${empresas} empresas`
    const notas = lista.length === 1 ? '1 nota' : `${lista.length} notas`
    // v0.40.0 (D43): o TCU agora é buscado no site.
    const sites = [oQue.sicaf && 'SICAF', oQue.simples && 'Simples', oQue.tcu && 'TCU', oQue.icNoSite && oQue.anexo && 'Instrumento de Cobrança'].filter(Boolean)
    const outros = [!oQue.icNoSite && oQue.anexo && 'Instrumento de Cobrança'].filter(Boolean)
    if (!sites.length && !outros.length) return 'Marque o que incluir'
    return `${sites.length ? 'Buscar ' + ajudas.listaEmTexto(sites) : 'Incluir ' + ajudas.listaEmTexto(outros)} ${deEmpresas} (${notas})`
  }
  // v0.37.0 (usuário, 26/11/2026): a busca é uma por empresa; com a lista de notas, o texto conta as empresas
  // (CNPJ do ateste ou da nota; sem CNPJ, o nome) e diz quantas notas, quando são mais que as empresas.
  // v0.40.0 (D42): com a função do Instrumento de Cobrança ligada, conta também a nota sem ele ("anexoFeito"
  // falso): "2 notas sem Instrumento de Cobrança" ou "1 empresa sem SICAF, Simples ou Instrumento de Cobrança".
  function textoDoAviso (notas, { comIc = false } = {}) {
    // v0.17.6: o botão busca SICAF e Simples Nacional juntos.
    if (typeof notas === 'number') return notas === 1 ? '1 nota sem SICAF ou Simples' : `${notas} notas sem SICAF ou Simples`
    const lista = notas || []
    const faltaSite = nota => !(nota.temSicaf && nota.temConsulta)
    const faltaIc = nota => comIc && nota.anexoFeito === false
    if (lista.length && comIc && !lista.some(faltaSite)) return lista.length === 1 ? '1 nota sem Instrumento de Cobrança' : `${lista.length} notas sem Instrumento de Cobrança`
    const sem = lista.some(faltaIc) ? 'sem SICAF, Simples ou Instrumento de Cobrança' : 'sem SICAF ou Simples'
    const empresas = new Set(lista.map(nota => nota.cnpj || nota.cnpjNota || normalizar(nota.fornecedor) || nota.id)).size
    const textoEmpresas = empresas === 1 ? '1 empresa ' + sem : `${empresas} empresas ${sem}`
    return lista.length > empresas ? `${textoEmpresas} (${lista.length} notas)` : textoEmpresas
  }

  const api = { LIMITE_DA_RESPOSTA_MS, siteRespondeu, pularAntes, textoDoAviso, textoDaBusca, confirmacoesNecessarias, caixasDoProcesso, guardarCaixas, caixasParaGuardar, agruparPorFornecedor, URL_CONSULTA_SICAF, URL_NIVEL1_SICAF, URL_INICIO_SICAF, URL_LOGIN_COMPRAS, URL_AREA_DE_TRABALHO, ORIGENS_COMPRAS, ORIGENS_GOVBR, paginaDoCompras, nomeDoPdfSicaf, lerLinhaDoResultado, lerPdfDoSicaf, paraBase64, deBase64, nomeDoSicaf, nomeDoAnexo, documentosParaIncluir, semPdfNomeados, nomeDoDocumento, cnpjsPeloNome, doFornecedor, aproveitarEmBranco, marcarNovos, vazioDoItem, nomesDoFornecedor, notasSemVazio, anexoVazioDaNota, textoDaNotaNoCnpj, destinosNoProcesso, nomeDoItem, lerRespostaDoUpload, enderecoDoUpload, lerUsuarioDoUpload, linhaDoAnexo, SEM_RESPOSTA_MS, andamentoDaBusca, pularFase, buscaComErro, nomeNaArvore }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { regrasSicafInclusao: api })
})(globalThis)
