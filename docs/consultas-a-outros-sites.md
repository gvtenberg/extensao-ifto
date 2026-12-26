# Queries to other sites and systems

**Sections**: How to read · Invoice sites · SICAF, Simples Nacional, TCU · Habilitação sites · Contratos.gov.br · SEI and others · Fixes done (v0.66.2)

Stage 9 of `specs/dados-da-nota.md` (D16: a site that is down never blocks the extension). Read in the code on 24/12/2026 (v0.64.0). The fixes were made in v0.66.2 (last section); the tables show the limits after them. Tried with fake sites that do not answer, not with the real ones down.

## How to read

- **Limit:** time limit of the query. **Way on:** how the person goes on without the answer.
- **Stuck?** "No": it ends by itself or has a skip button. "Wait": ends by itself, but with no skip before that. "**Yes**": a request with no time limit; only closing the window (or reloading the page) ends it.

## Invoice sites

| Query | Limit | Warning | Way on | Stuck? |
| --- | --- | --- | --- | --- |
| Portal da NF-e, site da NFS-e (tab, small window or frame) | 2 min to open the form; none with the challenge on the screen | Red "Não consegui consultar a Receita Federal." (NFS-e: "o site da NFS-e"); in the IC window also "Conferir novamente"; before the IC it is asked even with the setting off | "Seguir sem conferir"; × stops the whole flow | No |
| meudanfe (only when the Portal fails) | another 2 min, same rule | Same | Same | No |
| meudanfe XML | none of its own (inside the 2 min) | Console only | The 2 min limit or "Seguir sem conferir" | No |
| meudanfe PDF | 20 s | Console only | The note already read is kept, without the PDF | No |
| DANFSe file of the NFS-e | 20 s | Console only | The note already read is kept, without the PDF | No |

Gaps against D16 that stage 8 covers: each invoice tries the site again after a failure, and there is no "Conferir novamente".

## SICAF, Simples Nacional, TCU

| Query | Limit | Warning | Way on | Stuck? |
| --- | --- | --- | --- | --- |
| "Are the sites answering?" before the search | 10 s | "não está respondendo agora" | Try anyway, skip or cancel | No |
| SICAF search (Compras.gov.br and Gov.br login) | none (waits for the login) | After 45 s without a step | "Pular o SICAF", "Cancelar" | No |
| Simples Nacional search | none (waits for the person's check) | After 45 s | "Pular o Simples", "Cancelar" | No |
| E-mail of the company in SICAF ("Avisar a empresa") | 15 min (includes the login) | Reason in the window | "Pular o SICAF" | No |
| TCU Consulta Consolidada | 60 s; after a failure of the site the other CNPJs are not tried | Error beside the company | "Pular o TCU"; × stops the whole flow | No |

v0.66.5: in the invoices and CNPJ windows the TCU runs together with the SICAF and the Simples (line "TCU: consultando…"). Every end of the search without a result stops it; "Pular o SICAF" and "Pular o Simples Nacional" do not.

## Habilitação sites

v0.66.5: lines of work at the same time (SICAF; TCU and CNJ, which need nobody; the sites with a captcha, one tab at a time). A failed line does not stop the others, has "Tentar novamente", and closing the window cancels everything. The TCU has one queue for the whole extension: a second query waits for the first.

| Query | Limit | Stuck? |
| --- | --- | --- |
| SICAF reports and Nível I | none until the login is over; then 15 min for both | No ("Pular") |
| Simples Nacional | 2 min until "Consultar"; then none | No ("Pular") |
| CGU and Receita (the person solves the challenge) | 2 min until the page asks for the person; then none | No ("Pular"; closing the site's tab also ends it) |
| Portal da Transparência | 2 min | No ("Pular") |

## Contratos.gov.br

| Query | Limit | Warning | Way on | Stuck? |
| --- | --- | --- | --- | --- |
| Search of the Instrumento de Cobrança (list and "Visualizar" page) | list: 2 min; page: 2 min | After 45 s without a step | "Pular o Contratos.gov.br", × | No (the button ends it) |
| Open the list, login, cadastro | none | "O site está demorando" with a button (20 s, 90 s) | The button or by hand | No |
| Fill the cadastro (empenhos, balance) | 15 s per request; the whole filling has none | After 60 s | Finish by hand, × | No |
| "Consultar Saldo Empenho" | 15 s and 30 s per request | "não li", "O site não respondeu" | Try again | No |
| Minutas de empenho: table | 20 s | Message with the reason | "Procurar novamente" | No |
| Minutas: "Remover/Definir substitutivo" (repair) | 2 min | "O contrato não foi criado" if the state did not change | ×, by hand | Wait |
| "Trocar UG/UASG": read the page and change | 2 min each | "O Contratos.gov.br não respondeu." | "Tentar novamente", × | Wait |
| Unidade descentralizada: check and add | 2 min per request (40 s through the background) | "Não consegui adicionar" | "Tentar novamente", × | Wait |

## SEI and others

| Query | Limit | Way on | Stuck? |
| --- | --- | --- | --- |
| SEI pages and documents (`pedirAoSei`, downloads) | 2 min; file upload 5 min | Plain message, try again | No |
| SEI hidden frames (forms, tree, editor of Compras) | 15 s to 2 min | Plain message | No |
| Data of the process; hide the e-mail icon | 20 s | Nothing shown; the icon stays | No |
| GitHub: "Procurar atualização" | 20 s | Message, try again | No |
| Compras IFTO | no query: the site sends the pieces | - | No |

The Google Spreadsheet is not read by any code yet.

## Fixes done (v0.66.2)

- **Contratos.gov.br:** every request that had no limit now has one (`ajudas.noLimite`), with "O Contratos.gov.br não respondeu". "Trocar UG/UASG" and "Adicionar a UG" have "Tentar novamente"; the second try of "Adicionar a UG" first checks if the UG is already there, so it is never sent twice. "Remover/Definir substitutivo" is never sent again by itself: after the limit the window reads the state, as before.
- **Invoice site:** "Seguir sem conferir" on the site and in a SEI window (it works even when the site does not open). Only for that invoice, which stays unticked with a red warning.
- **No limit while the person is acting (user, 25/12/2026):** a time limit never closes a site where the person may be typing the login or solving a captcha. Invoice sites: the 2 minutes count only until the form with the challenge opens; then only the person ends it. "Avisar a empresa" (SICAF, asks for the login): 15 minutes (was 2) and "Pular o SICAF". "Consultar habilitação": 15 minutes for CGU, Receita and Simples Nacional (was 5); none since v0.66.5. The new limits of this version are only on requests in the background.
- **TCU:** "Pular o TCU", "Consultar o TCU novamente" in the result window, and no wait for the other companies after the site fails once.
- **DANFSe file, meudanfe PDF and "Procurar atualização":** 20 s.

Left as it was: the XML of meudanfe has no limit of its own (only the 2 minutes of the check).
