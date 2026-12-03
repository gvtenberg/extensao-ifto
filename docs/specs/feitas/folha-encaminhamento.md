# Folha de Encaminhamento filled by the extension

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** coded (v0.43.0 to v0.46.0), waiting for the user's tests T390–T395 (T391 is critical: it writes to the SEI)
- **Requested on:** 03/12/2026 · **Deadline or priority:** next improvement, after the IC fixes of round v0.41.2
- **Versions:** v0.43.0 (stage 1), v0.44.0 (stages 2 and 3), v0.46.0 (stages 4 and 5), all in the open round `rodada/v0.41.2` (0.45.0 went to another improvement)

## 1. Goal (what for)

After Sicaf, Consulta (Simples Nacional or TCU) and Instrumento de Cobrança are in the process, the extension makes the next Folha de Encaminhamento (CGOC) with the cells already filled from the nota, ateste, Sicaf, Consulta and empenho, to avoid typing errors. Today the user duplicates the last Folha ("Duplicar documento") and changes the cells by hand. It worked when the new Folha opens in the editor with the right values and the user only checks and clicks Salvar.

## 2. Out of scope

- **Comprovante SUAP** column (material notas): later, when material notas are analysed (user will explain the rules). For now, if the last Folha has that column, its cell is left empty with a yellow notice.
- Saving or signing the Folha: the user clicks Salvar and signs.
- The checks in `ideias.md` (invoice type × ateste type, forwarding deadline, RANFS).

## 3. Decisions to confirm

- [x] D3 – decided, see section 4.

## 4. Decided rules

- D1 (03/12/2026): **one flow for every process** (service and material). Last step of the Sicaf + Consulta + IC flow ("Criar Folha de Encaminhamento" in the same window, after the three documents) **and** an option of its own for when the three documents are already in the process (e.g. added on another day).
- D2 (03/12/2026): the extension **duplicates the last Folha** (same code as "Duplicar documento"), opens it in the editor and **types the new values without saving**; the user checks and clicks Salvar. Never signs. The click on "Criar Folha de Encaminhamento" is the confirmation to create the copy (the window says that, until Salvar, the new Folha still has the old values).
- Links (03/12/2026, checked in the SEI 5.0.4 editor code): the text `#{id|number}#` only becomes a link when **pasted** (ClipboardPipeline); the extension writes `<a class="ancora_sei" id="lnkSei<id>">number</a>` straight into the text, which the editor accepts and the SEI completes (hash) on Salvar. Where this spec says `#{id|number}#`, read this.
- D3 (03/12/2026): **expanded nota number.** Number in the long form (year + zeros + number, 13 digits, e.g. `2026000001800`): Folha shows `2026-1800` (year, hyphen, number without leading zeros); the IC keeps only `1800`. Any other form (e.g. `NOTA_1238`): kept as it is, no year added. The SEI recommends "2026-1800" but not every sector does it, so the extension only converts the long form. Samples: `16___2026000001800___IFTO_PALMAS.pdf`, `NFS_e_2026000000333`, `NOTA_1238`, `16___2026000001624`.
- D4 (03/12/2026): **Competência** – if the last Folha is from the same company (name or CNPJ): month after the one written in it (Outubro/2026 → Novembro/2026). Otherwise: month before the nota's emission. Format "Mês/aaaa".
- D5 (03/12/2026): **several notas after the last Folha** → one Folha, **one table row per nota**.
- D6/D10 (03/12/2026): **no Folha in the process** → the user types the SEI number of a Folha from another process; the extension uses it as the model ("Documento Modelo" of the new document), fills the table and the date; the Assunto is kept as copied with a yellow notice to change it (contract, empenho request).
- D7 (03/12/2026): Consulta TCU instead of Simples Nacional → that column's header becomes "CONSULTA TCU" (Simples → "SIMPLES NACIONAL").
- D8 (03/12/2026): the date line ("Palmas, 05 de novembro de 2026") becomes today's date; the Assunto is kept as copied; **yellow notice** when the nota's empenho differs from the one in the last Folha (the Assunto may need a change).
- D9 (03/12/2026): **Nº Empenho** = the empenho used in the IC (short form, "2026NE18"). Same as in the last Folha → keep its SEI link. Different → look in the tree for the empenho document whose name or text has that number; not found → number without link + yellow notice.
- Cells per row (user, 03/12/2026):
  - **Empresa**: company name (bold) + "Executado:" + the nota's emission date (dd/mm/aaaa).
  - **Nº da Nota**: expanded number (D3) in bold, and below it the nota's SEI number as an SEI link (`#{id_protocolo|número SEI}#`, e.g. 3406270 → `#{3685487|3406270}#`).
  - **Ateste / Liquidação**: SEI link of the ateste.
  - **SICAF**: SEI link of the Sicaf added in the flow (that is why the Folha comes last).
  - **SIMPLES NACIONAL / CONSULTA TCU**: SEI link of the Consulta.
  - **Nº Empenho**: D9.
- Sample (services, 1 nota): `ferramentas-de-teste/paginas-sei/Folha-de-encaminhamento.html` (SEI 3376780). Older samples: `SEI-folha-encaminhamento-1.html` (materials) and `-2.html` (services).

## 5. What changes

- Sites and pages: IFTO SEI only (process tree, Sicaf window, document editor).
- Data read: tree documents after the last Folha (nota, ateste, Sicaf, Consulta, empenho), the last Folha's text, the nota PDF (emission date, number – already read for the IC). Written: a new Folha in the SEI (copy saved by the duplicate step; new values only typed, saved by the user).
- Screens: one more step in the Sicaf + Consulta + IC window; the option of its own (same window pieces, movable, `docs/padrao-visual.md`); yellow notices.
- Likely code files: new `comum/folha-encaminhamento.js` (pure rules: read the table, new row, competência, header, date, empenho check) with tests in `testes/`; `sites/sei/sicaf.js` (last step); `sites/sei/duplicar-documento.js` (move the duplicate step to a shared function); the editor writing uses the restore method of `regras/sei-editor.md` ("Automatic save", `infraEditor.montar`); nota reading reused from `comum/instrumento-cobranca.js` (`emissaoDaNota`) and empenho from the IC flow.

## 6. Stages

- [x] Stage 1 – Pure rules in `comum/folha-encaminhamento.js` + automated tests with the sample pages: read the last Folha (columns, rows, company, competência, empenho), build the new rows (D4, D5, D7, D9, cells), today's date line. Test: `npm test`.
- [x] Stage 2 – Gather the data in the SEI (tree after the last Folha, nota PDF, empenho of the IC, Sicaf/Consulta links) and show the window with what will be filled and the notices; option of its own. Nothing written yet. Test: open a process with the three documents and compare the window with the documents.
- [x] Stage 3 – "Criar Folha de Encaminhamento": duplicate the last Folha, open the editor and type the new values (not saved). **Critical test** (writes to the SEI).
- [x] Stage 4 – Last step of the Sicaf + Consulta + IC flow (after the three documents, with the new Sicaf's SEI number). Test: the whole flow on a service nota; the earlier steps must work as before.
- [x] Stage 5 – First Folha of a process (D6/D10: model from another process). README, rules to `docs/regras/`, spec to `specs/feitas/`.
- Later: Comprovante SUAP and the material rules (user will explain).

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese).
