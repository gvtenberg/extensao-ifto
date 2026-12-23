# Cleanup of repeated code

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · 8. Comparison of search methods

- **Status:** in progress (round `rodada/v0.57.2`, started from `rodada/v0.57.1` before its merge: user, 21/12/2026); stages 1 to 7 done; pending: the full review of stage 8 (`/code-review` and `/security-review`) and stage 9
- **Requested on:** 21/12/2026 · **Deadline or priority:** next round after v0.57.1
- **Planned version:** 0.57.2

## 1. Goal (what for)

Fewer functions that do the same thing, so later changes touch one place. Done when `testes/funcoes-repetidas-conhecidas.json` is empty and each subject group was searched for near-duplicates, with every "high" item joined.

## 2. Out of scope

- Nothing the user sees changes: same texts, windows, buttons and behaviour.
- Splitting big files (only if a stage makes a file pass 800 lines).
- A similarity script in `npm test` (the comparison in section 8 showed mostly noise).
- New features or fixes not about repetition: they go to `docs/ideias.md`.

## 3. Decisions to confirm

None open.

## 4. Decided rules

- D1 – Scope: the 92 known name repeats plus functions that do nearly the same thing (user, 21/12/2026).
- D2 – Same name as a shared helper but does something else: rename it to a name that says what it does (e.g. `avisarSaldoBaixo`); the line leaves the known list.
- D3 – Near-duplicates are found by **my reading plus one `/simplify` agent in report-only mode** (Opus 5.5, medium effort; no file changes), both over the same group of files. The two lists are merged.
- D4 – Items with "high" confidence are joined without asking; "medium" items are asked in the choice window (user, 21/12/2026).
- D5 – Joined code goes to the shared place (`comum/ajudas.js` or the subject's `comum/` file); each new helper gets its line in `docs/arquitetura/ajudas.md` and its "only here" check in `testes/padroes.test.js` (AGENTS.md).
- D6 – Each stage: `npm test`, `npm run conferir` and the browser tests of the changed files; the full `npm run testar-navegador` only at the end of stage 8 (user, 21/12/2026: faster). One manual card at the end only.
- D7 – Own round `rodada/v0.57.2`, started from `rodada/v0.57.1` before its merge; updated when v0.57.1 enters master (user, 21/12/2026).
- D8 – At the end of the round: `/simplify` once over the whole v0.57.2 diff (report only), then the code review.
- D9 – Item 9 (`esconder-email.js` fetches by hand) stays: it runs in the tree frame, where `sei-pedidos.js` is not loaded (user, 21/12/2026).
- D10 – New rules so repeats do not come back (user, 21/12/2026; the code had been cleaned about 3 weeks earlier and the same work was needed again). The current test sees only identical function bodies and identical names; the 4 searches of stages 4-7 found 98 near-repeats it cannot see. Chosen: (a) a **near-repeat detector** in `npm test`: blocks of about 6 lines that are the same in 2 files after normalizing names and spaces fail; the repeats found when it starts go to a list that only shrinks; (b) a **reuse review per round**: before `publicar-tudo`, a report-only search for repeats over the round's diff; `publicar-tudo` stops without it. Not chosen: "API only inside its helper" and "name that no longer exists in the api". Done at the end of the spec (stage 9).
- D11 – Stage 4: all 12 "medium" items are joined too: editable section, wait for the editor, paragraph text, first paragraph, review panel, read-write-check in `fundo/editor.js`, drag of the editor notice (`tornarMovel`), "Desfazer" of the spacing (retest T411), request to the background, "confira e salve" texts, class and escaping in `conferir-documento` (user, 21/12/2026).
- D12 – Medium items of stages 5 to 7 (user, 21/12/2026): join all of them, except stage 6 item 24 (changes a text on screen) and stage 7 item 18 (signing list panel to `janela.abrir`), which go to `docs/ideias.md`. Done here, no subagents (user chose to keep all the work in one chat to spend fewer tokens).
- D13 – Stage 4 notes: `ajudas.noEditor/vigiarEditor/falhaNoEditor` and the other editor helpers are in `comum/ajudas.js`; `caixaEditor.TEXTO_DESFAZER` has one wording ("Confira e clique em Salvar no editor…"), so the AGU notice lost the word "o texto"; the drag of the editor notice now uses `janelaMovel.tornarMovel` (options `limiar`, `comBotoes`, `aoMover`), so it also stays out of the way of other extension windows; `scripts/conferir-registro.js` accepts `noEditor(` as a console line.

- D14 – Stage 5 and 6 notes (21/12/2026). Not joined on purpose: stage 5 items 21 (`.infraErro` vs `divInfraExcecao`, no saved page to check), 22 and 23 (Folha `texto`/`mesmaEmpresa` behave differently from `textoDoHtml`/`nomesParecidos`), item 9 only in `arrastar-arquivos.js` (needs the address, not the id), item 19 (the two waits for `selHipoteseLegal` end differently). Stage 6 done: 4, 5, 6 (not `cgu/captura-pdf.js`, it runs in the page without `ajudas`), 7, 8, 9, 11, 12, 15 and 2, 3 and 1 (`botaoNaSelecao`). Stage 6 second part done (items 10, 13, 14, 16 to 23 and 25; item 24 went to ideias, D12). Stage 7 runs in a separate worktree: its items 19, 21 and 22 are already done in this branch (`sei.unidadeDaPagina`, `ajudas.soDigitos`, `ajudas.semRepetir`), and the shared files (`comum/ajudas.js`, `testes/padroes.test.js`, `docs/arquitetura/ajudas.md`, `docs/historico/v0.57.md`, this spec) will conflict on merge: keep both sides. Careful when removing a re-export: also search `{ x: { esperar } }` destructuring (4 files broke that way and were fixed). Browser tests run so far on this branch: sei-documento-externo, sei-documento-incluido, sei-vazios, sei-sicaf, sei-arvore, sei-processo, sei-geral, ic-sites-folha, sei-listas-3, sei-paginas-novas; the sites (CGU, SICAF consulta/nivel1, portal) were not run yet: run `sites-*` and `contratos-ic*` before stage 8.
- D15 – Stage 7 notes: file lists and the tab helpers (`fecharAba`, `aoLadoDe`, `levarAba`, `entregarAUmaAbaDoSei`, `aoAbrirPagina`, `apagarAoIniciar`) are in `fundo/base.js`; `rodarNoAlvo(alvo)` in `fundo/editor.js` (the Compras editor flow now uses it; "sem resposta" still waits for the next page load); `listaDirecao.numeroDoDocumento` is now `listaAssinaturas.numeroDoRotulo` (the pattern accepts a label with only the number); `comum/lista-assinaturas.js` was added to the content script of the keys in `manifest.json`; the six permission buttons of the settings page use `ligarBotaoDePermissao`.
- D16 – Stage 8 (user, 21/12/2026): medium items joined: habilitação file list, "(number)" at the end of a name, repeated console error, red notice in 2 windows. SICAF Nível I keeps up to 3 tries. Not joined, results could change: hand-written waits, `id_documento` readings, the two "ateste de material" rules, re-exports of `ajudas`, repeated injection of `ajudas.js` in the editor, `colunaPorTitulo`. The notice file trio stays written in the longer lists, because `testes/listas-carregamento.test.js` checks the order inside each list. Reviews left pending: stage 8 stays open only for them.

## 5. What changes

- Sites and pages: none for the user (internal code only).
- Data read or written: none.
- Extension screens: none.
- Likely code files: all of `comum/`, `fundo/`, `sites/`; `testes/funcoes-repetidas-conhecidas.json` (only shrinks); `testes/padroes.test.js`; `docs/arquitetura/ajudas.md`.
- Reuse: the table in `docs/arquitetura/ajudas.md` is the target of every join; known candidates for new helpers (stage 1): `ajudas.copiarTexto`, `ajudas.semRepetir(lista, chave)`, `ajudas.emFila()`, `configuracoes.aoMudar(funcao)`.

## 6. Stages

Each stage: read the group, run the agent (report only), merge the lists, join "high" items, ask "medium" ones, tests, commit. If a group's list is long, the stage splits in "a" (find and ask) and "b" (join).

- [x] Stage 1 – The 20 items found in the v0.57.1 code (section 8): copy to clipboard, `acaoDe` in `comum/documento-externo.js`, `extrairEmails`, queue, `empenhosNaPagina`, IC field names, keep-once filter, `chaveDoEmpenho` name, `seiPedidos.pedir`, reply to "ok or error", "saldo covers the note", box text update in numbering, settings listener, buttons with `criarElemento`.
- [x] Stage 2 – The 92 known name repeats, first half (alphabetical by file): use the helper or rename (D2).
- [x] Stage 3 – The 92 known name repeats, second half; the known list ends empty.
- [x] Stage 4 (items for stages 4-7: `limpeza-codigo-repetido-itens.md`) – Group SEI editor: `sites/sei/editor-*`, `caixa-editor`, `conferir-documento`, `data-documento`, `espacamento-documento`, `numeracao-*`, `minuta-edital`, `salvamento-automatico`, `formatacao-agu`, `tabelas`, matching `comum/` files, `fundo/editor.js`.
- [x] Stage 5 – Group SEI tree and documents: `sei-pedidos`, `arrastar-*`, `menu-*`, `documento-*`, `duplicar-documento`, `dados-processo`, `nota-*`, `chave-imagem`, `pdf-texto`, `ordem-bancaria`, `folha-encaminhamento`, `conferir-incluidos`, matching `comum/` files.
- [x] Stage 6 (D14; the last 12 items done in the second part) – Group SICAF, IC and habilitação: `sites/sei/sicaf-*`, `instrumento-cobranca`, `cnpj-selecionado`, `habilitacao`, `compras-ifto`, `sites/contratos`, `sites/sicaf`, `sites/compras` and the small sites, matching `comum/` files.
- [x] Stage 7 (done in worktree `extensao-ifto-etapa7`, branch `rodada/v0.57.2-etapa7`; items 1, 4, 19, 21, 22 were done by the other agent in the main folder, item 18 went to `ideias.md`; item 3 done after the merge as `janelaAssinar.lerParaAssinar` and `perguntarDivergencias`) – Group lists, signing, bar, settings and background: `lista-*`, `assinar-*`, `bloco-*`, `janela-assinar`, `barra-extensao`, `todas-as-paginas`, `comum/configuracoes.js`, `comum/registro.js`, the rest of `fundo/`.
- [x] Stage 8 – `/simplify` over the whole round, the manual card (T660), `/code-review` and `/security-review` of 24ead82..HEAD (23/12/2026, two Opus agents; fixes in v0.58.0, `historico/v0.58.md`).
- [ ] Stage 9 – Rules against new repeats (D10): the near-repeat detector with its shrink-only list, and the reuse review that `publicar-tudo` requires; rule lines in `AGENTS.md` and `docs/regras/`.

## 7. Manual tests

One card at the end of stage 8 (D6): use the extension for a normal working day in the SEI and on the other sites; anything different from v0.57.1 is a failure.

## 8. Comparison of search methods (21/12/2026)

Same scope for all three: the code changed in round v0.57.1. Found by: agent `/simplify` (report only, Opus 5.5 medium) 17 items; provisional similarity script (token 4-grams, Jaccard ≥ 0.5) 4 real items among 68 pairs, the rest noise; my reading 3 items the others missed (box text update in `numeracao-caixas.js`/`numeracao-edital.js`, settings listener in 12 files, buttons built by hand in 9 places). Hence D3.

The 20 items (stage 1):

1. Copy to clipboard written 3 times: `sites/sei/enviar-email.js`, `menu-copiar.js` `copiar`, `lista-direcao.js` `copiar`.
2. `ehEnvioDeEmail` = 4th copy of the `acao` reading in `comum/documento-externo.js` (`ehDocumentoExternoNovo`, `ehDocumentoInternoNovo`, `ehProcessoNovo`).
3. `comum/conferir-documento.js` still has the e-mail regex inline: use `ajudas.extrairEmails`.
4. Promise queue 4 times: `naFila` (`espacamento-documento.js`), `fundo/ocr-nota.js`, `lista-direcao.js`, `comum/registro.js`.
5. `preencherIc` and `empenhosNaPagina` in `fundo/preencher-ic.js`: same `executeScript` steps.
6. `NOME_EMPENHO`/`NOME_SUBELEMENTO` and "empenho em uso" in both `ic-empenhos-janela.js` and `ic-pagina.js`.
7. Keep-once Set filter: `extrairEmails`, `doCampusDosAnos`, `comum/lista-assinaturas.js`, `sites/receita/comprovante.js`.
8. `chaveDoEmpenho` in `comum/saldo-empenho.js` has the name of a different function in `sites/sei/sicaf-ic.js`: rename.
9. `sites/sei/esconder-email.js` fetches by hand: `seiPedidos.pedir`.
10. `ic-pagina.js`: literal field name after `NOME_EMPENHO`; leftover alias `nomeEmpenho`.
11. `minuta-edital.js`: `caixaEditor` taken twice; line with only spaces.
12. `fundo/editor.js` `semBlocoEDataC`: use the destructured `tirarEspacamento`.
13. Background reply to `{ ok, erro }` about 12 times (caixa-editor, conferir-documento, data-documento, numeracao-*, espacamento-documento, salvamento-automatico).
14. `porEspaco`: two `{ ok: true, nada: true }` checks become one.
15. `montarTroca` (`salvamento-automatico.js`): defaults instead of 8 empty fields; conflict text built twice.
16. "Saldo covers the note" twice in `ic-pagina.js`: `cobreANota(saldo, alvo)`.
17. `enviar-email.js`: "put the button text back after 2 s" twice.
18. "Update the box text or create the box" in `numeracao-caixas.js` `avisoCaixas` and `numeracao-edital.js` `mostrar`.
19. Listen to settings changes and read them again: 12 files (`storage.onChanged` + `lerConfiguracoes`): `configuracoes.aoMudar`.
20. Buttons built with `document.createElement` in 9 places (new: `enviar-email.js`): `ajudas.criarElemento`.
