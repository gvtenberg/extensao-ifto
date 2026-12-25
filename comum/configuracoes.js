// Configurações da extensão, guardadas no navegador (D5). Toda opção nova entra em PADROES.
(function (raiz) {
  // v0.43.3 (spec juntar-ajudas): ajudas pequenas em comum/ajudas.js.
  const { doisDigitos } = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const PADROES = Object.freeze({
    // v0.6.0: data de hoje, Nato-digital e Público em todo documento externo novo
    preencherDocumentoExterno: true,
    // v0.33.0: Tipo, Especificação e Interessados na tela do processo (lidos da página "Consultar/Alterar Processo")
    dadosDoProcesso: true,
    // v0.27.0 (spec base-e-sei, etapa 2): valores do documento externo novo. Nível "publico" ou "restrito"
    // (com a hipótese legal: parte do nome dela na lista do SEI); formato "nato" ou "digitalizado" (com o
    // tipo de conferência: nome na lista do SEI; vazio = a pessoa escolhe).
    externoNivel: 'publico',
    externoHipoteseLegal: '',
    externoFormato: 'nato',
    externoConferencia: '',
    // D14: tipo pelo nome do arquivo; depois as regras da pessoa ({ contem, tipo }); depois o tipo padrão.
    externoTipoPadrao: '',
    externoRegras: Object.freeze([]),
    // D7: "Nome na Árvore" a partir do nome do arquivo. D9: "#" no nome do arquivo vira "_".
    externoNomeArvore: true,
    externoCorrigirNome: true,
    // v0.27.1 (etapa 3): arrastar arquivos para a árvore do processo (lista para conferir antes de incluir).
    // D6: data do documento = hoje; ligada, a data do arquivo (última modificação).
    arrastarArquivos: true,
    arrastarDataDoArquivo: false,
    // v0.60.21 (spec melhorias-pequenas-sei, D13): "Anterior" e "Próximo" no resumo das Ordens Bancárias (antes, a janela de conferência).
    conferirIncluidos: true,
    senhaReconhecidaPeloNavegador: true,
    // v0.2.0: "automatica" (só na Direção-geral, PAL/REI/IFTO), "sempre" ou "desligada"
    listaAssinaturas: 'automatica',
    // v0.35.0 (spec lista-para-direcao): lista de documentos para a direção assinar, só na PAL/REI/IFTO. Quem
    // assina (diretor, ou o substituto até a data final) e a chefia de gabinete ficam só neste navegador.
    listaDirecao: true,
    direcaoDiretorMatricula: '',
    direcaoDiretorNome: '',
    direcaoSubstitutoMatricula: '',
    direcaoSubstitutoNome: '',
    direcaoSubstitutoInicio: '',
    direcaoSubstitutoFim: '',
    direcaoChefeMatricula: '',
    direcaoChefeNome: '',
    // D8 e D9: atribuir o processo a quem assina; desligada, e só funciona com a chefia registrada acima.
    direcaoAtribuir: false,
    // D7: apagar listas enviadas antigas; desligada, com o prazo em dias.
    direcaoApagar: false,
    direcaoApagarDias: '60',
    // v0.10.0: SICAF automático: "automatica" (notas sem SICAF, só na CGOC), "sempre" (botão "Incluir SICAF"
    // em qualquer unidade) ou "desligada". v0.18.0: o botão "Incluir Sicaf, Consulta e Anexo" (documentos em
    // branco) saiu; o botão das notas faz tudo. "sempre" = só "Incluir SICAF" (equipe de licitação).
    incluirSicaf: 'automatica',
    // v0.60.0 (spec certidoes-sicaf): aviso de certidão vencida no SICAF e botão "Avisar a empresa".
    avisarCertidaoVencida: true,
    // v0.60.0 (D5): documentos do processo em que procurar o e-mail da empresa.
    emailDocsSolicitacao: true,
    emailDocsEnviados: true,
    emailDocsPedido: false,
    emailDocsAta: false,
    // v0.60.0: modelo do e-mail à empresa ('' = o original), e-mail para resposta e assinatura.
    emailCertidaoModelo: '',
    emailCertidaoResposta: '',
    emailCertidaoAssinatura: '',
    // v0.62.0 (spec enviar-empenhos-fornecedores): botão "Enviar empenhos": "automatica" (só no almoxarifado e em
    // processo de execução financeira), "sempre" ou "desligada". Modelo do e-mail ('' = o original), e-mail e contato
    // do almoxarifado (os do setor, públicos), assinatura e e-mails de cada área requisitante ({ area, emails }).
    enviarEmpenhos: 'automatica',
    empenhoEmailModelo: '',
    // v0.66.0 (etapa 9): modelo do e-mail que cobra a entrega atrasada ('' = o original).
    empenhoAtrasoModelo: '',
    empenhoEmailAlmoxarifado: 'almoxarifado.palmas@ifto.edu.br',
    empenhoContato: '(63) 3236-4011, almoxarifado.palmas@ifto.edu.br',
    empenhoAssinatura: '',
    empenhoAreas: Object.freeze([]),
    // v0.63.0 (spec enviar-financeiro): botões que abrem "Enviar Processo" com a unidade escolhida
    // ({ id, nome, setor, tipos, destino, soComFolha }). O primeiro já vem pronto; removido, continua removido.
    envios: Object.freeze([Object.freeze({
      id: 'financeiro',
      nome: 'Enviar para o financeiro',
      setor: 'CGOC/GAC/DAP/PAL/REI/IFTO',
      tipos: Object.freeze(['Gestão de Contrato: Processo de Pagamento', 'Finanças: Execução Financeira']),
      destino: 'CEF/DAP/PAL/REI/IFTO',
      soComFolha: true
    })]),
    // v0.55.0 (spec consulta-habilitacao-licitacao, D1, D6): botão "Consultar habilitação" no SEI e no Compras:
    // "automatica" (só na CCL), "sempre" ou "desligada"; pasta dentro de Downloads onde ficam as pastas das empresas.
    consultarHabilitacao: 'automatica',
    habilitacaoPasta: 'Habilitação',
    // v0.18.2: cópia de cada PDF buscado na pasta Downloads (o PDF vai para o SEI de qualquer jeito).
    copiaSicaf: true,
    copiaConsulta: true,
    // v0.19.0: peças do Compras IFTO no SEI: "automatica" (só na CCL), "sempre" ou "desligada".
    comprasIfto: 'automatica',
    // v0.54.0 (spec nota-imagem, D11): "automatica" (só na CGOC), "sempre" ou "desligada". Conferir a nota no site oficial: ligada
    // para todos; ler nota em imagem (OCR) e conferir a nota com o ateste: automáticas.
    conferirNotaSite: 'sempre',
    // v0.64.0 (spec dados-da-nota, D13): onde o site oficial abre: "aba" (como sempre), "janela" (janela pequena) ou
    // "embutida" (quadro dentro do SEI). As duas últimas em teste, à escolha da pessoa.
    siteDaNota: 'aba',
    lerNotaImagem: 'automatica',
    conferirNotaAteste: 'automatica',
    // v0.65.0 (spec folha-encaminhamento-material, F12): avisar na Folha a data de envio do material que entrou no SUAP.
    conferirDatasConsumo: true,
    conferirDatasPermanente: false,
    // v0.21.3: clicar sozinho em SerproID na entrada do Gov.br (SICAF sem login). Desligada: precisa do
    // acesso opcional à página de login do Gov.br, que a pessoa dá ao ligar a opção.
    entrarComSerproId: false,
    // v0.64.1 (spec serproid-sempre): clicar em SerproID também no login que a própria pessoa abre. Só vale com a de cima.
    entrarComSerproIdSempre: false,
    // v0.22.0: botão "Remover marca MINUTA" no editor dos editais: "automatica" (só na Direção-geral),
    // "sempre" ou "desligada".
    minutaEdital: 'automatica',
    // v0.37.0: "Remover Formatação da AGU" no editor (riscado, cores, "Justificativa…", comentários):
    // "automatica" (só na CCL), "sempre" ou "desligada".
    formatacaoAgu: 'automatica',
    // v0.24.0: no editor do SEI, recortar e colar trecho com tabela sem perder a formatação, e a caixa
    // "Margens" na janela "Propriedades da tabela". Todas as unidades e todos os tipos de documento.
    moverTabelas: true,
    margensTabela: true,
    // v0.64.2 (spec linhas-da-tabela): campo com a quantidade no menu "Linha" da tabela.
    quantidadeDeLinhas: true,
    // v0.25.0: aviso "Corrigir a numeração" quando um item de edital tem o número longo demais ("10.10.").
    numeracaoEdital: true,
    // v0.26.0 (spec conferir-documento): conferir número do processo, cabeçalho e rodapé e dar espaço entre as
    // partes do documento (todas ligadas, D10). "unidades": "Minhas unidades" (sigla, telefone, e-mail e
    // linhas do setor no cabeçalho), só neste navegador.
    conferirProcesso: true,
    // v0.60.21 (spec melhorias-pequenas-sei, D2): a "Classificação por Assunto(s)" da Capa contra o cadastro do processo.
    conferirAssunto: true,
    conferirCabecalho: true,
    conferirRodape: true,
    // v0.26.9 (etapa 8): data do documento ainda não assinado (mês ou ano errado, dia que não chegou, padrão).
    conferirData: true,
    // v0.35.2: cargo da diretora-geral abaixo do nome (só na PAL/REI/IFTO) e "Campus"/"Campi" em itálico (toda unidade).
    conferirCargo: true,
    // v0.38.0 (#355): pessoas que assinam e o cargo certo abaixo do nome, por unidade ({ unidade, nome, cargo }).
    cargosPorUnidade: Object.freeze([]), // v0.55.1: sem nome de pessoa no código; cada um escreve a sua lista
    conferirItalico: true,
    // v0.39.0: liberar Retrato/Paisagem na impressão (sistema.gov.br: contratos, atas e compras; nos outros sites, com a permissão dada).
    impressaoPaisagem: true,
    // v0.56.2: imprimir a página inteira do SEI (ex.: Estatísticas da Unidade), não só a área visível da tela.
    impressaoPaginaInteira: true,
    // v0.56.3: janela "Enviar Documento por Correio Eletrônico" do SEI: nível Público, aviso de unidade sem e-mail,
    // lista de e-mails colada (um e-mail para cada endereço) e cópia dos e-mails escolhidos.
    emailNivelPublico: true,
    emailAvisoSemRemetente: true,
    emailColarLista: true,
    emailCopiarLista: true,
    // v0.56.3: esconde o ícone de enviar e-mail (documento e processo) nas unidades sem e-mail cadastrado.
    esconderEmailSemRemetente: true,
    // v0.45.0 (spec titulo-vertical-compras): botão "Título vertical" no editor de documentos do Compras (com a permissão do Compras).
    tituloVertical: true,
    espacamentoDocumento: true,
    // v0.29.2 (spec todos-os-estilos, D4): todos os estilos em todos os documentos (texto principal), todas as unidades.
    todosOsEstilos: true,
    // v0.31.0 (spec copia-editor-sei, D5): salvamento automático do documento no editor (a cada 30 s, só neste
    // computador) e os botões "Copiar conteúdo" / "Colar conteúdo"; desligados até a pessoa ligar.
    salvamentoAutomatico: false,
    copiarColarConteudo: false,
    // v0.26.1 (D15): nomes de quem assinou podem ser selecionados e copiados na página do documento.
    copiarAssinaturas: true,
    // v0.30.0: menu de cópia do ícone do documento na árvore: todo clique copia, fecha 1 s depois, Esc e clique fora fecham.
    menuCopiar: true,
    // v0.36.0 (spec duplicar-documento, D9): "Duplicar documento" no menu do ícone do documento na árvore.
    duplicarDocumento: true,
    // v0.41.2 (usuário, 03/12/2026): depois de duplicar um documento externo, abre a página de alterar a cópia.
    duplicarExternoAlterar: true,
    // v0.61.0 (spec melhorias-pequenas-sei, D6): "Baixar em HTML" no menu do documento feito no SEI.
    baixarHtml: true,
    baixarVarios: true,
    duplicarVarios: true,
    // v0.34.0: botão "Blocos Internos" na barra do Controle de Processos, depois de "Controle de Prazos".
    botaoBlocosInternos: true,
    // v0.60.21 (spec melhorias-pequenas-sei, D1): descrição e anotações dos Blocos Internos viram links.
    linksBlocosInternos: true,
    // v0.40.0 (spec instrumento-cobranca, etapa 1): botão "Instrumento de Cobrança" no SEI (mesmas regras do SICAF
    // "Automática"), desligado até a pessoa ligar e permitir o Contratos.gov.br. Contratos salvos: { processo, id,
    // tipoLista, contrato, fornecedor, cnpj, uasg } (D40).
    instrumentoCobranca: false,
    // v0.40.0 (spec documentos-do-cnpj, D2–D4): documentos ao selecionar um CNPJ ("sicaf,simples,tcu,ic"; "nenhum";
    // "" = ainda não escolhido: os mesmos de antes, ver documentosDoCnpj em comum/sicaf.js). Instalação nova: "nenhum".
    documentosCnpj: '',
    contratosIc: Object.freeze([]),
    // v0.42.0 (spec trocar-uasg-contratos, R3): UASGs do Contratos.gov.br que a pessoa usa (6 dígitos, vírgula ou espaço).
    // Vazio = usar as que o site oferece na página "Mudar UG".
    uasgsContratos: '',
    // v0.59.1 (spec empenho-mais-antigo-com-saldo, D3): contratos sem a regra do empenho mais antigo, um por linha (texto).
    contratosSemMaisAntigo: '63/2024',
    // v0.40.0 (etapa 2b, D43): caixas da janela das notas guardadas por processo { processo, sicaf, simples, tcu, anexo }.
    caixasPorProcesso: Object.freeze([]),
    // v0.43.0 (spec ordens-bancarias): Ordens Bancárias nos processos: "automatica" (só na CEF), "sempre" ou "desligada";
    // incluir sem pedir confirmação (D14) e concluir os processos depois de incluir (D15), as duas desligadas.
    ordensBancarias: 'automatica',
    ordensBancariasSemConfirmar: false,
    // v0.56.2: ler o PDF das Ordens Bancárias também ao arrastar arquivos para a árvore ou para um documento em branco (desligado: só o botão "Ordens Bancárias" lê).
    ordensBancariasArrastar: false,
    // v0.44.0 (spec ordens-bancarias-conclusao, D8): fora da página de configurações; o valor guardado é ignorado.
    ordensBancariasConcluir: false,
    // v0.60.3: janelinha "Consultar Saldo Empenho" no Contratos.gov.br. v0.60.6: ligada de início; só aparece com a permissão do site.
    consultarSaldoEmpenho: true,
    // v0.44.0 (spec mensagens-console, R6): botões "Copiar diagnóstico" e "Apagar diagnóstico" na janela do ícone.
    diagnostico: false,
    // v0.55.6: mensagens da extensão no console do navegador (comum/registro.js).
    debug: false,
    // v0.56.0 (spec nomes-situacoes-apropriacao, D4): "código - nome" nas listas "Situação" da apropriação do Contratos.gov.br.
    situacoesApropriacao: true,
    // v0.56.0 (etapa 5, D6, D7): nome da empresa de cada NP/DD { codigo, nome } e "nomeados primeiro" na janela de apropriação.
    nomesApropriacao: Object.freeze([]),
    nomeadosPrimeiro: false,
    unidades: Object.freeze([])
  })

  // Junta o que o usuário gravou com os padrões; opções que não existem mais são ignoradas.
  // v0.31.1: opções que mudaram de nome; quem já tinha ligado com o nome antigo continua com ela ligada.
  // v0.43.0: "timbre" passou a se chamar "cabeçalho" (pedido do usuário, 03/12/2026).
  const NOMES_ANTIGOS = { copiaAutomatica: 'salvamentoAutomatico', conferirTimbre: 'conferirCabecalho' }
  const copiarItem = item => !item || typeof item !== 'object' ? item
    : Object.fromEntries(Object.entries(item).map(([nome, valor]) => [nome, Array.isArray(valor) ? [...valor] : valor]))
  function comPadroes (gravadas) {
    const resultado = { ...PADROES }
    for (const [antigo, novo] of Object.entries(NOMES_ANTIGOS)) {
      if (gravadas && antigo in gravadas && !(novo in gravadas)) gravadas = { ...gravadas, [novo]: gravadas[antigo] }
    }
    // v0.55.0 (D2): "Sempre ligada" saiu do SICAF e Simples; quem tinha essa escolha passa para "Automática" e a
    // consulta de habilitação (a mesma equipe) fica "Sempre ligada", se a pessoa ainda não escolheu a dela.
    if (gravadas && gravadas.incluirSicaf === 'sempre') {
      gravadas = { ...gravadas, incluirSicaf: 'automatica' }
      if (!('consultarHabilitacao' in gravadas)) gravadas.consultarHabilitacao = 'sempre'
    }
    for (const chave of Object.keys(PADROES)) {
      if (gravadas && chave in gravadas) resultado[chave] = gravadas[chave]
      // v0.26.0: listas são copiadas, para não mexer no padrão.
      // v0.63.0: os itens também, com as listas de dentro (os tipos de um envio).
      if (Array.isArray(resultado[chave])) resultado[chave] = resultado[chave].map(copiarItem)
    }
    return resultado
  }

  // Leitura e gravação no navegador (só existe dentro da extensão; Chrome usa "chrome").
  const navegador = () => raiz.browser || raiz.chrome
  async function lerConfiguracoes () {
    const { configuracoes } = await navegador().storage.local.get('configuracoes')
    return comPadroes(configuracoes)
  }
  // v0.57.2: roda funcao(opcoes) com as configurações lidas de novo sempre que mudarem (antes, o mesmo ouvinte em cada arquivo).
  function quandoMudarem (funcao) {
    navegador().storage.onChanged.addListener(async (mudou, area) => {
      if (area === 'local' && mudou.configuracoes) funcao(await lerConfiguracoes())
    })
  }
  async function gravarConfiguracoes (configuracoes) {
    await navegador().storage.local.set({ configuracoes: comPadroes(configuracoes) })
  }

  // v0.27.2 (spec base-e-sei, etapa 5; D5): cópia das configurações num arquivo, para guardar ou passar a um
  // colega. Vai tudo o que está em "configuracoes" (inclusive "Minhas unidades" e as regras do tipo pelo
  // nome do arquivo); permissões do navegador não vão (cada pessoa permite no próprio navegador).
  const MARCA_ARQUIVO = 'extensao-ifto-configuracoes'
  function paraArquivo (configuracoes, versao = '', agora = new Date()) {
    return JSON.stringify({ marca: MARCA_ARQUIVO, versao, data: agora.toISOString(), configuracoes: comPadroes(configuracoes) }, null, 2)
  }
  // Nome do arquivo: configuracoes-extensao-ifto-2026-11-18.json
  function nomeDaCopia (agora = new Date()) {
    const dois = doisDigitos
    return `configuracoes-extensao-ifto-${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}.json`
  }
  // v0.55.1: escolhas aceitas num arquivo importado ("sempre" do SICAF é antiga e comPadroes a troca).
  const TRES = ['automatica', 'sempre', 'desligada']
  const ESCOLHAS = { externoNivel: ['publico', 'restrito'], externoFormato: ['nato', 'digitalizado'], incluirSicaf: TRES, listaAssinaturas: TRES, minutaEdital: TRES, conferirNotaSite: TRES, siteDaNota: ['aba', 'janela', 'embutida'], lerNotaImagem: TRES, conferirNotaAteste: TRES, ordensBancarias: TRES, consultarHabilitacao: TRES, comprasIfto: TRES, enviarEmpenhos: TRES }
  const ehSimples = valor => ['string', 'number', 'boolean'].includes(typeof valor) || valor === null
  const itemValido = item => Boolean(item) && typeof item === 'object' && !Array.isArray(item) && Object.values(item).every(valor => Array.isArray(valor) ? valor.every(ehSimples) : ehSimples(valor))
  // Lê o arquivo: só aceita o arquivo da extensão; cada opção só entra se for do mesmo tipo do padrão (sim/não,
  // texto ou lista); opções que não existem nesta versão são ignoradas. Erro com texto simples para a pessoa.
  function doArquivo (texto) {
    let lido
    try { lido = JSON.parse(String(texto || '').replace(/^﻿/, '')) } catch (erro) { lido = null }
    if (!lido || typeof lido !== 'object' || lido.marca !== MARCA_ARQUIVO || !lido.configuracoes || typeof lido.configuracoes !== 'object') {
      throw new Error('Este arquivo não é uma cópia das configurações da extensão. Escolha o arquivo baixado em "Baixar cópia das configurações".')
    }
    const aceitas = {}
    const ignoradas = []
    const gravadas = { ...lido.configuracoes }
    for (const [antigo, novo] of Object.entries(NOMES_ANTIGOS)) if (antigo in gravadas && !(novo in gravadas)) gravadas[novo] = gravadas[antigo]
    for (const [chave, valor] of Object.entries(gravadas)) {
      if (!(chave in PADROES)) continue
      const padrao = PADROES[chave]
      const mesmoTipo = Array.isArray(padrao)
        ? Array.isArray(valor) && valor.every(itemValido)
        : typeof valor === typeof padrao && (!ESCOLHAS[chave] || ESCOLHAS[chave].includes(valor))
      if (mesmoTipo) aceitas[chave] = valor
      else ignoradas.push(chave)
    }
    return { configuracoes: comPadroes(aceitas), ignoradas, versao: String(lido.versao || ''), data: String(lido.data || '') }
  }

  const api = { PADROES, comPadroes, lerConfiguracoes, quandoMudarem, gravarConfiguracoes, paraArquivo, nomeDaCopia, doArquivo }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { configuracoes: api })
})(globalThis)
