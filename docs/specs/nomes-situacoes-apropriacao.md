# Situation names in the Contratos.gov.br apropriação

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 1–3 coded in v0.56.0 and tested by the user (18/12/2026); stage 4 waits for the Observação text; stage 5 (company names in the "Como deseja apropriar?" window) is planned, ready to code
- **Requested on:** 17/12/2026 · **Deadline or priority:** normal
- **Planned version:** 0.56.0

## 1. Goal (what for)

On the apropriação page of Contratos.gov.br, the "Situação:" lists show only codes (DSP001, DDF001...), and the user has to look each one up in a separate list. The extension shows "code - description" in each option, for example "DSP001 - AQUISICAO DE SERVICOS - PESSOAS JURIDICAS". It works when every option of the 4 lists shows its description.

## 2. Out of scope

- Codes that are not among the 77 of the saved page (they keep showing only the code).
- Other fields of the apropriação (the user will send them later), except the Observação field in stage 4.
- Any change to what the page saves: the option `value` never changes.
- Reading names from the site: the page only shows the name after it **saves** the chosen code (`criarouatualizarcodsitsfpadrao`, `retornaDescricaoCodigoDeducao`), so it cannot be used to read all names.

## 3. Decisions to confirm

- [ ] D5 – Observação field (Dados Básicos): the new text, and how it is applied (button next to the field or automatic, the user reviews before "Salvar"). The field has a locked part (`bloquearParteFixaNoTextarea('txtobser')`). Ask when the user sends the text.
  - Answer:

## 4. Decided rules

- D1 (17/12/2026): a fixed list inside the extension, built from at least 2 sources per code: the UFMG PDF (https://www.ufmg.br/proplan/wp-content/uploads/Anexo-Of.-Circular-003-15DOCUMENTOS-E-SITUACOES-2014-2015.pdf, from 2014–2015) and newer sources (Tesouro Nacional, SIAFI manuals, other universities). A code with no reliable description stays with the code only; the user researches it later.
- D2 (18/12/2026): only the codes of the saved page: 77 (the question said 79, a miscount; list below).
- D1 changed (18/12/2026, user): the names were not researched on the web (only 13 had 2 sources). A console script read all 77 names from a draft apropriação (the site shows them after saving the code). DSP005 was read again by hand, because the first read was stale.
- D3 (18/12/2026): when the page's "Nome da Situação:" for the chosen code differs from the fixed list, the option shows the page's name (it comes from SIAFI) and the console writes the difference, so the fixed list gets fixed.
- D4 (18/12/2026): on/off setting in "Execução Financeira (CEF)": new card "Descrição das situações na apropriação", Ligada (default) and Desligada.
- Only the visible text of the option changes; `value` stays the code. The page rebuilds the lists by AJAX (`carregarSituacaoPorTipoDHPadrao`, and the `#pco`, `#deducao` areas after each choice): the names are applied again each time.
- Names already shown by the page (use them as they are): DSP001 "AQUISICAO DE SERVICOS - PESSOAS JURIDICAS"; DDF001 "RETENÇÃO DE IMPOSTOS SOBRE CONTRIBUIÇÕES DIVERSAS- IN 1234 SRF, DE 11/1/12."; ADS001 "DESPESA A ANULAR DE SERVIÇOS - PESSOA JURÍDICA"; ETQ001 "BAIXA DE ESTOQUES DE ALMOXARIFADO POR CONSUMO (C/C 007)".

The 77 codes:
- Principal Com Orçamento (`codsit[]`, 56): BPV001; DSP001, 002, 003, 005, 006, 007, 008, 009, 010, 015, 017, 018, 051, 052, 058, 061, 062, 101, 102, 105, 106, 107, 109, 112, 113, 115, 127, 137, 201, 202, 205, 206, 207, 209, 210, 211, 212, 214, 215, 216, 222, 226, 227, 233, 235, 901, 905, 925, 972, 973, 974, 975; LRP001, LRP002; PPV100.
- Dedução (`sfdeducaocodsit[]`, select2, 12): DDF001, DDF002, DDF050, DDF054, DDF055, DDR001, DED014, DGR001, DOB001, DOB031, DOB035, DOB039.
- Despesa Anular (`codsit_despesa_anular[id]`, 6): ADS001, ADS101, ADS102, ADS115, ADS201, ADS216.
- Outros Lançamentos (`codsit[id]`, 3): ETQ001, ETQ084, IMB026.

- D6 (18/12/2026, user): the person saves the company name of each NP/DD code in two ways that write the same list: a text box in Configurações > Execução Financeira (CEF), one line per code (`2026NP001666 = Banco do Brasil S.A.`; delete the line to forget), and a "Nomear" button in the window itself.
- D7 (18/12/2026, user): setting "mostrar primeiro os códigos com nome" (off by default): named codes go to the top in alphabetical order of the name; the others follow in the site's order. Nothing is hidden.
- D8 (18/12/2026, user): the name is kept by code. A code that repeats in the site's list (e.g. 2026NP000172, 2025NP000304) shows the same name on every line. The option `value` (site's internal number) never changes.
- Stage 5 access: same permission as stage 2 (Contratos.gov.br, T618); nothing new is read or sent.

## 5. What changes

- Sites and pages: `contratos.comprasnet.gov.br/apropriacao/fatura-form/alterar-antes-apropriar/*` (and `contratos.sistema.gov.br`, like the other Contratos entries in `manifest.json`). Saved pages: `ferramentas-de-teste/paginas-financeiro/Contratos.gov.br-apropriacao-principal-com-orcamento.html` (only the Principal tab has the list; the "todas-abas" file has no "Situação" list, checked 18/12/2026). The other tabs were read with a console script on a draft apropriação (ids `sfdeducaocodsit<id>`, `codsit_despesa_anular_<id>`, `codsit<id>`).
- Data read: option codes and the "Nome da Situação:" text. Written: only option texts on the screen; nothing is sent to the site.
- Screens: option texts in the 4 lists; new card in the settings page. No window.
- Likely code files: `comum/situacoes-apropriacao.js` (list + pure rules), `sites/contratos/apropriacao-situacoes.js` (page), `manifest.json`, `comum/configuracoes.js`, `configuracoes/index.html`.
- Reuse: `ExtensaoIFTO.registro.criar` (console lines), `configuracoes.lerConfiguracoes` (setting), `ajudas.semAcento` (compare page name and list name without accents and extra spaces). Before writing the watcher for AJAX rebuilds, grep for an existing `MutationObserver` helper (only `comum/quadro.js` has one, for windows; do not copy it).
- Stage 5 (window "Como deseja apropriar?"): page `https://contratos.comprasnet.gov.br/gescon/fatura?...` (new content script entry for `/gescon/fatura*`, both hosts). Saved page: `ferramentas-de-teste/paginas-financeiro/Apropriação instrumentos de cobrança __ Contratos.gov.br.html` (has `#modal-apropriar-fatura` and `#select_padrao`, but not the table rows with the "Apropriação de fatura" button, which come by AJAX). The window opens on the click of `button[name=apropriar_fatura_line]` (`abrirModalApropriarFaturas`), fills `#select_padrao` from `/api/fatura/padrao` each time (`$('#select_padrao').html(options)`) and then starts select2 (old version: `.select2-chosen`, `.select2-result-label`, container `#s2id_select_padrao`). Options: `value` = internal id, text = `2026NP001666` or `2025DD000016`. New files (likely): `comum/nomes-apropriacao.js` (list text <-> list, `textoDaOpcao`, order), `sites/contratos/apropriacao-janela.js` (page), setting `nomesApropriacao` (list `{ codigo, nome }`) and `nomeadosPrimeiro`, cards in `configuracoes/index.html`. Reuse: `ExtensaoIFTO.registro`, `configuracoes`, the "Contratos salvos" text-box pattern (`contratosEmTexto`, `lerContratos` in `comum/ic-contratos.js`), the MutationObserver approach of stage 2.
- Notes for the coder: the Principal tab's "Nome da Situação:" div has no `id` (find it by the label in the same row); Dedução has `id="descricaoSituacao<id>"` and Despesa Anular `id="descricaoSituacaoDespesaAnular<id>"`. Select2 keeps its own copy of option texts: after changing them, refresh select2 so the open list and the chosen item show the new text (check in the browser test).

## 6. Stages

- [x] Stage 1 – List of names: research the 77 codes (at least 2 sources each, the 4 page names above win), write `comum/situacoes-apropriacao.js` with the list and `textoDaOpcao(codigo, nomeDaPagina)` ("code - name", or the code alone; page name wins), with a comment per code group saying the sources. Unit tests: known code, unknown code, page name different from the list. Report the codes left without a name.
- [x] Stage 2 – Page, plain lists: setting card (Ligada by default), manifest entry, the script renames the options of Principal, Despesa Anular and Outros Lançamentos and applies again after AJAX rebuilds. Browser test with the saved page (all options with names, `value` unchanged, rebuild applied again, setting Desligada changes nothing).
- [x] Stage 3 – Dedução (select2) and the page check: names in the select2 list and in the chosen item; read "Nome da Situação:" of each tab, show the page name if it differs and write `Extensão IFTO: situação <code>: lista "<x>", página "<y>"`. Browser test.
- [ ] Stage 4 – Observação in Dados Básicos: waits for D5.
- [ ] Stage 5 – Company names in the "Como deseja apropriar?" window (D6, D7, D8): setting list and text box, option texts "code - name" (the select2 chosen item and open list too), order option, "Nomear" button in the window; browser test on the saved page plus a built fixture for the button. Ask for a saved copy of the open window (or the table row) if the real structure differs.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
