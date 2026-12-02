// v0.40.0 (spec instrumento-cobranca, etapa 2b, D43): Consulta Consolidada do TCU de cada CNPJ, direto dos pedidos
// públicos do site (sem abrir aba). Devolve { cnpj: { razaoSocial, arquivo (base64), nomeDoArquivo, avisos } | { erro } }.
const tcu = globalThis.ExtensaoIFTO.tcu

async function pedirAoTcu (endereco, cabecalhos) {
  const controle = new AbortController()
  const relogio = setTimeout(() => controle.abort(), tcu.LIMITE_TCU_MS)
  try {
    return await fetch(endereco, { credentials: 'omit', cache: 'no-store', headers: cabecalhos, signal: controle.signal })
  } finally {
    clearTimeout(relogio)
  }
}

async function buscarTcu (cnpjs) {
  if (!await navegador.permissions.contains({ origins: tcu.ORIGENS_TCU })) return { semPermissao: true }
  const resultados = {}
  for (const cnpj of [...new Set((cnpjs || []).filter(regras.cnpjValido))]) {
    try {
      const resposta = await pedirAoTcu(tcu.enderecoCertidao(cnpj), { accept: 'application/json' })
      if (!resposta.ok) throw new Error(`O site do TCU respondeu com erro (${resposta.status}).`)
      const lido = tcu.lerResultado(await resposta.json())
      if (!lido.valido) throw new Error('Não consegui ler a resposta do site do TCU.')
      if (lido.cnpj && lido.cnpj !== cnpj) throw new Error('O site do TCU respondeu com outro CNPJ.')
      const pdf = await pedirAoTcu(tcu.enderecoCertidao(cnpj), { ...tcu.CABECALHOS_PDF })
      const bytes = new Uint8Array(await pdf.arrayBuffer())
      const ehPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 // "%PDF"
      if (!pdf.ok || !ehPdf) throw new Error('O site do TCU não devolveu o PDF.')
      resultados[cnpj] = { razaoSocial: lido.razaoSocial, avisos: lido.avisos, arquivo: regras.paraBase64(bytes), nomeDoArquivo: tcu.nomeDoArquivo(cnpj) }
    } catch (erro) {
      resultados[cnpj] = { erro: erro.name === 'AbortError' ? 'O site do TCU não respondeu em 60 segundos.' : (erro.message || 'O site do TCU não respondeu.') }
    }
  }
  return { resultados }
}
