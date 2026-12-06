// v0.40.0 (spec instrumento-cobranca, etapa 1): regras do Instrumento de Cobrança no Contratos.gov.br, sem página.
// Cada contrato salvo liga o processo de pagamento do SEI ao ID do contrato no site (D23, D40).
(function (raiz) {
  // v0.43.3 (spec juntar-ajudas): ajudas pequenas em comum/ajudas.js.
  const { semAcento, soDigitos, doisDigitos } = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { formatarProcesso } = typeof module !== 'undefined' && module.exports ? require('./conferir-documento.js') : raiz.ExtensaoIFTO.conferirDocumento

  // Acesso opcional, pedido só a quem liga a função nas configurações.
  // v0.40.0 (etapa 2): também contratos.comprasnet.gov.br, onde fica a entrada (login) do site.
  const ORIGENS_CONTRATOS = Object.freeze(['*://contratos.sistema.gov.br/*', '*://contratos.comprasnet.gov.br/*'])
  const SITE = 'https://contratos.sistema.gov.br/'
  // Textos do campo "Tipo Lista" do site (D35), na ordem do site.
  const TIPOS_LISTA = Object.freeze(['FORNECIMENTO DE BENS', 'LOCAÇÕES', 'PEQUENOS CREDORES', 'PRESTAÇÃO DE SERVIÇOS', 'REALIZAÇÃO DE OBRAS', 'VINCULAÇÕES ESPECÍFICAS'])
  // Número do processo do SEI vindo do clique vale por 2 horas (depois, a pessoa digita no quadro).
  const VALIDADE_PENDENTE_MS = 2 * 60 * 60 * 1000
  // v0.41.2 (usuário, 03/12/2026): a procura do CNPJ na lista de contratos só vale por 10 minutos depois do clique no
  // SEI (antes valia 2 horas e continuava procurando sozinha quando a pessoa abria o site por conta própria).
  const VALIDADE_BUSCA_CNPJ_MS = 10 * 60 * 1000
  // Recados guardados pelo SEI para as telas do Contratos.gov.br; "parar o fluxo" apaga todos (também o fundo apaga as tarefas).
  const CHAVES_PENDENTES_IC = ['icProcessoPendente', 'icAbrindo', 'icPreencher', 'icTarefa', 'icListaTarefa', 'icEsperaSalvar']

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
  const simples = texto => semAcento(texto).toUpperCase().replace(/\s+/g, ' ').trim()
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
    const sugestao = pendente && pendente.material ? { tipoLista: TIPOS_LISTA[0] } : {}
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
  const atesteDeMaterial = rotulo => /\bATESTE\b.*\bMATERIA/.test(simples(rotulo))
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
  // Janela "Minutas de Empenho Substitutivas de Contrato" (linhas: { numero, cnpj, minuta }): a do empenho e do CNPJ.
  // v0.43.0 (usuário, 04/12/2026): a nota pode vir de outra filial da empresa (CNPJ com o mesmo começo de 8 dígitos);
  // CNPJ igual vale primeiro, depois a mesma empresa.
  function minutaNoModal (linhas, empenho, cnpj) {
    const alvo = soDigitos(cnpj)
    if (alvo.length !== 14) return null
    const doEmpenho = (linhas || []).filter(linha => empenhoCombina(linha.numero, empenho))
    return doEmpenho.find(linha => soDigitos(linha.cnpj) === alvo) || doEmpenho.find(linha => soDigitos(linha.cnpj).slice(0, 8) === alvo.slice(0, 8)) || null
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
  const semZeros = texto => soDigitos(texto).replace(/^0+(?=\d)/, '')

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
  // "R$ 42.705,02" → 4270502 (centavos); sem valor: null.
  function centavos (texto) {
    const achado = /(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/.exec(String(texto || ''))
    return achado ? Number(achado[1].replace(/\./g, '') + achado[2]) : null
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
    const doNumero = (linhas || []).filter(linha => numerosDaLista(linha.numero).includes(String(numero)))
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
    const formatar = valor => soDigitos(valor).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
    return [{ nivel: 'vermelho', duplo: true, texto: `CNPJ da nota diferente do contrato: nota ${formatar(cnpj)}, ${nome} ${formatar(contrato.cnpj)}. O pagamento ficaria registrado no contrato de outra empresa.` }]
  }

  // ---------- Etapa 4a (v0.41.0, spec instrumento-cobranca-preencher): dados da nota para preencher o cadastro ----------
  // O texto do PDF vem do pdf.js: rótulos e valores podem aparecer em ordem diferente da página, então cada dado
  // tem uma regra por modelo, com uma saída de reserva. O que não for lido fica de fora (a pessoa preenche, F11).
  const MESES = Object.freeze({ JANEIRO: 1, FEVEREIRO: 2, MARCO: 3, ABRIL: 4, MAIO: 5, JUNHO: 6, JULHO: 7, AGOSTO: 8, SETEMBRO: 9, OUTUBRO: 10, NOVEMBRO: 11, DEZEMBRO: 12 })
  const DATA = '(\\d{2}/\\d{2}/\\d{4})'
  const SEM_DATA = '(?:(?!\\d{2}/\\d{2}/\\d{4})[\\s\\S]){0,250}?'
  const TIPO_DO_INSTRUMENTO = Object.freeze({ nfe: 'Nota Fiscal Eletrônica', nfse: 'Nota Fiscal', fatura: 'Fatura' })

  // Modelo da nota (F5): DANFE/NF-e, NFS-e (nacional, de Palmas ou de outro município) ou Fatura; null = outro.
  function modeloDaNota (texto) {
    const t = simples(texto).replace(/\s+/g, ' ')
    if (/\bDANFE\b/.test(t)) return 'nfe'
    if (/NFS-?E\b|NOTA FISCAL (?:DE|ELETRONICA DE) SERVICO/.test(t)) return 'nfse'
    if (/\bFATURA\b/.test(t)) return 'fatura'
    // v0.47.0 (usuário, 05/12/2026): boleto (CIEE) lido como fatura; o valor vem de "Valor do Documento".
    if (/VALOR DO DOCUMENTO/.test(t)) return 'fatura'
    return null
  }
  // Chave de acesso: NF-e = 44 números (impressos em grupos de 4); NFS-e nacional = 50 números seguidos.
  function chaveDaNota (texto, modelo) {
    if (modelo === 'nfse') return (/(?<!\d)\d{50}(?!\d)/.exec(String(texto || '')) || [''])[0]
    if (modelo !== 'nfe') return ''
    // v0.42.1 (correção, usuário 03/12/2026, DANFE 3.626 da HM): o pdf.js pode separar os grupos com até 3 espaços.
    const achado = /(?<!\d)(?:\d{4}\s{0,3}){10}\d{4}(?!\d)/.exec(String(texto || ''))
    return achado ? soDigitos(achado[0]) : ''
  }
  // Número da NFS-e nacional: posições 24 a 36 da chave (13 números). Palmas põe o ano antes ("2026000001238" = nº 1238).
  function numeroDaChaveNfse (chave) {
    const treze = String(chave || '').slice(23, 36)
    if (treze.length !== 13) return ''
    const comAno = /^20\d{2}(\d{9})$/.exec(treze)
    return semZeros(comAno ? comAno[1] : treze)
  }
  function primeiraDataDepois (texto, rotulo) {
    const achado = new RegExp(rotulo + SEM_DATA + DATA, 'i').exec(String(texto || ''))
    return achado ? achado[achado.length - 1] : ''
  }
  function emissaoDaNota (texto, modelo) {
    const comHora = /(\d{2}\/\d{2}\/\d{4})\s+\d{2}:\d{2}/.exec(String(texto || ''))
    if (modelo === 'nfse' && comHora) return comHora[1]
    const rotulada = primeiraDataDepois(texto, 'EMISS[ÃA]O')
    if (rotulada) return rotulada
    return comHora ? comHora[1] : ''
  }
  // Período da nota (D31): "Período: OUTUBRO/2026", "PERÍODO: 25.08.26 a 25.09.26", "referente 01/10/2026 a 31/10/2026";
  // reserva: competência ("11/2026" ou "03/11/2026"); por último o mês da emissão. { mes, ano, origem }.
  function referenciaDaNota (texto, emissao = '') {
    const t = String(texto || '').replace(/\s+/g, ' ')
    const porNome = /PER[IÍ]ODO\s*(?:DE\s*)?:?\s*([A-ZÇa-zç]+)\s*(?:\/|DE)\s*(\d{4})/i.exec(t)
    const mesDoNome = porNome ? MESES[simples(porNome[1])] : null
    if (mesDoNome) return { mes: mesDoNome, ano: Number(porNome[2]), origem: 'periodo' }
    const faixa = /(?:PER[IÍ]ODO|REFERENTE)\s*(?:DE|A)?\s*:?\s*(\d{2})[/.](\d{2})[/.](\d{2,4})\s*(?:A|À|AO|-|ATE)\s*(\d{2})[/.](\d{2})[/.](\d{2,4})/i.exec(t)
    if (faixa) {
      const ano = Number(faixa[6]) < 100 ? 2000 + Number(faixa[6]) : Number(faixa[6])
      return { mes: Number(faixa[5]), ano, origem: 'periodo', viraMes: faixa[2] !== faixa[5] }
    }
    const competencia = /COMPET[ÊE]NCIA[^0-9]{0,150}?(?:(\d{2})\/(\d{2})\/(\d{4})|(\d{2})\/(\d{4}))/i.exec(t)
    if (competencia) return competencia[1] ? { mes: Number(competencia[2]), ano: Number(competencia[3]), origem: 'competencia' } : { mes: Number(competencia[4]), ano: Number(competencia[5]), origem: 'competencia' }
    const daEmissao = /^\d{2}\/(\d{2})\/(\d{4})$/.exec(emissao)
    return daEmissao ? { mes: Number(daEmissao[1]), ano: Number(daEmissao[2]), origem: 'emissao' } : null
  }
  // Valor total da nota ("42.705,02"): o primeiro valor depois do rótulo de cada modelo.
  const ROTULOS_DO_VALOR = Object.freeze({
    nfe: ['VALOR TOTAL:', 'VALOR TOTAL DA NOTA'],
    nfse: ['VALOR DOS SERVI[ÇC]OS \\(R\\$\\)', 'VALOR DA OPERA[ÇC][ÃA]O ?/ ?SERVI[ÇC]O', 'VALOR TOTAL DA NFS-?E', 'VALOR TOTAL DA NOTA', 'VALOR (?:DO )?SERVI[ÇC]O'],
    fatura: ['TOTAL DA FATURA(?: N[º°o]? ?\\d+)?[^0-9]{0,10}R\\$', 'TOTAL DA FATURA \\d+\\.\\d+', 'TOTAL DA FATURA[^0-9]{0,60}', 'VALOR']
  })
  const emCentavos = valor => centavos(valor) || 0
  function valorDaNota (texto, modelo) {
    const t = String(texto || '').replace(/\s+/g, ' ')
    if (modelo === 'nfe') {
      // DANFE: os valores vêm em linha, depois de todos os rótulos; o total da nota é o maior do quadro do imposto.
      const quadro = /C[ÁA]LCULO DO IMPOSTO(.*?)TRANSPORTADOR/i.exec(t)
      const valores = quadro ? [...quadro[1].matchAll(/(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g)].map(achado => achado[0]) : []
      const maior = valores.sort((a, b) => emCentavos(b) - emCentavos(a))[0]
      if (maior && emCentavos(maior) > 0) return maior
    }
    for (const rotulo of ROTULOS_DO_VALOR[modelo] || []) {
      const achado = new RegExp(rotulo + '[^0-9]{0,160}?((?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2})', 'i').exec(t)
      if (achado) return achado[1]
    }
    return ''
  }
  // v0.47.0 (usuário, 05/12/2026, spec ic-valor-bruto): o Instrumento de Cobrança leva o valor BRUTO (antes de impostos,
  // retenções e descontos). Lista ordenada: bruto pelo texto → bruto pela posição → rótulos de hoje (valorDaNota).
  const VALOR_BR = '((?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2})'
  const ROTULOS_BRUTO_TEXTO = Object.freeze([
    ['Bruto s/imp.', /BRUTO\s*S\s*\/\s*IMP\.?\s*:?\s*(?:R\$\s*)?/],
    ['VL BRUTO', /\bVL\.?\s*BRUTO(?:\s+FATURA)?[\s.:]*(?:R\$\s*)?/],
    // Sem "NFS-e" (faturas de telefone): o fim da frase não pode ser "S" nem "-".
    ['VALOR TOTAL NF', /VALOR TOTAL NF(?![S-])[^0-9]{0,160}?/]
  ])
  const ROTULOS_BRUTO_POSICAO = Object.freeze([['Vl. Total Serviços', [/^VL\.?\s*TOTAL SERVI[ÇC]OS$/i, /^VL\.?\s*TOTAL PAGAR$/i]]])
  const REGUA_TOTAL_DA_TABELA = [/^TOTAL$/i]
  const lerBrutoNoTexto = (texto, boleto) => {
    const t = String(texto || '').replace(/\s+/g, ' ')
    const rotulos = boleto ? [...ROTULOS_BRUTO_TEXTO, ['Valor do Documento', /VALOR DO DOCUMENTO[^0-9]{0,40}?/]] : ROTULOS_BRUTO_TEXTO
    for (const [nome, rotulo] of rotulos) {
      const achado = new RegExp(rotulo.source + VALOR_BR, 'i').exec(t)
      if (achado && (centavos(achado[1]) || 0) > 0) return { valor: achado[1], rotulo: nome }
    }
    return null
  }
  // modelo, itens: a posição vale onde o texto vem fora de ordem (5971) ou onde o rótulo se repete (energia: "Total" da
  // tabela de custos, só em fatura e depois dos outros rótulos de bruto).
  function valorBruto (texto, itens = null, modelo = '') {
    const boleto = modelo === 'fatura' && !/\bFATURA\b/.test(simples(texto))
    const doTexto = lerBrutoNoTexto(texto, boleto)
    if (doTexto) return doTexto
    for (const [nome, rotulos] of ROTULOS_BRUTO_POSICAO) {
      const achado = valorPerto(itens, rotulos, FORMATOS.valor)
      if (achado && (centavos(achado[1]) || 0) > 0) return { valor: achado[1], rotulo: nome + ' (posição)' }
    }
    if (modelo === 'fatura' && !boleto) {
      const achado = valorPerto(itens, REGUA_TOTAL_DA_TABELA, FORMATOS.valor, { soAoLado: true })
      if (achado && (centavos(achado[1]) || 0) > 0) return { valor: achado[1], rotulo: 'Total da tabela (posição)' }
    }
    return null
  }
  // Maior valor em dinheiro do texto ("11.261,99"): só para o aviso; ignora "3,371930", "13078.95", datas e CNPJ.
  function maiorValorDoTexto (texto) {
    const todos = [...String(texto || '').matchAll(/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?![\d,])/g)].map(achado => centavos(achado[0]) || 0)
    const maior = Math.max(0, ...todos)
    return maior > 0 ? valorDeCentavos(maior) : ''
  }
  // Valor líquido (depois de desconto e retenção), para não avisar quando o ateste traz esse valor.
  function valoresLiquidosDaNota (texto, itens, outros = []) {
    const t = String(texto || '').replace(/\s+/g, ' ')
    const lista = [...outros]
    for (const rotulo of [/VL\.?\s*L[IÍ]QUIDO[\s.:]*(?:R\$\s*)?/, /VALOR L[IÍ]QUIDO[^0-9]{0,40}?/, /TOTAL A PAGAR[\s.:]*(?:R\$\s*)?/, /VALOR DO DOCUMENTO[^0-9]{0,40}?/]) {
      const achado = new RegExp(rotulo.source + VALOR_BR, 'i').exec(t)
      if (achado) lista.push(achado[1])
    }
    const daPosicao = valorPerto(itens, [/^(?:\(=\)\s*)?VALOR DO DOCUMENTO$/i, /^TOTAL A PAGAR$/i, /^VALOR L[IÍ]QUIDO$/i], FORMATOS.valor)
    if (daPosicao) lista.push(daPosicao[1])
    const unicos = new Map()
    for (const valor of lista) if ((centavos(valor) || 0) > 0 && !unicos.has(centavos(valor))) unicos.set(centavos(valor), valor)
    return [...unicos.values()]
  }
  // v0.41.0 (correção): leitura pela posição na página. O pdf.js entrega os pedaços de texto fora de ordem em muitas
  // faturas; com as coordenadas de cada pedaço ({ t, x, y, w, h, p }), o valor de um campo é o que está logo abaixo
  // do rótulo (mesma coluna) ou logo à direita dele, na mesma linha.
  const FORMATOS = Object.freeze({
    numero: /^\D{0,3}(\d[\d.]*)\s*$/,
    data: /(\d{2}\/\d{2}\/\d{4})/,
    valor: /((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?!\d)/,
    mesAno: /^\s*(\d{2})\/(\d{4})\s*$/
  })
  function valorPerto (itens, rotulos, formato, { soAoLado = false } = {}) {
    const lista = (itens || []).filter(item => item && String(item.t || '').trim())
    for (const rotulo of rotulos) {
      for (const marca of lista.filter(item => rotulo.test(String(item.t).trim()))) {
        // No mesmo pedaço, depois do rótulo ("Emissão: 16/11/2026").
        const resto = String(marca.t).trim().replace(rotulo, '')
        const noMesmo = formato.exec(resto)
        if (noMesmo && resto.trim()) return noMesmo
        const altura = Math.max(marca.h || 0, 6)
        const abaixo = soAoLado ? [] : lista.filter(item => item.p === marca.p && item !== marca && item.y < marca.y - altura * 0.3 && marca.y - item.y <= altura * 4 &&
          Math.min(item.x + item.w, marca.x + marca.w) - Math.max(item.x, marca.x) > 0 && formato.test(String(item.t).trim()))
          .sort((a, b) => b.y - a.y)
        if (abaixo.length) return formato.exec(String(abaixo[0].t).trim())
        const aoLado = lista.filter(item => item.p === marca.p && item !== marca && Math.abs(item.y - marca.y) <= altura * 0.5 && item.x >= marca.x + marca.w && item.x - (marca.x + marca.w) <= 120 && formato.test(String(item.t).trim()))
          .sort((a, b) => a.x - b.x)
        if (aoLado.length) return formato.exec(String(aoLado[0].t).trim())
      }
    }
    return null
  }
  const ROTULOS_POR_POSICAO = Object.freeze({
    numero: [/^N[º°o]\.?\s*(?:DA\s+)?FATURA$/i, /^N[ÚU]MERO DA NFS-?E$/i, /^N[ÚU]MERO DA NOTA$/i],
    emissao: [/^(?:DATA\s+(?:E\s+HORA\s+)?(?:DA\s+|DE\s+)?)?EMISS[ÃA]O(?:\s+DA\s+NFS-?E)?(?:\s*\(Hor[áa]rio de Bras[íi]lia\))?\s*:?/i],
    valor: [/^TOTAL DA FATURA$/i, /^VALOR TOTAL DA NOTA$/i, /^VALOR DOS SERVI[ÇC]OS(?:\s*\(R\$\))?$/i, /^VALOR TOTAL DA NFS-?E$/i, /^VALOR DA OPERA[ÇC][ÃA]O ?\/ ?SERVI[ÇC]O$/i, /^VALOR$/i],
    referencia: [/^REFER[ÊE]NCIA$/i]
  })
  function lerPelaPosicao (itens, modelo) {
    if (!itens || !itens.length) return {}
    const achado = {}
    const numero = modelo === 'nfe' ? null : valorPerto(itens, ROTULOS_POR_POSICAO.numero, FORMATOS.numero)
    if (numero) achado.numero = semZeros(numero[1])
    const emissao = valorPerto(itens, ROTULOS_POR_POSICAO.emissao, FORMATOS.data)
    if (emissao) achado.emissao = emissao[1]
    // v0.43.2 (NOTA_12.pdf): na NF-e também, mas só vale quando o texto corrido não traz o valor (lerNotaParaIc).
    const valor = valorPerto(itens, ROTULOS_POR_POSICAO.valor, FORMATOS.valor)
    if (valor) achado.valor = valor[1]
    const referencia = valorPerto(itens, ROTULOS_POR_POSICAO.referencia, FORMATOS.mesAno)
    if (referencia) achado.referencia = { mes: Number(referencia[1]), ano: Number(referencia[2]), origem: 'periodo' }
    return achado
  }

  // Lê a nota. Devolve só o que achou; `faltando` lista o que a pessoa terá de preencher.
  // itens (opcional): pedaços do PDF com a posição; quando vêm, valem antes das regras do texto corrido.
  function lerNotaParaIc (texto, itens = null) {
    const modelo = modeloDaNota(texto)
    if (!modelo) return { modelo: null, faltando: ['modelo da nota'] }
    const posicao = lerPelaPosicao(itens, modelo)
    const chave = chaveDaNota(texto, modelo)
    const emissao = posicao.emissao || emissaoDaNota(texto, modelo)
    let numero = ''
    let serie = ''
    if (modelo === 'nfse') numero = numeroDaChaveNfse(chave)
    if (modelo === 'nfe') {
      numero = semZeros((/N[º°o]\.?\s*([\d.]{1,11})/.exec(String(texto || '')) || [])[1])
      // v0.43.2 (usuário, 05/12/2026, NOTA_12.pdf): o DANFE pode trazer "SÉRIE : 1"; sem a série no texto, vem da
      // chave de acesso (posições 23 a 25 das 44).
      // v0.43.2 (NOTA_12.pdf): o pdf.js pôs o número antes do "Nº"; sem ele no texto, vem da chave (posições 26 a 34).
      if (!numero && /^\d{44}$/.test(chave)) numero = semZeros(chave.slice(25, 34))
      serie = semZeros((/S[ée]rie\s*:?\s*(\d{1,3})\b/i.exec(String(texto || '')) || [])[1]) || (/^\d{44}$/.test(chave) ? semZeros(chave.slice(22, 25)) : '')
    }
    if (modelo === 'fatura') numero = semZeros((/TOTAL DA FATURA\s*N[º°o]?\s*(\d+)/i.exec(String(texto || '')) || /N[º°o]\s*da\s*fatura[^0-9]{0,80}(\d{3,})/i.exec(String(texto || '')) || [])[1])
    if (posicao.numero && modelo !== 'nfse') numero = posicao.numero
    if (!numero && posicao.numero) numero = posicao.numero
    const doTexto = referenciaDaNota(texto, emissao)
    // Período escrito na nota vale mais que a coluna "Referência"; esta, mais que competência ou emissão.
    const referencia = doTexto && doTexto.origem === 'periodo' ? doTexto : posicao.referencia || doTexto
    // Fatura: a posição vale primeiro (cada empresa tem seu modelo); NFS-e e NF-e: as regras do texto, que já conhecem os modelos.
    const naoZero = valor => (centavos(valor) || 0) > 0 ? valor : ''
    // v0.47.0 (spec ic-valor-bruto): vale o bruto (valorBruto) antes dos rótulos de hoje; o líquido fica para conferir o ateste.
    const legado = modelo === 'fatura' ? naoZero(posicao.valor) || valorDaNota(texto, modelo) : naoZero(valorDaNota(texto, modelo)) || naoZero(posicao.valor)
    const bruto = valorBruto(texto, itens, modelo)
    const valor = bruto ? bruto.valor : legado
    const nota = { modelo, tipoInstrumento: TIPO_DO_INSTRUMENTO[modelo], emissao, numero, serie, chave: modelo === 'nfe' ? chave : '', chaveNfse: modelo === 'nfse' ? chave : '', referencia, valor, origemDoValor: bruto ? 'bruto' : 'total', rotuloDoValor: bruto ? bruto.rotulo : 'rótulo da nota', maiorValor: maiorValorDoTexto(texto), valoresLiquidos: valoresLiquidosDaNota(texto, itens, [legado]) }
    nota.faltando = [!emissao && 'data de emissão', !numero && 'número', !referencia && 'mês de referência', !valor && 'valor'].filter(Boolean)
    if (modelo === 'nfe' && !nota.chave) nota.faltando.push('chave de acesso')
    return nota
  }
  // v0.41.0 (correção): quando o texto da nota não pôde ser lido, o que se sabe pelo SEI: o nome dela na árvore
  // ("Fatura nº 28942859 …", "Nota fiscal nº 1238 …") e o número; o valor vem do ateste (resumoDaNota).
  function notaPeloSei (nota) {
    const rotulo = String((nota && nota.rotulo) || '')
    // v0.43.0 (usuário, 04/12/2026): ateste de material = NF-e (DANFE), mesmo com o nome "Nota fiscal nº" no SEI.
    const material = Boolean(nota && nota.ateste && nota.ateste.material)
    const modelo = /^\s*fatura/i.test(rotulo) ? 'fatura' : material || /\b(DANFE|NF-?e)\b/i.test(rotulo) ? 'nfe' : 'nfse'
    const numero = String((nota && (nota.numeroIc || nota.numero)) || '')
    return { modelo, tipoInstrumento: TIPO_DO_INSTRUMENTO[modelo], emissao: '', numero, serie: '', chave: '', referencia: null, valor: '', faltando: ['data de emissão', 'mês de referência', 'valor', ...(numero ? [] : ['número'])] }
  }
  const referenciaEmTexto = referencia => referencia ? `${doisDigitos(referencia.mes)}/${referencia.ano}` : ''

  // Optante pelo Simples (F10): primeiro o PDF "Consulta Simples Nacional" do processo; sem ele, o texto da nota.
  // Devolve 'Sim', 'Não' ou null (não deu para saber).
  // v0.41.0 (correção, 02/12/2026): o PDF pode quebrar a frase em linhas ou espaços duplos.
  function optanteDaConsulta (texto) {
    const achado = /Situa[cç][aã]o\s+no\s+Simples\s+Nacional\s*:?\s*(N[ÃA]O\s+)?optante/i.exec(String(texto || ''))
    if (!achado) return null
    return achado[1] ? 'Não' : 'Sim'
  }
  function optanteDaNota (texto) {
    const t = String(texto || '').replace(/\s+/g, ' ')
    if (/N[ÃA]O\s+optante\s+(?:do|pelo)\s+simples/i.test(t)) return 'Não'
    if (/optante\s+(?:do|pelo)\s+simples/i.test(t)) return 'Sim'
    const nacional = /Simples Nacional na Data de Compet[êe]ncia\s*:?\s*(N[ãa]o\s+Optante|Optante)/i.exec(t)
    if (nacional) return /^N/i.test(nacional[1]) ? 'Não' : 'Sim'
    return null
  }
  // { valor: 'Sim'|'Não', origem: 'consulta'|'nota'|'nenhuma' }; "nenhuma" = Não com aviso amarelo.
  function optanteDoPagamento (textoConsulta, textoNota) {
    const daConsulta = optanteDaConsulta(textoConsulta)
    if (daConsulta) return { valor: daConsulta, origem: 'consulta' }
    const daNota = optanteDaNota(textoNota)
    if (daNota) return { valor: daNota, origem: 'nota' }
    return { valor: 'Não', origem: 'nenhuma' }
  }

  // Resumo para a janela do SEI: linhas "o que li" + avisos (amarelo = confira; nada é escrito no site nesta etapa).
  // dados = lerNotaParaIc; optante = optanteDoPagamento; extras: número da árvore do SEI e valores do ateste.
  function resumoDaNota (dados, optante, { numeroDaArvore = '', valoresDoAteste = [] } = {}) {
    const nota = { ...(dados || {}) }
    const avisos = []
    const amarelo = texto => avisos.push({ nivel: 'amarelo', texto })
    if (!nota.modelo) return { linhas: [], avisos: [{ nivel: 'amarelo', texto: 'Não reconheci o modelo da nota (esperado: NFS-e, NF-e/DANFE ou Fatura): o cadastro terá de ser preenchido à mão.' }], nota, optante }
    if (!nota.numero && numeroDaArvore) { nota.numero = numeroDaArvore; nota.faltando = (nota.faltando || []).filter(item => item !== 'número') }
    else if (nota.numero && numeroDaArvore && nota.numero !== numeroDaArvore) amarelo(`O número lido da nota (${nota.numero}) é diferente do nome dela no SEI (${numeroDaArvore}). Confira.`)
    const doAteste = [...new Set(valoresDoAteste || [])]
    if (!nota.valor && doAteste.length === 1) { nota.valor = doAteste[0]; nota.faltando = (nota.faltando || []).filter(item => item !== 'valor') }
    else if (nota.valor && doAteste.length && !doAteste.some(valor => centavos(valor) === centavos(nota.valor))) {
      // v0.47.0 (spec ic-valor-bruto): o ateste pode trazer o valor líquido (depois de desconto ou retenção): não é diferença.
      const liquidos = (nota.valoresLiquidos || []).map(centavos)
      if (!doAteste.some(valor => liquidos.includes(centavos(valor)))) amarelo(`O valor lido da nota (R$ ${valorNoSite(nota.valor)}) é diferente do ateste (R$ ${doAteste.join(', R$ ')}). Confira.`)
    }
    // v0.47.0 (usuário, 05/12/2026, "o aviso de valor maior é sério"): a nota tem um valor maior que o lido? Só avisa; a pessoa decide.
    if (nota.valor && nota.maiorValor && (centavos(nota.maiorValor) || 0) > (centavos(nota.valor) || 0)) amarelo(`Confira o valor: a nota tem R$ ${nota.maiorValor}.`)
    const referencia = nota.referencia
    if (referencia && referencia.origem === 'competencia') amarelo('A nota não diz o período: usei a competência dela como mês de referência. Confira.')
    if (referencia && referencia.origem === 'emissao') amarelo('A nota não diz o período nem a competência: usei o mês da emissão como mês de referência. Confira.')
    if (referencia && referencia.viraMes) amarelo('O período da nota passa de um mês para o outro: usei o mês em que ele termina. Confira.')
    if (optante && optante.origem === 'nenhuma') amarelo('Não encontrei se a empresa é optante pelo Simples Nacional (nem na Consulta, nem na nota): vai como "Não". Confira.')
    for (const item of nota.faltando || []) amarelo(`Não consegui ler ${item === 'valor' || item === 'número' ? 'o' : item === 'mês de referência' ? 'o' : 'a'} ${item}: vai ficar em branco no cadastro.`)
    const linhas = [
      ['Tipo', nota.tipoInstrumento], ['Emissão', nota.emissao], ['Número', nota.numero], ['Série', nota.serie], ['Chave', nota.chave],
      ['Mês de referência', referenciaEmTexto(referencia)], ['Valor', nota.valor && 'R$ ' + valorNoSite(nota.valor)],
      ['Optante pelo Simples', optante && optante.valor + (optante.origem === 'consulta' ? ' (Consulta do processo)' : optante.origem === 'nota' ? ' (texto da nota)' : '')]
    ].filter(([, valor]) => valor)
    return { linhas, avisos, nota, optante }
  }

  // ---------- Etapas 4b e 4c (v0.41.0): preencher o cadastro (nunca salva) ----------
  // Os dados saem do SEI (clique da pessoa, nota conferida) e ficam guardados 2 horas, com o PDF da nota (F1).
  const normalizarEmpenho = texto => { const achado = /(\d{4})\s*NE\s*0*(\d+)/i.exec(String(texto || '')); return achado ? `${achado[1]}NE${achado[2]}`.toUpperCase() : '' }
  // v0.41.1 (usuário, 02/12/2026): o site Contratos só acha empenho pela forma longa (2026NE000025), não pela curta (2026NE25).
  const empenhoLongo = texto => { const curto = normalizarEmpenho(texto); return curto ? curto.replace(/NE(\d+)$/, (_, numero) => 'NE' + numero.padStart(6, '0')) : '' }
  const doisTextoBr = texto => /^(\d{2})\/(\d{2})\/(\d{4})$/.test(String(texto || '').trim()) ? String(texto).trim() : ''
  // Pacote guardado pelo SEI. Sem processo, contrato ou nota lida, não serve.
  // v0.47.0 (spec ic-produtos-da-nota, etapa 2): nota de material leva os produtos do DANFE e se o contrato é do tipo Empenho.
  function montarPacote ({ processo, contratoId, nota, optante, empenho = '', recebimento = '', tipoLista = '', arquivo = null, material = false, tipoEmpenho = false, produtos = null, agora = Date.now() } = {}) {
    if (!processoValido(processo) || !contratoId || !nota || !nota.modelo) return null
    return {
      quando: agora,
      processo: formatarProcesso(processo),
      contratoId: String(contratoId),
      nota: { modelo: nota.modelo, tipoInstrumento: nota.tipoInstrumento, emissao: nota.emissao || '', numero: nota.numero || '', serie: nota.serie || '', chave: nota.chave || '', referencia: nota.referencia || null, valor: nota.valor || '' },
      optante: optante && optante.valor ? optante.valor : 'Não',
      optanteSemFonte: !optante || optante.origem === 'nenhuma',
      empenho: normalizarEmpenho(empenho),
      recebimento: doisTextoBr(recebimento),
      tipoLista: tipoListaConhecido(tipoLista),
      arquivo: arquivo && arquivo.base64 ? { base64: arquivo.base64, nome: String(arquivo.nome || 'nota.pdf') } : null,
      material: Boolean(material),
      tipoEmpenho: Boolean(tipoEmpenho),
      produtos: material && Array.isArray(produtos) ? produtos.map(({ quantidade, unitario, desconto, total }) => ({ quantidade, unitario, desconto, total })) : null
    }
  }
  function pacoteValido (pacote, id, agora = Date.now()) {
    return Boolean(pacote && String(pacote.contratoId) === String(id) && pacote.nota && agora - (pacote.quando || 0) <= VALIDADE_PENDENTE_MS)
  }
  // Pacotes guardados (um por nota, para várias notas sem Instrumento abertas de uma vez): lista sem os vencidos;
  // a mesma nota do mesmo contrato é trocada pela nova.
  const listaDePacotes = (guardados, agora) => [].concat(guardados || []).filter(item => item && item.nota && agora - (item.quando || 0) <= VALIDADE_PENDENTE_MS)
  function juntarPacote (guardados, pacote, agora = Date.now()) {
    const outros = listaDePacotes(guardados, agora).filter(item => !(item.contratoId === pacote.contratoId && item.nota.numero === pacote.nota.numero))
    return [...outros, pacote]
  }
  // O pacote da tela de cadastro aberta (o mais antigo daquele contrato) e o que sobra para as outras abas.
  function tirarPacote (guardados, id, agora = Date.now()) {
    const lista = listaDePacotes(guardados, agora)
    const pacote = lista.find(item => pacoteValido(item, id, agora)) || null
    return { pacote, resto: lista.filter(item => item !== pacote) }
  }
  // Opções de uma lista do site: [{ valor, texto }].
  function acharOpcao (opcoes, procurado) {
    const alvo = simples(procurado)
    if (!alvo) return null
    const lista = (opcoes || []).filter(opcao => opcao.valor !== '' && opcao.valor != null)
    return lista.find(opcao => simples(opcao.texto) === alvo) || lista.find(opcao => simples(opcao.texto).startsWith(alvo)) || null
  }
  // "Contrato - 00082/2024 - Data Assinatura: 12/12/2024": o termo com a data mais recente (D31).
  function historicoMaisRecente (opcoes) {
    let melhor = null
    let melhorData = ''
    for (const opcao of (opcoes || []).filter(item => item.valor !== '' && item.valor != null)) {
      const achado = /(\d{2})\/(\d{2})\/(\d{4})/.exec(opcao.texto || '')
      const data = achado ? `${achado[3]}${achado[2]}${achado[1]}` : ''
      if (!melhor || data > melhorData) { melhor = opcao; melhorData = data }
    }
    return melhor
  }
  const empenhoCombina = (textoDaOpcao, empenho) => Boolean(empenho) && normalizarEmpenho(textoDaOpcao) === normalizarEmpenho(empenho)
  // "Saldo Empenho a Liquidar" na linha do empenho (D32): centavos, ou null quando o site não mostra.
  function saldoDoEmpenho (textoDaOpcao) {
    const achado = /Saldo[^0-9]{0,40}((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})/i.exec(String(textoDaOpcao || ''))
    return achado ? centavos(achado[1]) : null
  }
  // Mês na lista do site: valor "10", "010" ou nome ("Outubro").
  function opcaoDoMes (opcoes, mes) {
    const nome = Object.keys(MESES).find(chave => MESES[chave] === Number(mes))
    return (opcoes || []).find(opcao => opcao.valor !== '' && (Number(opcao.valor) === Number(mes) || simples(opcao.texto) === nome || Number(opcao.texto) === Number(mes))) || null
  }
  const opcaoDoAno = (opcoes, ano) => (opcoes || []).find(opcao => String(opcao.valor) === String(ano) || String(opcao.texto).trim() === String(ano)) || null
  // "29430,00" → "29.430,00" (o formato do site); sem valor: ''.
  const valorNoSite = texto => valorDeCentavos(centavos(texto))
  // 7862 → "78,62" (v0.41.2: usado também no aviso de saldo do empenho).
  function valorDeCentavos (total) {
    if (total == null) return ''
    const inteiro = String(Math.floor(total / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    return `${inteiro},${String(total % 100).padStart(2, '0')}`
  }
  // v0.41.0 (usuário, 02/12/2026): sem o empenho na nota, procura o do ano ("2026NE…") da UG do campus;
  // devolve os textos que servem (um só = a extensão escolhe).
  // v0.41.2 (usuário, 03/12/2026): só os da UG do campus; empenho de outra unidade nunca serve.
  const UG_CAMPUS = '158336'
  // Texto do site: "2026NE000001 - (UG 158336) - 25.089.509/0001-83 - 15/01/2026". JAMAIS escolher sozinha outra UG.
  const empenhoDoCampus = (texto, ug = UG_CAMPUS) => new RegExp('U(?:AS)?G\\s*' + ug + '\\b', 'i').test(String(texto || ''))
  function empenhosDoAno (textos, ano, ug = UG_CAMPUS) {
    return (textos || []).filter(texto => String(texto).toUpperCase().replace(/\s+/g, '').includes(String(ano) + 'NE') && empenhoDoCampus(texto, ug))
  }
  // v0.41.2 (usuário, 03/12/2026): quase sempre o empenho é do ano atual; sem ele, restos a pagar do ano anterior e,
  // por último, de dois anos antes. Ordem da procura.
  const anosDoEmpenho = (hoje = new Date()) => [0, 1, 2].map(atras => String(hoje.getFullYear() - atras))
  // A opção "Todos" da lista de itens do site não é um item (v0.41.0, usuário, 02/12/2026).
  const ehOpcaoTodos = texto => /^todos$/i.test(String(texto || '').trim())
  // O que o preenchimento da página precisa (sem o PDF, que vai à parte), em textos já no formato do site.
  function planoDoCadastro (pacote, contrato = {}) {
    const nota = pacote.nota
    const valor = valorNoSite(nota.valor)
    return {
      unidade: UG_CAMPUS,
      processo: pacote.processo,
      tipoLista: pacote.tipoLista || (contrato.tipoLista || ''),
      tipoInstrumento: nota.tipoInstrumento,
      emissao: nota.emissao,
      numero: nota.numero,
      serie: nota.serie,
      chave: nota.chave,
      valor,
      referencia: nota.referencia ? { mes: nota.referencia.mes, ano: nota.referencia.ano } : null,
      empenho: pacote.empenho || '', // v0.41.2: o empenho escolhido antes não serve para a próxima nota
      itemSalvo: contrato.itemIc || '',
      optante: pacote.optante,
      recebimento: pacote.recebimento,
      liquidacao: pacote.recebimento,
      // v0.47.0: uma linha do item por produto só na nota de material de contrato comum (D2).
      produtos: pacote.material && !pacote.tipoEmpenho ? pacote.produtos || [] : null,
      // v0.43.0 (usuário, 04/12/2026): material nunca vai com quantidade 1 nem país "Não se aplica"; segue a nota.
      material: Boolean(pacote.material),
      produtosDaNota: pacote.material ? pacote.produtos || [] : []
    }
  }

  // v0.41.2 (spec instrumento-cobranca-preencher, etapa 4e, F18–F21): conferências de unidade, quantidade e valores.
  // Mesmo valor em reais, qualquer máscara do site ("1.234,56", "1234,56", "1.234,5600"): compara em centavos.
  const mesmoValor = (a, b) => { const x = centavos(a); return x != null && x === centavos(b) }
  // Quantidade do item: vazia = o site não preencheu (nada a avisar); senão tem de valer 1 ("1", "1,00", "1,000…").
  function quantidadeEhUm (texto) {
    const limpo = String(texto || '').trim()
    return !limpo || Number(limpo.replace(/\./g, '').replace(',', '.')) === 1
  }
  // Ao clicar em criar: lista o que a pessoa precisa conferir (vazia = tudo certo). grupos: [{ rotulo, valores: [texto] }].
  // Cada grupo soma as suas linhas (uma nota pode ter mais de uma) e tem de dar o valor da nota; grupo sem linha não conta.
  function problemasAoSalvar ({ unidade, valorNota, grupos = [] }) {
    const problemas = []
    if (!new RegExp('\\b' + UG_CAMPUS + '\\b').test(String(unidade || ''))) problemas.push(`Unidade: ${String(unidade || '').trim() || 'em branco'} (deveria ser ${UG_CAMPUS} - IFTO/CAMPUS PALMAS)`)
    const alvo = centavos(valorNota)
    for (const grupo of grupos) {
      const somas = (grupo.valores || []).map(centavos)
      if (!somas.length) continue
      const soma = somas.reduce((total, valor) => total + (valor || 0), 0)
      if (alvo != null && soma !== alvo) problemas.push(`${grupo.rotulo}: R$ ${valorDeCentavos(soma)} (a nota é R$ ${valorDeCentavos(alvo)})`)
    }
    return problemas
  }

  // v0.47.0 (spec ic-produtos-da-nota, D1 e D7): produtos da tabela do DANFE ("DADOS DOS PRODUTOS / SERVIÇOS"), lidos
  // pela posição de cada pedaço do PDF: cabeçalhos QUANTIDADE/QTDE., UNITÁRIO, DESCONTO e TOTAL/LÍQUIDO dão as colunas;
  // cada linha com número nas três colunas é um produto (linha só de descrição não conta). Sem tabela: [].
  const NUMERO_DANFE = /^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2,4}$/
  // "2.859,00" → 28590000; "285,0000" → 2850000 (décimos de milésimo); sem número: null.
  function decimal4 (texto) {
    const limpo = String(texto || '').trim()
    if (!NUMERO_DANFE.test(limpo)) return null
    const [inteiro, fracao] = limpo.replace(/\./g, '').split(',')
    return Number(inteiro) * 10000 + Number(fracao.padEnd(4, '0'))
  }
  // 28590000 → "2.859"; 120500 → "12,05"; 123456 → "12,3456" (o formato do site e dos avisos).
  // milhar = false: sem ponto de milhar (a quantidade do site é lida com parseFloat: "2.859" seria 2,859).
  function textoDecimal4 (valor, minimo = 0, milhar = true) {
    const inteiro = milhar ? String(Math.floor(valor / 10000)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(Math.floor(valor / 10000))
    let fracao = String(valor % 10000).padStart(4, '0').replace(/0+$/, '')
    if (fracao.length < minimo) fracao = fracao.padEnd(minimo, '0')
    return fracao ? `${inteiro},${fracao}` : inteiro
  }
  const COLUNAS_DANFE = Object.freeze({
    quantidade: /^(?:QUANTIDADE|QTDE?\.?|QUANT\.?)$/,
    unitario: /^(?:VALOR\s+)?UNITARIO$/,
    desconto: /^(?:VALOR\s+)?(?:DESCONTO|DESC\.?)$/,
    total: /^(?:VALOR\s+)?(?:TOTAL|LIQUIDO)$/
  })
  const FIM_DA_TABELA = /^(?:DADOS ADICIONAIS|CALCULO DO ISSQN|INFORMACOES COMPLEMENTARES)/
  function produtosDaNota (itens) {
    const lista = (itens || []).filter(item => item && String(item.t || '').trim())
    const produtos = []
    for (const titulo of lista.filter(item => /^DADOS DOS? PRODUTOS?/.test(simples(item.t)))) {
      const daPagina = lista.filter(item => item.p === titulo.p)
      // Cabeçalhos: até ~25 pontos abaixo do título.
      const faixa = daPagina.filter(item => item.y < titulo.y && titulo.y - item.y <= 25)
      const colunas = {}
      for (const [nome, padrao] of Object.entries(COLUNAS_DANFE)) {
        const rotulo = faixa.find(item => padrao.test(simples(item.t)))
        if (rotulo) colunas[nome] = rotulo.x + (rotulo.w || 0) / 2
      }
      if (colunas.quantidade == null || colunas.unitario == null || colunas.total == null) continue
      const baseDoCabecalho = Math.min(...faixa.map(item => item.y))
      const fim = daPagina.filter(item => item.y < baseDoCabecalho && FIM_DA_TABELA.test(simples(item.t))).sort((a, b) => b.y - a.y)[0]
      const corpo = daPagina.filter(item => item.y < baseDoCabecalho - 1 && (!fim || item.y > fim.y + 1)).sort((a, b) => b.y - a.y || a.x - b.x)
      const linhas = []
      for (const item of corpo) {
        const linha = linhas.find(outra => Math.abs(outra.y - item.y) <= 1.5)
        if (linha) linha.pedacos.push(item)
        else linhas.push({ y: item.y, pedacos: [item] })
      }
      for (const linha of linhas) {
        const numeros = linha.pedacos.filter(item => NUMERO_DANFE.test(String(item.t).trim()))
        // Número de cada coluna: o que cobre o centro do cabeçalho; senão o mais perto (até 25 pontos).
        const naColuna = centro => {
          const cobre = numeros.find(item => item.x - 2 <= centro && centro <= item.x + (item.w || 0) + 2)
          if (cobre) return String(cobre.t).trim()
          const perto = numeros.map(item => ({ item, distancia: Math.abs(item.x + (item.w || 0) / 2 - centro) })).filter(par => par.distancia <= 25).sort((a, b) => a.distancia - b.distancia)[0]
          return perto ? String(perto.item.t).trim() : ''
        }
        const produto = { quantidade: naColuna(colunas.quantidade), unitario: naColuna(colunas.unitario), desconto: colunas.desconto == null ? '' : naColuna(colunas.desconto), total: naColuna(colunas.total) }
        if (produto.quantidade && produto.unitario && produto.total) produtos.push(produto)
      }
    }
    return produtos
  }

  // v0.49.0 (spec ateste-valores, V2–V4): conta de cada linha da tabela da nota (quantidade × unitário − desconto = total)
  // e soma das linhas contra o valor da nota; diferença acima de 1 centavo por item é erro. Linha com número que não
  // entendi não entra na conta. Devolve { avisos: [texto vermelho], resumo: [linha para o console] }; sem produtos, vazio.
  function conferirContasDaNota (produtos, notaValor) {
    const avisos = []
    const resumo = []
    const lidas = []
    for (const [posicao, produto] of (produtos || []).entries()) {
      const quantidade = decimal4(produto.quantidade)
      const unitario = decimal4(produto.unitario)
      const total = decimal4(produto.total)
      const desconto = produto.desconto ? decimal4(produto.desconto) : 0
      if ([quantidade, unitario, total, desconto].some(valor => valor == null)) { resumo.push(`item ${posicao + 1}: número que não entendi`); continue }
      const totalCentavos = Math.round(total / 100)
      const contaCentavos = Math.round(quantidade * unitario / 1e6 - desconto / 100)
      lidas.push(totalCentavos)
      const errado = Math.abs(contaCentavos - totalCentavos) > 1
      resumo.push(`item ${posicao + 1}: ${produto.quantidade} × ${produto.unitario}${desconto ? ' − ' + produto.desconto : ''} = ${valorDeCentavos(contaCentavos)}; total ${produto.total}${errado ? ' (diferente)' : ''}`)
      if (errado) avisos.push(`Item ${posicao + 1}: ${textoDecimal4(quantidade)} × R$ ${textoDecimal4(unitario, 2)}${desconto ? ' − R$ ' + textoDecimal4(desconto, 2) : ''} = R$ ${valorDeCentavos(contaCentavos)}, mas a nota diz R$ ${valorDeCentavos(totalCentavos)}. Peça à empresa outra nota fiscal.`)
    }
    const alvo = centavos(notaValor)
    if (lidas.length && alvo != null) {
      const soma = lidas.reduce((total, valor) => total + valor, 0)
      resumo.push(`soma dos itens R$ ${valorDeCentavos(soma)}; valor da nota R$ ${valorDeCentavos(alvo)}`)
      if (Math.abs(soma - alvo) > lidas.length) avisos.push(`Os itens somam R$ ${valorDeCentavos(soma)}, mas a nota é R$ ${valorDeCentavos(alvo)}. Peça à empresa outra nota fiscal.`)
    }
    return { avisos, resumo }
  }

  // v0.47.0 (D3, D5–D7): linhas do item do cadastro, uma por produto da nota, ou o motivo de não preencher o item.
  // unitarioDoContrato: valor unitário do item no site ("20,05", "20,0500"); vazio = sem comparação (aviso amarelo).
  // Devolve { linhas: [{ quantidade, unitario, total }], avisos: [texto amarelo], erro: texto vermelho ('' = preenche),
  // motivo: para o console }.
  function planoDosItens (produtos, notaValor, unitarioDoContrato = '') {
    const naoLeu = motivo => ({ linhas: [], avisos: [], erro: 'não consegui ler os produtos da nota: preencha o item à mão', motivo })
    if (!produtos || !produtos.length) return naoLeu('nenhum produto na tabela do DANFE (PDF escaneado ou modelo desconhecido)')
    const contas = []
    for (const [posicao, produto] of produtos.entries()) {
      const conta = { quantidade: decimal4(produto.quantidade), unitario: decimal4(produto.unitario), total: decimal4(produto.total), desconto: produto.desconto ? decimal4(produto.desconto) : 0 }
      if ([conta.quantidade, conta.unitario, conta.total, conta.desconto].some(valor => valor == null)) return naoLeu(`produto ${posicao + 1}: número que não entendi`)
      if (conta.desconto > 0) return naoLeu(`produto ${posicao + 1}: tem desconto (${produto.desconto})`)
      // D7: quantidade × unitário = total do produto, em centavos.
      const totalCentavos = Math.round(conta.total / 100)
      if (Math.round(conta.quantidade * conta.unitario / 1e6) !== totalCentavos) return naoLeu(`produto ${posicao + 1}: ${produto.quantidade} × ${produto.unitario} não dá ${produto.total}`)
      contas.push({ ...conta, totalCentavos })
    }
    const soma = contas.reduce((total, conta) => total + conta.totalCentavos, 0)
    const alvo = centavos(notaValor)
    if (alvo == null || soma !== alvo) {
      return { linhas: [], avisos: [], erro: `os produtos da nota somam R$ ${valorDeCentavos(soma)} e a nota é R$ ${alvo == null ? '?' : valorDeCentavos(alvo)}: preencha o item à mão`, motivo: 'soma dos produtos diferente do valor da nota' }
    }
    const avisos = []
    // O campo escondido do site traz o unitário do contrato como no banco ("944956.83"); o visível, com máscara ("20,0500").
    const textoContrato = String(unitarioDoContrato || '').trim()
    const doContrato = decimal4(/^\d+\.\d+$/.test(textoContrato) ? textoContrato.replace('.', ',').replace(/(,\d{4})\d+$/, '$1') : textoContrato)
    const reais = valor => 'R$ ' + textoDecimal4(valor, 2)
    if (doContrato == null) avisos.push('não li o valor unitário do contrato para comparar: confira se a nota não passa dele')
    else {
      // D3: maior que o do contrato não preenche; menor usa o da nota com aviso (toda vez).
      const maior = contas.find(conta => conta.unitario > doContrato)
      if (maior) return { linhas: [], avisos: [], erro: `valor unitário da nota (${reais(maior.unitario)}) maior que o do contrato (${reais(doContrato)}): preencha o item à mão`, motivo: 'unitário da nota maior que o do contrato' }
      for (const conta of contas.filter(conta => conta.unitario < doContrato)) avisos.push(`valor unitário da nota (${reais(conta.unitario)}) menor que o do contrato (${reais(doContrato)}): usei o da nota`)
    }
    const linhas = contas.map(conta => ({ quantidade: textoDecimal4(conta.quantidade, 0, false), unitario: textoDecimal4(conta.unitario, 2), total: valorDeCentavos(conta.totalCentavos) }))
    return { linhas, avisos, erro: '', motivo: '' }
  }

  // v0.47.0 (D2): contrato do tipo Empenho (empenho substitutivo de contrato): o número do instrumento é um empenho
  // ("2026NE000105") ou veio pelo caminho do contrato do tipo Empenho.
  function contratoTipoEmpenho (contrato) {
    if (!contrato) return false
    return Boolean(contrato.viaEmpenho) || /^\d{4}NE\d+$/i.test(String(contrato.numero || contrato.contrato || '').replace(/\s+/g, ''))
  }

  // ---------- v0.43.0 (spec unidade-descentralizada-ic, etapa 1): UASG 158336 como unidade descentralizada ----------
  // Contrato do tipo Empenho muitas vezes não tem a UASG do campus em "Unidades Descentralizadas"; sem ela, a lista
  // "Unidade" do cadastro do Instrumento de Cobrança não oferece a 158336 (F18) e nada pode ser preenchido (D1).
  // Os pedidos saem da própria página (mesma origem e mesma sessão do site, como "Trocar UASG"): contratos.sistema.gov.br
  // e contratos.comprasnet.gov.br são o mesmo site; sem origem, a do Contratos.gov.br.
  const ORIGEM_UNIDADES = 'https://contratos.comprasnet.gov.br'
  const enderecoUnidades = (id, origem = ORIGEM_UNIDADES) => `${origem}/gescon/contrato/${id}/contratounidadedescentralizada`
  const enderecoNovaUnidade = (id, origem = ORIGEM_UNIDADES) => `${enderecoUnidades(id, origem)}/create`
  // D3: a mesma busca que a lista "Unidades" do site faz (select2 → api/unidade?q=…).
  const enderecoBuscaUnidade = (uasg = UG_CAMPUS, origem = ORIGEM_UNIDADES) => `${origem}/api/unidade?q=${encodeURIComponent(uasg)}`
  // D5: a tela de cadastro lida em segundo plano, para ver as opções da lista Unidade.
  const enderecoCadastroDireto = (id, origem = ORIGEM_UNIDADES) => `${origem}/meus-contratos/${id}/instrumento-cobranca/create`
  // D3: resposta { data: [{ id, codigo, nomeresumido }] }; devolve o número interno do site (id) da UASG, ou ''.
  function codigoDaUnidade (resposta, uasg = UG_CAMPUS) {
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : []
    const achada = lista.find(item => item && String(item.codigo || '').trim() === String(uasg))
    return achada && /^\d+$/.test(String(achada.id)) ? String(achada.id) : ''
  }
  // D4: `_token` do formulário (o mesmo campo escondido de todas as páginas do site).
  function tokenDoFormulario (html) {
    const texto = String(html || '')
    const achado = /<input[^>]*name="_token"[^>]*value="([^"]+)"/.exec(texto) || /<input[^>]*value="([^"]+)"[^>]*name="_token"/.exec(texto)
    return achado ? achado[1] : ''
  }
  // D1 e D5: a UASG está entre as opções de `unidade_id` da tela de cadastro? null = a lista não está na página
  // (outra página, como a de login); true/false = tem ou não tem a opção "158336 - …".
  function unidadeNasOpcoes (html, uasg = UG_CAMPUS) {
    const bloco = /<select[^>]*name="unidade_id"[^>]*>([\s\S]*?)<\/select>/.exec(String(html || ''))
    if (!bloco) return null
    return new RegExp('<option[^>]*>\\s*' + uasg + '\\s*-').test(bloco[1])
  }
  // D1 (na página aberta): os textos das opções da lista `unidade_id`.
  const unidadeNosTextos = (textos, uasg = UG_CAMPUS) => (textos || []).some(texto => new RegExp('^\\s*' + uasg + '\\s*-').test(String(texto || '')))
  // D4: os campos do formulário "Adicionar unidades" do site (Salvar e voltar).
  function corpoNovaUnidade ({ token, contratoId, codigo, origem }) {
    const corpo = new URLSearchParams()
    corpo.append('_token', token)
    corpo.append('http_referrer', enderecoUnidades(contratoId, origem))
    corpo.append('contrato_id', String(contratoId))
    corpo.append('unidades[]', String(codigo))
    corpo.append('save_action', 'save_and_back')
    return corpo.toString()
  }
  // Erros que o site mostra no formulário ("Por favor, corrija os seguintes erros: …"), para o aviso e o console.
  function errosDoFormulario (html) {
    const bloco = /callout-danger[\s\S]*?<ul>([\s\S]*?)<\/ul>/.exec(String(html || ''))
    if (!bloco) return []
    return [...bloco[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(achado => achado[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean)
  }

  const api = { renovarPendente, ORIGEM_UNIDADES, enderecoUnidades, enderecoNovaUnidade, enderecoBuscaUnidade, enderecoCadastroDireto, codigoDaUnidade, tokenDoFormulario, unidadeNasOpcoes, unidadeNosTextos, corpoNovaUnidade, errosDoFormulario, produtosDaNota, conferirContasDaNota, planoDosItens, contratoTipoEmpenho, atesteDeMaterial, empenhoPendente, contratosDoEmpenhoNaLista, contratosDoEmpenhoOutroCnpj, separarPelaUg, minutaNoModal, minutasDoEmpenho, estadoDaMinuta, VALIDADE_BUSCA_CNPJ_MS, CHAVES_PENDENTES_IC, mesmoValor, quantidadeEhUm, problemasAoSalvar, empenhoDoCampus, empenhosDoAno, anosDoEmpenho, valorDeCentavos, ehOpcaoTodos, UG_CAMPUS, notaPeloSei, lerPelaPosicao, juntarPacote, tirarPacote, montarPacote, pacoteValido, acharOpcao, historicoMaisRecente, empenhoCombina, saldoDoEmpenho, opcaoDoMes, opcaoDoAno, planoDoCadastro, normalizarEmpenho, empenhoLongo, resumoDaNota, modeloDaNota, lerNotaParaIc, numeroDaChaveNfse, referenciaDaNota, referenciaEmTexto, optanteDaConsulta, optanteDaNota, optanteDoPagamento, enderecoLista, idDaLista, numerosDaLista, centavos, lerLinhaDaLista, acharIc, paragrafosDoIc, folhaDoPdfIc, nomeDoArquivoIc, contratosDaNota, nomeParaEscolha, conferirContrato, ORIGENS_CONTRATOS, SITE, TIPOS_LISTA, VALIDADE_PENDENTE_MS, processoValido, mesmoProcesso, enderecoCadastro, idDaTelaDeCadastro, lerCabecalho, tipoListaConhecido, contratosDoProcesso, guardarContrato, ENDERECO_LISTA_CONTRATOS, cnpjPendente, contratosDoCnpjNaLista, perguntaNaTela, contratosEmTexto, lerContratos }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { instrumentoCobranca: api })
})(globalThis)
