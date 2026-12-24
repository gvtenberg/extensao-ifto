// v0.43.0 (spec folha-encaminhamento, etapa 3): escreve a nova Folha de Encaminhamento no editor do SEI, na cópia
// que o SEI abriu depois de duplicar a última Folha. Lê a tarefa guardada pela página principal, confere que o
// editor tem a cópia esperada, troca a tabela e a data e confere de novo. NUNCA salva nem assina: a pessoa confere
// e clica em Salvar. Devolve { ok, nada, erro, avisos, linhas }; "nada" = este editor não é a cópia (outro documento).
async function folhaNoEditor (remetente) {
  const regras = globalThis.ExtensaoIFTO.folhaEncaminhamento
  const guardada = await lerTarefaGuardada(regras.CHAVE_TAREFA)
  if (!regras.tarefaValida(guardada)) {
    if (guardada) await gravarTarefaGuardada(regras.CHAVE_TAREFA, null)
    return { ok: true, nada: true }
  }
  const rodar = rodarNoEditor(remetente)
  const lido = await rodar(globalThis.ExtensaoIFTO.editorLer)
  if (!lido.ok) return { ok: false, erro: lido.erro }
  const secao = lido.secoes.find(outra => outra.editavel && regras.editorCombina(guardada, outra.html))
  if (!secao) return { ok: true, nada: true }
  logFundo('Folha de Encaminhamento: cópia achada no editor; escrevendo', guardada.dados.notas.length, 'nota(s) sem salvar.')
  const doAssunto = lido.secoes.find(outra => /Assunto/i.test(outra.html)) || secao
  const montada = regras.montarFolha(secao.html, { ...guardada.dados, hoje: new Date(guardada.dados.hoje), htmlDoAssunto: doAssunto.html })
  if (montada.erro) return { ok: false, erro: montada.erro }
  const gravado = await rodar(globalThis.ExtensaoIFTO.editorGravar, [{ [secao.nome]: montada.html }])
  if (!gravado.ok) return { ok: false, erro: gravado.erro }
  const depois = await rodar(globalThis.ExtensaoIFTO.editorLer)
  const nova = depois.ok && (depois.secoes.find(outra => outra.nome === secao.nome) || {}).html
  const folha = nova ? regras.lerFolha(nova) : null
  if (!folha || folha.linhas.length !== guardada.dados.notas.length) return { ok: false, erro: 'O editor não ficou com a Folha nova.' }
  await gravarTarefaGuardada(regras.CHAVE_TAREFA, null)
  // v0.60.18: a Folha está feita: apaga o que foi lido das notas em imagem dela.
  const { CHAVE_LIDAS, semAsNotas } = globalThis.ExtensaoIFTO.chaveNota
  const { [CHAVE_LIDAS]: lidas } = await navegador.storage.local.get(CHAVE_LIDAS)
  if (lidas) await navegador.storage.local.set({ [CHAVE_LIDAS]: semAsNotas(lidas, guardada.dados.notas.map(nota => nota.seiNota && nota.seiNota.numero).filter(Boolean)) })
  return { ok: true, avisos: montada.avisos, linhas: folha.linhas.length }
}
