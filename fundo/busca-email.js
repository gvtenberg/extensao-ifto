// v0.60.0 (spec certidoes-sicaf, etapa 4): o e-mail da empresa no Nível I do SICAF, só no clique de "Avisar a
// empresa". É uma tarefa do SICAF com a marca emailEmpresa: usa a entrada no Compras da busca (busca-sicaf.js) e o
// Nível I (busca-habilitacao.js), sem tirar a situação do fornecedor nem baixar PDF.
const logEmail = globalThis.ExtensaoIFTO.registro.criar('e-mail no SICAF')
// O que a janela "Avisar a empresa" deixa para a janela de e-mail não sobra para outro dia.
apagarAoIniciar('emailCertidao')
// v0.60.20: a tela de e-mail que não abriu (sessão terminada, aba fechada) deixava os dados guardados até o navegador fechar.
navegador.storage.onChanged.addListener((mudou, area) => {
  const nova = area === 'local' && mudou.emailCertidao && mudou.emailCertidao.newValue
  if (nova) prazoNoFundo(() => apagarEntregaDoEmail(nova.hora), globalThis.ExtensaoIFTO.enviarEmail.LIMITE_DA_ENTREGA_MS)
})
// A hora impede que o relógio de um aviso antigo apague um mais novo.
async function apagarEntregaDoEmail (hora) {
  const { emailCertidao } = await navegador.storage.local.get('emailCertidao')
  if (emailCertidao && emailCertidao.hora === hora) await navegador.storage.local.remove('emailCertidao')
}
const PAGINAS_SEM_SESSAO = ['login', 'loginGovBr', 'acessoNegado', 'sicafPublico']

async function buscarEmailNoSicaf ({ cnpj, id }, aba) {
  const resposta = await iniciarBusca([cnpj], aba, [], null, { emailEmpresa: { id } })
  // O id impede que o relógio de um pedido antigo encerre um mais novo.
  // v0.66.2: o mesmo limite da busca com login (eram 2 minutos, com a pessoa ainda digitando a senha); para não esperar, "Pular o SICAF".
  if (resposta.ok) prazoNoFundo(() => encerrarEmailNoSicaf(id, 'O SICAF não respondeu a tempo.'), LIMITE_SICAF_MS)
  return resposta
}
// A tarefa deste pedido, ou null (já terminou, ou há outra busca no lugar).
async function tarefaDoEmail (id) {
  const tarefa = await lerTarefa()
  return tarefa && tarefa.emailEmpresa && tarefa.emailEmpresa.id === id ? tarefa : null
}
async function encerrarEmailNoSicaf (id, erro) {
  const tarefa = await tarefaDoEmail(id)
  if (!tarefa) return
  tarefa.emailEmpresa.erro = erro
  await terminar(tarefa)
}
// A janela "Avisar a empresa" foi fechada: só cancela se a busca em andamento é a dela.
async function cancelarEmailNoSicaf ({ id }) {
  if (await tarefaDoEmail(id)) await cancelarBusca()
  return { ok: true }
}
// Chamada por terminar() e cancelarBusca(): fecha a aba do SICAF e entrega à aba do SEI.
async function terminarEmailNoSicaf (tarefa) {
  const { id, emails = [], erro } = tarefa.emailEmpresa
  const motivo = erro || tarefa.erros[tarefa.pedidos[0]] || (emails.length ? '' : 'O SICAF não mostrou o e-mail da empresa.')
  logEmail('terminada:', emails.length, 'endereço(s)', motivo ? '- ' + motivo : '')
  await esquecerTarefa(tarefa)
  await fecharAbaDaBusca(tarefa)
  if (!await entregar(tarefa.idAbaSei, { tipo: 'emailSicafPronto', id, emails, erro: motivo })) { logEmail.erro('não consegui entregar à aba do SEI'); return }
  await trazerAbaParaFrente(tarefa.idAbaSei)
}
// A entrada no SICAF foi feita (a página da consulta abriu): daqui vai ao Nível I.
async function emailEntrouNoSicaf (aba) {
  const tarefa = await lerTarefa()
  // v0.66.5: também a consulta de habilitação que volta ao Nível I depois do segundo login.
  const vaiAoNivel1 = tarefa && (tarefa.emailEmpresa || (tarefa.habilitacao && tarefa.habilitacao.voltarAoNivel1))
  if (!vaiAoNivel1 || !aba || aba.id !== tarefa.idAbaSicaf) return { fim: true }
  await irParaNivel1(tarefa, aba.id)
  return { ok: true }
}
// A sessão acabou no caminho do Nível I: volta à entrada uma vez. true = seguir a entrada da busca.
async function voltarAEntrada (tarefa) {
  if (tarefa.emailEmpresa.voltou) { await encerrarEmailNoSicaf(tarefa.emailEmpresa.id, PEDIU_ENTRADA_OUTRA_VEZ); return false }
  logEmail('sem sessão no Nível I; volto à entrada')
  Object.assign(tarefa, ENTRADA_DO_ZERO)
  tarefa.emailEmpresa.voltou = true
  await gravarTarefa(tarefa)
  return true
}
