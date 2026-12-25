// Spec testes-no-navegador (etapa 3): SEI reconhecido, campos de senha, barra, dados do processo, processo e
// documento novos com Público. Páginas do SEI salvas, abertas com a extensão no Chromium.
const fs = require('fs')
const path = require('path')
/* global getComputedStyle, HTMLFormElement, location */
const test = require('node:test')
const assert = require('node:assert')
const { abrirNavegador, abrirSei, botoesDaBarra, configurar, esperarEmQuadro, itensDaExtensao, faltam, SALVOS, abrirEndereco } = require('./ajudantes.js')

const ENTRADA = 'paginas-sei/Pagina Inicial SEI.html'
// Quadro da assinatura (a página SEI-pagina-assinar-documento.html foi salva quebrada: começa com um <iframe> aberto).
const ASSINAR = 'paginas-sei/SEI_IFTO - 3388682 - Ateste Fatura Serviços_files/controlador_OuJc.htm'
const COM_VERSAO = 'paginas-sei/Pagina Assinatura de Documento.html'
const NOTAS_CGOC = 'paginas-sei/processo-duas-faturas-extensao-2-sicafs.html'
const SEM_NOTAS_CGOC = 'paginas-sei/SEI - 23236.019425_2022-48-aberto-cgoc.html'
// Quadro da direita do processo (arvore_visualizar): a árvore salva pede esse quadro pelo endereço real.
const PROCESSO = 'paginas-sei/SEI - 23236.012523_2026-88_files/controlador_002_uiXL.html'
const EDITAL_NOVO = 'paginas-sei/pagina-sei-adicionar-edital-gabinete.html'
const PROCESSO_NOVO = 'paginas-sei/Novo-processo-sei.html'
const SEI = 'https://sei.ifto.edu.br'

const detalhes = r => ' Console: ' + r.consola.join(' | ')

// Campo de senha depois da extensão: o visível (id pwdSenha) e quantos campos se chamam pwdSenha.
async function campoSenha (pagina) {
  await pagina.waitForTimeout(1500)
  return pagina.evaluate(() => {
    const campo = document.getElementById('pwdSenha')
    return { tipo: campo && campo.type, nome: campo && campo.name, classe: campo && campo.className, tecla: campo && campo.getAttribute('onkeypress'), comNome: document.getElementsByName('pwdSenha').length }
  })
}

test('T08, T10 – Senha na tela de entrada do SEI é campo de senha; desligada, o SEI fica como era', { skip: faltam(ENTRADA) }, async () => {
  const endereco = '/sip/login.php?sigla_orgao_sistema=IFTO&sigla_sistema=SEI'
  let r = await abrirNavegador()
  try {
    const campo = await campoSenha(await abrirEndereco(r, ENTRADA, endereco))
    assert.equal(campo.tipo, 'password', 'campo da senha não virou campo de senha.' + detalhes(r))
    assert.equal(campo.nome, 'pwdSenha', 'campo de senha sem o nome que o SEI lê')
    assert.equal(campo.comNome, 1, 'sobrou o campo escondido do SEI')
    assert.ok(!/\bmasked\b/.test(campo.classe), 'campo ainda com a classe "masked"')
    assert.deepEqual(r.bloqueados, [], 'pedidos para fora do SEI')
  } finally { await r.fechar() }
  r = await abrirNavegador()
  try {
    await configurar(r, { senhaReconhecidaPeloNavegador: false })
    const campo = await campoSenha(await abrirEndereco(r, ENTRADA, endereco))
    assert.equal(campo.tipo, 'text', 'opção desligada, mas o campo mudou')
    assert.ok(/\bmasked\b/.test(campo.classe), 'opção desligada, mas o campo do SEI foi trocado')
  } finally { await r.fechar() }
})

test('T09 – Senha na assinatura: campo de senha, Enter do SEI mantido e a senha vai no formulário', { skip: faltam(ASSINAR) }, async () => {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, ASSINAR, { acao: 'documento_assinar' })
    const campo = await campoSenha(pagina)
    assert.equal(campo.tipo, 'password', 'campo da senha não virou campo de senha.' + detalhes(r))
    assert.match(campo.tecla || '', /tratarSenha/, 'perdeu o Enter do SEI (onkeypress)')
    // O que o SEI receberia ao assinar: o formulário enviado com a senha digitada (nada sai do teste).
    await pagina.fill('#pwdSenha', 'senha-de-teste')
    await pagina.evaluate(() => HTMLFormElement.prototype.submit.call(document.getElementById('frmAssinaturas')))
    await pagina.waitForTimeout(1000)
    const enviado = r.pedidos.find(p => p.metodo === 'POST' && p.acao === 'documento_assinar')
    assert.ok(enviado, 'formulário de assinatura não foi enviado')
    // Nesta página o campo escondido do SEI fica (outro <span>); o PHP do SEI lê o último pwdSenha enviado.
    const senhas = new URLSearchParams(enviado.dados || '').getAll('pwdSenha')
    assert.equal(senhas[senhas.length - 1], 'senha-de-teste', 'a senha não foi no formulário: ' + enviado.dados)
  } finally { await r.fechar() }
})

// Barra de um processo salvo na CGOC: botões visíveis e posição da caixa.
async function barraNaCgoc (rel, config) {
  const r = await abrirNavegador()
  try {
    if (config) await configurar(r, config)
    const pagina = await abrirSei(r, rel)
    await pagina.waitForTimeout(4000)
    const caixa = await pagina.evaluate(() => {
      const barra = document.querySelector('[data-extensao-ifto="barra"]')
      const raiz = barra && barra.shadowRoot
      if (!raiz) return null
      const ret = e => { const c = e.getBoundingClientRect(); return { topo: c.top, fim: c.bottom, esquerda: c.left } }
      const alto = document.getElementById('navInfraBarraNavegacao')
      return {
        marca: (raiz.querySelector('.marca') || {}).textContent,
        botoes: [...raiz.querySelectorAll('.botoes button')].filter(b => b.checkVisibility()).map(ret),
        caixa: ret(raiz.querySelector('.barra')),
        fimDoAlto: alto ? alto.getBoundingClientRect().bottom : 0
      }
    })
    return { lista: await botoesDaBarra(pagina), caixa, r }
  } finally { await r.fechar() }
}

test('T78 – Na CGOC, só o botão das notas sem SICAF; sem notas pendentes, nenhum botão', { skip: faltam(NOTAS_CGOC, SEM_NOTAS_CGOC) }, async () => {
  // v0.43.2: a Folha de Encaminhamento também aparece na CGOC com o processo aberto (regra da Folha); fica fora da conta.
  const semFolha = l => l.filter(b => b !== 'Folha de Encaminhamento')
  const com = await barraNaCgoc(NOTAS_CGOC)
  com.lista = semFolha(com.lista)
  assert.equal(com.lista.length, 1, 'botões na barra: ' + com.lista.join(', ') + detalhes(com.r))
  assert.match(com.lista[0], /sem SICAF ou Simples – Buscar$/, 'botão das notas: ' + com.lista[0])
  const sem = await barraNaCgoc(SEM_NOTAS_CGOC)
  // v0.63.0 (spec enviar-financeiro): processo de pagamento com Folha mostra também o botão do envio; nenhum outro.
  assert.deepEqual(semFolha(sem.lista), ['Enviar para o financeiro'], 'botões do processo sem notas pendentes: ' + sem.lista.join(', ') + detalhes(sem.r))
})

test('T74 – Botões juntos numa caixa "IFTO", um embaixo do outro, abaixo dos links do SEI', { skip: faltam(NOTAS_CGOC) }, async () => {
  // Lista de assinaturas "Sempre ligada": dois botões na mesma caixa.
  const { lista, caixa, r } = await barraNaCgoc(NOTAS_CGOC, { listaAssinaturas: 'sempre' })
  assert.ok(caixa, 'barra não apareceu' + detalhes(r))
  assert.equal(caixa.marca, 'IFTO', 'caixa sem a etiqueta IFTO')
  assert.ok(caixa.botoes.length >= 2, 'menos de dois botões: ' + lista.join(', '))
  for (let i = 1; i < caixa.botoes.length; i++) {
    assert.ok(caixa.botoes[i].topo >= caixa.botoes[i - 1].fim - 1, 'botões lado a lado, não um embaixo do outro')
    assert.equal(caixa.botoes[i].esquerda, caixa.botoes[0].esquerda, 'botões desalinhados')
  }
  assert.ok(caixa.caixa.topo >= caixa.fimDoAlto, 'a caixa cobre a barra de links do alto do SEI')
})

test('T176 – SEI numa versão não testada: aviso com "Continuar usando", que não volta', { skip: faltam(COM_VERSAO) }, async () => {
  const r = await abrirNavegador()
  try {
    // A página salva é do SEI 5.0.4: o teste a serve como se fosse de uma versão nova (último a registrar responde primeiro).
    const html = fs.readFileSync(path.join(SALVOS, COM_VERSAO), 'latin1').replace(/js\/sei\.js\?5\.0\.4/g, 'js/sei.js?5.1.0')
    await r.contexto.route(u => u.searchParams.get('versao_nova') === '1', rota => rota.fulfill({ status: 200, contentType: 'text/html', body: Buffer.from(html, 'latin1') }))
    const endereco = `${SEI}/sei/controlador.php?acao=procedimento_controlar&versao_nova=1`
    const pagina = await r.contexto.newPage()
    pagina.on('console', m => { if (/Extens[aã]o IFTO/i.test(m.text())) r.consola.push(m.text()) })
    await pagina.goto(endereco)
    const aviso = pagina.locator('[data-extensao-ifto="aviso-versao-sei"]')
    await aviso.waitFor({ state: 'attached', timeout: 8000 }).catch(() => {})
    const item = (await itensDaExtensao(pagina)).find(i => i.tipo === 'aviso-versao-sei')
    assert.ok(item, 'aviso da versão não apareceu.' + detalhes(r))
    assert.match(item.texto, /O SEI do IFTO mudou para a versão 5\.1\.0/)
    assert.match(item.texto, /Desativar a extensão no SEI/)
    await aviso.locator('button', { hasText: 'Continuar usando' }).click()
    await aviso.waitFor({ state: 'detached', timeout: 5000 })
    const outra = await r.contexto.newPage()
    await outra.goto(endereco)
    await outra.waitForTimeout(2500)
    assert.equal(await outra.locator('[data-extensao-ifto="aviso-versao-sei"]').count(), 0, 'o aviso voltou depois de "Continuar usando"')
  } finally { await r.fechar() }
})

// Resposta do SEI à "Consultar/Alterar Processo" (página não salva): só os campos que a extensão lê.
const CONSULTA = '<!DOCTYPE html><html><body><form id="frmProcedimentoCadastro">' +
  '<select id="selTipoProcedimento"><option value="null"></option><option value="1" selected>Gestão de Contrato: Pagamento</option></select>' +
  '<input type="text" id="txtDescricao" value="Pagamento da empresa de teste">' +
  '<select id="selInteressadosProcedimento"><option value="7">Empresa de Teste Ltda</option></select>' +
  '<input type="hidden" id="hdnProtocoloFormatado" value="23236.012523/2026-88">' +
  '<input type="hidden" id="hdnDtaGeracao" value="01/12/2026"></form></body></html>'

// Abre o processo salvo e devolve os dados que a extensão pôs na tela do processo.
async function telaDoProcesso ({ config, responder } = {}) {
  const r = await abrirNavegador()
  try {
    if (config) await configurar(r, config)
    // No SEI o quadro de dentro copia o HTML montado pelo quadro de fora (parent.HTML); na página salva ele vem
    // vazio e apagaria "Processo aberto…". Aqui o "inicializar" do quadro salvo não faz nada (o texto salvo fica).
    await r.contexto.addInitScript(() => {
      if (decodeURIComponent(location.href).includes('controlador_data/controlador_uiXL.html')) Object.defineProperty(window, 'inicializar', { value () {}, writable: false, configurable: false })
    })
    await r.contexto.route(u => u.searchParams.get('acao') === 'procedimento_alterar', responder || (rota => rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: CONSULTA })))
    const pagina = await abrirSei(r, PROCESSO, { acao: 'arvore_visualizar' })
    const achado = await esperarEmQuadro(pagina, '#extensao-ifto-dados-processo', config ? 3000 : 8000)
    const lidos = achado && await achado.el.evaluate(caixa => {
      const info = caixa.ownerDocument.getElementById('divArvoreInformacao')
      const tamanho = e => getComputedStyle(e).fontSize
      return {
        texto: caixa.innerText,
        tamanhos: [...caixa.querySelectorAll('p')].map(tamanho),
        tamanhoSei: info && tamanho(info.querySelector('p, span, div') || info),
        cor: (caixa.querySelector('p') && getComputedStyle(caixa.querySelector('p')).color)
      }
    })
    return { lidos, r, pedidos: r.pedidos }
  } finally { await r.fechar() }
}

test('T218, T226 – Tipo, Especificação e Interessados na tela do processo, com a letra do SEI', { skip: faltam(PROCESSO) }, async () => {
  const { lidos, r } = await telaDoProcesso()
  assert.ok(lidos, 'dados do processo não apareceram.' + detalhes(r))
  assert.match(lidos.texto, /Tipo do Processo:\s*Gestão de Contrato: Pagamento/)
  assert.match(lidos.texto, /Especificação:\s*Pagamento da empresa de teste/)
  assert.match(lidos.texto, /Interessados:\s*Empresa de Teste Ltda/)
  for (const t of lidos.tamanhos) assert.equal(t, lidos.tamanhoSei, 'letra diferente de "Processo aberto…"')
  // Só lê: nenhum envio ao SEI.
  assert.deepEqual(r.pedidos.filter(p => p.metodo === 'POST'), [], 'a extensão enviou algo ao SEI')
})

test('T219 – Desligar os dados do processo: a tela fica como o SEI mostra', { skip: faltam(PROCESSO) }, async () => {
  const { lidos } = await telaDoProcesso({ config: { dadosDoProcesso: false } })
  assert.equal(lidos, null, 'dados do processo apareceram com a opção desligada')
})

test('T224 – SEI sem responder: aviso cinza "Não consegui ler os dados do processo agora…"', { skip: faltam(PROCESSO) }, async () => {
  // O SEI não responde (tempo esgotado): o aviso aparece e a página continua.
  const { lidos, r } = await telaDoProcesso({ responder: rota => rota.abort('timedout') })
  assert.ok(lidos, 'aviso não apareceu.' + detalhes(r))
  assert.match(lidos.texto, /^Não consegui ler os dados do processo agora/)
  assert.equal(lidos.cor, 'rgb(91, 102, 96)', 'aviso não está em cinza')
})

// Formulário novo do SEI: nível de acesso marcado, aviso da extensão e pedidos de gravar.
async function formularioNovo (rel, acao) {
  const r = await abrirNavegador()
  try {
    const pagina = await abrirSei(r, rel, { acao })
    await pagina.waitForTimeout(2500)
    const nivel = await pagina.evaluate(() => ['optPublico', 'optRestrito', 'optSigiloso'].filter(id => document.getElementById(id)?.checked))
    const aviso = (await itensDaExtensao(pagina)).find(i => i.tipo === 'documento-externo')
    return { nivel, aviso, gravou: r.pedidos.filter(p => p.metodo === 'POST'), r }
  } finally { await r.fechar() }
}

test('T113 – Documento interno novo já vem com Público marcado, com aviso, sem salvar', { skip: faltam(EDITAL_NOVO) }, async () => {
  const { nivel, aviso, gravou, r } = await formularioNovo(EDITAL_NOVO, 'documento_gerar')
  assert.deepEqual(nivel, ['optPublico'], 'nível de acesso marcado.' + detalhes(r))
  assert.ok(aviso && /Público/.test(aviso.texto), 'sem o aviso da extensão: ' + JSON.stringify(aviso))
  assert.deepEqual(gravou, [], 'a extensão salvou algo')
})

test('T217 – Processo novo já vem Público, com aviso para conferir', {
  skip: faltam(PROCESSO_NOVO)
}, async () => {
  const { nivel, aviso, gravou, r } = await formularioNovo(PROCESSO_NOVO, 'procedimento_gerar_relacionado')
  assert.deepEqual(nivel, ['optPublico'], 'nível de acesso marcado.' + detalhes(r))
  assert.deepEqual(gravou, [], 'a extensão salvou algo')
  assert.ok(aviso && /confira/i.test(aviso.texto), 'sem o aviso para conferir antes de salvar: ' + JSON.stringify(aviso))
})
