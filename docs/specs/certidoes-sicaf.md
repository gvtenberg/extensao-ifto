# Expired SICAF certificates: warning and e-mail to the company

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** ready to code (all the saved pages are in place); technical part reviewed against the code on 23/12/2026
- **Requested on:** 15/12/2026 · **Priority:** somewhat urgent since 22/12/2026
- **Planned version:** the next free middle number (new feature; check master before the first commit)

## 1. Goal (what for)

When a SICAF search brings an expired certificate, the person sees which one and since when, and notifies the company from a button, with the e-mail ready and the SICAF attached. It worked when the person only checks and clicks "Enviar" in the SEI.

## 2. Out of scope

- Sending the e-mail without the person: the SEI's "Enviar" button is always clicked by them.
- Certificates that expire in the next days, levels "(Possui Pendência)" and missing levels (D1).
- Checking a Sicaf that is already in the process (D4).
- Counting the 5 working days, the extension of the deadline, reminders, and the later steps of the law (tax bodies, contract termination).
- The bid qualification check (`consulta-habilitacao-licitacao.md`) and Gmail drafts (`ideias-gerais.md`).
- E-mails from the system spreadsheet.

## 3. Decisions to confirm

None open. D1 to D13, answered on 23/12/2026: `certidoes-sicaf-decisoes.md`.

## 4. Decided rules

**Law:** IN SEGES/MP 3/2018, art. 31; IN SEGES/ME 77/2022, art. 8º; Lei 14.133/2021, art. 92, XVI. Written notice, 5 working days, payment goes on. Summary: `certidoes-sicaf-tecnico.md`.

**What is expired**
- Read from the PDF text "Situação do Fornecedor": Receita Federal e PGFN, FGTS, Trabalhista, Receita Estadual/Distrital, Receita Municipal, and level VI Qualificação Econômico-Financeira (its "Validade:" is on a line of its own).
- Expired = date before today. The date of today is still valid.
- "Data de Vencimento do Cadastro" is not a certificate: not checked.
- Certificate named in the PDF without a readable date: yellow "Não consegui ler a validade: FGTS. Confira no PDF." None found: the same, "das certidões". Never taken as valid.
- How the date is found in the text: `certidoes-sicaf-tecnico.md`, "Reading the PDF".
- SICAF of the head office used for a branch: same check, on the PDF that goes in. The Nível I and the e-mail use the company and CNPJ of that PDF.

**Warning** (confirmation window, on the company's card)
- Red: "Certidão vencida: FGTS (14/12/2026), Receita Municipal (23/12/2026)." Below, plain: "O pagamento pode seguir; notifique a empresa (IN 3/2018, art. 31)."
- Kept apart from the other notices of the company (`fornecedor.avisos`), which would ask for the second click.
- Does not uncheck anything and does not ask for the second click of the other red warnings.

**Button "Avisar a empresa"** (window after the inclusion, one per company with an expired certificate)
- Today that window closes by itself when everything went in. With an expired certificate it stays open, next to "Criar Folha de Encaminhamento" when there is one (D12).
- Usual order in the SEI: the e-mail first, the Folha last, because the Folha is the last document of the sector before the process goes on. So "Avisar a empresa" comes first and is the main button. It is a custom, not a rule: "Criar Folha de Encaminhamento" works at any time, with no warning or question.
- After "Avisar a empresa" the final window is still there, so the person sends the e-mail and then creates the Folha.
- Shown only when the Sicaf with the expired certificate is in the process with its PDF. Not included or failed: no button, with "Inclua o Sicaf para avisar a empresa."
- Unit with no e-mail in the SEI: no button, "Esta unidade não tem e-mail cadastrado no SEI."
- Click: goes to the SICAF Nível I for that CNPJ (same session, new login if it ended) and reads the documents of the process. The Nível I is opened only on this click, never in the search.
- One company at a time.

**Window "Avisar a empresa"**
- List of addresses, all checked, each with its origin: "SICAF", "Solicitação de nota de empenho 3396459", "E-mail 3084901". Repeated ones appear once.
- From the SICAF only the company's e-mail, not the "Responsável pelo Cadastro" one.
- In sent e-mails, only the recipients ("Para"). Addresses @ifto.edu.br are left out in every document (the footer of the SEI documents has one).
- Document that names several companies: each address belongs to the last company CNPJ written before it (IFTO's do not count). Address of another company: unchecked, "e-mail de outra empresa".
- Sent e-mail is of this company when it names the CNPJ or the company, or when an empenho of this company is in its text or attachments (D13). Origin then: "E-mail 3084901 (empenho 2026NE18)". Neither: unchecked, "o e-mail não cita esta empresa" (D11). Empenho of another company: unchecked, "empenho de outra empresa".
- A document that names other companies' CNPJs (IFTO's own do not count) and not this one: its addresses come unchecked, with "documento de outra empresa?" (project rule: doubtful item is shown unchecked with the reason).
- Field "Outros e-mails": one or more, separated by ";" or ",".
- SICAF or a document that does not answer: yellow line saying which; the rest goes on. No address at all: the person types it.
- Subject and text are shown and can be changed. "Abrir e-mail no SEI" needs at least one valid address.

**SEI e-mail window**
- Filled: recipients, subject, message, and the Sicaf in "Documentos do processo". The person chooses the sender when the unit has more than one. Access level: `documento-externo.js` already marks Público in this window (setting `emailNivelPublico`); nothing new.
- The extension reads the fields back. Sicaf not attached: red notice in the SEI window, "O Sicaf não foi anexado: anexe pela lupa antes de enviar."
- Never clicks "Enviar". The data handed over is used once and erased; closing the window erases it too.

**Model** (subject and text, in the settings, with "Voltar ao modelo original")

> SICAF com certidão vencida - {empresa}
>
> Prezado fornecedor, {saudacao}.
>
> Informamos que, na consulta ao SICAF feita em {data}, a empresa {empresa}, CNPJ {cnpj}, está com certidão vencida (SICAF em anexo):
>
> {certidoes}
>
> Assim, em atendimento à legislação vigente (art. 31, I, da IN SEGES/MP nº 3/2018, art. 8º, § 2º, da IN SEGES/ME nº 77/2022 e art. 92, XVI, da Lei nº 14.133/2021), solicitamos que, no prazo de 5 (cinco) dias úteis, a contar do recebimento deste e-mail, a empresa atualize as certidões no SICAF ou apresente defesa.
>
> Favor responder para {resposta} com o SICAF atualizado.
>
> Atenciosamente,
> {assinatura}

- Based on the text the sector sends today (23/12/2026, user), now with each certificate and its date.
- `{saudacao}`: "bom dia", "boa tarde" or "boa noite", by the time the window opens.
- `{resposta}`: setting "E-mail para resposta"; empty = the line becomes "Favor responder a este e-mail com o SICAF atualizado."
- `{assinatura}`: setting "Assinatura" (several lines); empty = the name of the unit. Both start empty: no name, e-mail or phone in the code, tests or docs.
- `{certidoes}`: one line each, "- FGTS: vencida em 14/12/2026".
- `{data}`: "Emitido em" of the PDF. Unknown field between braces: reported when saving, text kept.

**Settings**, section "SICAF com certidão vencida": the warning and button on or off (on), the four document types (D5), the model, "E-mail para resposta" and "Assinatura".

**Console:** certificates read and expired, documents opened, how many addresses per origin (never the addresses), each field filled, why something failed.

## 5. What changes

Pages, files, reuse, what was checked and not checked: `certidoes-sicaf-tecnico.md`. Read it before coding any stage.

## 6. Stages

Each stage adds the line of its new helpers to `ajudas.md` and the check to `padroes.test.js` in the same commit.

- [ ] **Stage 1 - Read and warn.** `comum/sicaf-certidoes.js` (reading and expiry), warning in the confirmation window, on/off setting. Published alone: version, history and manual too. Test: `npm test` with text as pdf.js gives it, without personal data, and a fixed date (none, one, several expired, expires today, no level IV, level VI, name without date); head office for a branch; inclusion with one click.
- [ ] **Stage 2 - Button, window and documents.** Final window stays open, button, "Avisar a empresa" with the addresses of the process documents, document types in the settings. For now "Copiar" the addresses and the text (built-in model). Test: sent e-mail and Solicitação de nota de empenho; document of another company; e-mail that does not name the company, with its empenho, with the empenho of another company and with none; Folha ticked with and without an expired certificate.
- [ ] **Stage 3 - Address from the SICAF.** Nível I on request, in the background. Test: saved Nível I page; login needed; SICAF not answering; tab closed; cancel; another search running; qualification check still works.
- [ ] **Stage 4 - SEI e-mail.** Fills in the form with the Sicaf attached; model, signature and reply address in the settings; removes the "Copiar" of stage 2. Test: browser test on the saved e-mail page (fields and attachment read back, "Enviar" never clicked, attachment failure, e-mail window opened by hand stays empty).
- [ ] **Stage 5 - Closing.** `docs/regras/sicaf-certidoes.md`, manual, history, `npm run testar-navegador`, spec to `feitas/`.

Stage 1 is useful by itself and may be published before the others.

## 7. Manual tests

Go to `TESTES-PENDENTES.md` (in Portuguese), with the next free numbers.

- **Pages for stage 2 (saved 23/12/2026):** `email-enviado-com-empenho.html` and `email-enviado-com-empenho2.html`, in `ferramentas-de-teste/paginas-sei/`. Neither text names the company; the CNPJ is only in the name of the attachment. Same folder: `solicitacao-nota-empenho.html` and `ata-de-registro-de-precos-pregao-srp.html`, both with CNPJ and e-mail of the same company.
- **Page for stage 4 (saved 23/12/2026):** `email-processo-com-sicaf-anexado.html`, same folder, with the Sicaf already chosen in "Documentos do processo".
- Company with an expired certificate: the warning shows the right name and date.
- Company with everything valid: no warning.
- Button after the inclusion: addresses from the SICAF and from the documents, with the origin.
- **Critical:** e-mail opened in the SEI, checked and sent by the person first to their own address: recipients, text and the Sicaf attached arrive.
