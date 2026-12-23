# Minutas de empenho before switching the UG

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code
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

None open. Answers of 22/12/2026 (user), kept for the record:

- [x] D1 – How to match the empenho in the modal. Answer: number + CNPJ (same CNPJ, or same first 8 digits = another branch, as today). If the CNPJ differs but the supplier name is the same, the row is also accepted, with a yellow notice. Works when the SEI did not send the name.
- [x] D2 – Open "Minutas de empenho" by itself or wait for the click. Answer: by itself, in the same tab. The window says it is opening; × stops everything.
- [x] D3 – Contracts of the empenho found only in other IFTO units (or with an unread unit). Answer: in the empenho search, also open the minutas page by itself. In the CNPJ search, nothing changes.
- [x] D4 – Where "Trocar UG/UASG" appears when the minutas page does not find the empenho of UG 158336. Answer: on the minutas page itself. After the switch, the extension goes back to the contracts list and searches again from the start.
- [x] D5 – Empenho already "substitutivo" ("Remover substitutivo" active) but missing from the list and the modal (the site is unstable). Answer: keep the "Criar contrato do tipo Empenho" button. If the creation fails, the extension clicks "Remover substitutivo" and then "Definir substitutivo" by itself, waiting and checking between the clicks, and creates the contract again without the person. Only one automatic repair; if it fails again, the window stops and says what to do by hand.
- [x] D6 – Empenho already a contract ("Remover substitutivo" disabled) but missing from the list. Answer: the minutas window shows "Trocar UG/UASG" there, like the "not found" case.
- [x] D7 – The new name "Trocar UG/UASG" applies to every text: button, title of the switch window, messages that say "use Trocar UASG", manual and automatic tests. Titles of manual tests already in master stay unchanged (AGENTS.md).

## 4. Decided rules

- **R1 (D1):** modal match: number + CNPJ (or the same first 8 digits), then number + same supplier name. Names are compared without accents, case, punctuation or endings such as LTDA, ME, EPP, EIRELI, S/A. A match by name alone gets the yellow notice "O CNPJ da janela (X) é diferente do CNPJ da nota (Y). Confira antes de criar." The person still clicks "Criar Contrato(s) do tipo Empenho".
- **R2 (D2, D3):** empenho search, nothing of UG 158336 in the list and nothing in the modal → console line, window "Abrindo Minutas de empenho…", then the same tab goes to `/empenho/minuta`. This also happens when the list has only contracts of other units or with an unread unit. The "Abrir Minutas de empenho" button leaves the list window.
- **R3 (D4):** minutas page, no row from Unidade Emitente 158336 → window "Empenho não encontrado" with "Trocar UG/UASG" and "Procurar novamente". The switch reuses the list's code (moved to a shared file). After the switch, it goes to the contracts list, which searches again (list → modal → minutas).
- **R4 (D6):** minutas state `contrato` → the same window offers "Trocar UG/UASG" (it replaces the text "na lista, use Trocar UASG").
- **R5 (D5):** the click on "Criar contrato do tipo Empenho" saves `tentouCriar` (the minuta id) in `icProcessoPendente`. If the extension comes back to the minutas page with state `substitutivo` and `tentouCriar` for this minuta, the creation failed. The repair then runs by itself:
  1. it saves the step in the note and opens the menu link "Remover substitutivo" (`/empenho/minuta/<id>/toogleforcacontrato`, GET; the site reloads the page);
  2. after the reload it searches the empenho again and reads the state. It goes on only when the state is `definir`. If not, it waits 5 s and searches again, up to 3 reads. It never clicks again before that, because a late click of the site would undo the previous one;
  3. same for "Definir substitutivo": it goes on only when the state is `substitutivo`;
  4. it sends the creation form again (same `criarContrato`), with `reparoFeito` in the note.
- **R6 (D5):** second failure (state `substitutivo` with `reparoFeito`), or a state that did not change after 3 reads → the window stops with "Não consegui criar o contrato do tipo Empenho. No menu Ações do empenho, clique em Remover substitutivo, depois em Definir substitutivo, e volte à lista de contratos." plus "Procurar novamente". Every step and read writes an `Extensão IFTO: minutas de empenho: …` line.
- **R7 (D5, exception to "never write without confirmation"):** the click on "Criar contrato do tipo Empenho" is the confirmation for the automatic repair (remove, define, create again, once). Added to the exception list in `docs/convencoes.md` and `AGENTS.md`.
- **R8 (D7):** "Trocar UASG" → "Trocar UG/UASG" in every text shown to the person.
- × on any window of this flow stops it and erases `icProcessoPendente`, `trocaUasgPendente` and the repair step (top rule).

## 5. What changes

- Sites and pages: Contratos.gov.br contracts list (`/gescon/contrato`) with its modal, "Minutas de empenho" (`/empenho/minuta`), "Mudar UG" (unchanged).
- Data read or written: list and modal rows (number, CNPJ, name); minutas rows and "Ações" menu. Writes: the person's click in the modal (as today), "Criar contrato do tipo Empenho" (as today), and now the automatic toggle links and the second creation (R7).
- Screens: list window (no "Abrir Minutas" button, new "Abrindo…" text, yellow notice for a match by name); minutas window ("Trocar UG/UASG", repair progress, R6 message); new button name.
- Likely code files: `sites/contratos/lista-contratos.js` (335 lines), `sites/contratos/minutas-empenho.js` (169), `comum/ic-contratos.js` (`minutaNoModal`, new name comparison, state of the repair in the note), `comum/trocar-uasg.js` (`textoSemContrato`), new `sites/contratos/trocar-uasg-janela.js` (the switch code moved out of the list: `botaoTrocar`, `escolherUasg`, `trocar`, `trocarPelaPagina`), `manifest.json` (load the new file on both pages), `docs/convencoes.md`, `AGENTS.md`, `docs/regras/contratos-empenho-material.md`, `docs/regras/contratos-trocar-uasg.md`, `docs/manual/`.
- Reuse (`docs/arquitetura/ajudas.md`): `quadroContratos` (`criarQuadro`, `pesquisar`, `destacar`, `colunaPorTitulo`, `linhasDaTabela`), `registro.criar`, `renovarPendente`, `estadoDaMinuta`, `minutasDoEmpenho`, `minutaNoModal` (extended), `criarContrato` and `idDaMinuta` on the minutas page, `trocarUasg.*` rules, `ajudas.semAcento`, `ajudas.esperarAte`. Name comparison: first check `comum/ordem-bancaria.js` (`FINAIS`) and `comum/sicaf-ateste.js` (`PALAVRAS_FRACAS`) and reuse or move one of them to a shared helper. Do not write a third one. New shared file `trocar-uasg-janela.js`: line in `ajudas.md` and "only here" check in `testes/padroes.test.js`.
- Saved pages for the browser tests (`ferramentas-de-teste/paginas-contratos-ic-2026-12/`): `contratos-pesquisa-empenho.html`, `minutas-empenho-substitutivas-de-contrato.html`, `modal-substitutivo-contrato-empenho-2026NE103.html` (columns Número, CNPJ, Nome do fornecedor), `contratos-pesquisa-empenhos-modulo-gestao-orcamentaria.html` (minutas, rows with "Definir" and "Remover substitutivo"), `Contratos-mudar-ug.gov.br.html`. The repair steps use this minutas page with the menu changed by the test (no new file needed).

## 6. Stages

- [ ] Stage 1 – Name "Trocar UG/UASG" in every text (R8) and the switch code moved to `sites/contratos/trocar-uasg-janela.js`, used by the list as before. Test: browser tests of the list (T382, T574 and the CNPJ one) with the new name; `npm test`.
- [ ] Stage 2 – Modal match by name (R1) and automatic opening of the minutas page (R2). Test: browser test with the saved list + modal (empenho not in the modal → goes to `/empenho/minuta`; same number and same name with another CNPJ → yellow notice); unit tests of the name comparison.
- [ ] Stage 3 – "Trocar UG/UASG" on the minutas page (R3, R4): not found and `contrato` state; after the switch, back to the list. Test: browser test with the saved minutas page without a 158336 row.
- [ ] Stage 4 – Automatic repair (R5, R6, R7) with the steps saved in the note, checks between clicks and one repair only; exception in `convencoes.md` and `AGENTS.md`. Test: browser test that walks the states (substitutivo + tentouCriar → remover → definir → criar; a state that does not change; second failure). Manual test **critical** (writes to Contratos.gov.br).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 4 needs a real empenho that is "substitutivo" and missing from the modal; the person runs it with the setting "debug" on and copies the diagnostic.
