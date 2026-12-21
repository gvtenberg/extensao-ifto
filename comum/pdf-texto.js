// v0.17.0 (spec consulta-simples, D2): PDF pequeno feito pela própria extensão, com texto de verdade
// (dá para procurar com Ctrl+F no SEI). Fontes padrão do PDF (Helvetica), com acentos (WinAnsiEncoding),
// folha A4, várias páginas quando precisa. Sem serviço de fora; funciona no navegador e no computador (testes).
(function (raiz) {
  // Larguras das letras (milésimos do tamanho da fonte), das tabelas oficiais da Helvetica, do espaço (32) ao "~" (126).
  const LARGURAS = {
    normal: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    negrito: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]
  }
  // Letras fora do ASCII que a WinAnsiEncoding tem em posição diferente do Latin-1.
  const WIN_ANSI = { '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133, '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138, '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '˜': 152, '™': 153, 'š': 154, '›': 155, 'œ': 156, 'ž': 158, 'Ÿ': 159 }

  function codigoDaLetra (letra) {
    if (WIN_ANSI[letra]) return WIN_ANSI[letra]
    const codigo = letra.codePointAt(0)
    if (codigo >= 32 && codigo <= 126) return codigo
    if (codigo >= 160 && codigo <= 255) return codigo
    return 63 // "?"
  }
  function larguraDaLetra (letra, negrito) {
    const tabela = negrito ? LARGURAS.negrito : LARGURAS.normal
    // Letra com acento: largura da letra sem acento ("ã" = "a").
    const base = letra.normalize('NFD')[0]
    const codigo = base.codePointAt(0)
    if (codigo >= 32 && codigo <= 126) return tabela[codigo - 32]
    if (letra === '–') return 556
    if (letra === '—') return 1000
    return 556
  }
  // Largura de um texto em pontos.
  function larguraDoTexto (texto, tamanho, negrito) {
    let soma = 0
    for (const letra of String(texto)) soma += larguraDaLetra(letra, negrito)
    return soma * tamanho / 1000
  }
  // Texto entre parênteses do PDF, já em WinAnsi (um caractere = um byte).
  function textoEmWinAnsi (texto) {
    let saida = ''
    for (const letra of String(texto).normalize('NFC')) {
      const codigo = codigoDaLetra(letra)
      const caractere = String.fromCharCode(codigo)
      saida += caractere === '(' || caractere === ')' || caractere === '\\' ? '\\' + caractere : caractere
    }
    return '(' + saida + ')'
  }
  // Texto das informações do documento (título): UTF-16 em hexadecimal, aceita qualquer letra.
  function textoUnicode (texto) {
    let hex = 'FEFF'
    for (let i = 0; i < texto.length; i++) hex += texto.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')
    return '<' + hex + '>'
  }

  const ESTILOS = {
    titulo: { tamanho: 14, negrito: true, antes: 0, depois: 10, cor: '0 0 0' },
    secao: { tamanho: 11, negrito: false, antes: 10, depois: 4, cor: '0.15 0.45 0.05', linha: true },
    texto: { tamanho: 10, negrito: false, antes: 0, depois: 3, cor: '0 0 0' },
    nota: { tamanho: 8, negrito: false, antes: 0, depois: 3, cor: '0.4 0.4 0.4' },
    fonte: { tamanho: 8, negrito: false, antes: 14, depois: 0, cor: '0.3 0.3 0.3' },
    // v0.41.1 (cópia da página "Visualizar" do Instrumento de Cobrança): cabeçalho do site, linha de tabela e rodapé.
    cabecalho: { tamanho: 9, negrito: false, antes: 0, depois: 1, cor: '0.2 0.2 0.2' },
    tabela: { tamanho: 9, negrito: false, antes: 0, depois: 0, cor: '0 0 0' },
    folha: { tamanho: 7, negrito: false, antes: 0, depois: 0, cor: '0.35 0.35 0.35' }
  }
  const COR_LINK = '0.07 0.3 0.75'

  // Parágrafo → linhas da folha. Cada parágrafo: { estilo, partes: [{ texto, negrito, link }] } (ou "texto" só).
  // v0.41.1: parte com link (endereço) fica azul e clicável no PDF.
  function quebrarParagrafo (paragrafo, larguraMaxima) {
    const estilo = ESTILOS[paragrafo.estilo] || ESTILOS.texto
    const partes = paragrafo.partes || [{ texto: paragrafo.texto || '' }]
    const palavras = []
    for (const parte of partes) {
      const negrito = parte.negrito === undefined ? estilo.negrito : parte.negrito
      for (const palavra of String(parte.texto || '').split(/\s+/).filter(Boolean)) palavras.push({ texto: palavra, negrito, link: parte.link || '' })
    }
    const espaco = larguraDoTexto(' ', estilo.tamanho, false)
    const linhas = []
    let atual = []
    let largura = 0
    for (const palavra of palavras) {
      const tamanhoPalavra = larguraDoTexto(palavra.texto, estilo.tamanho, palavra.negrito)
      if (atual.length && largura + espaco + tamanhoPalavra > larguraMaxima) {
        linhas.push(atual)
        atual = []
        largura = 0
      }
      largura += (atual.length ? espaco : 0) + tamanhoPalavra
      atual.push(palavra)
    }
    if (atual.length || !linhas.length) linhas.push(atual)
    // Palavras vizinhas com a mesma fonte viram um pedaço só (o texto fica inteiro no PDF).
    return linhas.map(linha => {
      const pedacos = []
      for (const palavra of linha) {
        const ultimo = pedacos[pedacos.length - 1]
        if (ultimo && ultimo.negrito === palavra.negrito && ultimo.link === palavra.link) ultimo.texto += ' ' + palavra.texto
        else if (ultimo && palavra.link) { ultimo.texto += ' '; pedacos.push({ texto: palavra.texto, negrito: palavra.negrito, link: palavra.link }) }
        else pedacos.push({ texto: (ultimo ? ' ' : '') + palavra.texto, negrito: palavra.negrito, link: palavra.link })
      }
      return pedacos
    })
  }

  // Monta o PDF. Devolve os bytes (Uint8Array).
  // v0.41.1: parágrafo com "colunas" = linha de tabela: [{ de, largura (frações da largura útil), partes }], com
  // "fundo" (cor de fundo, como as linhas listradas do site) e "borda". Opções topo e rodape = textos pequenos no
  // alto e no pé de cada folha (esquerda, direita), como a impressão do navegador; {pagina} e {total} = número da folha.
  function gerarPdf (paragrafos, { titulo = '', topo = null, rodape = null } = {}) {
    const LARGURA = 595.28
    const ALTURA = 841.89
    const MARGEM = 50
    const util = LARGURA - 2 * MARGEM
    const paginas = []
    const linksDasPaginas = []
    let conteudo = []
    let links = []
    let y = ALTURA - MARGEM
    const novaPagina = () => {
      paginas.push(conteudo)
      linksDasPaginas.push(links)
      conteudo = []
      links = []
      y = ALTURA - MARGEM
    }
    const n = valor => (Math.round(valor * 100) / 100).toString()
    // Escreve uma linha já quebrada a partir de x; partes com link ficam azuis e ganham a área clicável.
    const escrever = (linha, x, estilo) => {
      conteudo.push(`BT 1 0 0 1 ${n(x)} ${n(y)} Tm`)
      let andou = 0
      for (const pedaco of linha) {
        const largura = larguraDoTexto(pedaco.texto, estilo.tamanho, pedaco.negrito)
        conteudo.push(`${pedaco.link ? COR_LINK : estilo.cor} rg /${pedaco.negrito ? 'F2' : 'F1'} ${estilo.tamanho} Tf ${textoEmWinAnsi(pedaco.texto)} Tj`)
        if (pedaco.link) links.push({ x1: x + andou, y1: y - 2, x2: x + andou + largura, y2: y + estilo.tamanho, endereco: pedaco.link })
        andou += largura
      }
      conteudo.push('ET')
    }
    const RESPIRO = 4

    for (const paragrafo of paragrafos || []) {
      if (paragrafo.colunas) {
        const estilo = ESTILOS[paragrafo.estilo] || ESTILOS.tabela
        const altura = estilo.tamanho * 1.3
        const colunas = paragrafo.colunas.map(coluna => ({ ...coluna, linhas: quebrarParagrafo({ estilo: paragrafo.estilo || 'tabela', partes: coluna.partes }, util * coluna.largura - 2 * RESPIRO) }))
        const alturaDaLinha = Math.max(...colunas.map(coluna => coluna.linhas.length)) * altura + 2 * RESPIRO
        if (y - alturaDaLinha < MARGEM) novaPagina()
        const topoDaLinha = y
        if (paragrafo.fundo) conteudo.push(`${paragrafo.fundo} rg ${n(MARGEM)} ${n(y - alturaDaLinha)} ${n(util)} ${n(alturaDaLinha)} re f`)
        if (paragrafo.borda) conteudo.push(`0.8 0.8 0.8 RG 0.5 w ${n(MARGEM)} ${n(y - alturaDaLinha)} ${n(util)} ${n(alturaDaLinha)} re S`)
        for (const coluna of colunas) {
          y = topoDaLinha - RESPIRO
          for (const linha of coluna.linhas) {
            y -= altura
            if (linha.length) escrever(linha, MARGEM + util * coluna.de + RESPIRO, estilo)
          }
        }
        y = topoDaLinha - alturaDaLinha - estilo.depois
        continue
      }
      const estilo = ESTILOS[paragrafo.estilo] || ESTILOS.texto
      const altura = estilo.tamanho * 1.3
      const linhas = quebrarParagrafo(paragrafo, util)
      y -= estilo.antes
      for (const linha of linhas) {
        if (y - altura < MARGEM) novaPagina()
        y -= altura
        if (!linha.length) continue
        escrever(linha, MARGEM, estilo)
      }
      if (estilo.linha) {
        y -= 3
        conteudo.push(`${estilo.cor} RG 0.5 w ${n(MARGEM)} ${n(y)} m ${n(LARGURA - MARGEM)} ${n(y)} l S`)
      }
      y -= estilo.depois
    }
    if (conteudo.length || !paginas.length) { paginas.push(conteudo); linksDasPaginas.push(links) }
    // Alto e pé de cada folha (como a impressão do navegador), depois de saber quantas folhas são.
    const pequeno = ESTILOS.folha
    const trocarPagina = (texto, i) => String(texto || '').replace('{pagina}', i + 1).replace('{total}', paginas.length)
    const cortar = (texto, largura) => {
      let saida = String(texto || '')
      while (saida && larguraDoTexto(saida, pequeno.tamanho, false) > largura) saida = saida.slice(0, -2)
      return saida.length < String(texto || '').length ? saida + '…' : saida
    }
    paginas.forEach((comandos, i) => {
      for (const [lado, altura] of [[topo, ALTURA - 25], [rodape, 18]]) {
        if (!lado) continue
        const [esquerda, direita] = lado.map(texto => cortar(trocarPagina(texto, i), util / 2 - 6))
        if (esquerda) comandos.push(`BT ${pequeno.cor} rg /F1 ${pequeno.tamanho} Tf 1 0 0 1 ${n(MARGEM)} ${n(altura)} Tm ${textoEmWinAnsi(esquerda)} Tj ET`)
        if (direita) comandos.push(`BT ${pequeno.cor} rg /F1 ${pequeno.tamanho} Tf 1 0 0 1 ${n(LARGURA - MARGEM - larguraDoTexto(direita, pequeno.tamanho, false))} ${n(altura)} Tm ${textoEmWinAnsi(direita)} Tj ET`)
      }
    })

    // Objetos: 1 catálogo, 2 páginas, 3 e 4 fontes, 5 informações, depois página e conteúdo de cada folha.
    const objetos = []
    const fonte = nome => `<< /Type /Font /Subtype /Type1 /BaseFont /${nome} /Encoding /WinAnsiEncoding >>`
    const filhos = paginas.map((_, i) => `${6 + i * 2} 0 R`).join(' ')
    objetos.push('<< /Type /Catalog /Pages 2 0 R >>')
    objetos.push(`<< /Type /Pages /Kids [${filhos}] /Count ${paginas.length} >>`)
    objetos.push(fonte('Helvetica'))
    objetos.push(fonte('Helvetica-Bold'))
    objetos.push(`<< /Title ${textoUnicode(titulo)} /Producer ${textoUnicode('Extensão IFTO')} >>`)
    paginas.forEach((comandos, i) => {
      const fluxo = comandos.join('\n')
      const anotacoes = (linksDasPaginas[i] || []).map(link => `<< /Type /Annot /Subtype /Link /Rect [${n(link.x1)} ${n(link.y1)} ${n(link.x2)} ${n(link.y2)}] /Border [0 0 0] /A << /S /URI /URI ${textoEmWinAnsi(link.endereco)} >> >>`)
      const anotar = anotacoes.length ? ` /Annots [${anotacoes.join(' ')}]` : ''
      objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGURA} ${ALTURA}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + i * 2} 0 R${anotar} >>`)
      objetos.push(`<< /Length ${fluxo.length} >>\nstream\n${fluxo}\nendstream`)
    })

    // Um caractere = um byte (o texto já está em WinAnsi), então o tamanho do texto é a posição no arquivo.
    let arquivo = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'
    const posicoes = []
    objetos.forEach((objeto, i) => {
      posicoes.push(arquivo.length)
      arquivo += `${i + 1} 0 obj\n${objeto}\nendobj\n`
    })
    const xref = arquivo.length
    arquivo += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`
    for (const posicao of posicoes) arquivo += String(posicao).padStart(10, '0') + ' 00000 n \n'
    arquivo += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`

    const bytes = new Uint8Array(arquivo.length)
    for (let i = 0; i < arquivo.length; i++) bytes[i] = arquivo.charCodeAt(i) & 0xff
    return bytes
  }

  const api = { gerarPdf, larguraDoTexto, quebrarParagrafo }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { pdfTexto: api })
})(globalThis)
