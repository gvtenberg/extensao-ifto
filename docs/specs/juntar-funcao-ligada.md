# Join funcaoLigada (6 files) into one

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code (v0.43.3, after `specs/conferir-listas-carregamento.md`)
- **Requested on:** 05/12/2026 · **Deadline or priority:** code cleanup (item 2 of the duplication review in `docs/melhorias-futuras.md`)
- **Planned version:** 0.43.3, same round as `specs/bugs-editor-v0-43-3.md` (`rodada/v0.43.3`); if that round was already merged, last +1

## 1. Goal (what for)

One place says which unit each function belongs to ("Automática" turns it on only there). Today 6 files have their own `funcaoLigada`; the rule itself is already `ligadaNaUnidade` in `comum/sei.js`. Nothing changes for the people who use the extension.

## 2. Out of scope

- `comum/lista-direcao.js` (option is on/off, not "Automática/Sempre/Desligada"): keeps calling `ligadaNaUnidade('automatica', …)`.
- `textoDoHtml`/`textoSimples`, `pedirAoFundo`, `arvoreDoProcesso`/`vigiarQuadros` (other items of the same review).
- Other unused `api` names (item 3 of the review).

## 3. Decisions to confirm

None open.

- [x] D1 – Shape. Answer (05/12/2026): one list "function → unit" in `comum/sei.js` and one `funcaoLigada(opcoes, nome, unidade)`; the 6 copies are removed.
- [x] D2 – CGOC unit. Answer: yes, `UNIDADE_CGOC` moves to `comum/sei.js` (today written in `sicaf.js` and `documentos-pagamento.js`); `ehCgoc` uses it.
- [x] D3 – Version. Answer: together with the editor bugs, v0.43.3.
- [x] D4 – Manual test. Answer: none; automated tests only (`npm test`, `npm run conferir`, `npm run testar-navegador`).

## 4. Decided rules

- `comum/sei.js`: `UNIDADE_DA_FUNCAO = { listaAssinaturas: DIRECAO_GERAL, minutaEdital: DIRECAO_GERAL, formatacaoAgu: CCL, comprasIfto: CCL, ordensBancarias: CEF }` (key = option name in `comum/configuracoes.js`) and `funcaoLigada(opcoes, nome, unidade)` = `ligadaNaUnidade(opcoes[nome], unidade, UNIDADE_DA_FUNCAO[nome])`.
- Same results as today for every unit and option (old tests kept, moved to `testes/sei.test.js`).
- `sicaf.funcaoLigada` and `documentosPagamento.funcaoLigada` are used only by tests: removed (their tests move to `ehCgoc`/`sei.js`).
- `comum/compras-ifto.js` loses its full copy of the rule and its own `UNIDADE_CCL` (no other file uses them; the copy on the Compras IFTO site, without `sei.js`, never calls them).

- Review 05/12/2026 (Opus): `configuracoes/index.js:167` uses `regrasSicaf.UNIDADE_CGOC`: switch it to `sei.UNIDADE_CGOC` in the same stage (the Settings page loads `comum/sei.js`, check the extension pages `configuracoes/index.html` and `janela/index.html` (they load `comum/` files with `<script src>`)).

## 5. What changes

- Sites and pages: none for the user (SEI only, same behaviour).
- Data read or written: none.
- Extension screens: none.
- Likely code files: `comum/sei.js`, `comum/compras-ifto.js`, `comum/formatacao-agu.js`, `comum/minuta-edital.js`, `comum/lista-assinaturas.js`, `comum/documentos-pagamento.js`, `comum/sicaf.js`, `sites/sei/compras-ifto.js`, `sites/sei/formatacao-agu.js`, `sites/sei/minuta-edital.js`, `sites/sei/lista-assinaturas.js`, `sites/sei/ordem-bancaria.js`, tests in `testes/`.

## 6. Stages

- [ ] Stage 1 – Add `UNIDADE_CGOC`, `UNIDADE_DA_FUNCAO` and `funcaoLigada` to `comum/sei.js`; switch the 5 callers in `sites/sei/` to `sei.funcaoLigada(opcoes, '<name>', unidade)`; remove the 6 copies and the duplicate constants; move the tests. Test: `npm test`, `npm run conferir`, `npm run testar-navegador`; `grep -rn "function funcaoLigada" comum` finds only `sei.js`.

## 7. Manual tests

None (D4).
