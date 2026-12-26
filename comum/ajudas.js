// v0.43.3 (spec juntar-texto-do-html): pequenas ajudas usadas por muitos arquivos, sem depender de nenhum outro
// (rodam sozinhas na página do editor, world MAIN, e no site do Compras IFTO). Antes, uma cópia em cada arquivo.
(function (raiz) {
  // Códigos do HTML que o SEI e os sites mandam no lugar das letras (&aacute;, &#x2013;, &ordm;…).
  const MARCAS = { acute: '́', grave: '̀', circ: '̂', tilde: '̃', uml: '̈', cedil: '̧' }
  const NOMES = {
    nbsp: ' ', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', ordm: 'º', ordf: 'ª', deg: '°',
    laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', hellip: '…', sect: '§'
  }
  // Caracteres invisíveis que o editor deixa no texto.
  const INVISIVEIS = /[​-‍⁠﻿]/g

  // Só os códigos → letras; "&amp;" por último (assim "&amp;lt;" vira "&lt;", não "<").
  function decodificar (texto) {
    return String(texto || '')
      .replace(/&([a-zA-Z])(acute|grave|circ|tilde|uml|cedil);/g, (_, letra, marca) => (letra + MARCAS[marca]).normalize('NFC'))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&([a-z]+);/gi, (tudo, nome) => NOMES[nome] !== undefined ? NOMES[nome] : NOMES[nome.toLowerCase()] !== undefined ? NOMES[nome.toLowerCase()] : tudo)
      .replace(/&amp;/gi, '&')
  }

  // Texto de um trecho de HTML: sem <script>/<style>, sem etiquetas, códigos decodificados, espaços juntados.
  // Cada chamador mantém o seu jeito (D2 da spec):
  // - padrão (conferir documento, data): bloco e <br> viram espaço, etiqueta some ("<b>Pal</b>avra" = "Palavra");
  // - linhas (SICAF, ateste): <br> e fim de parágrafo/célula viram quebra de linha, etiqueta vira espaço, sem linhas vazias;
  // - colar (★ estilos): bloco, <br> e etiqueta somem (o texto fica igual ao do parágrafo no editor).
  function textoDoHtml (html, { linhas = false, colar = false } = {}) {
    let texto = String(html || '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, colar ? '' : ' ')
    texto = linhas
      ? texto.replace(/<br\s*\/?>|<\/(p|div|tr|td|th|li|h\d)>/gi, '\n').replace(/<[^>]*>/g, ' ')
      : texto.replace(/<br\s*\/?>/gi, colar ? '' : ' ').replace(/<[^>]*>/g, '')
    texto = decodificar(texto).replace(INVISIVEIS, '')
    if (linhas) return texto.split('\n').map(linha => linha.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
    return texto.replace(/\s+/g, ' ').trim()
  }

  // v0.43.3 (spec juntar-ajudas): ajudas pequenas que estavam copiadas em vários arquivos.
  const esperar = ms => new Promise(resolve => setTimeout(resolve, ms))
  const escapar = texto => String(texto == null ? '' : texto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  const soDigitos = texto => String(texto == null ? '' : texto).replace(/\D/g, '')
  // v0.57.2: número do documento no endereço ("…&id_documento=3662458"); '' se não houver.
  const idDoDocumentoNoEndereco = endereco => (/[?&]id_documento=(\d+)/.exec(String(endereco || '')) || [])[1] || ''
  const doisDigitos = numero => String(numero).padStart(2, '0')
  // Só tira os acentos (maiúsculas, minúsculas e espaços ficam com quem chama).
  const semAcento = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  // Palavras principais de um nome de empresa (maiúsculas, sem acento, sem pontuação e sem "LTDA", "ME", "DE"…).
  // v0.58.0: saiu de comum/sicaf-ateste.js para o Contratos.gov.br comparar nomes sem carregar as regras do SICAF.
  const PALAVRAS_FRACAS = new Set(['LTDA', 'ME', 'EPP', 'EIRELI', 'SA', 'S', 'A', 'DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'EM', 'MEI', 'CIA'])
  const palavrasDoNome = nome => semAcento(nome).toUpperCase().split(/[^A-Z0-9]+/).filter(p => p && !PALAVRAS_FRACAS.has(p))
  // v0.57.2: a promessa, ou null se não terminar no limite (antes, um Promise.race em cada tela). O limite é em
  // milissegundos ou (v0.65.1) um AbortSignal: para quem precisa cancelar também.
  const aoAbortar = sinal => new Promise(resolve => { if (sinal.aborted) resolve(); else sinal.addEventListener('abort', () => resolve(), { once: true }) })
  const comPrazo = (promessa, limite) => Promise.race([promessa, (typeof limite === 'number' ? esperar(limite) : aoAbortar(limite)).then(() => null)])
  // v0.66.2: pedido a um site com limite de tempo (cabeçalho e corpo). pedido(sinal) faz tudo e devolve o resultado; o sinal
  // aborta o fetch (o content.fetch do Firefox não o aceita: só deixa de ser esperado). Passou do limite: erro com demorou: true.
  const LIMITE_DO_SITE_MS = 120000
  async function noLimite (quem, pedido, limite = LIMITE_DO_SITE_MS) {
    const sinal = AbortSignal.timeout(limite)
    const semResposta = () => Object.assign(new Error(`${quem} não respondeu.`), { demorou: true })
    let feito
    try { feito = await comPrazo(pedido(sinal).then(valor => ({ valor })), sinal) } catch (erro) { throw sinal.aborted ? semResposta() : erro }
    if (!feito) throw semResposta()
    return feito.valor
  }
  // v0.57.2: espera até "teste()" devolver algo; olha a cada "passo" ms; null depois do "limite" (ms). Antes, um laço em cada tela.
  // continua() (opcional): quando devolve falso, para e devolve null (a janela foi fechada, a página mudou…).
  async function esperarAte (teste, { limite = 30000, passo = 300, continua = () => true } = {}) {
    const fim = Date.now() + limite
    while (Date.now() < fim && continua()) {
      const achado = await teste()
      if (achado) return achado
      await esperar(passo)
    }
    return null
  }
  // Editor do SEI 5 (CKEditor 5) pronto: espera a cada 300 ms até "pronto(editor)"; null depois do limite. Só no navegador.
  function acharEditor (pronto, limite = 30000) {
    return esperarAte(() => { const editor = raiz.infraEditor && raiz.infraEditor.editor; return editor && editor.model && pronto(editor) ? editor : null }, { limite })
  }
  // v0.57.2: o editor do SEI, qualquer versão: { ck5 } (SEI 5, CKEditor 5), { ck4 } (SEI 4: as instâncias) ou null depois de 30 s.
  function esperarEditorSei () {
    return esperarAte(() => {
      const infra = raiz.infraEditor
      if (infra && infra.editor && infra.editor.model && infra.editor.editing) return { ck5: infra.editor, ck4: null }
      const lista = raiz.CKEDITOR && raiz.CKEDITOR.instances ? Object.values(raiz.CKEDITOR.instances) : []
      return lista.length && lista.every(instancia => instancia.status === 'ready') ? { ck5: null, ck4: lista } : null
    })
  }
  // v0.57.2: o texto de um parágrafo do modelo do CKEditor 5; cada objeto (imagem, quebra de linha, bloco de estilo) vira "troca".
  const ehTextoDoModelo = no => no.is('$text') || no.is('$textProxy')
  const textoDoModelo = (paragrafo, troca) => [...paragrafo.getChildren()].map(filho => ehTextoDoModelo(filho) ? filho.data : troca).join('')
  // v0.57.2: o primeiro parágrafo do modelo (que "aceitar(p)" aceita) nas partes "raizes", na ordem, sem as desligadas.
  function primeiroParagrafo (editor, raizes, aceitar = () => true) {
    for (const nome of raizes) {
      if (typeof editor.isRootDisabled === 'function' && editor.isRootDisabled(nome)) continue
      for (const { item } of editor.model.createRangeIn(editor.model.document.getRoot(nome))) {
        if (item.is('element', 'paragraph') && aceitar(item)) return item
      }
    }
    return null
  }
  // v0.57.2: nas partes "raizes", troca o texto de quem "tem(html)" por "tirar(html)", numa mudança que o Ctrl+Z desfaz.
  // Devolve quantas partes mudaram.
  function tirarDeTodas (editor, raizes, tem, tirar) {
    const mudancas = {}
    for (const nome of raizes) {
      const html = editor.getData({ rootName: nome })
      if (tem(html)) mudancas[nome] = tirar(html)
    }
    const quantas = Object.keys(mudancas).length
    if (quantas) editor.data.set(mudancas, { batchType: { isUndoable: true } })
    return quantas
  }
  // v0.57.2: essa parte do texto (raiz) do CKEditor 5 dá para editar? Só na página do editor.
  function raizEditavel (editor, nome) {
    const elemento = editor.editing.view.getDomRoot(nome)
    const desligada = typeof editor.isRootDisabled === 'function' ? editor.isRootDisabled(nome) : false
    return Boolean(elemento) && elemento.getAttribute('contenteditable') === 'true' && !desligada && !editor.isReadOnly
  }

  // v0.57.2: o passo que se repetia em ~30 funções dos editor-*.js: acha o editor, avisa no console se não achou e
  // devolve { ok: false, erro } em qualquer falha. "fazer(editor)" devolve o resultado. Só na página do editor.
  function falhaNoEditor (assunto, erro) {
    console.warn(`Extensão IFTO: editor, ${assunto}:`, erro)
    return { ok: false, erro }
  }
  async function noEditor (assunto, pegarEditor, fazer, ausente = 'Não encontrei o editor do SEI.') {
    try {
      const editor = await pegarEditor()
      if (!editor) return falhaNoEditor(assunto, ausente)
      return await fazer(editor)
    } catch (erro) {
      console.warn(`Extensão IFTO: editor, ${assunto}: falhou:`, erro.message)
      return { ok: false, erro: erro.message }
    }
  }
  // v0.57.2: 1,5 s depois de cada mudança do texto, roda "avisar()" (uma vez por editor: "marca" evita ligar de novo).
  function vigiarEditor (editor, marca, assunto, avisar) {
    if (editor[marca]) return
    editor[marca] = true
    let espera = null
    editor.model.document.on('change:data', () => {
      clearTimeout(espera)
      espera = setTimeout(() => { try { avisar() } catch (erro) { console.warn(`Extensão IFTO: editor, ${assunto}: não consegui contar:`, erro && erro.message) } }, 1500)
    })
  }

  // v0.57.2: o texto sem os caracteres invisíveis do editor; a classe de um parágrafo, a partir dos atributos (aspas
  // duplas ou simples).
  const semInvisiveis = texto => String(texto == null ? '' : texto).replace(INVISIVEIS, '')
  const classeDe = atributos => ((/\bclass\s*=\s*"([^"]*)"/i.exec(atributos) || /\bclass\s*=\s*'([^']*)'/i.exec(atributos)) || [])[1] || ''

  // v0.55.2 (pedido do usuário): número só de dígitos com 4 ou mais ganha ponto de milhar (7679 → 7.679). Outro texto
  // (2026-1238, 63, "ABC") fica como está.
  const numeroComMilhar = numero => /^\d{4,}$/.test(String(numero == null ? '' : numero).trim()) ? String(numero).trim().replace(/\B(?=(\d{3})+$)/g, '.') : String(numero == null ? '' : numero)

  // Arquivo entre a página, a extensão e o SEI: em texto (base64). (Antes em comum/sicaf-inclusao.js; a mesma conta também
  // estava escrita nas páginas da NFS-e e do Instrumento de Cobrança.)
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
  // Os bytes são de um PDF? Sem "procurarAte": têm de começar com "%PDF"; com ele, "%PDF" pode estar nos primeiros N bytes
  // (o SEI às vezes põe uma linha antes).
  function ehPdf (bytes, procurarAte = 0) {
    const inicio = new TextDecoder('latin1').decode(new Uint8Array(bytes).slice(0, procurarAte || 4))
    return procurarAte ? inicio.includes('%PDF') : inicio === '%PDF'
  }

  // Dinheiro em centavos (antes em ic-contratos.js e ic-nota.js; nota-empenho.js e sicaf-ateste.js tinham a sua conta).
  // "R$ 42.705,02" → 4270502; sem valor: null.
  function centavos (texto) {
    const achado = /(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/.exec(String(texto || ''))
    return achado ? Number(achado[1].replace(/\./g, '') + achado[2]) : null
  }
  // v0.60.4: saldo ou valor em centavos na tela: "R$ 1.234,56"; não lido nunca vira 0,00.
  const saldoEmTexto = total => total == null ? 'saldo não lido' : 'R$ ' + valorDeCentavos(total)
  // 7862 → "78,62", 2942705 → "29.427,05"; sem valor (null): ''.
  function valorDeCentavos (total) {
    if (total == null) return ''
    const inteiro = String(Math.floor(total / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    return `${inteiro},${String(total % 100).padStart(2, '0')}`
  }
  // v0.57.2: CNPJ (antes em comum/sicaf-cnpj.js; formatar o número também estava escrito em 3 outros arquivos).
  // Dígitos verificadores (módulo 11). Sequências iguais (00000000000000…) não valem.
  function cnpjValido (cnpj) {
    const n = soDigitos(cnpj)
    if (n.length !== 14 || /^(\d)\1{13}$/.test(n)) return false
    const digito = tamanho => {
      let soma = 0
      let peso = tamanho - 7
      for (let i = 0; i < tamanho; i++) {
        soma += Number(n[i]) * peso--
        if (peso < 2) peso = 9
      }
      const resto = soma % 11
      return resto < 2 ? 0 : 11 - resto
    }
    return digito(12) === Number(n[12]) && digito(13) === Number(n[13])
  }
  function formatarCnpj (cnpj) {
    const n = soDigitos(cnpj)
    if (n.length !== 14) return String(cnpj || '')
    return `${n.slice(0, 2)}.${n.slice(2, 5)}.${n.slice(5, 8)}/${n.slice(8, 12)}-${n.slice(12)}`
  }
  // v0.55.4: funções que estavam iguais em dois ou mais arquivos.
  const tirarZeros = texto => String(texto || '').replace(/^0+(?=\d)/, '') // "001" → "1"
  const semZeros = texto => tirarZeros(soDigitos(texto)) // "5.971" ou "005971" → "5971"
  // "2026NE000018", "2026 NE 18" → "2026NE18".
  const empenhoCurto = texto => { const achado = /(\d{4})\s*NE\s*0*(\d+)/i.exec(String(texto || '')); return achado ? `${achado[1]}NE${achado[2]}`.toUpperCase() : '' }
  // "Sicaf, Consulta e Anexo"
  function listaEmTexto (itens) {
    const lista = [...(itens || [])]
    if (lista.length < 2) return lista.join('')
    return lista.slice(0, -1).join(', ') + ' e ' + lista[lista.length - 1]
  }
  // Parágrafos de um HTML: cada achado traz [inteiro, atributos, conteúdo] e a posição (index).
  const paragrafosDoHtml = html => [...String(html || '').matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi)]
  // O texto já tem o bloco da extensão com esta marca? (o editor tira os atributos do <style>, o comentário fica)
  const temMarca = (html, marca) => String(html || '').includes(marca)
  // v0.57.2: o bloco <style> da extensão que traz esta marca (o comentário dentro dele). blocoDaMarca → { onde, bloco } ou null;
  // tirarBlocoDaMarca → o texto sem o bloco. Antes, uma expressão igual em cada regra e no fundo do editor.
  const blocoDaMarcaEm = marca => new RegExp('<style\\b[^>]*>(?:(?!<\\/style>)[\\s\\S])*?' + marca + '[\\s\\S]*?<\\/style>', 'i')
  function blocoDaMarca (html, marca) {
    const achado = blocoDaMarcaEm(marca).exec(String(html || ''))
    return achado ? { onde: achado.index, bloco: achado[0] } : null
  }
  const tirarBlocoDaMarca = (html, marca) => String(html || '').replace(new RegExp(blocoDaMarcaEm(marca).source, 'gi'), '')
  // criarElemento('p', { className: 'apoio', textContent: '…' }, [filhos]); filho null, undefined ou false não entra. Só no navegador.
  function criarElemento (tag, propriedades = {}, filhos = []) {
    const elemento = Object.assign(document.createElement(tag), propriedades)
    elemento.append(...filhos.filter(filho => filho != null && filho !== false))
    return elemento
  }
  // v0.60.3: botão que mostra ou esconde a lista de uma janela (lista de assinaturas, saldo do empenho). aoMudar(aberta)
  // mostra ou esconde a lista na tela. Só no navegador.
  function botaoDaLista ({ total, aberta = false, className = '', aoMudar }) {
    const texto = () => aberta ? '▲ Esconder a lista completa' : `▼ Mostrar a lista completa (${total})`
    const botao = criarElemento('button', { type: 'button', className, textContent: texto() })
    botao.addEventListener('click', () => { aberta = !aberta; botao.textContent = texto(); aoMudar(aberta) })
    return botao
  }
  // Escreve num campo de página feita em Angular ou React (sem os eventos, o site não percebe o texto). Só no navegador.
  function escreverNoCampo (campo, valor) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(campo, valor)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    campo.dispatchEvent(new Event('change', { bubbles: true }))
  }

  // v0.55.5: "Nosso Número" do boleto, com barra e traço ("109/69057787-1"), no PDF ou no nome do documento no SEI.
  // Sem esse formato, o que vem depois do rótulo "Nosso Número" (só no texto do PDF). Vazio se não achar.
  function nossoNumeroDoBoleto (texto) {
    const t = String(texto || '').replace(/\s+/g, ' ')
    const comBarra = /\b(\d{2,3}\/\d{6,10}-\d{1,2})\b/.exec(t)
    if (comBarra) return comBarra[1]
    const doRotulo = /NOSSO N[ÚU]MERO\s*:?\s*(\d[\d./-]{4,}\d)/i.exec(t)
    return doRotulo ? doRotulo[1] : ''
  }
  // Nome de arquivo ou pasta que serve em qualquer sistema. v0.61.0 (de comum/habilitacao.js): os caracteres não
  // aceitos saem; com trocarPor, viram esse sinal (vários seguidos, um só), sem sobrar no começo nem no fim.
  function limparNome (texto, { trocarPor = '' } = {}) {
    // eslint-disable-next-line no-control-regex
    let nome = String(texto || '').replace(/[\u0000-\u001f]/g, '').replace(/[/\\:*?"<>|]+/g, trocarPor).replace(/\s+/g, ' ')
    nome = nome.replace(/^[.\s]+/, '').replace(/[.\s]+$/, '')
    return trocarPor ? nome.replace(new RegExp(`^[\\${trocarPor}\\s.]+|[\\${trocarPor}\\s.]+$`, 'g'), '') : nome
  }

  // "dd/mm/aaaa" → { dia, mes, ano }; sem data: null.
  function partesDaData (data) {
    const achado = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(data || '').trim())
    return achado ? { dia: Number(achado[1]), mes: Number(achado[2]), ano: Number(achado[3]) } : null
  }
  // v0.66.0: datas "dd/mm/aaaa" como dias desde 1970, para comparar e somar (antes em envio-empenho.js,
  // conferencia-nota.js e ordens-pendentes.js). anos: o mesmo dia anos depois. Sem data: null.
  function diaDoCalendario (data, anos = 0) {
    const lida = partesDaData(data)
    return lida ? Date.UTC(lida.ano + anos, lida.mes - 1, lida.dia) / 86400000 : null
  }
  const dataDoDia = dia => { const data = new Date(dia * 86400000); return `${doisDigitos(data.getUTCDate())}/${doisDigitos(data.getUTCMonth() + 1)}/${data.getUTCFullYear()}` }
  const ultimaData = datas => [...(datas || [])].sort((a, b) => diaDoCalendario(a) - diaDoCalendario(b)).pop() || ''

  // Data e hora curtas ("24/12/2026, 10:01"). v0.61.0 (de sites/sei/lista-direcao.js).
  const diaEHora = em => new Date(em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  // Salva um arquivo na pasta de downloads por um link "download" da própria página (um só, sem permissão).
  // v0.61.0 (de configuracoes/index.js).
  function salvarNoNavegador (conteudo, tipo, nome) {
    const endereco = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
    const link = document.createElement('a')
    link.href = endereco
    link.download = nome
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(endereco), 60000)
  }

  // v0.60.21: posição que fica dentro de uma lista de "total" itens (lista de assinaturas e resumo das OBs).
  function limitarPosicao (posicao, total) {
    if (!total) return 0
    return Math.min(Math.max(Number(posicao) || 0, 0), total - 1)
  }

  // v0.55.6: nova lista com o item uma posição antes (passo -1) ou depois (1); na ponta, devolve a mesma.
  function moverNaLista (lista, item, passo) {
    const posicao = lista.indexOf(item)
    const outro = posicao + passo
    if (posicao < 0 || outro < 0 || outro >= lista.length) return lista
    const nova = [...lista]
    nova[posicao] = lista[outro]
    nova[outro] = item
    return nova
  }

  // v0.55.6 (debug): código posto na própria página (editor do SEI, world MAIN): as linhas da extensão só
  // aparecem com a opção ligada (marca posta na página por comum/registro.js).
  const semExtensao = !(raiz.browser || raiz.chrome)?.runtime?.id
  if (raiz.document && semExtensao && !raiz.extensaoIftoConsole) {
    raiz.extensaoIftoConsole = true
    for (const metodo of ['log', 'info', 'warn', 'error']) {
      const original = raiz.console[metodo].bind(raiz.console)
      raiz.console[metodo] = (...partes) => {
        if (typeof partes[0] !== 'string' || !partes[0].startsWith('Extensão IFTO') || raiz.document.documentElement.dataset.extensaoIftoDebug) original(...partes)
      }
    }
  }

  // v0.56.3: todo endereço de e-mail do texto (lista com ";" ou ",", "Nome <email>"), sem repetir, na ordem em que aparecem.
  function extrairEmails (texto) {
    return semRepetirEmails(String(texto || '').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g))
  }
  // E-mails sem repetir, sem olhar maiúsculas (o primeiro fica como foi escrito).
  const semRepetirEmails = emails => semRepetir(emails, email => email.toLowerCase())
  // v0.57.2: a lista sem repetidos, pela chave (o primeiro de cada chave fica, na ordem). Antes, um Set em cada arquivo.
  function semRepetir (lista, chave = item => item) {
    const vistos = new Set()
    return (lista || []).filter(item => {
      const qual = chave(item)
      if (vistos.has(qual)) return false
      vistos.add(qual)
      return true
    })
  }

  // v0.64.0: "1.234,5000" → 1234.5 (quantidades e valores do DANFE e do SUAP).
  const numeroBr = texto => Number(String(texto).replace(/\./g, '').replace(',', '.'))

  // v0.64.0 (S9): o ateste com o valor líquido (janelas das notas e do Instrumento de Cobrança).
  const textoDoValorLiquido = (liquido, bruto) => `Atestada pelo valor líquido (R$ ${liquido}). Avise o setor: o ateste deve ter o valor bruto (R$ ${bruto}).`

  // v0.57.2: fila: cada tarefa espera a anterior terminar (com erro ou não). const naFila = emFila();
  // naFila(tarefa) devolve a promessa da tarefa; await naFila(() => {}) espera a fila esvaziar.
  function emFila () {
    let ultima = Promise.resolve()
    return tarefa => {
      const vez = ultima.then(tarefa)
      ultima = vez.catch(() => {})
      return vez
    }
  }

  // v0.57.2: copia o texto. Primeiro a cópia direta (como o SEI, funciona mesmo quando o navegador recusa a
  // outra), depois a área de transferência do navegador. Devolve true se copiou. Só no navegador.
  async function copiarTexto (texto) {
    let copiou = false
    // Para o evento aqui: outro "copy" da página (ex.: Ctrl+C dos e-mails) não troca o texto.
    const ouvir = evento => { evento.clipboardData.setData('text/plain', texto); evento.preventDefault(); evento.stopImmediatePropagation(); copiou = true }
    document.addEventListener('copy', ouvir, true)
    try { document.execCommand('copy') } catch (erro) { copiou = false }
    document.removeEventListener('copy', ouvir, true)
    if (copiou) return true
    try { await navigator.clipboard.writeText(texto); return true } catch (erro) { return false }
  }

  // v0.57.2: troca o texto de um elemento; true se mudou (não mexe se já está igual, para o observador não repetir).
  const trocarTexto = (elemento, texto) => {
    if (elemento.textContent === texto) return false
    elemento.textContent = texto
    return true
  }
  // v0.57.2: nome da árvore do SEI sem o "(número)" do fim; e sem o número SEI (6 dígitos ou mais, com ou sem parênteses).
  const semNumeroNoFim = rotulo => String(rotulo || '').replace(/\s*\(\d+\)\s*$/, '')
  const semNumeroSei = rotulo => String(rotulo || '').replace(/\s*\(?\d{6,}\)?\s*$/, '')

  // v0.57.2: roda aplicar() 150 ms depois de a página mudar (o site refaz a tela aos poucos); aoPor(n) recebe o que aplicar() devolveu.
  // Devolve a função que agenda de novo (para uma mudança de configuração).
  function vigiarPagina (aplicar, aoPor) {
    let espera = null
    const agendar = () => { clearTimeout(espera); espera = setTimeout(() => { const n = aplicar(); if (n) aoPor(n) }, 150) }
    new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true })
    return agendar
  }

  // Avisos vermelhos e amarelos de uma conferência.
  // duplo: diferença que pede duas confirmações (CNPJ ou valor; v0.40.0, D14, D15).
  function criarAvisos () {
    const avisos = []
    // desmarca (v0.64.0): a nota começa desmarcada na Folha.
    const vermelho = (mensagem, duplo = false, desmarca = false) => avisos.push({ nivel: 'vermelho', texto: mensagem, ...(duplo ? { duplo: true } : {}), ...(desmarca ? { desmarca: true } : {}) })
    const amarelo = mensagem => avisos.push({ nivel: 'amarelo', texto: mensagem })
    return { avisos, vermelho, amarelo }
  }

  // Dados guardados com a data ({ chave: { …, em } }): só os de até 24 h. v0.60.18: de dados-processo.js, também para as notas lidas.
  const VALIDADE = 24 * 60 * 60 * 1000
  // validade (v0.64.0): em milissegundos, para quem guarda por mais tempo (comum/leituras.js).
  function recentes (guardados, agora = new Date(), validade = VALIDADE) {
    return Object.fromEntries(Object.entries(guardados || {}).filter(([, d]) => d && agora - new Date(d.em) < validade))
  }

  const api = { textoDoValorLiquido, numeroBr, recentes, criarAvisos, semNumeroNoFim, semNumeroSei, trocarTexto, vigiarPagina, centavos, valorDeCentavos, saldoEmTexto, paraBase64, deBase64, ehPdf, cnpjValido, formatarCnpj, esperarAte, semRepetir, semRepetirEmails, emFila, copiarTexto, extrairEmails, partesDaData, diaDoCalendario, dataDoDia, ultimaData, diaEHora, salvarNoNavegador, limitarPosicao, limparNome, moverNaLista, nossoNumeroDoBoleto, tirarZeros, semZeros, empenhoCurto, listaEmTexto, paragrafosDoHtml, temMarca, blocoDaMarca, tirarBlocoDaMarca, criarElemento, botaoDaLista, escreverNoCampo, decodificar, textoDoHtml, esperar, escapar, soDigitos, idDoDocumentoNoEndereco, numeroComMilhar, doisDigitos, semAcento, PALAVRAS_FRACAS, palavrasDoNome, acharEditor, esperarEditorSei, raizEditavel, ehTextoDoModelo, textoDoModelo, primeiroParagrafo, tirarDeTodas, comPrazo, noLimite, semInvisiveis, classeDe, noEditor, falhaNoEditor, vigiarEditor }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { ajudas: api })
})(globalThis)
