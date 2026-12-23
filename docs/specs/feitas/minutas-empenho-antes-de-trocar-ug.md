# Minutas de empenho before switching the UG

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done in v0.58.0 (waiting for the manual tests T661–T664)
- **Requested on:** 22/12/2026 · **Deadline or priority:** normal
- **Planned version:** 0.58.0 (next round after v0.57.2)

## 1. Goal (what for)

In the empenho search (material invoice, contract of type Empenho), when the empenho of UG 158336 is not a contract in the Contratos.gov.br list, the extension now stops and shows three buttons. The extension should take the next step by itself. It checks the site's "Minutas de Empenho Substitutivas de Contrato" window. If the empenho is not there, it opens "Minutas de empenho" and looks for it. It suggests switching the UG only when the empenho is not found there either. When the site loses the "substitutivo" mark (it happened several times), the extension removes and defines it again by itself and tries to create the contract again. The person knows it worked when the IC form opens without them having to choose "Abrir Minutas de empenho" or "Trocar UASG".

Example that started this work (console, 22/12/2026): empenho 2026NE000203, list with 0 rows, site on UASG 158131, the modal had only 2026NE000053 and 2026NE000632. The window showed "O empenho ainda não é contrato" with "Abrir Minutas de empenho", "Trocar UASG" and "Procurar novamente".

## 2. Out of scope

- The CNPJ search (service invoices, "Gestão de Contrato" processes): the contract is almost always in the list already, and contracts are not on the minutas page. It stays as it is, only with the new button name.
- More than one automatic repair (D5).
- Issuing or topping up empenhos (`ideias-plano.md`).

## 3. Decisions to confirm

None open. The answers (D1–D7, with the D3 change after the review) are in `minutas-empenho-antes-de-trocar-ug-decisoes.md`.

## 4. Decided rules

- **R1 (D1):** modal match: number + CNPJ (or the same first 8 digits), then number + same supplier name. Names are compared without accents, case, punctuation or endings such as LTDA, ME, EPP, EIRELI, S/A. A match by name alone gets the yellow notice "O CNPJ da janela (X) é diferente do CNPJ da nota (Y). Confira antes de criar." The person still clicks "Criar Contrato(s) do tipo Empenho".
- **R2 (D2, D3):** empenho search, nothing of UG 158336 in the list and nothing in the modal → console line, window "Abrindo Minutas de empenho…", then the same tab goes to `/empenho/minuta`. This also happens when the list has only contracts of other units (the modal is checked first, as always). Contracts with an unread unit (T574 case): the list shows them with the notice and the buttons, as today, without opening the minutas page. The "Abrir Minutas de empenho" button leaves the window of R2.
- **R2a (no bounce back):** the list opens the minutas page by itself only once per visit. When the person comes back from the minutas page ("Voltar à lista de contratos", "Procurar pelo CNPJ"), the note has `vindoDasMinutas: true` (replaces the flag `semModal`, which is written in `lista-contratos.js:214` and `minutas-empenho.js:28, 73` but read by no code). Then the list shows its window with the buttons ("Abrir Minutas de empenho", "Trocar UG/UASG", "Procurar novamente") and clears the flag. The return after a UG switch (R3) and after the creation (R5) does not set it, so the full flow runs again.
- **R3 (D4):** minutas page, no row from Unidade Emitente 158336 → window "Empenho não encontrado" with "Trocar UG/UASG" and "Procurar novamente". The switch reuses the list's code, moved to `sites/contratos/trocar-uasg-janela.js`. It is a factory that receives `{ q, log, botaoDeNovo, uasgAtual, depoisDaTroca }`. Today `trocar()` (`lista-contratos.js:298-305`) ends with `location.reload()`, which on the minutas page would reload the minutas page; `aposTroca` only runs on the list. So the list passes `depoisDaTroca = reload`, and the minutas page passes "go to `/gescon/contrato`". There `aposTroca` reads the note and searches again (list → modal → minutas). The "formulario" path already returns to the list (`mudar-ug.js:19`).
- **R4 (D6):** minutas state `contrato` → the same window offers "Trocar UG/UASG" (it replaces the text "na lista, use Trocar UASG").
- **R5 (D5), how a failed creation is detected:** the click on "Criar contrato do tipo Empenho" saves `tentouCriar` (the minuta id) in the same `renovarPendente` call that already runs before `form.submit` (`minutas-empenho.js:73`). The real path is: POST → the site opens the contracts list → the list does not find the contract → the modal does not have it → R2 opens the minutas page → state still `substitutivo` with `tentouCriar` of this minuta = the creation failed. State `contrato` = it was created but is not in the list (R4). If the POST answers with an error page (419, 500), no extension script runs there: the person goes back to the list and clicks "Procurar novamente", which continues the same path (console line on the list when `tentouCriar` is in the note).
- **R5a (D5), the repair, without reloading the page:** the toggle is a plain GET link (`/empenho/minuta/<id>/toogleforcacontrato`, class `btnForca`; the site's only script shows "Aguarde…"). The extension calls it with `fetch(url, { credentials: 'include' })`, as `trocar()` already does with `/mudaug`. Then it searches the empenho again in the same page (the table is server side) and reads the state:
  1. "Remover": it goes on only when the state is `definir`. If not, it waits 5 s and searches again, up to 3 reads. It never sends the toggle again before that, because a late answer of the site would undo the previous one;
  2. "Definir": same, until the state is `substitutivo`;
  3. it sends the creation form again (same `criarContrato`), with `reparoFeito` in the note.
  No reload between the toggles, so F5 never repeats a toggle and the 10-minute note cannot expire in the middle; `renovarPendente` still runs before each step.
- **R5 after the code review (23/12/2026):** the repair starts only with `criacaoConferida`, set by the list when it opens the minutas page after searching. An F5 on the minutas page during the creation shows "Confira se o contrato foi criado" and sends nothing. Each read looks for the same minuta id.
- **R5b (flags):** `tentouCriar` and `reparoFeito` live in `icProcessoPendente`; they disappear with it (×, end of the flow, expiry) or when the SEI writes a new note (`sicaf-ic.js:324` replaces the whole object). Added while coding: seeing "Definir substitutivo" active also clears both, so that the manual steps of R6 lead back to the create button.
- **R6 (D5):** second failure (state `substitutivo` with `reparoFeito`), or a state that did not change after 3 reads → the window stops with "Não consegui criar o contrato do tipo Empenho. No menu Ações do empenho, clique em Remover substitutivo (se aparecer), depois em Definir substitutivo, e volte à lista de contratos." plus "Procurar novamente". Every step and read writes an `Extensão IFTO: minutas de empenho: …` line.
- **R7 (D5, exception to "never write without confirmation"):** the click on "Criar contrato do tipo Empenho" is the confirmation for the automatic repair (remove, define, create again, once). Added to the exception list in `docs/convencoes.md` and `AGENTS.md`.
- **R8 (D7):** "Trocar UASG" → "Trocar UG/UASG" in every text shown to the person.
- × on any window of this flow stops it and erases `icProcessoPendente`, `trocaUasgPendente` and the repair step (top rule). × after "Remover" and before "Definir" leaves the empenho without the mark; this is acceptable: the next search shows the normal step "Falta definir o substitutivo de contrato". A console line says where the repair stopped.
- The comment at the top of `minutas-empenho.js` ("Nada é gravado pela extensão… F22") changes with R7.

## 5. What changes

Pages, data, screens, files, reuse and the browser tests to change: `minutas-empenho-antes-de-trocar-ug-tecnico.md`.

## 6. Stages

- [x] Stage 1 – Name "Trocar UG/UASG" in every text (R8) and the switch code moved to `sites/contratos/trocar-uasg-janela.js` (factory with `depoisDaTroca`, R3), used by the list as before; manifest entries; `ajudas.md` line and `SO_AQUI` check. Test: browser tests of the list (T382, T574 and the CNPJ one) with the new name in the assertions; `npm test`.
- [x] Stage 2 – `palavras` moved to a shared file; modal match by name (R1); automatic opening of the minutas page (R2) and no bounce back (R2a, `vindoDasMinutas` replaces `semModal`). Test: browser test with the saved list + modal (empenho not in the modal → goes to `/empenho/minuta`; only other units → goes too; unread unit → buttons as today; back from the minutas page → buttons, no new opening; same number and same name with another CNPJ → yellow notice); T415 and T574 assertions updated; unit tests of the name comparison.
- [x] Stage 3 – "Trocar UG/UASG" on the minutas page (R3, R4): not found and `contrato` state; after the switch, the minutas page goes to the list and `aposTroca` searches again. Test: browser test with the saved minutas page without a 158336 row, background switch and arrival on the list.
- [x] Stage 4 – Automatic repair (R5, R5a, R5b, R6, R7): `tentouCriar` before the POST, toggles by `fetch` with a new search and state check between them, one repair only; × in the middle; comment of `minutas-empenho.js`; exception in `convencoes.md` and `AGENTS.md`. Test: browser test that walks the states (substitutivo + tentouCriar → remover → definir → criar; a state that does not change after 3 reads; second failure; × after "Remover"). Manual test **critical** (writes to Contratos.gov.br).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 4 needs a real empenho that is "substitutivo" and missing from the modal; the person runs it with the setting "debug" on and copies the diagnostic.
