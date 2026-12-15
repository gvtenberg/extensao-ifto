// v0.45.0 (spec titulo-vertical-compras): regras puras do botão "Título vertical" do editor do Compras.gov.br
// (navegador e Node). O texto das células vira imagem com letras de baixo para cima; o conteúdo original (e as
// larguras da tabela) vai escondido dentro do próprio PNG, para o mesmo botão desfazer. Nada aqui mexe na página.
(function (raiz) {
  // Só as páginas do editor de documentos do Compras (TR, ETP, Mapa de Riscos, DFD...).
  const ORIGENS_EDITOR = Object.freeze(['*://cnetmobile.estaleiro.serpro.gov.br/*'])
  function ehEditorDoCompras (endereco) {
    try {
      const url = new URL(endereco)
      return url.hostname === 'cnetmobile.estaleiro.serpro.gov.br' && url.pathname.startsWith('/comprasnet-artefatos-web/')
    } catch (erro) { return false }
  }

  // ---------- Texto escondido no PNG (bloco iTXt, UTF-8) ----------
  const PALAVRA = 'ExtensaoIFTO'
  const ASSINATURA_PNG = [137, 80, 78, 71, 13, 10, 26, 10]
  const TABELA_CRC = (() => {
    const t = []
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
      t.push(c >>> 0)
    }
    return t
  })()
  function crc32 (bytes) {
    let c = 0xFFFFFFFF
    for (const b of bytes) c = TABELA_CRC[(c ^ b) & 0xFF] ^ (c >>> 8)
    return (c ^ 0xFFFFFFFF) >>> 0
  }
  const PREFIXO = 'data:image/png;base64,'
  function bytesDoEndereco (endereco) {
    if (typeof endereco !== 'string' || !endereco.startsWith(PREFIXO)) return null
    try {
      const texto = atob(endereco.slice(PREFIXO.length))
      return Uint8Array.from(texto, letra => letra.charCodeAt(0))
    } catch (erro) { return null }
  }
  function enderecoDosBytes (bytes) {
    let texto = ''
    for (let i = 0; i < bytes.length; i += 8192) texto += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return PREFIXO + btoa(texto)
  }
  const ler32 = (bytes, i) => ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0
  const ehPng = bytes => Boolean(bytes) && ASSINATURA_PNG.every((b, i) => bytes[i] === b)
  // Percorre os blocos do PNG: [{ tipo, inicio, dados: [de, ate) }].
  function blocosDoPng (bytes) {
    const blocos = []
    let i = 8
    while (i + 12 <= bytes.length) {
      const tamanho = ler32(bytes, i)
      const tipo = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7])
      blocos.push({ tipo, inicio: i, de: i + 8, ate: i + 8 + tamanho })
      i += 12 + tamanho
    }
    return blocos
  }
  // Devolve o mesmo PNG (endereço data:image) com o objeto escondido num bloco iTXt antes do fim.
  function esconderNoPng (endereco, objeto) {
    const bytes = bytesDoEndereco(endereco)
    if (!ehPng(bytes)) throw new Error('imagem não é PNG')
    const fim = blocosDoPng(bytes).find(bloco => bloco.tipo === 'IEND')
    if (!fim) throw new Error('PNG sem fim')
    const codificador = new TextEncoder()
    const dados = [...codificador.encode(PALAVRA), 0, 0, 0, 0, 0, ...codificador.encode(JSON.stringify(objeto))]
    const bloco = new Uint8Array(12 + dados.length)
    const alvo = new DataView(bloco.buffer)
    alvo.setUint32(0, dados.length)
    bloco.set([105, 84, 88, 116], 4) // iTXt
    bloco.set(dados, 8)
    alvo.setUint32(8 + dados.length, crc32(bloco.subarray(4, 8 + dados.length)))
    const novo = new Uint8Array(bytes.length + bloco.length)
    novo.set(bytes.subarray(0, fim.inicio), 0)
    novo.set(bloco, fim.inicio)
    novo.set(bytes.subarray(fim.inicio), fim.inicio + bloco.length)
    return enderecoDosBytes(novo)
  }
  // O objeto escondido pela extensão, ou null (imagem de outra origem, quebrada ou sem o bloco).
  function lerDoPng (endereco) {
    const bytes = bytesDoEndereco(endereco)
    if (!ehPng(bytes)) return null
    try {
      for (const bloco of blocosDoPng(bytes)) {
        if (bloco.tipo !== 'iTXt') continue
        const dados = bytes.subarray(bloco.de, bloco.ate)
        const palavra = new TextDecoder().decode(dados.subarray(0, PALAVRA.length))
        if (palavra !== PALAVRA || dados[PALAVRA.length] !== 0) continue
        const objeto = JSON.parse(new TextDecoder().decode(dados.subarray(PALAVRA.length + 5)))
        return objeto && objeto.v === 1 && typeof objeto.html === 'string' ? objeto : null
      }
    } catch (erro) { return null }
    return null
  }

  // ---------- Limpeza do HTML guardado no PNG ----------
  // v0.52.0 (spec avisos-mozilla): o HTML lido de volta do PNG pode vir de fora; antes de entrar na célula
  // perde script, iframe, object, embed, atributos on... e endereços javascript:. Tabelas, texto, formatação
  // e imagens ficam. Trabalha numa árvore já lida pelo DOMParser (ou igual: tagName, attributes, children).
  const TAGS_PROIBIDAS = ['script', 'iframe', 'object', 'embed', 'frame', 'frameset', 'applet', 'base', 'form', 'link', 'meta', 'style', 'animate', 'animatetransform', 'animatemotion', 'set']
  const ATRIBUTOS_DE_ENDERECO = ['href', 'src', 'action', 'formaction', 'xlink:href', 'srcdoc']
  function limparNo (no) {
    let tirados = 0
    for (const filho of [...(no.children || [])]) {
      if (TAGS_PROIBIDAS.includes(String(filho.tagName).toLowerCase())) { filho.remove(); tirados++; continue }
      for (const atributo of [...(filho.attributes || [])]) {
        const nome = String(atributo.name).toLowerCase()
        const valor = String(atributo.value).replace(/[\u0000-\u0020\u007f-\u009f]/g, '').toLowerCase()
        if (nome.startsWith('on') || nome === 'srcdoc' || (ATRIBUTOS_DE_ENDERECO.includes(nome) && (valor.startsWith('javascript:') || (nome !== 'src' && valor.startsWith('data:'))))) {
          filho.removeAttribute(atributo.name)
          tirados++
        }
      }
      tirados += limparNo(filho)
    }
    return tirados
  }

  // ---------- Linhas e pedaços ----------
  // itens: o texto da célula em ordem: { texto, estilo } ou { quebra: true } (Enter, Shift+Enter, parágrafo).
  // Cada quebra separa uma linha; sem quebra, uma linha só (a extensão nunca divide sozinha). Espaços repetidos
  // viram um; linhas vazias somem. Devolve [[{ texto, ...estilo }]].
  function montarLinhas (itens) {
    const linhas = [[]]
    for (const item of itens || []) {
      if (item.quebra) { linhas.push([]); continue }
      const texto = String(item.texto || '').replace(/\s+/g, ' ')
      if (texto) linhas[linhas.length - 1].push({ ...item.estilo, texto })
    }
    return linhas
      .map(linha => {
        const pedacos = linha.map(p => ({ ...p }))
        // junta espaços vizinhos entre pedaços e tira os das pontas
        pedacos.forEach((p, i) => { if (i > 0 && pedacos[i - 1].texto.endsWith(' ') && p.texto.startsWith(' ')) p.texto = p.texto.slice(1) })
        if (pedacos.length) {
          pedacos[0].texto = pedacos[0].texto.trimStart()
          pedacos[pedacos.length - 1].texto = pedacos[pedacos.length - 1].texto.trimEnd()
        }
        return pedacos.filter(p => p.texto)
      })
      .filter(linha => linha.length)
  }
  const textoDasLinhas = linhas => linhas.map(linha => linha.map(p => p.texto).join('')).join(' ')

  // ---------- Decidir o que fazer com cada célula ----------
  // celula: { texto, imagens: [{ nossa }], outrosElementos } -> 'converter' | 'desfazer' | 'vazia' | 'ignorar'
  // R10: imagem que não é nossa nunca é tocada; célula vazia é pulada.
  function classificarCelula (celula) {
    const imagens = celula.imagens || []
    if (imagens.some(imagem => !imagem.nossa)) return 'ignorar'
    if (imagens.length) return imagens.length === 1 && !String(celula.texto || '').trim() ? 'desfazer' : 'ignorar'
    return String(celula.texto || '').trim() ? 'converter' : 'vazia'
  }
  // R8 e R9: com alguma célula de texto, converte só as de texto (as imagens ficam); só com imagens nossas, desfaz.
  function decidirAcao (classes) {
    if (classes.includes('converter')) return 'converter'
    if (classes.includes('desfazer')) return 'desfazer'
    return 'nada'
  }
  const MOTIVOS = Object.freeze({ vazia: 'célula vazia', ignorar: 'imagem de outra origem ou célula misturada' })

  const api = { ORIGENS_EDITOR, ehEditorDoCompras, crc32, esconderNoPng, lerDoPng, limparNo, montarLinhas, textoDasLinhas, classificarCelula, decidirAcao, MOTIVOS }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { tituloVertical: api })
})(globalThis)
