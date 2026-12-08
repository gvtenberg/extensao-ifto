# Bugs of 07/12/2026: contract list, IC not filled, unit window missing

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** in progress: stages 1 and 2 coded; the user repeats the case with the diagnostic (T576); stage 3 waits for that text
- **Requested on:** 07/12/2026 (seen in v0.54.0) · **Deadline or priority:** high (payments)
- **Planned version:** 0.54.6 (stage 1; bug fixes, last +1; master is 0.54.0)

## 1. Goal (what for)

Three bugs on Contratos.gov.br in the same session (contract of type Empenho, image-only invoice): (1) with no valid contract of UG 158336 the window had no way out; (2) the IC page opened **not filled**; (3) the window to add UG 158336 to the contract (unidade descentralizada) never appeared. Done when the person always has a next step on the contract list, and bugs 2 and 3 are fixed from real console lines.

## 2. Out of scope

- Guessing the cause of bugs 2 and 3 before the evidence (rule: `sites-externos-sem-chute`).
- OCR of DANFE products (`specs/nota-imagem.md`, stage 6).
- The Mozilla items (`build-for-amo`, enterprise add-on policies): recorded as not needed in `melhorias-futuras.md` (decided 07/12/2026).

## 3. Decisions to confirm

None open. Stage 3 gets its decisions after the evidence of stage 2.

## 4. Decided rules

- R1 (bug 1): when no contract of the empenho is clearly from UG 158336 (other units, or the column "Unidade Gestora Origem do Contrato" could not be read), the window **always** shows "Trocar UASG" and "Abrir Minutas de empenho", besides "Procurar novamente".
- R2 (bug 1): contracts whose unit could not be read stay as options, with the reason ("unidade não lida: confira na coluna …"); never hidden (top rule: the person decides). One single contract of UG 158336 still opens the IC by itself (v0.43.0).
- R3 (bug 1): the unit column is tried again once before the window; every failure writes why (`Extensão IFTO: …`).
- R4 (bugs 2 and 3): first console lines on the whole path, then the user repeats the case with "Copiar diagnóstico" on (Settings > Avançado) and sends the copied text; the fix is planned only from those lines.
- R5 (bug 3, today's code, to confirm in stage 2): `unidadeDescentralizada.verificar` returning "not checked" (`tem === null`) goes on silently; stage 2 logs it and the reason.

## 5. What changes

- Sites and pages: Contratos.gov.br contract list (`/gescon/contrato…`), IC registration page; SEI tab that prepares the invoice data.
- Data read or written: nothing new is written; only console lines.
- Extension screens: the contract-list window (bug 1).
- Likely code files: `sites/contratos/lista-contratos.js` (`mostrarEmpenho`, `mostrarColunaUg`, `usarContrato`, `abrirCadastro`), `sites/contratos/unidade-descentralizada.js` (`verificar`), `sites/contratos/instrumento-cobranca.js` and `instrumento-cobranca-preencher.js`, `fundo/busca-ic.js` (`icContratoEmpenho`), `sites/sei/sicaf.js` (SEI side of `icContratoEmpenho`).
- Reuse: `registro.criar` (console lines, kept for "Copiar diagnóstico"), `recadoFundo.pedir`, `quadro.criarQuadro`; the existing `botaoTrocar`, `abrirMinutas`, `botaoDeNovo`. No new helper.
- Saved pages for the browser tests: `ferramentas-de-teste/paginas-contratos-ic-2026-12/` (`contratos-pesquisa-empenho.html`, `minutas-empenho-substitutivas-de-contrato.html`, `contratos-unidade-descentralizada.html`, `Contratos-mudar-ug.gov.br.html`).

## 6. Stages

- [x] Stage 1 (v0.54.6, T574) – Bug 1: R1–R3 in `mostrarEmpenho` (all exits of "no clear contract of UG 158336" show the two buttons; unknown-unit contracts with the reason). Browser test on the saved contract list with the unit column off and with only other-unit rows; `npm test`, `npm run conferir`.
- [x] Stage 2 (v0.54.6, T575, T576) – Bugs 2 and 3, evidence: console lines (no behaviour change) at each step: button clicked, `verificar` result and reason (`tem` true/false/null), `abrirCadastro` answer, SEI tab receiving `icContratoEmpenho` (invoice read: text, barcode or none; which fields are empty), IC page: what arrived to fill and why each field was skipped; and which extension page/tab closed and why. Manual test card: repeat the 07/12 case with "Copiar diagnóstico" on and send the text.
- [ ] Stage 3 – Bugs 2 and 3, fix: planned from the stage 2 text (decisions asked then); browser test for each cause found.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 2's card asks for the diagnostic text, not a pass/fail.
