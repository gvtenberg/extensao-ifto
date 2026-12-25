# Queries to other sites and systems

**Sections**: How to read · Invoice sites · SICAF, Simples Nacional, TCU · Habilitação sites · Contratos.gov.br · SEI and others · Suggested fixes

Stage 9 of `specs/dados-da-nota.md` (D16: a site that is down never blocks the extension). Read in the code on 24/12/2026 (v0.64.0). **Only a list: nothing here was fixed**; the fixes are saved as a future improvement in `ideias.md` (25/12/2026). Not tried against sites that are really down.

## How to read

- **Limit:** time limit of the query. **Way on:** how the person goes on without the answer.
- **Stuck?** "No": it ends by itself or has a skip button. "Wait": ends by itself, but with no skip before that. "**Yes**": a request with no time limit; only closing the window (or reloading the page) ends it.

## Invoice sites

| Query | Limit | Warning | Way on | Stuck? |
| --- | --- | --- | --- | --- |
| Portal da NF-e, site da NFS-e (tab, small window or frame) | 2 min | Red "Não consegui consultar a Receita Federal." (NFS-e: "o site da NFS-e"); in the IC window also "Conferir novamente"; before the IC it is asked even with the setting off | Goes on after the limit; × stops the whole flow | Wait |
| meudanfe (only when the Portal fails) | another 2 min | Same | Same | Wait |
| meudanfe XML and PDF; DANFSe file of the NFS-e | none of their own (inside the 2 min) | Console only | The 2 min limit; a DANFSe that hangs loses the note already read | Wait |

Gaps against D16 that stage 8 covers: each invoice tries the site again after a failure, and there is no "Conferir novamente".

## SICAF, Simples Nacional, TCU

| Query | Limit | Warning | Way on | Stuck? |
| --- | --- | --- | --- | --- |
| "Are the sites answering?" before the search | 10 s | "não está respondendo agora" | Try anyway, skip or cancel | No |
| SICAF search (Compras.gov.br and Gov.br login) | none (waits for the login) | After 45 s without a step | "Pular o SICAF", "Cancelar" | No |
| Simples Nacional search | none (waits for the person's check) | After 45 s | "Pular o Simples", "Cancelar" | No |
| E-mail of the company in SICAF ("Avisar a empresa") | 2 min | Reason in the window | Goes on with the other addresses | No |
| TCU Consulta Consolidada | 60 s per CNPJ | Error beside the company | × only, and it stops the whole flow; the next CNPJs are tried one by one | Wait (N × 60 s) |

## Habilitação sites

One queue: a failed line does not stop the others, has "Tentar de novo", and closing the window cancels everything.

| Query | Limit | Stuck? |
| --- | --- | --- |
| SICAF reports and Nível I | 15 min (Nível I page: 2 min) | Wait |
| Simples Nacional | 5 min | Wait |
| CGU and Receita (the person solves the challenge) | 5 min + 1 | Wait; closing the site's tab skips it |
| Portal da Transparência | 2 min | Wait |

## Contratos.gov.br

| Query | Limit | Warning | Way on | Stuck? |
| --- | --- | --- | --- | --- |
| Search of the Instrumento de Cobrança (list and "Visualizar" page) | list: 2 min; page and PDF: none | After 45 s without a step | "Pular o Contratos.gov.br", × | No (the button ends it) |
| Open the list, login, cadastro | none | "O site está demorando" with a button (20 s, 90 s) | The button or by hand | No |
| Fill the cadastro (empenhos, balance) | 15 s per request; the whole filling has none | After 60 s | Finish by hand, × | No |
| "Consultar Saldo Empenho" | 15 s and 30 s per request | "não li", "O site não respondeu" | Try again | No |
| Minutas de empenho: table | 20 s | Message with the reason | "Procurar novamente" | No |
| Minutas: "Remover/Definir substitutivo" (repair) | **none** | None while it waits | × | **Yes** |
| "Trocar UG/UASG": read the page and change | **none** | "Lendo as UASGs…" | × (lose the step) | **Yes** |
| Unidade descentralizada: check and add (also through the background) | **none** | "Adicionando…" | × or reload | **Yes** |

## SEI and others

| Query | Limit | Way on | Stuck? |
| --- | --- | --- | --- |
| SEI pages and documents (`pedirAoSei`, downloads) | 2 min; file upload 5 min | Plain message, try again | No |
| SEI hidden frames (forms, tree, editor of Compras) | 15 s to 2 min | Plain message | No |
| Data of the process; hide the e-mail icon | 20 s | Nothing shown; the icon stays | No |
| GitHub: "Procurar atualização" | **none** | Close the popup | **Yes** (only the button of the popup) |
| Compras IFTO | no query: the site sends the pieces | - | No |

The Google Spreadsheet is not read by any code yet.

## Suggested fixes

In the order I would do them; each is small and none writes anything.

1. **Time limit of 2 minutes on every request without one** (Trocar UG/UASG, unidade descentralizada and `lerContratosDoSite`, "substitutivo", page and PDF of the Instrumento de Cobrança), with the message "O Contratos.gov.br não respondeu" and "Tentar novamente". One shared helper for "request with a limit".
2. **"Seguir sem conferir"** while the invoice site is open (with stage 8), and **"Pular o TCU"**; after the first TCU failure, do not try the other CNPJs, with "Conferir novamente".
3. **DANFSe:** 20 s limit, so a hanging file does not lose the note already read.
4. **GitHub:** 20 s limit.
