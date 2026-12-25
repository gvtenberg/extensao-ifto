# Send material empenhos to the suppliers by the SEI e-mail

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests · Decided while coding

- **Status:** stages 1 to 6 coded in v0.62.0 (24/12/2026), waiting for the manual tests on the real SEI (T770 to T779); stage 7 closed on 25/12/2026 (nothing to code); stage 10 (dispensa, without an ata) coded in v0.65.2 (25/12/2026), waiting for the manual tests (T910 to T913); stage 9 (overdue deliveries) coded in v0.66.0 (25/12/2026), waiting for the manual tests (T920 to T926); stage 8 waits for the SUAP API
- **Requested on:** 24/12/2026 · **Priority:** first feature for the almoxarifado
- **Planned version:** next free middle number (new feature; check master's first)

Read before any stage: `enviar-empenhos-fornecedores-tecnico.md` (what was read, how to match, SEI e-mail fields). Search in the folders: `enviar-empenhos-fornecedores-busca.md`. Extended atas: `enviar-empenhos-fornecedores-atas.md`. Pending stages: `enviar-empenhos-fornecedores-pendentes.md`.

## 1. Goal (what for)

In a process with material empenhos, the almoxarifado sends each company one e-mail with all its empenhos, its atas, the Termo de Referência and the Edital. It worked when the person only checks and clicks "Enviar" in the SEI, once per company, without typing numbers or picking attachments.

## 2. Out of scope

- Sending without the person: "Enviar" in the SEI is always their click.
- Service empenhos.
- Registering the empenho in the SUAP (`ideias.md`). Overdue deliveries: stage 9.
- The company's e-mail from the SICAF: the process documents already have it. If they do not, the person types it.
- Correcting an empenho: the extension only warns.

## 3. Decisions to confirm

None open for stages 1 to 6. D1 to D20, answered on 24/12/2026: `enviar-empenhos-fornecedores-decisoes.md`.

## 4. Decided rules

In `../regras/enviar-empenhos.md`.

## 5. What changes

- **Pages:** SEI process and the SEI e-mail window, both already in the manifest. No new site or permission, no login.
- **Reads:** empenhos, atas, Edital and Termo de Referência (PDF); Pedido de Aquisição, Solicitação de nota de empenho and sent e-mails (SEI pages).
- **Writes:** only the fields of the open e-mail form.
- **Files:** new `comum/envio-empenho.js` (rules), `sites/sei/enviar-empenhos.js` (button and window) and `sites/sei/email-empresa.js` (what "Avisar a empresa" shares); changes in `sites/sei/enviar-email.js`, `avisar-empresa.js` and `menu-documento.js`, `comum/sicaf-certidoes.js`, `sicaf-ateste.js`, `sei.js` and `configuracoes.js`, `configuracoes/`, `manifest.json`.
- **Reuse:** list in the technical file, "Reuse".

## 6. Stages

- [x] **Stage 1 - Rules.** Companies, empenhos with items and unit prices, atas by item, dates of the ata, deadline, requesting area, model text. Test: `npm test` with the real process (skipped without `ferramentas-de-teste/`) and made-up texts: company with two atas, ata of another branch, extended ata (newer one counts, not found, up to 15 days, date not read), two Pedidos, deadline not found, one and several empenhos, empty settings, annulled empenho.
- [x] **Stage 2 - Settings, button and reading.** The button, the settings, the search in the folders and the reading of the documents; the window only lists companies, documents found and what is missing. Test: browser test on the saved process: button by unit and process type, closed folder I (its answer is saved: technical file), made-up tree of 4 folders (last 2, then the whole process, "Parar", folder that does not open, newer ata in the middle), document that fails, session ended.
- [x] **Stage 3 - Window and already sent.** Ticks, fields, copies, e-mail typed, situation of each company by the e-mails already in the process. Test: four companies; supplier without address; the two saved e-mails with empenho; company with an old and a new empenho; internal e-mail that only names the empenho; e-mail that cannot be read.
- [x] **Stage 4 - SEI e-mail, one at a time.** First the function of "Avisar a empresa" becomes shared, with nothing changed for the person: its browser tests (`sei-certidoes`, `sei-certidoes-sicaf`, `sei-enviar-email`) and `email-fundo.test.js` pass before going on. Then it gains the list of attachments, and "Enviar empenhos" calls it. Test: browser test on the saved e-mail page: recipients, subject, text, five or more attachments, one missing (red notice); second company only after the first window closes; closed without sending with an old e-mail in the process; "Enviar" never clicked. **Critical** manual test before going on.
- [x] **Stage 5 - Price check.** The warnings, with the prices read in stage 1. Test: 2026NE232 warns; the other four empenhos do not; ata not read; expired ata.
- [x] **Stage 6 - Closing.** `docs/regras/enviar-empenhos.md`, manual, history, `npm run testar-navegador`, spec to `feitas/` after stages 9 and 10 (stage 8 stays in `ideias.md`).
- [x] **Stage 7 - Formatting and read receipt:** tested on 25/12/2026, the SEI accepts neither; nothing to code.
- [ ] **Stage 9 - Overdue deliveries** (9a rules, 9b reading, 9c window, 9d e-mail and closing; after stage 10): `enviar-empenhos-fornecedores-atrasos.md`.
- [x] **Stage 10 - Empenho of a dispensa, without an ata** (10a rules, 10b window, 10c e-mail and closing, v0.65.2): `enviar-empenhos-fornecedores-dispensa.md`.
- [ ] **Stage 8 - Pending:** e-mail of the area from the SUAP: `enviar-empenhos-fornecedores-pendentes.md`.

## 7. Manual tests

Go to `TESTES-PENDENTES.md` (in Portuguese), with the next free numbers.

- Process 23236.025580/2026-27: four companies; the one with 2026NE234 and 2026NE235 comes with atas 12 and 19.
- **Critical:** e-mail sent first to the person's own address: all the attachments arrive and open, the text has no broken lines, the map link works.
- Requesting area typed once comes filled in the next process of the same area.
- Button hidden in another unit and in another type of process, with "Automática".

## Decided while coding

- Pregão: the one of the Edital, else the one of most empenhos.
- Atas and the Termo de Referência are read up to 150 pages (prices and signatures are at the end); other documents up to 10.
- Folders: the 2 last ones first (newest first), then what the empenhos cite (first folder, then newest to oldest).
- "Parar" keeps what was read; empenhos of folders not yet open are left out.
- With no empenho found in the last 2 folders, nothing else is opened until "Pesquisar em todo o processo".
- Settings live in a new section, "Almoxarifado".
- An ata signed only by the director counts: the latest signature is the date.

- An address that is clearly of another company of the list is not repeated in this company's block; IFTO addresses are only copies.
- Two or more Editais or Termos de Referência: none comes ticked.
- A sent e-mail that could not be read: every company not found as sent shows "Não consegui conferir o envio".
- On the click the extension reads the tree (e-mails already there and SEI session) and asks if the unit has an e-mail; both take less than the time the browser allows to open a window.
- "Continuar" is always shown while the SEI window is open, besides the check when it closes.
- After "Não consegui conferir o envio" the company stays ticked; the person checks the process before sending again.
- Stage 6: the spec stays in `specs/` until the test on the real SEI.
- Stage 9 is coded in parallel with stage 10 (asked by the user on 25/12/2026).
- 9a: the delivery is only checked after the original last day (or after a typed date that is over); before it, only "Enviado em… Prazo até…".
- 9a: an e-mail or sending date that was not read gives "Não consegui conferir a entrega.", never "overdue".
- 9b: the folders "since the empenho" are the ones numbered from the folder of its oldest PDF read.
- 9c: the charge has no box for the company: "Cobrar atraso" under each overdue empenho says what goes in the charge of the company.
- 9c: an answer goes to every company it cites (CNPJ, full name or one of its addresses, the ones of the process or of the e-mails already sent).
- 9c: the typed date is saved when the field is left; empty erases it. A date that does not exist is refused with "Digite a data como 31/12/2026."
- 9c: the browser tests fix "today" inside the extension by the Chromium protocol (no hook in the code of the extension).
- 9d: after the charge is sent, "Cobrar atraso" of its empenhos is unticked; after an empenho e-mail, only the company box.
- 9d: the company box does not count for the charge; "Cobrar atraso" does.
- 9d: the outside addresses of the first e-mail that are not in the list of the company show under it, ticked, "A cobrança vai também para:".
- 9d: a copy of an area that only asked for what goes in the other e-mail is left out of this one.
- 9d: critical manual test is T924: the window on a real overdue process without sending, and the sending in a test process to the person's own address (only possible 31 days after its first sending).

Stage 10 (dispensa, v0.65.2):

- The process is a dispensa only when more than half of the material empenhos are; a tie stays as pregão.
- A proposta with no CNPJ read (image only) is shown unticked, "não li o CNPJ", in every block.
- In a dispensa the atas are not read nor shown.
- The notice "O texto cita pregão" looks at the words of the model (after the two replacements), not at what is typed in the fields.
- The Aviso is unticked with the reason "marque para anexar"; an Edital found in a dispensa, "a compra é por dispensa".
- The only Pedido as area applies only to an empenho of a dispensa, so the pregão does not change.
- Found while coding (from v0.62.0) and fixed: an attachment with the CNPJ in its name was not counted as sent. "Avisar a empresa" keeps its behaviour.
