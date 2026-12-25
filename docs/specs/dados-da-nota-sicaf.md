# Expired SICAF in the Folha (S11)

**Sections**: Rules · What today's code does not do yet · Tests

Detail of rule S11 of `dados-da-nota-situacoes.md` (decided by the user on 24/12/2026). Coded in stage 4 of `folha-encaminhamento-material.md`. Rules of today for the expired certificate: `../regras/sicaf-certidoes.md` (update its line "A Sicaf already in the process is not checked" in that stage).

## Rules

What counts is the date of the Sicaf in the process ("Emitido em"), not the day of the Folha.

- The SICAF itself marks what was expired when it was issued: "(*)" after the date, with the line "Documento(s) assinalado(s) com "*" está(ão) com prazo(s) vencido(s)." The mark is enough. Without that line, nothing was expired. `certidoesVencidas` (date before "Emitido em") already exists: use it only to name the certificates and when the line is there but no mark was read.
- "(Possui Pendência)" on a level is not an expired certificate.
- Valid on that date and expired later: no warning.
- Already expired on that date: red and unticked, unless the process has an e-mail to that company **about the expired certificates** (subject or text with "SICAF" or "certidão vencida"/"certidões vencidas") sent on that date or later. An older e-mail, or one about another subject, does not count. An e-mail sent outside the SEI and added as a PDF ("Comprovante e-mail enviado") counts too, when the PDF can be read and has the company, the date and the subject; otherwise the warning stays. Two Sicafs of the company: the newest with PDF. The company of the e-mail is known by the CNPJ in its text or attachments, else by the full name. One warning per Sicaf; it unticks all the invoices that use it. A Sicaf that could not be read: today's yellow, not unticked.
- Next to this warning, the button "Avisar a empresa" opens the window that already exists after the inclusion of the Sicaf (`sites/sei/avisar-empresa.js`), for the Sicaf already in the process. The Folha window waits hidden and comes back when it closes. The extension does not know when the person clicks "Enviar" in the SEI, so the warning has the button "Conferir novamente", which reads the tree again: with the e-mail there, the warning goes away.
- "(Isento)" gives no warning (E5).

## What today's code does not do yet

- **E-mail as PDF:** nothing reads it today. Real name: "Comprovante e-mail enviado".
- **E5:** `lerCertidoes` reads neither "(*)" nor "(Isento)"; `sites/sei/sicaf-busca.js` uses it too. `lerEmailEnviado` returns neither the date nor the subject (the page has "Data de Envio :" and "Assunto :").
- **Button:** `avisarEmpresa.abrir(empresa, lida)` works for a Sicaf already in the process, but the caller builds `{ cnpj, nome, emitidoEm, vencidas, id, documento }`. It returns nothing when it closes; the Folha window comes back by `janelaDaFrente`.

## Tests

- With and without the mark; "(Isento)"; button opens the window and the Folha window comes back; e-mail about another subject; e-mail one day before, on the day and to another company.
- E-mail as PDF: readable, image, another company, before the date of the Sicaf.
- Two Sicafs of the company: old expired and new regular give no warning.
- Real files: `dados-da-nota-casos.md`, "SICAF and net value".
