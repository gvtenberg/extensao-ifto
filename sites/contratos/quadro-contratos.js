// v0.45.0 (spec instrumento-cobranca-preencher, etapa 4d3): peças comuns das janelas da extensão sobre as listas do
// Contratos.gov.br (lista de contratos e Minutas de empenho), tiradas de sites/contratos/lista-contratos.js para as
// duas janelas serem iguais (regra do usuário) sem copiar código. As duas listas são tabelas do mesmo tipo (#crudTable).
(function (raiz) {
  const { criarElemento: criar } = globalThis.ExtensaoIFTO.ajudas
  const log = raiz.ExtensaoIFTO.registro.criar('lista do Contratos.gov.br') // v0.49.0 (spec mensagens-console, etapa 2)
  const { esperar } = raiz.ExtensaoIFTO.ajudas // v0.43.3 (spec juntar-ajudas)
  // v0.43.0 (spec quadro-unico-e-cores, etapa 5): o quadro (IFTO, –, ×, Esc, foco, cores) vem de comum/quadro.js;
  // aqui só o lugar e as peças de dentro. Os botões das escolhas ficam em coluna no corpo (.opcoes).
  const ESTILO = `
    .janela { right: 16px; bottom: 16px; width: min(420px, calc(100vw - 32px)); max-height: 80vh; }
    h2 { font-size: 15px; margin: 0 0 6px; }
    p { margin: 0 0 8px; }
    .opcoes { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
    .opcoes button.acao { text-align: left; padding: 4px 12px; }
    .lado-a-lado { display: flex; gap: 8px; margin-top: 8px; }
    .lado-a-lado button.acao { flex: 1; min-height: 36px; }
    input[type="text"], select { padding: 6px 8px; border-radius: 6px; border: 1px solid var(--borda-forte); font: inherit; width: 100%; background: var(--cartao); color: var(--texto); }
  `

  // Janela móvel (regra do usuário) com × e Esc que param o fluxo (regra de topo). nome: data-extensao-ifto; aoParar: o que apagar.
  // titulo: o que a janela faz (topo do quadro).
  function abrirQuadro (nome, aoParar, titulo = 'Contratos.gov.br') {
    const quadro = raiz.ExtensaoIFTO.quadro.criarQuadro({ titulo, recolher: true, estilo: ESTILO, pai: null, aoCancelar: () => api.parar() })
    quadro.hospedeiro.dataset.extensaoIfto = nome
    document.body.append(quadro.hospedeiro)
    quadro.focar()
    const api = {
      parado: false,
      async parar () {
        if (api.parado) return
        api.parado = true
        quadro.fechar()
        if (aoParar) await aoParar()
      },
      mostrar (...filhos) { quadro.trocar(() => quadro.corpo.replaceChildren(...filhos.filter(Boolean))) },
      aviso: texto => criar('p', { className: 'aviso amarelo', textContent: texto }),
      botoes: lista => criar('div', { className: 'opcoes' }, lista),
      ladoALado: lista => criar('div', { className: 'lado-a-lado' }, lista), // v0.60.3: poucos botões curtos, na mesma linha
      botao (texto, aoClicar, principal = false) {
        const botao = criar('button', { type: 'button', className: 'acao' + (principal ? ' principal' : ''), textContent: texto })
        botao.addEventListener('click', aoClicar)
        return botao
      }
    }
    return api
  }

  // v0.57.2: leitura da tabela do site (#crudTable), usada pelas listas e pela busca do Instrumento de Cobrança.
  const processando = () => { const caixa = document.getElementById('crudTable_processing'); return Boolean(caixa && caixa.offsetParent !== null && getComputedStyle(caixa).display !== 'none') }
  const linhasDaTabela = () => [...document.querySelectorAll('#crudTable tbody tr')].filter(tr => !tr.querySelector('.dataTables_empty') && tr.cells.length > 3)
  const titulosDaTabela = () => [...document.querySelectorAll('#crudTable thead th')].map(th => th.textContent.replace(/\s+/g, ' ').trim())
  // Coluna pelo título (igual, ou com contem: o título tem o trecho, sem diferenciar maiúsculas); sem ele, a posição de antes.
  const colunaPorTitulo = (titulo, padrao, { contem = false } = {}) => {
    const titulos = titulosDaTabela()
    const posicao = contem ? titulos.findIndex(texto => texto.toUpperCase().includes(titulo.toUpperCase())) : titulos.indexOf(titulo)
    return posicao >= 0 ? posicao : padrao
  }
  // Lista aberta: sem "Processando" e com linhas ou com a mensagem de lista vazia.
  const listaCarregada = () => Boolean(document.getElementById('crudTable') && !processando() && (linhasDaTabela().length || document.querySelector('#crudTable .dataTables_empty')))
  // Tabela do site (#crudTable) pronta: sem a caixa "Processando" e com ao menos uma linha.
  const tabelaPronta = () => Boolean(document.getElementById('crudTable') && !processando() && document.querySelector('#crudTable tbody tr'))
  async function esperarTabela (parado = () => false, limiteMs = 20000) {
    const fim = Date.now() + limiteMs
    while (Date.now() < fim && !parado()) { if (tabelaPronta()) return true; await esperar(300) }
    if (!parado()) log.erro('a tabela da lista não ficou pronta em', Math.round(limiteMs / 1000), 's')
    return false
  }
  // Tira os filtros (escondem linhas; o botão "Remover filtros" só aparece com algum) e digita em "Pesquisar".
  // Devolve 'sem-tabela', 'sem-campo', 'parado' ou 'ok'.
  async function pesquisar (texto, parado = () => false) {
    if (!(await esperarTabela(parado))) return parado() ? 'parado' : 'sem-tabela'
    const remover = document.getElementById('remove_filters_button')
    if (remover && !remover.classList.contains('hidden')) { remover.click(); await esperar(1500); await esperarTabela(parado) }
    if (parado()) return 'parado'
    const campo = document.querySelector('#crudTable_filter input[type="search"]')
    if (!campo) { log.erro('não achei o campo "Pesquisar" da lista'); return 'sem-campo' }
    log('pesquisando na lista:', texto)
    const escrever = valor => {
      campo.value = valor
      campo.dispatchEvent(new Event('input', { bubbles: true }))
      campo.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: '0' }))
    }
    // v0.58.0: o site só busca de novo quando o texto muda; a mesma pesquisa repetida precisa passar pelo vazio.
    if (campo.value === texto) { escrever(''); await esperar(1500); await esperarTabela(parado, 10000) }
    escrever(texto)
    await esperar(1500)
    await esperarTabela(parado, 10000)
    return parado() ? 'parado' : 'ok'
  }
  // Destaque no botão ou opção do site que a pessoa deve clicar (F22: a extensão prepara, a pessoa clica).
  function destacar (el) {
    if (!el) { log.erro('nada a destacar: o botão ou a opção do site não apareceu'); return false }
    raiz.ExtensaoIFTO.quadro.destacar(el, '--pendente', 3) // cor de alerta da lista única (comum/quadro.js)
    return true
  }

  raiz.ExtensaoIFTO = Object.assign(raiz.ExtensaoIFTO || {}, { quadroContratos: { criar, esperar, abrirQuadro, esperarTabela, pesquisar, destacar, processando, linhasDaTabela, titulosDaTabela, colunaPorTitulo, listaCarregada } })
})(globalThis)
