// v0.60.0 (spec certidoes-sicaf): certidões do PDF "Situação do Fornecedor" do SICAF, sem depender da página.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const ajudas = nodejs ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const sicaf = nodejs ? require('./sicaf.js') : raiz.ExtensaoIFTO.sicaf
  const sei = nodejs ? require('./sei.js') : raiz.ExtensaoIFTO.sei
  const enviarEmail = nodejs ? require('./enviar-email.js') : raiz.ExtensaoIFTO.enviarEmail
  const { listaEmTexto, extrairEmails, palavrasDoNome, semAcento, semRepetir, semNumeroSei } = ajudas

  // Certidões com a data na própria linha (o pdf.js nem sempre escreve "Validade:" nela).
  const NOMES_DAS_LINHAS = ['Receita Federal e PGFN', 'FGTS', 'Trabalhista', 'Receita Estadual/Distrital', 'Receita Municipal']
  const QUALIFICACAO = 'Qualificação Econômico-Financeira'
  const DATA = /\d{2}\/\d{2}\/\d{4}/
  const primeiraData = texto => (DATA.exec(texto) || [''])[0]

  // Devolve { emitidoEm, certidoes: [{ nome, validade }], temVencidas } ('' = data não lida). v0.65.0 (S11, E5):
  // marcada = "(*)", vencida quando o SICAF foi emitido; isento = sem certidão a vencer; temVencidas = a frase do SICAF.
  const marcas = trecho => ({ ...(/\(\*\)/.test(trecho) && { marcada: true }), ...(/\(Isento\)/i.test(trecho) && { isento: true }) })
  function lerCertidoes (texto) {
    const linhas = String(texto || '').split('\n').map(linha => linha.replace(/\s+/g, ' ').trim())
    const certidoes = []
    for (const nome of NOMES_DAS_LINHAS) {
      const linha = linhas.find(outra => outra.startsWith(nome))
      if (linha !== undefined) certidoes.push({ nome, validade: primeiraData(linha), ...marcas(linha) })
    }
    // Nível VI: o título numa linha e "30/06/2027 Validade:" na seguinte.
    const inicio = linhas.findIndex(linha => linha.startsWith('VI - ' + QUALIFICACAO))
    if (inicio >= 0) {
      const fim = linhas.findIndex((linha, i) => i > inicio && linha.startsWith('Declara'))
      const trecho = linhas.slice(inicio, fim < 0 ? undefined : fim).join(' ')
      certidoes.push({ nome: QUALIFICACAO, validade: primeiraData(trecho), ...marcas(trecho) })
    }
    const emitidoEm = (/Emitido em:\s*(\d{2}\/\d{2}\/\d{4})/.exec(String(texto || '')) || [])[1] || ''
    const temVencidas = /assinalado\(s\)\s+com\s+\S?\*\S?\s+est/i.test(linhas.join(' '))
    return { emitidoEm, certidoes, temVencidas }
  }

  // "31/12/2026" → "20261231", para comparar.
  const ordem = data => data.split('/').reverse().join('')
  // hoje: "dd/mm/aaaa". A data de hoje ainda vale. Devolve { vencidas, semData } (nomes sem data legível).
  function certidoesVencidas (certidoes, hoje) {
    const lista = certidoes || []
    if (!lista.length) return { vencidas: [], semData: ['das certidões'] }
    return {
      vencidas: lista.filter(certidao => certidao.validade && ordem(certidao.validade) < ordem(hoje)),
      semData: lista.filter(certidao => !certidao.validade && !certidao.isento).map(certidao => certidao.nome)
    }
  }

  // S11: as vencidas na data em que o SICAF foi emitido. Sem a frase dele, nenhuma; com a frase e sem "(*)" lido, as de
  // data anterior à emissão.
  function vencidasNaEmissao ({ certidoes, emitidoEm, temVencidas }) {
    if (!temVencidas) return []
    const marcadas = certidoes.filter(certidao => certidao.marcada)
    const vencidas = marcadas.length ? marcadas : emitidoEm ? certidoesVencidas(certidoes, emitidoEm).vencidas : []
    return vencidas.map(({ nome, validade }) => ({ nome, validade }))
  }

  // Avisos da janela de confirmação: vermelho (vencida) e amarelo (não deu para ler); '' sem o que dizer.
  function avisosDeCertidoes ({ vencidas, semData }) {
    return {
      vermelho: vencidas.length ? 'Certidão vencida: ' + vencidas.map(certidao => `${certidao.nome} (${certidao.validade})`).join(', ') + '.' : '',
      amarelo: semData.length ? `Não consegui ler a validade: ${listaEmTexto(semData)}. Confira no PDF.` : ''
    }
  }
  const O_QUE_FAZER = 'O pagamento pode seguir; notifique a empresa (IN 3/2018, art. 31).'

  // ---------- Endereços nos documentos do processo ----------
  const DO_IFTO = /@([\w-]+\.)*ifto\.edu\.br$/i
  const doIfto = email => DO_IFTO.test(String(email || '').trim())
  const daEmpresa = (cnpj, empresa) => sicaf.raizDoCnpj(cnpj) === sicaf.raizDoCnpj(empresa.cnpj)
  const enderecosDoTexto = texto => extrairEmails(texto).filter(email => !DO_IFTO.test(email))
  // O nome inteiro da empresa, com 2 ou mais palavras que contam, todas e na ordem. Um sobrenome só não basta.
  function nomeCitado (nome, texto) {
    const procurado = palavrasDoNome(nome)
    if (procurado.length < 2) return false
    return (' ' + palavrasDoNome(texto).join(' ') + ' ').includes(' ' + procurado.join(' ') + ' ')
  }
  const certo = email => ({ email, marcado: true, motivo: '' })
  const incerto = (email, motivo) => ({ email, marcado: false, motivo })
  const DE_OUTRA_EMPRESA = 'e-mail de outra empresa'
  const EMPENHO_DE_OUTRA = 'empenho de outra empresa'
  const SO_O_NOME = 'só o nome da empresa aparece'

  // O e-mail que o SICAF guarda é o da própria empresa.
  const DO_SICAF = 'SICAF'
  const enderecosDoSicaf = emails => enderecosDoTexto((emails || []).join(' ')).map(certo)

  // v0.60.20 (revisão): só vem marcado o endereço escrito junto do CNPJ da empresa, sem um servidor no meio. Nas
  // solicitações e atas salvas, os dois ficam a menos de 200 letras.
  const PERTO = 300
  const DE_SERVIDOR = /\b(fiscal|gestora?) (d[oea]|tecnic|administrativ|substitut)|\b(servidora?|requisitante|solicitante)\b/i
  const CNPJ_ESCRITO = /\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/
  function juntoDoCnpj (texto, inicio, fim, empresa) {
    const antes = texto.slice(Math.max(0, inicio - PERTO), inicio)
    const depois = texto.slice(fim, fim + PERTO)
    const daqui = trecho => sicaf.cnpjsDaNota(trecho).some(cnpj => daEmpresa(cnpj, empresa))
    if (daqui(antes)) return !DE_SERVIDOR.test(semAcento(antes.split(CNPJ_ESCRITO).pop()))
    return daqui(depois)
  }

  // Documento que não é e-mail: cada endereço é do último CNPJ de empresa escrito antes dele (o do IFTO não conta).
  function enderecosDoDocumento (texto, empresa) {
    const tudo = String(texto || '')
    const minusculas = tudo.toLowerCase()
    const posicoes = []
    for (const email of enderecosDoTexto(tudo)) {
      for (let i = minusculas.indexOf(email.toLowerCase()); i >= 0; i = minusculas.indexOf(email.toLowerCase(), i + 1)) posicoes.push({ email, i })
    }
    posicoes.sort((a, b) => a.i - b.i)
    const todos = sicaf.cnpjsDaNota(tudo)
    let dono = ''
    let fim = 0
    const achados = posicoes.map(({ email, i }) => {
      const antes = sicaf.cnpjsDaNota(tudo.slice(fim, i))
      if (antes.length) dono = antes[antes.length - 1]
      fim = i + email.length
      const deQuem = dono || (todos.length === 1 ? todos[0] : '')
      if (deQuem && !daEmpresa(deQuem, empresa)) return incerto(email, DE_OUTRA_EMPRESA)
      if (deQuem) return juntoDoCnpj(tudo, i, fim, empresa) ? certo(email) : incerto(email, 'longe do CNPJ da empresa')
      if (todos.length) return incerto(email, 'não sei de qual empresa é')
      return incerto(email, nomeCitado(empresa.nome, tudo) ? SO_O_NOME : 'o documento não cita esta empresa')
    })
    return semRepetir(achados.sort((a, b) => b.marcado - a.marcado), achado => achado.email.toLowerCase())
  }

  // CNPJ no nome do anexo do empenho ("..._v002_<CNPJ>_<data e hora>.pdf"); em outro formato, qualquer CNPJ que
  // não seja uma data e hora.
  const DATA_E_HORA = /^20\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])([01]\d|2[0-3])[0-5]\d[0-5]\d$/
  function cnpjsDoAnexo (nome) {
    const noLugar = /_v\d{3}_(\d{14})_/i.exec(String(nome || ''))
    if (noLugar && ajudas.cnpjValido(noLugar[1])) return sicaf.ehDoIfto(noLugar[1]) ? [] : [noLugar[1]]
    return sicaf.cnpjsDaNota(String(nome || '').replace(/_/g, ' ')).filter(cnpj => !DATA_E_HORA.test(cnpj))
  }
  // Página de um e-mail enviado (texto em linhas): destinatários ("Para"), anexos e o texto todo.
  function lerEmailEnviado (texto) {
    const tudo = String(texto || '')
    const para = (/Para\s*:([\s\S]*?)\n\s*Assunto\s*:/i.exec(tudo) || [])[1] || ''
    const lista = (/\n\s*Anexos\s*:([\s\S]*)$/i.exec(tudo) || [])[1] || ''
    const anexos = lista.split('\n').map(linha => linha.trim()).filter(linha => /\.\w{2,5}$/.test(linha))
    const data = (/Data de Envio\s*:\s*(\d{2}\/\d{2}\/\d{4})/i.exec(tudo) || [])[1] || ''
    // v0.66.0: no SEI real o assunto vem na linha depois de "Assunto :"; "Mensagem :" logo depois = sem assunto.
    const escrito = ((/Assunto\s*:[ \t]*(?:\n[ \t]*)?([^\n]*)/i.exec(tudo) || [])[1] || '').trim()
    const assunto = /^Mensagem\s*:/i.test(escrito) ? '' : escrito
    return { para, anexos, data, assunto, texto: tudo }
  }
  // S11: e-mail enviado fora do SEI e posto como PDF: a data de envio também por extenso ("23 de dez. de 2026").
  const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  function lerEmailEmPdf (texto) {
    const email = lerEmailEnviado(texto)
    if (email.data) return { ...email, anexos: [] }
    const enviado = (/(?:Enviad[oa]|Data|Date)[^\n]{0,40}?(\d{2}\/\d{2}\/\d{4})/i.exec(email.texto) || [])[1]
    const extenso = /(\d{1,2}) de (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.? de (\d{4})/i.exec(email.texto)
    const porExtenso = extenso ? `${ajudas.doisDigitos(extenso[1])}/${ajudas.doisDigitos(MESES_CURTOS.indexOf(extenso[2].toLowerCase()) + 1)}/${extenso[3]}` : ''
    return { ...email, anexos: [], data: enviado || porExtenso }
  }
  // S11: e-mail sobre as certidões vencidas ("SICAF" ou "certidão vencida"), mandado no dia do SICAF (desde) ou depois,
  // à empresa: pelo CNPJ do texto ou dos anexos; sem CNPJ, pelo nome inteiro.
  const SOBRE_VENCIDAS = /\bsicaf\b|certid(?:ao|oes) vencidas?/i
  function emailSobreVencidas (email, empresa, desde) {
    if (!email.data || !desde || ordem(email.data) < ordem(desde)) return false
    if (!SOBRE_VENCIDAS.test(semAcento(`${email.assunto}\n${email.texto}`))) return false
    const cnpjs = cnpjsDoEmail(email)
    return cnpjs.length ? cnpjs.some(cnpj => daEmpresa(cnpj, empresa)) : nomeCitado(empresa.nome, email.texto)
  }
  // Os anexos com o endereço para baixar: [{ nome, link }].
  function anexosDoHtml (html) {
    return [...String(html || '').matchAll(/<a\b[^>]*\bhref="([^"]*acao=documento_download_anexo[^"]*)"[^>]*>([^<]*)<\/a>/gi)]
      .map(achado => ({ link: achado[1].replace(/&amp;/g, '&'), nome: ajudas.textoDoHtml(achado[2]).trim() }))
  }
  // CNPJs que o e-mail traz (texto e nomes dos anexos); sem nenhum, o empenho decide.
  const cnpjsDoEmail = email => semRepetir([...sicaf.cnpjsDaNota(email.texto), ...email.anexos.flatMap(cnpjsDoAnexo)])
  // Empenhos do texto e dos nomes dos anexos ("_" e "-" viram espaço).
  const empenhosDoEmail = email => semRepetir(sicaf.empenhosDoTexto([email.texto, ...email.anexos.map(nome => nome.replace(/[_-]/g, ' '))].join('\n')))
  // Números do nome de um anexo que podem ser o número SEI de um documento da árvore.
  const numerosSeiDoAnexo = nome => String(nome || '').split(/[_\s.-]+/).filter(parte => /^\d{6,8}$/.test(parte))
  // De quem é um empenho pelos CNPJs que o citam: 'desta', 'outra' ou '' (não deu para saber).
  function donoDoEmpenho (cnpjs, empresa) {
    const raizes = semRepetir((cnpjs || []).filter(Boolean).map(sicaf.raizDoCnpj))
    if (raizes.length !== 1) return ''
    return raizes[0] === sicaf.raizDoCnpj(empresa.cnpj) ? 'desta' : 'outra'
  }
  // E-mail enviado, a primeira resposta vale: CNPJ no texto ou no anexo; o empenho (empenhos: [{ numero, deQuem }]);
  // o nome inteiro da empresa. v0.60.20: com mais de uma empresa no e-mail, ou só o nome, nada vem marcado. Devolve { enderecos, empenho } (empenho: o número que decidiu, ou '').
  function enderecosDoEmail (email, empresa, empenhos = []) {
    const enderecos = enderecosDoTexto(email.para)
    const resposta = (lista, empenho = '') => ({ enderecos: lista, empenho })
    const semMarcar = (motivo, empenho) => resposta(enderecos.map(endereco => incerto(endereco, motivo)), empenho)
    const VARIAS = 'o e-mail cita mais de uma empresa'
    const cnpjs = cnpjsDoEmail(email)
    if (cnpjs.length) {
      if (cnpjs.every(cnpj => daEmpresa(cnpj, empresa))) return resposta(enderecos.map(certo))
      return semMarcar(cnpjs.some(cnpj => daEmpresa(cnpj, empresa)) ? VARIAS : DE_OUTRA_EMPRESA)
    }
    const meu = empenhos.find(empenho => empenho.deQuem === 'desta')
    const deOutra = empenhos.some(empenho => empenho.deQuem === 'outra')
    if (meu) return deOutra ? semMarcar(VARIAS, meu.numero) : resposta(enderecos.map(certo), meu.numero)
    if (deOutra) return semMarcar(EMPENHO_DE_OUTRA)
    return semMarcar(nomeCitado(empresa.nome, email.texto) ? SO_O_NOME : 'o e-mail não cita esta empresa')
  }

  // origens: [{ origem, enderecos }]. Cada endereço aparece uma vez, marcado se algum lugar disser que é desta empresa e
  // nenhum disser que é de outra (v0.60.20). O endereço que veio do SICAF vale sempre.
  function juntarEnderecos (origens) {
    const juntos = new Map()
    for (const { origem, enderecos } of origens) {
      for (const { email, marcado, motivo } of enderecos) {
        const chave = email.toLowerCase()
        const ja = juntos.get(chave) || { email, marcado: false, motivo, origens: [] }
        const deOutra = lugar => lugar === DE_OUTRA_EMPRESA || lugar === EMPENHO_DE_OUTRA
        if (origem === DO_SICAF) Object.assign(ja, { marcado: true, motivo: '' })
        else if (ja.origens.includes(DO_SICAF)) ja.motivo = ''
        else if (deOutra(motivo)) Object.assign(ja, { marcado: false, motivo })
        else if (marcado && !deOutra(ja.motivo)) Object.assign(ja, { marcado: true, motivo: '' })
        if (!ja.origens.includes(origem)) ja.origens.push(origem)
        juntos.set(chave, ja)
      }
    }
    return [...juntos.values()]
  }

  // v0.62.0: como os documentos são reconhecidos pelo nome na árvore (sem acento, sem maiúsculas, um espaço só).
  // O SEI também escreve "Ata Registro de Preços" (sem "de") e "Ata de Registro de Preço".
  const NOMES_NA_ARVORE = {
    ata: /ata (de )?registro de precos?|ata[_ ]externa/,
    edital: /^edital/,
    termo: /^termo de referencia/,
    pedido: /pedido de aquisicao/,
    solicitacao: /solicitacao de nota de empenho/,
    proposta: /^proposta/,
    aviso: /^aviso de (dispensa|contratacao direta)/
  }
  const nomeSimples = rotulo => semAcento(semNumeroSei(rotulo)).toLowerCase().replace(/\s+/g, ' ').trim()
  // Documentos do processo em que procurar e-mails (D5): a opção que liga cada tipo.
  const DOCUMENTOS_COM_EMAIL = [
    { opcao: 'emailDocsSolicitacao', nome: NOMES_NA_ARVORE.solicitacao },
    { opcao: 'emailDocsPedido', nome: NOMES_NA_ARVORE.pedido },
    { opcao: 'emailDocsAta', nome: NOMES_NA_ARVORE.ata }
  ]
  // O e-mail enviado é reconhecido pelo ícone da árvore (um arquivo externo pode se chamar "E-mail …").
  function ehDocumentoComEmail (doc, opcoes) {
    if (doc.email) return Boolean(opcoes.emailDocsEnviados)
    const rotulo = nomeSimples(doc.rotulo)
    return DOCUMENTOS_COM_EMAIL.some(tipo => opcoes[tipo.opcao] && tipo.nome.test(rotulo))
  }

  // ---------- Sicaf recém-incluído ----------
  // O SEI pode devolver o link do documento que estava aberto: o id só vale se for novo ou de um documento em branco
  // preenchido; senão, o documento novo da árvore com o nome deste item. '' se não der para saber.
  function idDoSicafIncluido (item, salvo, idsDeAntes, documentosDeAgora) {
    if (item.emBranco) return String(item.emBranco.id)
    const antes = new Set((idsDeAntes || []).map(String))
    if (salvo && salvo.id && !antes.has(String(salvo.id))) return String(salvo.id)
    const idsNovos = sei.novosNaArvore(idsDeAntes, (documentosDeAgora || []).map(doc => doc.id))
    const novos = (documentosDeAgora || []).filter(doc => idsNovos.includes(String(doc.id)) && doc.rotulo.startsWith(item.tipo) && doc.rotulo.includes(item.nomeArvore))
    return novos.length === 1 ? String(novos[0].id) : ''
  }

  // ---------- E-mail para a empresa ----------
  const MODELO_DO_EMAIL = `SICAF com certidão vencida - {empresa}

Prezado fornecedor, {saudacao}.

Informamos que, na consulta ao SICAF feita em {data}, a empresa {empresa}, CNPJ {cnpj}, está com certidão vencida (SICAF em anexo):

{certidoes}

Assim, em atendimento à legislação vigente (art. 31, I, da IN SEGES/MP nº 3/2018, art. 8º, § 2º, da IN SEGES/ME nº 77/2022 e art. 92, XVI, da Lei nº 14.133/2021), solicitamos que, no prazo de 5 (cinco) dias úteis, a contar do recebimento deste e-mail, a empresa atualize as certidões no SICAF ou apresente defesa.

Favor responder para {resposta} com o SICAF atualizado.

Atenciosamente,
{assinatura}`
  const CAMPOS_DO_MODELO = ['empresa', 'saudacao', 'data', 'cnpj', 'certidoes', 'resposta', 'assinatura']
  const camposDesconhecidos = modelo => enviarEmail.camposForaDaLista(modelo, CAMPOS_DO_MODELO)
  const saudacao = hora => hora < 12 ? 'bom dia' : hora < 18 ? 'boa tarde' : 'boa noite'

  // v0.60.11: e-mail do setor (resposta e cópia): o das configurações do aviso ou o da unidade em "Minhas unidades".
  const emailDoSetor = (escolhido, unidade) => String(escolhido || '').trim() || (unidade && unidade.email) || ''
  // A cópia vem marcada e por último; endereço do setor que já veio do processo não se repete.
  const comCopiaParaOSetor = (enderecos, email) => !email
    ? enderecos
    : [...enderecos.filter(item => item.email.toLowerCase() !== email.toLowerCase()), { email, marcado: true, origens: ['Cópia para o setor'], motivo: '' }]

  // dados: { empresa, cnpj, data, vencidas, hora, resposta, assinatura, unidade }. A 1ª linha do modelo é o assunto.
  function montarEmail (modelo, dados) {
    const valores = {
      empresa: dados.empresa,
      cnpj: ajudas.formatarCnpj(dados.cnpj),
      data: dados.data,
      saudacao: saudacao(dados.hora),
      certidoes: dados.vencidas.map(certidao => `- ${certidao.nome}: vencida em ${certidao.validade}`).join('\n'),
      resposta: dados.resposta || '',
      assinatura: dados.assinatura || dados.unidade || ''
    }
    let texto = String(modelo || '').trim() || MODELO_DO_EMAIL
    // Sem e-mail para resposta, a linha sai: o SEI envia por um endereço que não recebe resposta (v0.60.11).
    if (!valores.resposta) texto = texto.replace(/^.*\{resposta\}.*\n?\n?/gm, '')
    const { assunto, texto: corpo } = enviarEmail.preencherModelo(texto, valores)
    return { assunto, texto: corpo }
  }

  const api = { doIfto, NOMES_NA_ARVORE, nomeSimples, nomeCitado, enderecosDoDocumento, cnpjsDoAnexo, lerEmailEnviado, anexosDoHtml, cnpjsDoEmail, empenhosDoEmail, numerosSeiDoAnexo, donoDoEmpenho, enderecosDoEmail, enderecosDoSicaf, DO_SICAF, juntarEnderecos, ehDocumentoComEmail, idDoSicafIncluido, MODELO_DO_EMAIL, camposDesconhecidos, montarEmail, emailDoSetor, comCopiaParaOSetor, lerCertidoes, certidoesVencidas, vencidasNaEmissao, lerEmailEmPdf, emailSobreVencidas, avisosDeCertidoes, O_QUE_FAZER }
  if (nodejs) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { sicafCertidoes: api })
})(globalThis)
