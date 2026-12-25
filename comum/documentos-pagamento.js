// v0.7.0: documentos do pagamento (spec documentos-pagamento): Sicaf, Consulta e Anexo em branco, para a CGOC.
(function (raiz) {
  // v0.9.2: a leitura da árvore do processo é a mesma da lista de assinaturas (comum/sei.js).
  const { listaEmTexto } = typeof module !== 'undefined' && module.exports ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { lerArvore } = typeof module !== 'undefined' && module.exports ? require('./sei.js') : raiz.ExtensaoIFTO.sei
  // Ordem em que os documentos externos são incluídos (nomes da lista "Tipo do Documento" do SEI).
  const TIPOS = Object.freeze(['Sicaf', 'Consulta', 'Anexo'])


  // "Sicaf (3600001)", "Sicaf 12 (3600001)": o rótulo começa com o nome do tipo.
  function ehDoTipo (rotulo, tipo) {
    const r = String(rotulo || '').trim().toLowerCase()
    const t = tipo.toLowerCase()
    return r === t || r.startsWith(t + ' ') || r.startsWith(t + '(')
  }
  function documentosEmBranco (documentos, tipos = TIPOS) {
    return (documentos || []).filter(doc => !doc.temArquivo && (doc.semConteudo || !doc.feitoNoSei) && tipos.some(tipo => ehDoTipo(doc.rotulo, tipo)))
  }

  // Opção da lista "Tipo do Documento" pelo nome exato (sem diferença de maiúsculas e espaços).
  function opcaoPeloNome (opcoes, nome) {
    const alvo = String(nome).trim().toLowerCase()
    return (opcoes || []).find(opcao => String(opcao.texto).trim().toLowerCase() === alvo) || null
  }

  // Pergunta antes de incluir, com os avisos (D5). v0.9.0: texto curto e direto (decisão D9).
  function textoDaConfirmacao ({ tipos = TIPOS, jaIncluidosHoje, emBranco }) {
    const lista = listaEmTexto(tipos)
    const tiposEmBranco = tipos.filter(tipo => (emBranco || []).some(doc => ehDoTipo(doc.rotulo, tipo)))
    let aviso = ''
    if (tiposEmBranco.length) aviso = `Este processo já tem ${listaEmTexto(tiposEmBranco)} sem arquivo.`
    else if (jaIncluidosHoje) aviso = `${lista} já foram incluídos hoje pela extensão.`
    if (!aviso) return `Incluir ${lista} neste processo?`
    return aviso + (tipos.length === 3 ? ' Incluir mais três?' : ' Incluir mesmo assim?')
  }

  // v0.9.0: envio direto ao SEI (decisão D8). O SEI é ISO-8859-1: o corpo do formulário vai codificado
  // como o navegador faria (letra fora do latim-1 vira &#código;).
  // v0.55.6: a página do SEI é lida como windows-1252; estas letras são os bytes 80 a 9F dela (o espaço marca os
  // bytes sem letra). Sem isto, o nome de arquivo com travessão voltava diferente e o SEI não salvava.
  const BYTES_80_A_9F = '€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ'
  // O código da letra em windows-1252 (acima de 255: não cabe).
  function byteDe (letra) {
    const byte = letra === ' ' ? -1 : BYTES_80_A_9F.indexOf(letra)
    return byte < 0 ? letra.codePointAt(0) : 0x80 + byte
  }
  // v0.61.0: texto em bytes windows-1252 (arquivo baixado); o que não cabe vira "&#número;".
  function bytesWindows1252 (texto) {
    const bytes = []
    for (const letra of String(texto == null ? '' : texto)) {
      const codigo = byteDe(letra)
      if (codigo < 256) bytes.push(codigo)
      else for (const sinal of `&#${codigo};`) bytes.push(sinal.charCodeAt(0))
    }
    return Uint8Array.from(bytes)
  }
  function codificarLatin1 (texto) {
    let saida = ''
    for (const letra of String(texto == null ? '' : texto)) {
      const codigo = byteDe(letra)
      if (/[A-Za-z0-9*\-._]/.test(letra)) saida += letra
      else if (letra === ' ') saida += '+'
      else if (codigo < 256) saida += '%' + codigo.toString(16).toUpperCase().padStart(2, '0')
      else saida += codificarLatin1('&#' + codigo + ';')
    }
    return saida
  }
  // campos: lista de [nome, valor] (a ordem do formulário).
  function montarCorpo (campos) {
    return campos.map(([nome, valor]) => codificarLatin1(nome) + '=' + codificarLatin1(valor)).join('&')
  }
  // Troca valores (todos os campos com o nome) ou acrescenta no fim.
  function trocarCampos (campos, novos) {
    const resultado = campos.filter(([nome]) => !(nome in novos))
    for (const [nome, valor] of Object.entries(novos)) if (valor !== undefined) resultado.push([nome, valor])
    return resultado
  }
  // Mensagem de erro que o SEI mostra na página devolvida (quadro de exceção), sem as marcas do HTML.
  function mensagemDoSei (html) {
    const achado = /id="divInfraExcecao"[^>]*>([\s\S]*?)<\/div>/i.exec(html || '')
    if (!achado) return ''
    return achado[1].replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
  }

  // v0.36.4: o SEI também avisa por janela (alert) na página devolvida. As mensagens fixas do formulário
  // (checagens do Salvar) já estão na página antes do envio; a nova é o motivo de não ter salvo.
  const textosDeAlerta = html => [...(html || '').matchAll(/alert\(\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1\s*\)/g)]
    .map(achado => achado[2].replace(/\\n/g, ' ').replace(/\\(.)/g, '$1').replace(/\s+/g, ' ').trim()).filter(Boolean)
  function alertaNovo (htmlDepois, htmlAntes) {
    const antes = new Set(textosDeAlerta(htmlAntes))
    return textosDeAlerta(htmlDepois).find(texto => !antes.has(texto)) || ''
  }

  // v0.36.4: alguns tipos de documento externo exigem o Número (o SEI marca o rótulo como obrigatório no
  // formulário do tipo); sem ele, o SEI não salva.
  const numeroObrigatorio = html => /<label[^>]*id="lblNumero"[^>]*class="[^"]*infraLabelObrigatorio/i.test(html || '') ||
    /<label[^>]*class="[^"]*infraLabelObrigatorio[^"]*"[^>]*id="lblNumero"/i.test(html || '')

  const api = { TIPOS, lerArvore, documentosEmBranco, opcaoPeloNome, textoDaConfirmacao, codificarLatin1, bytesWindows1252, montarCorpo, trocarCampos, mensagemDoSei, alertaNovo, numeroObrigatorio }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { documentosPagamento: api })
})(globalThis)
