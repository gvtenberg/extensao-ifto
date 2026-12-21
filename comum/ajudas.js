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
  const doisDigitos = numero => String(numero).padStart(2, '0')
  // Só tira os acentos (maiúsculas, minúsculas e espaços ficam com quem chama).
  const semAcento = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  // v0.57.2: a promessa, ou null se não terminar em "ms" milissegundos (antes, um Promise.race em cada tela).
  const comPrazo = (promessa, ms) => Promise.race([promessa, esperar(ms).then(() => null)])
  // v0.57.2: espera até "teste()" devolver algo; olha a cada "passo" ms; null depois do "limite" (ms). Antes, um laço em cada tela.
  async function esperarAte (teste, { limite = 30000, passo = 300 } = {}) {
    const fim = Date.now() + limite
    while (Date.now() < fim) {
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
    return semRepetir(String(texto || '').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g), email => email.toLowerCase())
  }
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

  const api = { semRepetir, emFila, copiarTexto, extrairEmails,moverNaLista, nossoNumeroDoBoleto, tirarZeros, semZeros, empenhoCurto, listaEmTexto, paragrafosDoHtml, temMarca, blocoDaMarca, tirarBlocoDaMarca, criarElemento, escreverNoCampo, decodificar, textoDoHtml, esperar, escapar, soDigitos, numeroComMilhar, doisDigitos, semAcento, acharEditor, esperarEditorSei, raizEditavel, ehTextoDoModelo, textoDoModelo, primeiroParagrafo, tirarDeTodas, comPrazo, semInvisiveis, classeDe, noEditor, falhaNoEditor, vigiarEditor }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { ajudas: api })
})(globalThis)
