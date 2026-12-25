// v0.61.0 (spec melhorias-pequenas-sei, etapa 4; D9, D10, D12): os comentários do documento no arquivo do
// "Baixar em HTML": quadros na lateral e o trecho marcado, com link nos dois sentidos. Regras puras (sem DOM).
(function (raiz) {
  const doNode = typeof module !== 'undefined' && module.exports
  const ajudas = doNode ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas

  const ESTILO = '<style>' +
    'body{padding-right:290px;max-width:960px;box-sizing:border-box}' +
    '.ifto-lado{float:right;clear:right;width:240px;margin:0 -275px 8px 0;padding:6px 8px;box-sizing:border-box;border:1px solid #d8c94a;border-left:4px solid #d8c94a;background:#fffde0;font:13px Calibri,Arial,sans-serif;text-align:left}' + // conferir-cores: ignorar
    '.ifto-trecho{background-color:#fdfd77}' + // conferir-cores: ignorar
    '.ifto-lado:target,.ifto-trecho:target{outline:2px solid #e08a00}' + // conferir-cores: ignorar
    '</style>'
  const BLOCOS = /<(?:p|div|table|ul|ol|li|h[1-6]|figure|blockquote)\b/i

  // Os comentários que o SEI guarda no script da página: { itens, foraDaConta } (foraDaConta: não visíveis).
  function lerComentarios (pagina) {
    const html = String(pagina || '')
    const inicio = html.indexOf('[', html.search(/"itens"\s*:\s*\[/))
    if (!/"itens"\s*:\s*\[/.test(html)) return { itens: [], foraDaConta: 0 }
    // O fim da lista: o colchete que fecha, sem contar os de dentro dos textos.
    let fundo = 0
    let fim = -1
    let texto = false
    for (let i = inicio; i < html.length && fim < 0; i++) {
      const c = html[i]
      if (texto) { if (c === '\\') i++; else if (c === '"') texto = false } else if (c === '"') texto = true
      else if (c === '[') fundo++
      else if (c === ']' && --fundo === 0) fim = i + 1
    }
    let lidos
    try { lidos = JSON.parse(html.slice(inicio, fim)) } catch (erro) { throw new Error('Não consegui ler os comentários deste documento.') }
    const itens = lidos.filter(item => item && item.visivel !== false && String(item.privacidade || '0') === '0')
    return { itens, foraDaConta: lidos.length - itens.length }
  }

  // Onde termina o elemento que abre em "inicio" (posição depois da etiqueta de fechamento), ou -1.
  function fimDoElemento (html, inicio, tag) {
    const marcas = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi')
    marcas.lastIndex = inicio
    let fundo = 0
    for (let m = marcas.exec(html); m; m = marcas.exec(html)) {
      fundo += m[1] ? -1 : 1
      if (fundo === 0) return marcas.lastIndex
    }
    return -1
  }

  // O que o editor do SEI põe na tela para os comentários (balões com nome e texto, e a marca do trecho): sai do arquivo.
  function semBaloesDoSei (html) {
    let novo = String(html)
    for (let m = /<div\b[^>]*\bclass="comentario__ui\b[^>]*>/i.exec(novo); m; m = /<div\b[^>]*\bclass="comentario__ui\b[^>]*>/i.exec(novo)) {
      const fim = fimDoElemento(novo, m.index, 'div')
      if (fim < 0) throw new Error('Não consegui limpar este documento.')
      novo = novo.slice(0, m.index) + novo.slice(fim)
    }
    return novo.replace(/<span\b[^>]*\bclass="comentario__marker"[^>]*>/gi, '<span>').replace(/<button\b[^>]*comentario__[^>]*>[\s\S]*?<\/button>/gi, '')
  }

  // Antes de uma tabela ou lista não dá para pôr um quadro no meio: ele vai antes da mais de fora.
  function antesDeTudoQueEnvolve (html, posicao) {
    const marcas = /<(\/?)(table|ul|ol)\b[^>]*>/gi
    const abertas = []
    for (let m = marcas.exec(html); m && m.index < posicao; m = marcas.exec(html)) {
      if (m[1]) abertas.pop()
      else abertas.push(m.index)
    }
    return abertas.length ? abertas[0] : posicao
  }

  // Marca os trechos dentro de um parágrafo. trechos: [{ n, de, ate }] em letras (<br> e imagem contam uma,
  // como no editor). Devolve { html, marcados: [n] }. Cada pedaço de texto é envolvido sozinho: não quebra <span>.
  function marcarTrechos (dentro, trechos) {
    const partes = String(dentro).split(/(<[^>]*>)/)
    const unidades = parte => parte.match(/&(?:#\d+|#x[\da-f]+|\w+);|[\s\S]/gi) || []
    const total = partes.reduce((soma, parte, i) => soma + (i % 2 ? Number(/^<(?:br|img)\b/i.test(parte)) : unidades(parte).length), 0)
    const validos = trechos.filter(t => t.de >= 0 && t.ate > t.de && t.ate <= total)
    const comId = new Set()
    let posicao = 0
    const novo = partes.map((parte, i) => {
      if (i % 2) { if (/^<(?:br|img)\b/i.test(parte)) posicao++; return parte }
      const letras = unidades(parte)
      const inicio = posicao
      posicao += letras.length
      const cortes = [...new Set([0, letras.length, ...validos.flatMap(t => [t.de - inicio, t.ate - inicio])])]
        .filter(c => c >= 0 && c <= letras.length).sort((a, b) => a - b)
      return cortes.slice(1).map((ate, k) => {
        const de = cortes[k]
        const pedaco = letras.slice(de, ate).join('')
        const aqui = validos.filter(t => t.de <= inicio + de && t.ate >= inicio + ate)
        if (!aqui.length) return pedaco
        const comecam = aqui.filter(t => !comId.has(t.n)).map(t => { comId.add(t.n); return t.n })
        const id = comecam.length ? ` id="trecho-comentado-${comecam[0]}"` : ''
        const outros = comecam.slice(1).map(n => `<span id="trecho-comentado-${n}"></span>`).join('')
        const sinais = aqui.filter(t => t.ate === inicio + ate).map(t => `<sup><a href="#comentario-${t.n}">[${t.n}]</a></sup>`).join('')
        return `<span class="ifto-trecho"${id}>${outros}${pedaco}</span>${sinais}`
      }).join('')
    }).join('')
    return { html: novo, marcados: validos.map(t => t.n) }
  }

  function quadro (comentario, n, ligado) {
    const volta = ligado ? `<a href="#trecho-comentado-${n}">[${n}]</a>` : `[${n}]`
    const texto = ajudas.escapar(comentario.texto).replace(/\r?\n/g, '<br>')
    const quando = comentario.dthCadastro ? ` <small>${ajudas.diaEHora(comentario.dthCadastro)}</small>` : ''
    return `<div class="ifto-lado" id="comentario-${n}">${volta} <b>${ajudas.escapar(comentario.nomeAutor)}</b>${quando}<br>${texto}</div>`
  }

  // Põe os comentários no documento já limpo. Devolve { html, semTrecho } (quadros sem link para o trecho).
  function porComentarios (html, itens) {
    if (!itens.length) return { html, semTrecho: 0 }
    const paragrafos = new Map()
    const soltos = []
    for (const item of itens) {
      const marca = new RegExp(`<([a-z][a-z0-9]*)\\b[^>]*\\sdata-c="${Number(item.inicioPosicao)}"[^>]*>`, 'i').exec(html)
      if (!marca) { soltos.push(item); continue }
      if (!paragrafos.has(marca.index)) paragrafos.set(marca.index, { marca, itens: [] })
      paragrafos.get(marca.index).itens.push(item)
    }
    const emOrdem = [...paragrafos.keys()].sort((a, b) => a - b).map(chave => paragrafos.get(chave))
    let n = 0
    let semTrecho = 0
    const mudancas = []
    for (const { marca, itens: doParagrafo } of emOrdem) {
      const inicio = marca.index + marca[0].length
      const fim = fimDoElemento(html, marca.index, marca[1])
      const dentro = fim < 0 ? null : html.slice(inicio, html.lastIndexOf('<', fim - 1))
      const numerados = doParagrafo.sort((a, b) => a.inicioDeslocamento - b.inicioDeslocamento).map(item => ({ item, n: ++n }))
      const marcavel = dentro != null && !BLOCOS.test(dentro)
      const trechos = numerados.filter(({ item }) => item.fimPosicao === item.inicioPosicao)
        .map(({ item, n }) => ({ n, de: item.inicioDeslocamento, ate: item.fimDeslocamento }))
      const feito = marcavel ? marcarTrechos(dentro, trechos) : { marcados: [] }
      if (feito.marcados.length) mudancas.push({ de: inicio, ate: inicio + dentro.length, novo: feito.html })
      semTrecho += numerados.filter(({ n }) => !feito.marcados.includes(n)).length
      const onde = antesDeTudoQueEnvolve(html, marca.index)
      mudancas.push({ de: onde, ate: onde, novo: numerados.map(({ item, n }) => quadro(item, n, feito.marcados.includes(n))).join('') })
    }
    // Comentário cujo parágrafo não foi achado: o quadro vai no começo do documento.
    const corpo = (/<body\b[^>]*>/i.exec(html) || { index: 0, 0: '' })
    if (soltos.length) mudancas.push({ de: corpo.index + corpo[0].length, ate: corpo.index + corpo[0].length, novo: soltos.map(item => quadro(item, ++n, false)).join('') })
    semTrecho += soltos.length
    // De trás para a frente, para as posições continuarem valendo.
    let novo = html
    for (const mudanca of mudancas.sort((a, b) => b.de - a.de || b.ate - a.ate)) novo = novo.slice(0, mudanca.de) + mudanca.novo + novo.slice(mudanca.ate)
    return { html: /<\/head>/i.test(novo) ? novo.replace(/<\/head>/i, () => ESTILO + '</head>') : ESTILO + novo, semTrecho }
  }

  const api = { lerComentarios, semBaloesDoSei, marcarTrechos, porComentarios }
  if (doNode) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { documentoComentarios: api })
})(globalThis)
