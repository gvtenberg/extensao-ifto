// v0.42.0 (spec trocar-uasg-contratos, etapa 1): regras puras para trocar a UASG (unidade) no Contratos.gov.br.
// A lista de contratos só mostra a UASG que o site está usando; aqui ficam: ler a UASG do cabeçalho, ler a página
// "Mudar UG", escolher e ordenar as opções, a lista de UASGs das configurações e a nota que sobrevive ao recarregar.
(function (raiz) {
  // Quanto tempo a nota "troquei a UASG" vale (o site recarrega a página logo depois da troca).
  const VALIDADE_NOTA_MS = 10 * 60 * 1000

  const tirarTags = html => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')

  // R2: cabeçalho do site "UG/UASG: 158131". Aceita o HTML ou o texto; sem o cabeçalho, '' (o texto fica genérico).
  function uasgDoCabecalho (htmlOuTexto) {
    const achado = /UG\/UASG:\s*(\d{6})\b/.exec(tirarTags(htmlOuTexto))
    return achado ? achado[1] : ''
  }

  // v0.57.2: a UASG que o site mostra no cabeçalho da página aberta ('' sem o cabeçalho). Antes, a mesma linha em lista-contratos.js e mudar-ug.js.
  const uasgDaPagina = doc => uasgDoCabecalho((doc.querySelector('div.pull-left.info') || {}).textContent || '')

  // R3: campo das configurações "UASGs do Contratos.gov.br": 6 dígitos separados por vírgula, espaço ou linha.
  // Repetidas saem; o que não tem 6 dígitos é ignorado.
  function lerUasgs (texto) {
    const lista = String(texto || '').split(/[\s,;]+/).filter(parte => /^\d{6}$/.test(parte))
    return [...new Set(lista)]
  }
  const uasgsEmTexto = lista => (lista || []).join(', ')

  // Página "Mudar UG" (/mudar-ug): o formulário tem `_token` e `select#ug` com "158336 - IFTO/CAMPUS PALMAS",
  // cujo valor é o número interno do site (não é a UASG).
  function lerOpcoesMudarUg (html) {
    const opcoes = []
    const padrao = /<option\s+value="(\d+)"[^>]*>\s*(\d{6})\s*-\s*([^<]*)/g
    let achado
    while ((achado = padrao.exec(String(html || '')))) opcoes.push({ valor: achado[1], uasg: achado[2], nome: achado[3].trim() })
    return opcoes
  }
  function lerTokenMudarUg (html) {
    const achado = /<input[^>]*name="_token"[^>]*value="([^"]+)"/.exec(String(html || '')) || /<input[^>]*value="([^"]+)"[^>]*name="_token"/.exec(String(html || ''))
    return achado ? achado[1] : ''
  }

  // R4: as opções para trocar são as do site menos a UASG em uso.
  const opcoesParaTrocar = (opcoes, atual) => (opcoes || []).filter(opcao => opcao.uasg !== atual)

  // R4: as salvas nas configurações primeiro (na ordem da pessoa), depois as outras do site. Salva que o site não
  // oferece a esta pessoa não aparece: vai em `ausentes` (para a linha do console).
  function ordenarOpcoes (opcoes, salvas) {
    const lista = salvas || []
    const dasSalvas = lista.map(uasg => opcoes.find(opcao => opcao.uasg === uasg)).filter(Boolean)
    const outras = opcoes.filter(opcao => !lista.includes(opcao.uasg))
    return { opcoes: [...dasSalvas, ...outras], ausentes: lista.filter(uasg => !opcoes.some(opcao => opcao.uasg === uasg)) }
  }

  // R5: UASG escolhida na janela entra sozinha nas configurações, só se a lista já tem alguma
  // (lista vazia continua querendo dizer "use a lista do site"). Devolve o texto novo do campo.
  function salvasComEscolhida (textoAtual, uasg) {
    const lista = lerUasgs(textoAtual)
    if (!lista.length || lista.includes(uasg) || !/^\d{6}$/.test(uasg)) return uasgsEmTexto(lista)
    return uasgsEmTexto([...lista, uasg])
  }

  // R6: o mesmo formulário que o site envia (PUT /mudaug com _token e ug = número interno).
  const enderecoMudarUg = origem => `${origem}/mudar-ug`
  const enderecoTrocaUg = origem => `${origem}/mudaug`
  function corpoDaTroca (token, valor) {
    return new URLSearchParams({ _method: 'PUT', _token: token, ug: valor }).toString()
  }

  // R6: nota curta guardada antes de trocar, para a janela voltar sozinha depois do recarregamento.
  // modo: "segundoplano" (o site recarrega a lista) ou "formulario" (a página "Mudar UG" é aberta e preenchida);
  // etapa (só no "formulario"): "aberta" (falta escolher e clicar em "Alterar"), "enviada" (clicou) ou "concluida".
  const notaDaTroca = (uasg, modo = 'segundoplano', agora = Date.now()) => ({ uasg, modo, etapa: modo === 'formulario' ? 'aberta' : 'concluida', em: agora })
  function notaValida (nota, agora = Date.now()) {
    return Boolean(nota && /^\d{6}$/.test(String(nota.uasg || '')) && agora - Number(nota.em) >= 0 && agora - Number(nota.em) <= VALIDADE_NOTA_MS)
  }

  // R2: texto quando não achou contrato.
  function textoSemContrato (cnpjFormatado, uasgAtual) {
    const onde = uasgAtual ? `na UASG ${uasgAtual}, que o site está usando` : 'na UASG que o site está usando'
    return `Não encontrei contrato da empresa ${cnpjFormatado} ${onde}. O contrato pode ser de outra UASG: clique em "Trocar UG/UASG".`
  }

  const api = { VALIDADE_NOTA_MS, uasgDoCabecalho, uasgDaPagina, lerUasgs, uasgsEmTexto, lerOpcoesMudarUg, lerTokenMudarUg, opcoesParaTrocar, ordenarOpcoes, salvasComEscolhida, enderecoMudarUg, enderecoTrocaUg, corpoDaTroca, notaDaTroca, notaValida, textoSemContrato }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { trocarUasg: api })
})(globalThis)
