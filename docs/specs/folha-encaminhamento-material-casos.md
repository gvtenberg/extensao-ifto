# Folha de Encaminhamento: cases

**Sections**: Cases · Texts

Detail of section 6 of `folha-encaminhamento-material.md` (rules F1 to F15; S1 to S13: `dados-da-nota-situacoes.md`).

## Cases

- **Material and service in the same Folha:** F1 to F5 by row; the competência and dates too.
- **Several invoices in one ateste:** each with its own value and empenho; "consumo imediato" must be for all of them (S7), never for permanent ones.
- **Several invoices of the same company, only some with report** (user, 24/12/2026): each invoice is decided alone, by the number and CNPJ inside the PDF, never by position or by being the only report left. Those without report get F5; service ones, and "consumo imediato" ones without report, get no warning about it (F1, F2); S7 and S8 still apply. An unreadable report without the number in its name is given to no invoice: yellow, with the field of F7.
- **Several empenhos in one invoice:** only in a contract (S13): all in the cell (today); the limit is the sum; the SUAP report must have one of them.
- **Image-only invoice:** kept data, IC PDF, official site, OCR (v0.60.18 and v0.60.19). The items are not compared with SUAP; the total is.
- **Closed folder:** the ateste, the report and the invoice are looked for with `arvoreComFolha`; before saying that the report is missing, the folders around the invoice and up to the end are opened (S2).
- **Report between other documents:** the position does not matter (S2).
- **Unticked invoice:** today the window hides its warnings and its empenho field (`marcadas.flatMap` and `bloco.hidden` in `sites/sei/folha-encaminhamento.js`). The reason, the fields (D17, F7) and the buttons must stay visible while it is unticked.
- **Reason solved with the window open** (site answered, empenho read, e-mail found, sum of D11): the warning goes away and the invoice is ticked by itself, when no other reason is left. If the person already changed that box, their choice stays. An invoice left out of a Folha (S1) is never ticked by itself.
- **Unreadable report (image):** the number in its name counts, with yellow "não consegui ler o comprovante".

## Texts

| Rule | Text |
| --- | --- |
| F5 | Nota 51: falta o comprovante do SUAP. |
| F7, field | Número SEI do comprovante |
| F10 without date | Nota 51: preencha a competência. |
| F11 service, yellow | Nota 51: envie até o dia 25. |
| F11 service, red | Nota 51: passou do dia 25 do mês de emissão. |
| F11 material, yellow | Nota 51: entrou no SUAP em 02/2026. Envie ainda neste mês. |
| F11 material, red | Nota 51: entrou no SUAP em 02/2026, e o mês já virou. |
| S1, button | Procurar notas mais antigas |
| Unreadable report | Nota 51: não consegui ler o comprovante. |
