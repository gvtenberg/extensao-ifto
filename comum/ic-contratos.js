// v0.50.1 (spec dividir-instrumento-cobranca, etapas 2 e 3): regras do processo e do contrato no Contratos.gov.br: processo ↔ contrato,
// CNPJ e empenho pendentes, procura na lista de contratos, Instrumento de Cobrança que já existe no site e seu PDF, conferências
// antes do cadastro. Só mudou de lugar. Também guarda as ajudas de texto e valor que as outras partes usam.
(function (raiz) {
  const ajudas = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { semAcento, soDigitos, doisDigitos, semZeros, empenhoCurto: normalizarEmpenho, centavos, palavrasDoNome } = ajudas
  const { formatarProcesso } = typeof module !== 'undefined' && module.exports ? require('./conferir-documento.js') : raiz.ExtensaoIFTO.conferirDocumento

  // "PRESTAÇÃO DE SERVIÇOS" e "Prestação de serviços" são o mesmo tipo; aceita o começo ("Pequenos credores").
  const simples = texto => semAcento(texto).toUpperCase().replace(/\s+/g, ' ').trim()
  // Acesso opcional, pedido só a quem liga a função nas configurações.
  // v0.40.0 (etapa 2): também contratos.comprasnet.gov.br, onde fica a entrada (login) do site.
  const ORIGENS_CONTRATOS = Object.freeze(['*://contratos.sistema.gov.br/*', '*://contratos.comprasnet.gov.br/*'])
  const SITE = 'https://contratos.sistema.gov.br/'
  // Textos do campo "Tipo Lista" do site (D35), na ordem do site.
  const TIPOS_LISTA = Object.freeze(['FORNECIMENTO DE BENS', 'LOCAÇÕES', 'PEQUENOS CREDORES', 'PRESTAÇÃO DE SERVIÇOS', 'REALIZAÇÃO DE OBRAS', 'VINCULAÇÕES ESPECÍFICAS'])
  const TIPO_LISTA_MATERIAL = TIPOS_LISTA[0] // D36: nota de material
  // Número do processo do SEI vindo do clique vale por 2 horas (depois, a pessoa digita no quadro).
  const VALIDADE_PENDENTE_MS = 2 * 60 * 60 * 1000
  // v0.41.2 (usuário, 03/12/2026): a procura do CNPJ na lista de contratos só vale por 10 minutos depois do clique no
  // SEI (antes valia 2 horas e continuava procurando sozinha quando a pessoa abria o site por conta própria).
  const VALIDADE_BUSCA_CNPJ_MS = 10 * 60 * 1000
  // Recados guardados pelo SEI para as telas do Contratos.gov.br; "parar o fluxo" apaga todos (também o fundo apaga as tarefas).
  const CHAVES_PENDENTES_IC = ['icProcessoPendente', 'icAbrindo', 'icPreencher', 'icTarefa', 'icListaTarefa', 'icEsperaSalvar', 'icSubmetido']

  // v0.43.2 (refactor): renova o recado "icProcessoPendente" (mais tempo de validade e as mudanças pedidas), só se ele
  // ainda existir; usado pela lista de contratos e pelas minutas de empenho (antes, uma cópia em cada página).
  async function renovarPendente (navegador, mudanca = {}) {
    const { icProcessoPendente: atual } = await navegador.storage.local.get('icProcessoPendente')
    if (atual) await navegador.storage.local.set({ icProcessoPendente: { ...atual, ...mudanca, quando: Date.now() } })
  }
  const processoValido = texto => soDigitos(texto).length === 17
  const mesmoProcesso = (a, b) => processoValido(a) && soDigitos(a) === soDigitos(b)

  // v0.40.0 (D45): lista de contratos do site (onde a extensão procura o CNPJ quando o processo ainda não tem contrato).
  const ENDERECO_LISTA_CONTRATOS = 'https://contratos.comprasnet.gov.br/gescon/contrato'
  // v0.40.0 (D45, T351): pelo endereço de entrada automática do site, que faz o login sozinho; o endereço direto
  // (contratos.sistema.gov.br/meus-contratos/<id>/instrumento-cobranca/create) cai na tela de login.
  const enderecoCadastro = id => `https://contratos.comprasnet.gov.br/autenticarautomatica-v2?destino=meus-contratos/${id}/instrumento-cobranca/create`
  // ID do contrato na tela "Cadastrar instrumento de cobrança" (`/meus-contratos/<id>/instrumento-cobranca/create`).
  function idDaTelaDeCadastro (endereco) {
    const achado = /\/meus-contratos\/(\d+)\/instrumento-cobranca\/create(?:[/?#]|$)/.exec(String(endereco || ''))
    return achado ? achado[1] : null
  }

  // Cabeçalho da tela de cadastro: "Unidade" = "158131 - IF DO TOCANTINS", "Contrato" = "00011/2022",
  // "Fornecedor" = "13.019.295/0002-70 - RG SEGURANCA E VIGILANCIA LTDA".
  // Cabeçalho do contrato nas telas do Contratos.gov.br (o mesmo em todas as abas): o primeiro de cada campo.
  function cabecalhoDaPagina (pagina) {
    const campo = nome => ((pagina.querySelector(`[bp-field-name="${nome}"] span`) || {}).textContent || '').trim()
    return lerCabecalho({ unidade: campo('unidade2'), contrato: campo('contrato2'), fornecedor: campo('fornecedor2') })
  }
  function lerCabecalho ({ unidade, contrato, fornecedor }) {
    const forn = /^\s*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\s*-\s*(.*)$/.exec(fornecedor || '')
    return {
      uasg: (/^\s*(\d{6})/.exec(unidade || '') || [])[1] || '',
      contrato: String(contrato || '').trim(),
      cnpj: forn ? forn[1] : '',
      fornecedor: (forn ? forn[2] : String(fornecedor || '')).trim()
    }
  }

  // "PRESTAÇÃO DE SERVIÇOS" e "Prestação de serviços" são o mesmo tipo; aceita o começo ("Pequenos credores").
  function tipoListaConhecido (texto) {
    const procurado = simples(texto)
    if (!procurado) return ''
    return TIPOS_LISTA.find(tipo => simples(tipo) === procurado || procurado.startsWith(simples(tipo))) || ''
  }

  function contratosDoProcesso (lista, processo) {
    return (lista || []).filter(item => mesmoProcesso(item.processo, processo))
  }

  // Salva (ou troca) o contrato daquele processo; devolve a lista nova, sem mexer na antiga.
  function guardarContrato (lista, novo) {
    const limpo = { ...novo, processo: formatarProcesso(novo.processo), id: String(novo.id) }
    const outros = (lista || []).filter(item => !(mesmoProcesso(item.processo, limpo.processo) && String(item.id) === limpo.id))
    return [...outros, limpo]
  }

  // Precisa perguntar na tela de cadastro? Sim quando o processo que veio do SEI ainda não tem este contrato, ou
  // quando o contrato não está salvo em processo nenhum. Devolve o processo sugerido ('' = a pessoa digita).
  function perguntaNaTela (lista, id, pendente, agora = Date.now()) {
    const processoDoSei = pendenteValido(pendente, agora) ? pendente.processo : ''
    // v0.45.0 (F15): contrato do tipo Empenho achado pelo empenho do ateste de material não é salvo no processo.
    if (empenhoPendente(pendente, agora)) return null
    const doId = (lista || []).filter(item => String(item.id) === String(id))
    // v0.49.0 (D36): nota de material sugere o Tipo Lista "Fornecimento de bens" (a pessoa pode trocar).
    const sugestao = pendente && pendente.material ? { tipoLista: TIPO_LISTA_MATERIAL } : {}
    if (processoDoSei) return doId.some(item => mesmoProcesso(item.processo, processoDoSei)) ? null : { processo: processoDoSei, ...sugestao }
    return doId.length ? null : { processo: '', ...sugestao }
  }
  // CNPJ (só números) que o clique do SEI deixou para a lista de contratos procurar; '' = não procurar.
  function cnpjPendente (pendente, agora = Date.now()) {
    const cnpj = soDigitos(pendente && pendente.cnpj)
    return pendenteValido(pendente, agora) && agora - pendente.quando <= VALIDADE_BUSCA_CNPJ_MS && cnpj.length === 14 ? cnpj : ''
  }
  // ---------- v0.45.0 (spec instrumento-cobranca-preencher, etapas 4d1–4d3, F15, F22–F25) ----------
  // Nota de material ("Ateste Fatura Materiais"): paga por um empenho que vira "contrato do tipo Empenho" no site.
  const ehAtesteDeMaterial = rotulo => /\bATESTE\b.*\bMATERIA/.test(simples(rotulo))
  // Empenho (forma longa, 2026NE000105) que o clique do SEI deixou para a lista procurar; '' = procurar pelo CNPJ.
  function empenhoPendente (pendente, agora = Date.now()) {
    if (!pendente || !pendente.empenho || !cnpjPendente(pendente, agora)) return ''
    return empenhoLongo(pendente.empenho) || ''
  }
  // F25: o mesmo número de empenho existe em vários campi e fornecedores: vale só com o número E o CNPJ da nota.
  function contratosDoEmpenhoNaLista (linhas, empenho, cnpj) {
    return contratosDoCnpjNaLista(linhas, cnpj).filter(item => empenhoCombina(item.contrato, empenho))
  }
  // v0.43.0 (usuário, 03/12/2026): os 12 campi podem ter o mesmo número de empenho (até da mesma empresa); a coluna
  // "Unidade Gestora Origem do Contrato" ("158336 - IFTO/CAMPUS PALMAS") diz de qual é. Sem a coluna (ug vazia), semUg.
  function separarPelaUg (contratos, ug = UG_CAMPUS) {
    const grupos = { doCampus: [], outros: [], semUg: [] }
    for (const item of contratos || []) {
      const codigo = (/^\s*(\d{6})\b/.exec(String(item.ug || '')) || [])[1]
      grupos[!codigo ? 'semUg' : codigo === String(ug) ? 'doCampus' : 'outros'].push(item)
    }
    return grupos
  }
  // Janela "Minutas de Empenho Substitutivas de Contrato" (linhas: { numero, cnpj, nome, minuta }): a do empenho e da empresa.
  // v0.43.0 (usuário, 04/12/2026): a nota pode vir de outra filial da empresa (CNPJ com o mesmo começo de 8 dígitos);
  // CNPJ igual vale primeiro, depois a mesma empresa. v0.58.0: CNPJ diferente, mas o mesmo nome, também vale (a janela avisa).
  const mesmoNome = (a, b) => { const nome = palavrasDoNome(a).join(' '); return nome !== '' && nome === palavrasDoNome(b).join(' ') }
  function minutaNoModal (linhas, empenho, cnpj, empresa = '') {
    const alvo = soDigitos(cnpj)
    if (alvo.length !== 14) return null
    const doEmpenho = (linhas || []).filter(linha => empenhoCombina(linha.numero, empenho))
    return doEmpenho.find(linha => soDigitos(linha.cnpj) === alvo) || doEmpenho.find(linha => soDigitos(linha.cnpj).slice(0, 8) === alvo.slice(0, 8)) || doEmpenho.find(linha => mesmoNome(linha.nome, empresa)) || null
  }
  // Página "Minutas de empenho" (linhas: { emitente, empenho, id, acoes: [{ texto, ativo }] }): as do empenho
  // emitidas pela UG do campus ("158336 - IFTO/CAMPUS PALMAS"); outros campi têm o mesmo número.
  function minutasDoEmpenho (linhas, empenho, ug = UG_CAMPUS) {
    return (linhas || []).filter(linha => empenhoCombina(linha.empenho, empenho) && new RegExp('^\\s*' + ug + '\\b').test(String(linha.emitente || '')))
  }
  // Situação da minuta pela opção do menu "Ações" (tabela em docs/specs/instrumento-cobranca-empenho-site.md):
  // definir = ainda não é substitutivo; usada = está num contrato comum; substitutivo = falta criar o contrato;
  // contrato = já virou contrato do tipo Empenho; '' = não encontrei a opção.
  function estadoDaMinuta (acoes) {
    const achar = trecho => (acoes || []).find(acao => simples(acao.texto).includes(trecho))
    const definir = achar('DEFINIR SUBSTITUTIVO')
    const remover = achar('REMOVER SUBSTITUTIVO')
    if (remover) return remover.ativo ? 'substitutivo' : 'contrato'
    if (definir) return definir.ativo ? 'definir' : 'usada'
    return ''
  }

  // Linhas da lista de contratos do site (cada uma: { href, numero, fornecedor }) que são do CNPJ. A coluna do
  // fornecedor é "13.019.295/0002-70 - NOME"; o ID vem do link "Visualizar" (…/gescon/contrato/<id>).
  function contratosDoCnpjNaLista (linhas, cnpj) {
    const procurado = soDigitos(cnpj)
    return procurado ? contratosDaLista(linhas).filter(item => soDigitos(item.cnpj) === procurado) : []
  }
  // v0.43.0 (usuário, 04/12/2026): o empenho existe, mas no CNPJ de outra empresa (empresa incorporada que mudou de
  // CNPJ, ou empenho errado no ateste). A extensão não sabe qual dos dois: mostra em amarelo e a pessoa decide.
  function contratosDoEmpenhoOutroCnpj (linhas, empenho, cnpj) {
    const procurado = soDigitos(cnpj)
    return contratosDaLista(linhas).filter(item => empenhoCombina(item.contrato, empenho) && soDigitos(item.cnpj) !== procurado)
  }
  function contratosDaLista (linhas) {
    const achados = []
    for (const linha of linhas || []) {
      const forn = /^\s*(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\s*-\s*(.*)$/.exec(linha.fornecedor || '')
      const id = (/\/gescon\/contrato\/(\d+)(?:[/?#]|$)/.exec(String(linha.href || '')) || [])[1]
      if (!forn || !id) continue
      if (achados.some(item => item.id === id)) continue
      achados.push({ id, contrato: String(linha.numero || '').trim(), cnpj: forn[1], fornecedor: forn[2].trim(), ...(linha.ug ? { ug: String(linha.ug).trim() } : {}) })
    }
    return achados
  }
  function pendenteValido (pendente, agora = Date.now()) {
    return Boolean(pendente && processoValido(pendente.processo) && agora - (pendente.quando || 0) <= VALIDADE_PENDENTE_MS)
  }

  // Configurações: um contrato por linha, "processo = ID = Tipo Lista"; o resto (contrato, empresa, CNPJ, UASG)
  // vem da tela do site e é mantido quando a linha continua a mesma.
  function contratosEmTexto (lista) {
    return (lista || []).map(item => {
      const descricao = [item.contrato && 'Contrato ' + item.contrato, item.fornecedor, item.cnpj, item.uasg && 'UASG ' + item.uasg].filter(Boolean).join(' – ')
      return [item.processo, item.id, item.tipoLista || '', descricao].join(' = ').replace(/( = )+$/, '')
    }).join('\n')
  }
  function lerContratos (texto, anteriores = []) {
    let lista = []
    for (const linha of String(texto || '').split('\n')) {
      const [processo, id, tipo] = linha.split('=').map(parte => parte.trim())
      if (!processoValido(processo) || !/^\d+$/.test(id || '')) continue
      const antigo = (anteriores || []).find(item => mesmoProcesso(item.processo, processo) && String(item.id) === id) || {}
      lista = guardarContrato(lista, { ...antigo, processo, id, tipoLista: tipoListaConhecido(tipo) })
    }
    return lista
  }

  // ---------- Etapa 2 (v0.40.0): PDF do Instrumento de Cobrança que já existe no site (D26, D27, D42) ----------
  const enderecoLista = id => `${SITE}meus-contratos/${id}/instrumento-cobranca`
  // Lista de um contrato ("…/instrumento-cobranca", com ou sem filtros); a tela de cadastro e a de ver não contam.
  function idDaLista (endereco) {
    const achado = /\/meus-contratos\/(\d+)\/instrumento-cobranca\/?(?:[?#]|$)/.exec(String(endereco || ''))
    return achado ? achado[1] : null
  }

  // Números da coluna "Número - Série" da lista, escritos de vários jeitos ("704", "00001202", "576.1",
  // "202400000000896" = ano + 11 números). Devolve as formas possíveis, sem zeros à esquerda.
  function numerosDaLista (texto) {
    const limpo = String(texto || '').trim()
    const formas = new Set()
    const todo = semZeros(limpo)
    if (todo) formas.add(todo)
    const comAno = /^(20\d{2})(\d{11})$/.exec(soDigitos(limpo))
    if (comAno) formas.add(semZeros(comAno[2]))
    const antes = /^\s*(\d+)/.exec(limpo)
    if (antes) formas.add(semZeros(antes[1]))
    return [...formas].filter(Boolean)
  }

  // Uma linha da lista: textos das colunas (cabeçalhos da tabela decidem a ordem; sem eles, a ordem de hoje:
  // Contrato, UG, Fornecedor, Tipo Lista, Tipo de Instrumento, Número - Série, Dt. Limite, Valor, Situação).
  function lerLinhaDaLista (celulas, cabecalhos = [], ver = '') {
    const nomes = (cabecalhos || []).map(simples)
    const coluna = (procurado, padrao) => {
      const posicao = nomes.findIndex(nome => nome.startsWith(procurado))
      return String((celulas || [])[posicao >= 0 ? posicao : padrao] || '').replace(/\s+/g, ' ').trim()
    }
    return {
      contrato: coluna('CONTRATO', 0),
      fornecedor: coluna('FORNECEDOR', 2),
      tipo: coluna('TIPO DE INSTRUMENTO', 4),
      numero: coluna('NUMERO', 5),
      valor: coluna('VALOR', 7),
      situacao: coluna('SITUACAO', 8),
      ver: String(ver || '')
    }
  }
  // O Instrumento de Cobrança da nota: pelo número; empate, pelo valor da nota (quando se sabe).
  // Devolve { ic } (um só), { nenhum: true } ou { varios: [...] }.
  function acharIc (linhas, { numero, valor } = {}) {
    if (!numero) return { nenhum: true }
    // v0.55.5: o número da nota pode ter barra e traço (boleto "109/69057787-1"): compara só os algarismos, como a lista.
    const procurado = semZeros(numero)
    const doNumero = (linhas || []).filter(linha => numerosDaLista(linha.numero).includes(procurado))
    let achados = doNumero
    const alvo = centavos(valor)
    if (achados.length > 1 && alvo != null) {
      const doValor = achados.filter(linha => centavos(linha.valor) === alvo)
      if (doValor.length) achados = doValor
    }
    if (!achados.length) return { nenhum: true }
    return achados.length === 1 ? { ic: achados[0] } : { varios: achados }
  }

  // Página "Visualizar" (…/<ic>/show) → PDF com texto de verdade (D10), sem janela de impressão.
  // v0.41.1 (usuário, 02/12/2026: o PDF saía com texto diferente do que o site imprime): cópia fiel da impressão da
  // página. Cabeçalho do site (usuário, UASG, CNPJ, órgão), "Instrumentos de cobrança › Visualizar", a tabela de
  // duas colunas listrada, as tabelas de dentro (Empenhos, Histórico…) com as mesmas colunas, e links clicáveis
  // (Baixar Arquivo = PDF da nota; Ações = Editar e Visualizar o Instrumento no site). Cada par: { campo, valor,
  // tabela: { cabecalho, linhas }, links: [{ texto, endereco }] }; valor em lista = uma linha por item.
  const LISTRA = '0.95 0.95 0.95'
  function paragrafosDoIc (pares, { endereco = '', editar = '', lista = '', cabecalho = [] } = {}) {
    const paragrafos = []
    for (const linha of cabecalho || []) if (String(linha || '').trim()) paragrafos.push({ estilo: 'cabecalho', texto: String(linha).replace(/\s+/g, ' ').trim() })
    paragrafos.push({ estilo: 'titulo', texto: 'Instrumentos de cobrança' })
    paragrafos.push({ estilo: 'texto', partes: [{ texto: 'Instrumentos de cobrança', link: lista }, { texto: ' › Visualizar' }] })
    const ROTULO = 0.3
    const celula = (de, largura, partes) => ({ de, largura, partes })
    ;(pares || []).filter(par => par && par.campo).forEach((par, posicao) => {
      const fundo = posicao % 2 === 0 ? LISTRA : ''
      const campo = String(par.campo).replace(/\s+/g, ' ').trim()
      const rotulo = [{ texto: campo, negrito: true }]
      if (simples(campo).replace(/:$/, '') === 'ACOES') {
        const links = [editar && { texto: 'Editar', link: editar }, endereco && { texto: 'Visualizar', link: endereco }].filter(Boolean)
        const partes = links.flatMap((link, i) => i ? [{ texto: ' · ' }, link] : [link])
        paragrafos.push({ colunas: [celula(0, ROTULO, rotulo), celula(ROTULO, 1 - ROTULO, partes.length ? partes : [{ texto: '-' }])], fundo })
        return
      }
      const tabela = par.tabela || (Array.isArray(par.valor) ? { cabecalho: [], linhas: par.valor.map(linha => [linha]) } : null)
      if (tabela && (tabela.linhas || []).length) {
        const colunas = Math.max(1, (tabela.cabecalho || []).length, ...tabela.linhas.map(linha => linha.length))
        const largura = (1 - ROTULO) / colunas
        const linhaDaTabela = (textos, negrito, primeira) => ({
          colunas: [celula(0, ROTULO, primeira ? rotulo : [])].concat(Array.from({ length: colunas }, (_, i) => celula(ROTULO + i * largura, largura, [{ texto: String(textos[i] || '').replace(/\s+/g, ' ').trim(), negrito }]))),
          fundo
        })
        let primeira = true
        if ((tabela.cabecalho || []).length) { paragrafos.push(linhaDaTabela(tabela.cabecalho, true, true)); primeira = false }
        for (const linha of tabela.linhas) { paragrafos.push(linhaDaTabela(linha, false, primeira)); primeira = false }
        return
      }
      const texto = [].concat(par.valor || '').join(' ').replace(/\s+/g, ' ').trim()
      const links = (par.links || []).filter(link => link && link.endereco)
      let partes = [{ texto }]
      if (links.length) {
        partes = links.map(link => ({ texto: String(link.texto || '').replace(/\s+/g, ' ').trim() || link.endereco, link: link.endereco }))
        const resto = links.reduce((sobra, link) => sobra.replace(String(link.texto || '').replace(/\s+/g, ' ').trim(), ''), texto).trim()
        if (resto) partes.unshift({ texto: resto + ' ' })
      }
      paragrafos.push({ colunas: [celula(0, ROTULO, rotulo), celula(ROTULO, 1 - ROTULO, partes)], fundo })
    })
    return paragrafos
  }
  // Alto e pé de cada folha, como a impressão do Firefox: título e endereço no alto; folha e data/hora embaixo.
  function folhaDoPdfIc (endereco = '', agora = new Date()) {
    const dois = doisDigitos
    const quando = `${dois(agora.getDate())}/${dois(agora.getMonth() + 1)}/${agora.getFullYear()}, ${dois(agora.getHours())}:${dois(agora.getMinutes())}`
    return { topo: ['Visualizar Instrumentos de cobrança :: Contratos.gov.br', endereco], rodape: ['{pagina} de {total}', quando] }
  }
  // v0.60.19: o PDF do Instrumento de Cobrança que está no processo → { numero, emissao }; null = é outro documento.
  function lerPdfDoIc (texto) {
    const campo = padrao => (padrao.exec(String(texto || '')) || [])[1] || ''
    const emissao = campo(/Dt\.?\s*Emiss[ãa]o:?\s*(\d{2}\/\d{2}\/\d{4})/i)
    if (!emissao || !/Instrumentos? de cobran[çc]a/i.test(texto)) return null
    // v0.64.0: valor faturado e empenhos, para comparar com a nota.
    const valor = campo(/Valor Faturado:?\s*R\$\s*([\d.]+,\d{2})/i)
    const empenhos = [...new Set([...String(texto).matchAll(/\b(20\d{2}NE)0*(\d+)\b/g)].map(achado => achado[1] + achado[2]))]
    return { numero: semZeros(campo(/N[úu]mero:?\s*(\d[\d.]*)/i)), emissao, ...(valor ? { valor } : {}), ...(empenhos.length ? { empenhos } : {}) }
  }
  const nomeDoArquivoIc = (numero, agora = new Date()) => `InstrumentoCobranca_${semZeros(numero) || 'nota'}_${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}.pdf`

  // Contratos onde procurar o Instrumento de Cobrança da nota: os salvos para o processo; com mais de um, só os
  // do CNPJ da nota (quando o contrato salvo tem CNPJ).
  function contratosDaNota (lista, processo, cnpj) {
    const doProcesso = contratosDoProcesso(lista, processo)
    if (doProcesso.length <= 1 || !cnpj) return doProcesso
    const doCnpj = doProcesso.filter(item => item.cnpj && soDigitos(item.cnpj) === soDigitos(cnpj))
    return doCnpj.length ? doCnpj : doProcesso
  }

  // v0.41.0 (usuário, 02/12/2026): a mesma empresa com 2 ou mais contratos no processo = a pessoa escolhe o contrato
  // de cada nota antes da busca (antes a extensão procurava cada nota em todos e perguntava depois). Nome na escolha.
  function nomeParaEscolha (contrato) {
    return [contrato.contrato ? 'Contrato ' + contrato.contrato : 'Contrato ID ' + contrato.id, contrato.tipoLista, contrato.fornecedor].filter(Boolean).join(' – ')
  }

  // ---------- Etapa 3 (v0.40.0): conferências antes do cadastro, sem escrever nada (D14) ----------
  // CNPJ da nota × CNPJ do contrato salvo: diferente = o pagamento iria para o contrato de outra empresa;
  // vermelho com duas confirmações. Contrato sem CNPJ salvo (digitado nas configurações): amarelo.
  function conferirContrato (contrato, cnpj) {
    if (!contrato) return []
    const nome = [contrato.contrato && 'contrato ' + contrato.contrato, contrato.fornecedor].filter(Boolean).join(', ') || 'contrato ID ' + contrato.id
    if (!contrato.cnpj) return [{ nivel: 'amarelo', texto: `O ${nome} foi salvo sem o CNPJ: confira se é da empresa da nota. Para guardar o CNPJ, abra a tela de cadastro do contrato no site e salve de novo.` }]
    if (!cnpj) return [{ nivel: 'amarelo', texto: `Não encontrei o CNPJ da nota para conferir com o do ${nome} (${contrato.cnpj}).` }]
    if (soDigitos(cnpj) === soDigitos(contrato.cnpj)) return []
    const formatar = ajudas.formatarCnpj
    return [{ nivel: 'vermelho', duplo: true, texto: `CNPJ da nota diferente do contrato: nota ${formatar(cnpj)}, ${nome} ${formatar(contrato.cnpj)}. O pagamento ficaria registrado no contrato de outra empresa.` }]
  }
  // v0.41.1 (usuário, 02/12/2026): o site Contratos só acha empenho pela forma longa (2026NE000025), não pela curta (2026NE25).
  const empenhoLongo = texto => { const curto = normalizarEmpenho(texto); return curto ? curto.replace(/NE(\d+)$/, (_, numero) => 'NE' + numero.padStart(6, '0')) : '' }
  const empenhoCombina = (textoDaOpcao, empenho) => Boolean(empenho) && normalizarEmpenho(textoDaOpcao) === normalizarEmpenho(empenho)
  const UG_CAMPUS = '158336'

  // v0.57.2: o Instrumento de Cobrança vindo do fundo (arquivo em texto) como o resto do código usa (bytes). Antes, escrito em instrumento-cobranca.js e sicaf-ic.js.
  const icComBytes = ic => ({ bytes: ajudas.deBase64(ic.arquivo), nomeDoArquivo: ic.nomeDoArquivo, numero: ic.numero, situacao: ic.situacao, valor: ic.valor })
  const api = { lerPdfDoIc, icComBytes, cabecalhoDaPagina, simples, semZeros, centavos, renovarPendente, ehAtesteDeMaterial, empenhoPendente, contratosDoEmpenhoNaLista, contratosDoEmpenhoOutroCnpj, separarPelaUg, minutaNoModal, minutasDoEmpenho, estadoDaMinuta, VALIDADE_BUSCA_CNPJ_MS, CHAVES_PENDENTES_IC, UG_CAMPUS, empenhoCombina, normalizarEmpenho, empenhoLongo, enderecoLista, idDaLista, numerosDaLista, lerLinhaDaLista, acharIc, paragrafosDoIc, folhaDoPdfIc, nomeDoArquivoIc, contratosDaNota, nomeParaEscolha, conferirContrato, ORIGENS_CONTRATOS, SITE, TIPOS_LISTA, TIPO_LISTA_MATERIAL, VALIDADE_PENDENTE_MS, processoValido, mesmoProcesso, enderecoCadastro, idDaTelaDeCadastro, lerCabecalho, tipoListaConhecido, contratosDoProcesso, guardarContrato, ENDERECO_LISTA_CONTRATOS, cnpjPendente, contratosDoCnpjNaLista, perguntaNaTela, contratosEmTexto, lerContratos }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { icContratos: api })
})(globalThis)
