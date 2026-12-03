// v0.40.0 (spec instrumento-cobranca, D45): na lista de contratos do Contratos.gov.br, aberta pelo botão "Abrir
// Contratos.gov.br" do aviso do SEI, a extensão tira os filtros, pesquisa o CNPJ da empresa e mostra os contratos
// achados. A pessoa escolhe; só então abre a tela de cadastro (onde vem o quadro "Salvar este contrato?").
// Nada é escrito no site. A lista só mostra os contratos da unidade (UASG) em uso: se o contrato é de outra, o
// quadro explica como trocar a unidade e deixa procurar de novo.
(async function () {
  if (window.top !== window) return
  const { instrumentoCobranca: regras, configuracoes } = globalThis.ExtensaoIFTO
  const navegador = globalThis.browser || globalThis.chrome
  if (document.querySelector('[data-extensao-ifto="lista-contratos"]')) return
  const opcoes = await configuracoes.lerConfiguracoes()
  if (!opcoes.instrumentoCobranca) return
  const { icProcessoPendente } = await navegador.storage.local.get('icProcessoPendente')
  const cnpj = regras.cnpjPendente(icProcessoPendente)
  if (!cnpj) return
  const cnpjFormatado = cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')

  const criar = (tag, propriedades = {}, filhos = []) => { const el = Object.assign(document.createElement(tag), propriedades); el.append(...filhos); return el }
  const hospedeiro = criar('div')
  hospedeiro.dataset.extensaoIfto = 'lista-contratos'
  const raiz = hospedeiro.attachShadow({ mode: 'open' })
  raiz.append(criar('style', { textContent: `
    :host { all: initial; }
    .quadro { position: fixed; z-index: 2147483000; right: 16px; bottom: 16px; width: min(420px, calc(100vw - 32px)); max-height: 80vh; overflow: auto;
      background: #fff; color: #1B2420; border: 1px solid #C9D1CC; border-radius: 10px; box-shadow: 0 4px 14px rgba(0,0,0,.18);
      font: 14px/1.45 system-ui, sans-serif; padding: 14px 16px; }
    .marca { display: inline-block; background: #1E5E33; color: #fff; font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 4px; }
    h2 { font-size: 15px; margin: 6px 0; }
    p { margin: 0 0 8px; }
    .aviso { background: #FFF6D6; border: 1px solid #B7791F; border-radius: 6px; padding: 6px 8px; }
    .botoes { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
    button { padding: 6px 12px; border-radius: 6px; border: 1px solid #9AA6A0; background: #fff; font: inherit; cursor: pointer; text-align: left; }
    button.principal { background: #1E5E33; border-color: #1E5E33; color: #fff; }
  ` }))
  const quadro = criar('div', { className: 'quadro' })
  raiz.append(quadro)
  document.body.append(hospedeiro)
  const marca = criar('span', { className: 'marca', textContent: 'Extensão IFTO' })
  const mostrar = (...filhos) => quadro.replaceChildren(marca.cloneNode(true), ...filhos)

  const esperar = ms => new Promise(resolver => setTimeout(resolver, ms))
  const tabelaPronta = () => {
    if (!document.getElementById('crudTable')) return false
    const caixa = document.getElementById('crudTable_processing')
    if (caixa && caixa.offsetParent !== null && getComputedStyle(caixa).display !== 'none') return false
    return Boolean(document.querySelector('#crudTable tbody tr'))
  }
  async function esperarTabela (limiteMs = 20000) {
    const fim = Date.now() + limiteMs
    while (Date.now() < fim) { if (tabelaPronta()) return true; await esperar(300) }
    return false
  }
  const linhas = () => [...document.querySelectorAll('#crudTable tbody tr')].filter(tr => !tr.querySelector('.dataTables_empty') && tr.cells.length > 3).map(tr => ({
    numero: (tr.cells[1] && tr.cells[1].textContent) || '',
    fornecedor: ((tr.cells[2] && (tr.cells[2].querySelector('[title]') || tr.cells[2]).getAttribute('title')) || (tr.cells[2] && tr.cells[2].textContent) || '').trim(),
    href: ((tr.querySelector('a[title="Visualizar"]') || {}).href) || ''
  }))

  async function procurar () {
    mostrar(criar('h2', { textContent: 'Procurando o contrato…' }), criar('p', { textContent: `CNPJ ${cnpjFormatado}. Tirando os filtros do site e pesquisando.` }))
    if (!(await esperarTabela())) { mostrar(criar('p', { className: 'aviso', textContent: 'A lista de contratos não abriu. Entre no site (gov.br) e clique em "Procurar de novo".' }), botaoDeNovo()); return }
    // Filtros ligados escondem contratos: o botão "Remover filtros" só aparece quando há algum.
    const remover = document.getElementById('remove_filters_button')
    if (remover && !remover.classList.contains('hidden')) { remover.click(); await esperar(1500); await esperarTabela() }
    const campo = document.querySelector('#crudTable_filter input[type="search"]')
    if (!campo) { mostrar(criar('p', { className: 'aviso', textContent: 'Não encontrei o campo "Pesquisar" da lista. Digite o CNPJ nele e escolha o contrato.' })); return }
    campo.value = cnpjFormatado
    campo.dispatchEvent(new Event('input', { bubbles: true }))
    campo.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: '0' }))
    await esperar(1500)
    await esperarTabela(10000)
    const contratos = regras.contratosDoCnpjNaLista(linhas(), cnpj)
    if (!contratos.length) {
      mostrar(
        criar('h2', { textContent: 'Nenhum contrato deste CNPJ' }),
        criar('p', { className: 'aviso', textContent: `Não encontrei contrato da empresa ${cnpjFormatado} na unidade (UASG) que o site está usando. O contrato pode ser de outra UASG: troque a unidade no site (menu do seu nome, no alto da página) e clique em "Procurar de novo".` }),
        criar('div', { className: 'botoes' }, [botaoDeNovo()])
      )
      return
    }
    mostrar(
      criar('h2', { textContent: contratos.length === 1 ? 'Contrato encontrado' : 'Escolha o contrato da nota' }),
      criar('p', { textContent: 'Clique para abrir o cadastro do Instrumento de Cobrança deste contrato. Lá a extensão pergunta se você quer salvar o contrato para o processo.' }),
      criar('div', { className: 'botoes' }, contratos.map((contrato, i) => {
        const botao = criar('button', { type: 'button', className: contratos.length === 1 ? 'principal' : '', textContent: `Contrato ${contrato.contrato || contrato.id} – ${contrato.fornecedor}` })
        botao.addEventListener('click', () => { window.location.href = regras.enderecoCadastro(contrato.id) })
        return botao
      }))
    )
  }
  function botaoDeNovo () {
    const botao = criar('button', { type: 'button', textContent: 'Procurar de novo' })
    botao.addEventListener('click', procurar)
    return botao
  }
  procurar()
})()
