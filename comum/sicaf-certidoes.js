// v0.60.0 (spec certidoes-sicaf): certidões do PDF "Situação do Fornecedor" do SICAF, sem depender da página.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const ajudas = nodejs ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const sicaf = nodejs ? require('./sicaf.js') : raiz.ExtensaoIFTO.sicaf
  const sei = nodejs ? require('./sei.js') : raiz.ExtensaoIFTO.sei
  const { listaEmTexto, extrairEmails, palavrasDoNome, semAcento, semRepetir, semNumeroSei } = ajudas

  // Certidões com a data na própria linha (o pdf.js nem sempre escreve "Validade:" nela).
  const NOMES_DAS_LINHAS = ['Receita Federal e PGFN', 'FGTS', 'Trabalhista', 'Receita Estadual/Distrital', 'Receita Municipal']
  const QUALIFICACAO = 'Qualificação Econômico-Financeira'
  const DATA = /\d{2}\/\d{2}\/\d{4}/
  const primeiraData = texto => (DATA.exec(texto) || [''])[0]

  // Devolve { emitidoEm, certidoes: [{ nome, validade }] } ('' = data não lida).
  function lerCertidoes (texto) {
    const linhas = String(texto || '').split('\n').map(linha => linha.replace(/\s+/g, ' ').trim())
    const certidoes = []
    for (const nome of NOMES_DAS_LINHAS) {
      const linha = linhas.find(outra => outra.startsWith(nome))
      if (linha !== undefined) certidoes.push({ nome, validade: primeiraData(linha) })
    }
    // Nível VI: o título numa linha e "30/06/2027 Validade:" na seguinte.
    const inicio = linhas.findIndex(linha => linha.startsWith('VI - ' + QUALIFICACAO))
    if (inicio >= 0) {
      const fim = linhas.findIndex((linha, i) => i > inicio && linha.startsWith('Declara'))
      certidoes.push({ nome: QUALIFICACAO, validade: primeiraData(linhas.slice(inicio, fim < 0 ? undefined : fim).join(' ')) })
    }
    const emitidoEm = (/Emitido em:\s*(\d{2}\/\d{2}\/\d{4})/.exec(String(texto || '')) || [])[1] || ''
    return { emitidoEm, certidoes }
  }

  // "31/12/2026" → "20261231", para comparar.
  const ordem = data => data.split('/').reverse().join('')
  // hoje: "dd/mm/aaaa". A data de hoje ainda vale. Devolve { vencidas, semData } (nomes sem data legível).
  function certidoesVencidas (certidoes, hoje) {
    const lista = certidoes || []
    if (!lista.length) return { vencidas: [], semData: ['das certidões'] }
    return {
      vencidas: lista.filter(certidao => certidao.validade && ordem(certidao.validade) < ordem(hoje)),
      semData: lista.filter(certidao => !certidao.validade).map(certidao => certidao.nome)
    }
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

  // O e-mail que o SICAF guarda é o da própria empresa.
  const enderecosDoSicaf = emails => enderecosDoTexto((emails || []).join(' ')).map(certo)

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
      if (deQuem) return daEmpresa(deQuem, empresa) ? certo(email) : incerto(email, 'e-mail de outra empresa')
      if (todos.length) return incerto(email, 'não sei de qual empresa é')
      return nomeCitado(empresa.nome, tudo) ? certo(email) : incerto(email, 'o documento não cita esta empresa')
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
    return { para, anexos, texto: tudo }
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
  // o nome inteiro da empresa. Devolve { enderecos, empenho } (empenho: o número que decidiu, ou '').
  function enderecosDoEmail (email, empresa, empenhos = []) {
    const enderecos = enderecosDoTexto(email.para)
    const resposta = (lista, empenho = '') => ({ enderecos: lista, empenho })
    const cnpjs = cnpjsDoEmail(email)
    if (cnpjs.length) {
      if (cnpjs.some(cnpj => daEmpresa(cnpj, empresa))) return resposta(enderecos.map(certo))
      return resposta(enderecos.map(endereco => incerto(endereco, 'e-mail de outra empresa')))
    }
    const meu = empenhos.find(empenho => empenho.deQuem === 'desta')
    if (meu) return resposta(enderecos.map(certo), meu.numero)
    if (empenhos.some(empenho => empenho.deQuem === 'outra')) return resposta(enderecos.map(endereco => incerto(endereco, 'empenho de outra empresa')))
    if (nomeCitado(empresa.nome, email.texto)) return resposta(enderecos.map(certo))
    return resposta(enderecos.map(endereco => incerto(endereco, 'o e-mail não cita esta empresa')))
  }

  // origens: [{ origem, enderecos }]. Cada endereço aparece uma vez, marcado se algum lugar disser que é desta empresa.
  function juntarEnderecos (origens) {
    const juntos = new Map()
    for (const { origem, enderecos } of origens) {
      for (const { email, marcado, motivo } of enderecos) {
        const chave = email.toLowerCase()
        const ja = juntos.get(chave) || { email, marcado: false, motivo, origens: [] }
        if (marcado) Object.assign(ja, { marcado: true, motivo: '' })
        if (!ja.origens.includes(origem)) ja.origens.push(origem)
        juntos.set(chave, ja)
      }
    }
    return [...juntos.values()]
  }

  // Documentos do processo em que procurar e-mails (D5): a opção que liga cada tipo.
  const DOCUMENTOS_COM_EMAIL = [
    { opcao: 'emailDocsSolicitacao', nome: /solicitacao de nota de empenho/ },
    { opcao: 'emailDocsPedido', nome: /pedido de aquisicao/ },
    { opcao: 'emailDocsAta', nome: /ata de registro de precos|ata[_ ]externa/ }
  ]
  // O e-mail enviado é reconhecido pelo ícone da árvore (um arquivo externo pode se chamar "E-mail …").
  function ehDocumentoComEmail (doc, opcoes) {
    if (doc.email) return Boolean(opcoes.emailDocsEnviados)
    const rotulo = semAcento(semNumeroSei(doc.rotulo)).toLowerCase()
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
  const camposDesconhecidos = modelo => semRepetir([...String(modelo || '').matchAll(/\{([^{}\s]+)\}/g)].map(achado => achado[1]).filter(campo => !CAMPOS_DO_MODELO.includes(campo)))
  const saudacao = hora => hora < 12 ? 'bom dia' : hora < 18 ? 'boa tarde' : 'boa noite'
  const LIMITE_DO_ASSUNTO = 250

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
    texto = texto.replace(/\{(\w+)\}/g, (inteiro, campo) => campo in valores ? valores[campo] : inteiro)
    const [assunto, ...resto] = texto.split('\n')
    return { assunto: assunto.trim().slice(0, LIMITE_DO_ASSUNTO), texto: resto.join('\n').trim() }
  }

  const api = { nomeCitado, enderecosDoDocumento, cnpjsDoAnexo, lerEmailEnviado, anexosDoHtml, cnpjsDoEmail, empenhosDoEmail, numerosSeiDoAnexo, donoDoEmpenho, enderecosDoEmail, enderecosDoSicaf, juntarEnderecos, ehDocumentoComEmail, idDoSicafIncluido, MODELO_DO_EMAIL, camposDesconhecidos, montarEmail, emailDoSetor, comCopiaParaOSetor, lerCertidoes, certidoesVencidas, avisosDeCertidoes, O_QUE_FAZER }
  if (nodejs) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { sicafCertidoes: api })
})(globalThis)
