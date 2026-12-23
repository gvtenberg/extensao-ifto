// v0.60.0 (spec certidoes-sicaf): certidões do PDF "Situação do Fornecedor" do SICAF, sem depender da página.
(function (raiz) {
  const nodejs = typeof module !== 'undefined' && module.exports
  const ajudas = nodejs ? require('./ajudas.js') : raiz.ExtensaoIFTO.ajudas
  const { listaEmTexto } = ajudas

  // Certidões com a data na própria linha (o pdf.js nem sempre escreve "Validade:" nela).
  const NOMES_DAS_LINHAS = ['Receita Federal e PGFN', 'FGTS', 'Trabalhista', 'Receita Estadual/Distrital', 'Receita Municipal']
  const QUALIFICACAO = 'Qualificação Econômico-Financeira'
  const DATA = /\d{2}\/\d{2}\/\d{4}/
  const primeiraData = texto => (DATA.exec(texto) || [''])[0]

  // Devolve { emitidoEm, certidoes: [{ nome, validade }] } ('' = data não lida).
  function lerCertidoes (texto) {
    const linhas = String(texto || '').split('\n').map(linha => linha.replace(/\s+/g, ' ').trim())
    const certidoes = []
    for (const nome of NOMES_DAS_LINHAS) {
      const linha = linhas.find(outra => outra.startsWith(nome))
      if (linha !== undefined) certidoes.push({ nome, validade: primeiraData(linha) })
    }
    // Nível VI: o título numa linha e "30/06/2027 Validade:" na seguinte.
    const inicio = linhas.findIndex(linha => linha.startsWith('VI - ' + QUALIFICACAO))
    if (inicio >= 0) {
      const fim = linhas.findIndex((linha, i) => i > inicio && linha.startsWith('Declara'))
      certidoes.push({ nome: QUALIFICACAO, validade: primeiraData(linhas.slice(inicio, fim < 0 ? undefined : fim).join(' ')) })
    }
    const emitidoEm = (/Emitido em:\s*(\d{2}\/\d{2}\/\d{4})/.exec(String(texto || '')) || [])[1] || ''
    return { emitidoEm, certidoes }
  }

  // "31/12/2026" → "20261231", para comparar.
  const ordem = data => data.split('/').reverse().join('')
  // hoje: "dd/mm/aaaa". A data de hoje ainda vale. Devolve { vencidas, semData } (nomes sem data legível).
  function certidoesVencidas (certidoes, hoje) {
    const lista = certidoes || []
    if (!lista.length) return { vencidas: [], semData: ['das certidões'] }
    return {
      vencidas: lista.filter(certidao => certidao.validade && ordem(certidao.validade) < ordem(hoje)),
      semData: lista.filter(certidao => !certidao.validade).map(certidao => certidao.nome)
    }
  }

  // Avisos da janela de confirmação: vermelho (vencida) e amarelo (não deu para ler); '' sem o que dizer.
  function avisosDeCertidoes ({ vencidas, semData }) {
    return {
      vermelho: vencidas.length ? 'Certidão vencida: ' + vencidas.map(certidao => `${certidao.nome} (${certidao.validade})`).join(', ') + '.' : '',
      amarelo: semData.length ? `Não consegui ler a validade: ${listaEmTexto(semData)}. Confira no PDF.` : ''
    }
  }
  const O_QUE_FAZER = 'O pagamento pode seguir; notifique a empresa (IN 3/2018, art. 31).'

  const api = { lerCertidoes, certidoesVencidas, avisosDeCertidoes, O_QUE_FAZER }
  if (nodejs) module.exports = api
  else raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { sicafCertidoes: api })
})(globalThis)
