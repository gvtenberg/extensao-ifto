// v0.56.0 (spec nomes-situacoes-apropriacao, etapa 5): nome da empresa de cada apropriação (NP e DD) na janela
// "Como deseja apropriar?" do Contratos.gov.br. A janela só mostra o código (2026NP001666); a pessoa guarda o nome
// e a extensão mostra "2026NP001666 - Banco do Brasil S.A." (D6). O nome é guardado pelo código (D8).
(function (raiz) {
  const CODIGO = /^\d{4}(NP|DD)\d{6}$/

  // Texto das configurações: uma linha por código, "2026NP001666 = Banco do Brasil S.A.". Linha sem código válido ou
  // sem nome é ignorada; código repetido fica com o último nome.
  function lerNomes (texto) {
    let lista = []
    for (const linha of String(texto || '').split('\n')) {
      const meio = linha.indexOf('=')
      if (meio < 0) continue
      lista = guardarNome(lista, linha.slice(0, meio).trim(), linha.slice(meio + 1).trim())
    }
    return lista
  }
  const nomesEmTexto = lista => (lista || []).map(item => `${item.codigo} = ${item.nome}`).join('\n')

  // Põe ou troca o nome de um código; nome vazio apaga. Código que não é NP/DD não entra.
  function guardarNome (lista, codigo, nome) {
    const cod = String(codigo || '').trim().toUpperCase()
    const novo = String(nome || '').replace(/\s+/g, ' ').trim()
    const resto = (lista || []).filter(item => item.codigo !== cod)
    if (!CODIGO.test(cod) || !novo) return CODIGO.test(cod) ? resto : [...(lista || [])]
    return [...resto, { codigo: cod, nome: novo }]
  }

  const nomeDoCodigo = (lista, codigo) => ((lista || []).find(item => item.codigo === String(codigo || '').trim().toUpperCase()) || {}).nome || ''

  // "código - nome"; sem nome guardado, só o código (a opção não muda).
  function textoComNome (codigo, lista) {
    const cod = String(codigo || '').trim()
    const nome = nomeDoCodigo(lista, cod)
    return nome ? cod + ' - ' + nome : cod
  }

  // D7: com a opção ligada, os códigos com nome vêm primeiro, em ordem alfabética do nome (o mesmo nome fica na ordem do
  // site); os outros seguem na ordem do site. Recebe e devolve a lista de códigos; nada é escondido.
  function ordenar (codigos, lista, nomeadosPrimeiro) {
    if (!nomeadosPrimeiro) return [...codigos]
    const nomeados = codigos.map((codigo, posicao) => ({ codigo, posicao, nome: nomeDoCodigo(lista, codigo) })).filter(item => item.nome)
    nomeados.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }) || a.posicao - b.posicao)
    return [...nomeados.map(item => item.codigo), ...codigos.filter(codigo => !nomeDoCodigo(lista, codigo))]
  }

  const api = { CODIGO, lerNomes, nomesEmTexto, guardarNome, nomeDoCodigo, textoComNome, ordenar }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { nomesApropriacao: api })
})(globalThis)
