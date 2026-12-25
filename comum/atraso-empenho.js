// v0.66.0 (spec enviar-empenhos-fornecedores, etapa 9): entregas atrasadas, sem depender da página. O prazo é de 30
// dias do primeiro envio do empenho; a pessoa pode corrigir a data e sempre decide o que cobrar. "Hoje" é parâmetro.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const ajudas = nodejs ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const sicaf = nodejs ? require('./sicaf.js') : raiz.ExtensaoIFTO.sicaf
  const certidoes = nodejs ? require('./sicaf-certidoes.js') : raiz.ExtensaoIFTO.sicafCertidoes
  const envio = nodejs ? require('./envio-empenho.js') : raiz.ExtensaoIFTO.envioEmpenho
  const enviarEmail = nodejs ? require('./enviar-email.js') : raiz.ExtensaoIFTO.enviarEmail
  const { diaDoCalendario, dataDoDia, valorDeCentavos, listaEmTexto } = ajudas

  const PRAZO_EM_DIAS = 30
  const DIAS_ENTRE_COBRANCAS = 15
  const UM_ANO = 365 * 24 * 60 * 60 * 1000
  const NAO_CONFERIDA = 'Não consegui conferir a entrega.'

  // O último dia: 30 dias depois do envio, sem contar o dia do envio; sábado e domingo passam para a segunda.
  function ultimoDiaDoPrazo (enviadoEm) {
    let dia = diaDoCalendario(enviadoEm)
    if (dia === null) return ''
    dia += PRAZO_EM_DIAS
    const semana = new Date(dia * 86400000).getUTCDay()
    return dataDoDia(dia + (semana === 6 ? 2 : semana === 0 ? 1 : 0))
  }

  // O primeiro envio começa a contagem, também quando o empenho foi enviado novamente.
  const primeiroEnvio = envios => [...envios].sort((a, b) => diaDoCalendario(a.data) - diaDoCalendario(b.data) || a.ordem - b.ordem)[0]
  // O último dia já passou? Com data não lida, false (não dá para contar).
  const prazoVencido = (envios, hoje) => envios.every(email => diaDoCalendario(email.data) !== null) &&
    diaDoCalendario(hoje) > diaDoCalendario(ultimoDiaDoPrazo(primeiroEnvio(envios).data))

  // ---------- Cobrança já enviada ----------
  const inicioDoAssunto = modelo => certidoes.nomeSimples(String(modelo || '').trim().split('\n')[0].split('{')[0])
  // O assunto é de uma cobrança? Começa com "Atraso na entrega" ou como o modelo de agora, até o primeiro campo (só
  // com 10 letras ou mais, e se não for o começo do e-mail do empenho).
  function assuntoDeCobranca (assunto, { modelo = '', modeloDoEmpenho = '' } = {}) {
    const escrito = certidoes.nomeSimples(assunto)
    if (escrito.startsWith('atraso na entrega')) return true
    const inicio = inicioDoAssunto(modelo || MODELO_DO_ATRASO)
    return inicio.length >= 10 && !inicioDoAssunto(modeloDoEmpenho || envio.MODELO_DO_EMPENHO).startsWith(inicio) && escrito.startsWith(inicio)
  }

  // ---------- Documentos da árvore ----------
  const nomeDe = doc => certidoes.nomeSimples(doc.rotulo)
  const ehExterno = doc => Boolean(doc.temArquivo) && !doc.feitoNoSei && !doc.email
  // Boleto tem número próprio e não prova a entrega.
  const ehNotaDeEntrega = doc => ehExterno(doc) && sicaf.tipoNaArvore(doc.rotulo) === 'nota' && !nomeDe(doc).startsWith('boleto')
  const ehResposta = doc => ehExterno(doc) && !ehNotaDeEntrega(doc) && /^e-?mail|resposta|prorrogacao|mais prazo|justificativa/.test(nomeDe(doc))
  const ehNotificacao = doc => Boolean(doc.feitoNoSei) && !doc.email && nomeDe(doc).startsWith('notificacao')

  // A resposta é desta empresa: o CNPJ, o nome inteiro ou um endereço dela no texto.
  function respostaDaEmpresa (texto, empresa, enderecos = []) {
    const escrito = String(texto || '').toLowerCase()
    return sicaf.cnpjsDaNota(texto).some(cnpj => envio.mesmaRaizDeCnpj(cnpj, empresa.cnpj)) ||
      certidoes.nomeCitado(empresa.nome, texto) || enderecos.some(email => escrito.includes(email.toLowerCase()))
  }

  // A nota é da empresa? 'sim' | 'nao' | 'talvez' (sem CNPJ lido nem nome na árvore).
  function notaDaEmpresa (nota, empresa) {
    if (nota.cnpj) return envio.mesmaRaizDeCnpj(nota.cnpj, empresa.cnpj) ? 'sim' : 'nao'
    if (nota.nome) return sicaf.nomesParecidos(nota.nome, empresa.nome) ? 'sim' : 'nao'
    return 'talvez'
  }

  // As notas fiscais deste empenho incluídas depois do envio. unico: a empresa só tem este empenho enviado.
  // Devolve { soma (centavos), semNumero: [números das notas sem empenho], naoLida }.
  function notasDoEmpenho (empenho, notas, { depoisDe, unico }) {
    const vistas = new Set()
    const resultado = { soma: 0, semNumero: [], naoLida: false }
    for (const nota of notas) {
      if (nota.ordem <= depoisDe || (nota.empenho && nota.empenho !== empenho.numero)) continue
      if (!nota.empenho) {
        const dona = notaDaEmpresa(nota, { cnpj: empenho.cnpj, nome: empenho.empresa })
        if (dona === 'nao') continue
        if (dona === 'talvez' || nota.valorCentavos == null) { resultado.naoLida = true; continue }
        if (!unico) { resultado.semNumero.push(nota.numero || 'sem número'); continue }
      } else if (nota.valorCentavos == null) { resultado.naoLida = true; continue }
      // A fatura que repete o número e o valor de uma nota não é somada novamente.
      const chave = nota.numero ? `${ajudas.semZeros(nota.numero)}:${nota.valorCentavos}` : nota.id
      if (!vistas.has(chave)) resultado.soma += nota.valorCentavos
      vistas.add(chave)
    }
    return resultado
  }

  // A situação da entrega de um empenho já enviado. empenho: { numero, cnpj, empresa (nome), valorCentavos };
  // envios: os e-mails com o PDF dele para fora do IFTO, [{ data, assunto, ordem }]. dados: notas
  // [{ id, ordem, numero, cnpj, nome, empenho, valorCentavos (null = não lido) }], respostas [{ id, ordem, rotulo }] e
  // notificacoes [{ ordem, sei, numeros }] da empresa; prazoDigitado { data, respostas: [ids] }; semConferir: o aviso
  // de pasta ou e-mail não lido; naoLidos: respostas e notificações que não abriram. Devolve null sem envio, ou
  // { enviadoEm, prazo, terminou (o prazo já vencido, o do e-mail), atraso (dias), entregue, emAtraso, parcial,
  // motivos: [{ texto, documentos? }], aviso }.
  function situacaoDoEmpenho (empenho, envios, { hoje, modelo = '', modeloDoEmpenho = '', notas = [], respostas = [], notificacoes = [], naoLidos = [], unico = true, prazoDigitado = null, semConferir = '' }) {
    if (!envios.length) return null
    const base = { enviadoEm: '', prazo: '', atraso: 0, entregue: false, emAtraso: false, parcial: false, motivos: [], aviso: '' }
    if (envios.some(email => diaDoCalendario(email.data) === null)) return { ...base, aviso: NAO_CONFERIDA }
    const primeiro = primeiroEnvio(envios)
    const original = ultimoDiaDoPrazo(primeiro.data)
    const digitado = prazoDigitado && diaDoCalendario(prazoDigitado.data) !== null ? prazoDigitado : null
    const prazo = digitado ? digitado.data : original
    const situacao = { ...base, enviadoEm: primeiro.data, prazo }

    const achadas = notasDoEmpenho(empenho, notas, { depoisDe: primeiro.ordem, unico })
    if (empenho.valorCentavos && achadas.soma >= empenho.valorCentavos) return { ...situacao, entregue: true }
    const passou = dia => diaDoCalendario(hoje) > diaDoCalendario(dia)
    // Antes do prazo não há o que conferir (a não ser a data que a pessoa digitou).
    if (!passou(original) && !(digitado && passou(prazo))) return situacao
    const aviso = semConferir || (achadas.naoLida ? NAO_CONFERIDA : '')
    if (aviso) return { ...situacao, aviso }

    const motivos = []
    const motivo = (texto, documentos) => motivos.push(documentos ? { texto, documentos } : { texto })
    const parcial = achadas.soma > 0
    if (parcial) motivo(`Entrega parcial: notas de R$ ${valorDeCentavos(achadas.soma)} de R$ ${valorDeCentavos(empenho.valorCentavos)}. Confira.`)
    for (const numero of achadas.semNumero) motivo(`Nota ${numero} sem o número do empenho. Confira.`)
    const novas = respostas.filter(resposta => resposta.ordem > primeiro.ordem && !(digitado && (digitado.respostas || []).includes(String(resposta.id))))
    if (novas.length) motivo('Há resposta da empresa. Confira.', novas)
    const semLer = naoLidos.filter(documento => documento.ordem > primeiro.ordem)
    if (semLer.length) motivo('Não consegui ler:', semLer)
    if (digitado && !passou(prazo)) motivo(`Novo prazo: ${prazo}.`)
    const cobrancas = envios.filter(email => diaDoCalendario(email.data) > diaDoCalendario(original) && assuntoDeCobranca(email.assunto, { modelo, modeloDoEmpenho }))
    const ultima = ajudas.ultimaData(cobrancas.map(email => email.data))
    if (ultima && diaDoCalendario(hoje) - diaDoCalendario(ultima) < DIAS_ENTRE_COBRANCAS) motivo(`Cobrada em ${ultima}.`)
    for (const notificacao of notificacoes) {
      if (notificacao.ordem > primeiro.ordem && notificacao.numeros.includes(empenho.numero)) motivo(`Já notificada (${notificacao.sei}).`)
    }
    const atraso = passou(prazo) ? diaDoCalendario(hoje) - diaDoCalendario(prazo) : 0
    return { ...situacao, terminou: passou(prazo) ? prazo : original, atraso, emAtraso: true, parcial, motivos }
  }

  // "Enviado em 28/05/2026. Prazo até 29/06/2026. Atrasado há 78 dias."
  const linhaDaSituacao = ({ enviadoEm, prazo, atraso }) => !enviadoEm ? '' : [
    `Enviado em ${enviadoEm}. Prazo até ${prazo}.`,
    atraso ? `Atrasado há ${atraso} ${atraso > 1 ? 'dias' : 'dia'}.` : ''
  ].filter(Boolean).join(' ')

  // A frase {atraso} do e-mail. empenhos: [{ numero, enviadoEm, prazo, parcial }].
  function textoDoAtraso (empenhos) {
    const material = empenhos.some(empenho => empenho.parcial) ? 'de todo o material' : 'do material'
    const iguais = empenhos.every(empenho => empenho.enviadoEm === empenhos[0].enviadoEm && empenho.prazo === empenhos[0].prazo)
    const numeros = empenhos.map(empenho => ajudas.empenhoCurto(empenho.numero))
    if (iguais) {
      const varios = empenhos.length > 1
      const quais = varios ? `das Notas de Empenho nº ${listaEmTexto(numeros)}, enviadas` : `da Nota de Empenho nº ${numeros[0]}, enviada`
      return `O prazo de entrega ${quais} em ${empenhos[0].enviadoEm}, terminou em ${empenhos[0].prazo} e não localizamos a entrega ${material}.`
    }
    return [`Não localizamos a entrega ${material} destas Notas de Empenho:`,
      ...empenhos.map((empenho, i) => `- nº ${numeros[i]}, enviada em ${empenho.enviadoEm}, com prazo até ${empenho.prazo}`)].join('\n')
  }

  // ---------- O e-mail da cobrança ----------
  const MODELO_DO_ATRASO = `Atraso na entrega - {empenhos} - {empresa}

Prezado fornecedor,

{atraso}

Pedimos que responda em até 5 (cinco) dias úteis{paraResposta}, com:
- o motivo do atraso
- a data prevista para a entrega
- o comprovante de faturamento ou de expedição, se houver

Se a empresa não for fornecer o material, informe por escrito no mesmo prazo.

Se o material já foi entregue, desconsidere a cobrança e envie a nota fiscal com a data da entrega.

Processo SEI nº {processo}.

Atenciosamente,
{assinatura}`
  const CAMPOS_DO_ATRASO = ['empenhos', 'empresa', 'atraso', 'paraResposta', 'processo', 'assinatura']
  const camposErradosDoAtraso = modelo => enviarEmail.camposForaDaLista(modelo, CAMPOS_DO_ATRASO)

  // dados: { empresa, processo, empenhos: [{ numero, enviadoEm, prazo, parcial }], almoxarifado, emailDaUnidade,
  // assinatura, unidade }. Devolve { assunto, texto }.
  function montarEmailDoAtraso (modelo, dados) {
    const respostas = envio.respostasDoSetor(dados.almoxarifado, dados.emailDaUnidade)
    const { assunto, texto } = enviarEmail.preencherCortando(String(modelo || '').trim() || MODELO_DO_ATRASO, {
      empenhos: envio.notasEmTexto(dados.empenhos.map(empenho => empenho.numero)),
      empresa: dados.empresa,
      atraso: textoDoAtraso(dados.empenhos),
      paraResposta: respostas.length ? `, para ${listaEmTexto(respostas)}` : '',
      processo: dados.processo,
      assinatura: String(dados.assinatura || '').trim() || dados.unidade || ''
    }, 'empresa')
    return { assunto, texto }
  }

  // As datas digitadas pela pessoa ficam um ano: { "processo|empenho": { data, respostas, em } }.
  const prazosValidos = (guardados, agora = new Date()) => ajudas.recentes(guardados, agora, UM_ANO)

  const api = { MODELO_DO_ATRASO, camposErradosDoAtraso, montarEmailDoAtraso, NAO_CONFERIDA, ultimoDiaDoPrazo, primeiroEnvio, prazoVencido, assuntoDeCobranca, ehNotaDeEntrega, ehResposta, ehNotificacao, respostaDaEmpresa, situacaoDoEmpenho, linhaDaSituacao, textoDoAtraso, prazosValidos }
  if (nodejs) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { atrasoEmpenho: api })
})(globalThis)
