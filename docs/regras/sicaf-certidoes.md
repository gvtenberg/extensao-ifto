# Expired SICAF certificates: warning and e-mail to the company

**Sections**: What counts as expired · Warning and button · Addresses · E-mail in the SEI

Law: IN SEGES/MP 3/2018, art. 31; IN SEGES/ME 77/2022, art. 8º; Lei 14.133/2021, art. 92, XVI. Written notice, 5 working days, payment goes on. Decisions D1 to D13: `../specs/feitas/certidoes-sicaf-decisoes.md`.

## What counts as expired

- Read from the SICAF PDF just downloaded: Receita Federal e PGFN, FGTS, Trabalhista, Receita Estadual/Distrital, Receita Municipal and level VI. "Data de Vencimento do Cadastro" is not a certificate.
- Expired = date before today. Certificate named without a readable date: yellow notice, never taken as valid.
- PDF of another CNPJ (not the head office used for a branch): no warning and no button.
- A Sicaf already in the process is checked only by the Folha window (v0.65.0, S11): expired on the date of the Sicaf ("(*)" and the line of the SICAF) and no e-mail to the company about it since then = red and unticked (`comum/sicaf-certidoes.js`, `sites/sei/folha-pendencias.js`).

## Warning and button

- Red on the company's card of the confirmation window; does not ask for a second click.
- "Avisar a empresa" appears after the inclusion, only when that Sicaf went in. The extension never sends anything: "Enviar" is the person's click in the SEI.
- Closing the window cancels the SICAF lookup it started (never another search).

## Addresses

- SICAF Nível I: only the company's e-mail, read on the click, never in the search.
- Process documents chosen in the settings; ifto.edu.br addresses are left out.
- Each address belongs to the last company CNPJ written before it, and comes ticked only when that CNPJ is at most 300 letters away and no public servant (fiscal, gestor, solicitante) is named between them (v0.60.20). Sent e-mails: CNPJ in text or attachment name, then the empenho (whose it is, by the empenho PDF, the invoice or the ateste), then the full name.
- Never ticked (v0.60.20): e-mail that cites more than one company, only the company's name, or an address that another document gives to another company. The SICAF address is always ticked.
- Doubtful addresses are shown unchecked with the reason, never hidden.

## E-mail in the SEI

- The extension window shows only the list of e-mails; subject, text and other addresses are edited on the SEI screen (v0.60.12). "Abrir tela de e-mail do SEI" does not send.
- Save with `await` before `window.open`: in Firefox the write is lost otherwise.
- Window of the Sicaf document. Filled: recipients, subject and text, then read back; the SEI brings the Sicaf attached and the extension only checks it.
- Data handed over by `storage.local`, valid 2 minutes, used once, then erased by the background. Window opened by hand stays empty.
- Unit's e-mail (v0.60.11): the SEI sends from an address that receives no replies, so the text gives the unit's e-mail and it goes checked in the recipients. Source: "E-mail para resposta e cópia", else the unit in "Minhas unidades". None: notice with "Cadastrar" and no reply line.
- Long process: the new Sicaf may be in a folder the tree did not open; the folders are opened from the last one known before the inclusion.
- Model, reply address and signature: settings. No name, e-mail or phone in code, tests or docs.
