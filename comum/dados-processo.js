// v0.33.0: dados do processo (Tipo, Especificação, Interessados, Data de Autuação). A tela do processo
// (sites/sei/dados-processo.js) lê a página "Consultar/Alterar Processo" do próprio SEI, só para ler (nunca
// salva), mostra os dados na área em branco e os guarda no navegador; a janela do editor usa os dados
// guardados para conferir a Capa de Processo. Regras puras: rodam no navegador e no Node.
(function (raiz) {
  const doNode = typeof module !== 'undefined' && module.exports
  const { formatarProcesso } = doNode ? require('./conferir-documento.js') : raiz.ExtensaoIFTO.conferirDocumento
  const ajudas = doNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  // v0.43.3: texto do HTML em comum/ajudas.js.
  const texto = html => ajudas.textoDoHtml(html)
  const CHAVE = 'dadosDosProcessos'
  const GUARDADOS = 40

  // Link da página que mostra os dados do processo (Alterar; sem permissão, Consultar).
  function linkDosDados (html) {
    for (const acao of ['procedimento_alterar', 'procedimento_consultar']) {
      const achado = new RegExp('controlador\\.php\\?acao=' + acao + '&[^"\'\\s<>]*').exec(String(html || ''))
      if (achado) return achado[0].replace(/&amp;/g, '&')
    }
    return ''
  }

  const valorDoCampo = (html, id) => {
    const campo = new RegExp('<input\\b[^>]*\\bid="' + id + '"[^>]*>', 'i').exec(html)
    const valor = campo && /\bvalue="([^"]*)"/i.exec(campo[0])
    return valor ? texto(valor[1]) : ''
  }
  const opcoesDaLista = (html, id) => {
    const lista = new RegExp('<select\\b[^>]*\\bid="' + id + '"[^>]*>([\\s\\S]*?)</select>', 'i').exec(html)
    return lista ? [...lista[1].matchAll(/<option\b([^>]*)>([\s\S]*?)(?=<option\b|$)/gi)].map(([, atributos, nome]) => ({ selecionada: /\bselected\b/i.test(atributos), valor: (/\bvalue="([^"]*)"/i.exec(atributos) || [])[1] || '', nome: texto(nome) })) : []
  }

  // Lê a página "Consultar/Alterar Processo". Devolve null se não for essa página.
  function lerDados (html) {
    html = String(html || '')
    if (!/id="selTipoProcedimento"|id="hdnNomeTipoProcedimento"/.test(html)) return null
    const tipoEscolhido = opcoesDaLista(html, 'selTipoProcedimento').find(opcao => opcao.selecionada && opcao.valor !== 'null')
    const processo = valorDoCampo(html, 'hdnProtocoloFormatado')
    // v0.60.21: assuntos do cadastro, como o SEI escreve; sem a lista na página, a chave não vai (não se compara).
    const assuntos = opcoesDaLista(html, 'selAssuntos').map(opcao => opcao.nome).filter(Boolean)
    return {
      processo: processo ? formatarProcesso(processo) : '',
      tipo: (tipoEscolhido && tipoEscolhido.nome) || valorDoCampo(html, 'hdnNomeTipoProcedimento'),
      especificacao: valorDoCampo(html, 'txtDescricao'),
      interessados: opcoesDaLista(html, 'selInteressadosProcedimento').map(opcao => opcao.nome).filter(Boolean),
      autuacao: valorDoCampo(html, 'hdnDtaGeracao'),
      ...(assuntos.length ? { assuntos } : {})
    }
  }

  // v0.54.6 (revisão de segurança): nomes de interessados não ficam guardados mais de 24 h.
  const { recentes } = ajudas
  // Guarda os dados de um processo (os últimos GUARDADOS processos vistos, de até 24 h).
  function guardarDados (guardados, dados, agora = new Date()) {
    const lista = Object.entries(recentes(guardados, agora)).filter(([numero]) => numero !== dados.processo)
    lista.push([dados.processo, { ...dados, em: agora.toISOString() }])
    lista.sort((a, b) => String(a[1].em).localeCompare(String(b[1].em)))
    return Object.fromEntries(lista.slice(-GUARDADOS))
  }

  // ---- Capa de Processo ----
  const ROTULOS = [
    { campo: 'autuacao', rotulo: /Data\s+de\s+Autua[çc][ãa]o\s*:/i },
    { campo: 'tipo', rotulo: /^Tipo\s+de\s+Processo\s*:/i, nome: 'Tipo de Processo' },
    { campo: 'especificacao', rotulo: /^Especifica[çc][ãa]o\s*:/i, nome: 'Especificação' },
    { campo: 'assuntos', rotulo: /^Classifica[çc][ãa]o\s+por\s+Assuntos?(\s*\(s\))?\s*:?/i, nome: 'Classificação por Assunto(s)' },
    { campo: 'interessados', rotulo: /^Interessados?(\s*\(s\))?\s*:/i, nome: 'Interessado(s)' }
  ]
  const rotuloDe = linha => ROTULOS.find(item => item.campo !== 'autuacao' && item.rotulo.test(linha))
  const depoisDoRotulo = (linha, rotulo) => linha.replace(rotulo, '').trim()

  const separar = linha => linha.split(';').map(nome => nome.trim()).filter(Boolean)

  // v0.60.21 (spec melhorias-pequenas-sei, etapa 2): só o código do assunto é comparado (a Capa encurta a descrição,
  // que pode ter ";"). Código: no começo ou depois de ";", seguido de hífen, travessão, ";" ou fim.
  const codigosDe = linhas => new Set((linhas || []).flatMap(linha => [...String(linha).matchAll(/(?:^|;)\s*(\d{3}(?:\.\d+)*)(?=\s*(?:[-–—;]|$))/g)].map(([, codigo]) => codigo)))

  // A Capa tem "Tipo de Processo:" e "Data de Autuação:". Devolve { secao, tipo, especificacao, interessados,
  // autuacao } ou null.
  function lerCapa (secoes) {
    for (const secao of secoes || []) {
      const linhas = ajudas.paragrafosDoHtml(secao.html).map(([, , dentro]) => texto(dentro))
      if (!linhas.some(linha => ROTULOS[1].rotulo.test(linha)) || !linhas.some(linha => ROTULOS[0].rotulo.test(linha))) continue
      const capa = { secao: secao.nome, editavel: secao.editavel !== false, interessados: [] }
      // O rótulo e as linhas seguintes, até a linha em branco ou outro rótulo.
      const ateOFim = (i, primeiro) => {
        const lidas = [primeiro]
        for (let j = i + 1; j < linhas.length && linhas[j] && !rotuloDe(linhas[j]); j++) lidas.push(linhas[j])
        return lidas
      }
      for (let i = 0; i < linhas.length; i++) {
        const linha = linhas[i]
        const data = linha.match(/Data\s+de\s+Autua[çc][ãa]o\s*:\s*(\d{2}\/\d{2}\/\d{4})/i)
        if (data) capa.autuacao = data[1]
        const item = rotuloDe(linha)
        if (!item) continue
        const resto = depoisDoRotulo(linha, item.rotulo)
        // v0.36.2: todos na mesma linha, separados por ";" (um por linha, como antes, também vale).
        if (item.campo === 'interessados') capa.interessados.push(...ateOFim(i, resto).flatMap(separar))
        else if (item.campo === 'assuntos') capa.assuntos = ateOFim(i, resto).filter(Boolean)
        else capa[item.campo] = resto
      }
      return capa
    }
    return null
  }

  const comparavel = valor => texto(valor).replace(/\s+/g, ' ').trim().toLowerCase()
  // Os nomes dos dois lados são separados do mesmo jeito (um interessado do SEI pode ter ";" no nome).
  const listaIgual = (a, b) => {
    const [um, outro] = [a, b].map(lista => lista.flatMap(separar).map(comparavel).sort())
    return um.length === outro.length && um.join('|') === outro.join('|')
  }

  // Confere a Capa com os dados do processo. Devolve { certo, diferencas: [{ campo, nome, escrito, certo }] }.
  // v0.60.21: "processo" (autuação, tipo, especificação, interessados) e "assunto" são opções separadas.
  function conferirCapa (capa, dados, { processo = true, assunto = true } = {}) {
    if (!capa || !dados) return null
    const diferencas = []
    const comparar = (campo, nome) => {
      if (!dados[campo] || comparavel(capa[campo] || '') === comparavel(dados[campo])) return
      diferencas.push({ campo, nome, escrito: capa[campo] || '', certo: dados[campo] })
    }
    if (processo) {
      comparar('autuacao', 'Data de Autuação')
      comparar('tipo', 'Tipo de Processo')
      comparar('especificacao', 'Especificação')
      if (dados.interessados && dados.interessados.length && !listaIgual(capa.interessados || [], dados.interessados)) {
        diferencas.push({ campo: 'interessados', nome: 'Interessado(s)', escrito: (capa.interessados || []).join('; '), certo: dados.interessados.join('; ') })
      }
    }
    // D3: avisa só quando nenhum código da Capa está no cadastro. Capa sem a linha ou cadastro sem código: não compara.
    const cadastrados = codigosDe(dados.assuntos)
    if (assunto && capa.assuntos && cadastrados.size) {
      const naCapa = [...codigosDe(capa.assuntos)]
      if (!naCapa.some(codigo => cadastrados.has(codigo))) {
        diferencas.push({ campo: 'assuntos', nome: 'Classificação por Assunto(s)', escrito: naCapa.join('; ') || capa.assuntos.join(' '), certo: [...cadastrados].join('; ') })
      }
    }
    return { certo: !diferencas.length, diferencas }
  }

  const avisosDaCapa = conferido => conferido.diferencas.map(item => `${item.nome}: a capa diz "${item.escrito || '(vazio)'}", mas o processo tem "${item.certo}".`)

  const { escapar } = ajudas

  // Capa corrigida com os dados do processo (só os campos diferentes); o número do processo é corrigido à parte
  // ("Corrigir o número do processo"). Devolve o html novo ou null.
  function corrigirCapa (html, dados, conferido) {
    if (!conferido || conferido.certo) return null
    const campos = new Set(conferido.diferencas.map(item => item.campo))
    let pulando = '' // campo cujas linhas a mais, abaixo do rótulo, estão sendo tiradas
    let mudou = false
    // Nos assuntos só sai a linha que começa com um código: nenhum outro texto da Capa é apagado.
    const sobra = linha => linha && !rotuloDe(linha) && (pulando !== 'assuntos' || codigosDe([linha]).size > 0)
    const novo = String(html || '').replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi, (tudo, atributos, dentro) => {
      const linha = texto(dentro)
      const item = rotuloDe(linha)
      if (pulando) {
        if (sobra(linha)) return ''
        pulando = ''
      }
      if (campos.has('autuacao') && ROTULOS[0].rotulo.test(linha)) {
        const trocado = tudo.replace(/(Autua(?:ç|&ccedil;)(?:ã|&atilde;)o:?(?:<\/[^>]+>|&nbsp;|\s)*)\d{2}\/\d{2}\/\d{4}/i, (_, antes) => antes + dados.autuacao)
        if (trocado !== tudo) mudou = true
        return trocado
      }
      if (!item || !campos.has(item.campo)) return tudo
      mudou = true
      const lista = item.campo === 'interessados' || item.campo === 'assuntos'
      if (lista) pulando = item.campo
      const valor = lista ? dados[item.campo].join('; ') : dados[item.campo]
      return `<p${atributos}><strong>${item.nome}:</strong>&nbsp;${escapar(valor)}</p>`
    })
    return mudou ? novo : null
  }

  const api = { CHAVE, GUARDADOS, recentes, linkDosDados, lerDados, guardarDados, lerCapa, conferirCapa, avisosDaCapa, corrigirCapa }
  if (doNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { dadosProcesso: api })
})(globalThis)
