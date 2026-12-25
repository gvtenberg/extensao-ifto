# Send material empenhos to the suppliers: overdue deliveries (stage 9)

**Sections**: Decisions · When an empenho is overdue · What comes unticked, with the reason · What comes unticked · Window · E-mail · Technical part · Stages

Continuation of `enviar-empenhos-fornecedores.md` (D12). Planned on 25/12/2026, no open decision. Reviewed twice on 25/12/2026; the findings were checked and are answered here. Code it **after** stage 10: the browser test uses the process of the dispensa.

## Decisions (user, 25/12/2026)

- [x] A1 - Deadline: always 30 days from the sending of the e-mail, not the days of the Termo de Referência. The user kept it knowing that a Termo may have another number (20 days in the notification 3345376). The person can correct the date in the window.
- [x] A2 - Compared by empenho, not by company.
- [x] A3 - Shown only in the open process, in the window "Enviar empenhos". No list of the unit.
- [x] A4 - The company's answer enters the process as a PDF of the e-mail, with no fixed name. The extension shows it and the person decides and types the new date.
- [x] A5 - The same company is suggested again 15 days after the last charge.
- [x] A6 - Text: the complete model below, made from the notifications 3326816 and 3345376. It does not mention the next steps (notification, penalty process).

## When an empenho is overdue

- Material empenho, not annulled, already sent: the first SEI e-mail with its PDF attached and a recipient outside ifto.edu.br (the rule of "Already sent"). The **first** date starts the count, also when the same empenho was sent again. `marcarEnviados` gives only the last one: it must give all the dates.
- Last day = date of sending + 30 calendar days, without counting the day of sending. On a Saturday or Sunday, it goes to Monday. Real case: sent on 28/05/2026, 27/06/2026 is a Saturday, last day 29/06/2026. Holidays are not known to the extension: the person corrects the date.
- Overdue from the day after the last day, with no invoice of that empenho in the process.
- **Invoice of the empenho:** a "nota" of the tree added after the sending, of the same company. Which empenho it belongs to, in this order: the SUAP entry report of that invoice, the ateste, the text of the invoice. The extension already reads the three since v0.64.0 (technical file, "Reuse"). The company has one empenho sent and nothing names another: it is of that empenho.
- `tipoNaArvore` also says "nota" for a boleto or fatura. A boleto never counts (name starting with "Boleto", or `modelo` "boleto" in the reading): it has its own number and does not prove a delivery. A fatura that repeats the number and value of an invoice is not added. The value is the one of `lerNotaParaIc` (6.167,00 in 3413157; `valorTotalDoTexto` gives nothing).
- Every folder from the one of the **empenho** (its oldest PDF read) to the last must have been read: the first e-mail comes after the empenho, so a resend is never taken for the first sending. A folder not searched in between: "Pesquise em todo o processo para conferir a entrega." A folder, invoice (also one that is only an image and was not read) or e-mail that could not be read: "Não consegui conferir a entrega". Never "overdue" in these cases.
- **Older folders:** the window starts with the last 2 folders, and an overdue empenho is usually in an older one. With folders not searched, it shows "Há pastas não pesquisadas: pode haver empenho mais antigo em atraso.", next to the button "Pesquisar em todo o processo" that exists. No folder is opened by itself for this.

## What comes unticked, with the reason

| Situation | Text in the line |
| --- | --- |
| Invoices of the empenho add up to less than its value | "Entrega parcial: notas de R$ X de R$ Y. Confira." |
| Company with two or more empenhos and an invoice that names none | "Nota 51 sem o número do empenho. Confira." |
| Answer in the process after the sending | "Há resposta da empresa. Confira." with the link of each document |
| New date typed by the person, not over yet | "Novo prazo: 20/01/2027." |
| Charged less than 15 days ago | "Cobrada em 10/01/2027." |
| Notification in the process that names the empenho | "Já notificada (3326816)." |

- **Answer:** an external document added after the sending (not made in the SEI) whose name in the tree starts with "E-mail" or has "resposta", "prorrogação", "mais prazo" or "justificativa" (seen: "E-mail resposta empresa", "E-mail Resposta Pontual"; the notification 3345376 cites a "Solicitação de prorrogação do prazo de entrega"). It goes to the company when its text has the CNPJ, the name or an address of that company; otherwise it is listed once at the top, "E-mails sem empresa identificada". The extension does not look for the new date in it.
- **New date:** a field in the block. It is kept on this computer by process and empenho (no name or address), and erased when the invoices reach the value of the empenho or after one year; a partial invoice does not erase it. It is kept with the ids of the answers already in the process: when the date is over, the empenho is overdue again, only an answer that came later unticks it, and the e-mail uses that date.
- **Charge:** an SEI e-mail with the PDF of the empenho attached, sent after the **original** last day (30 days, never the typed date) and with the subject starting with "Atraso na entrega" or like the charge model of now, up to its first field (only with 10 letters or more, and different from the start of the empenho model). No accents, no case. Any other e-mail with the PDF is the empenho sent again, for example to a corrected address. A charge without the PDF is not recognised.
- **Notification:** a document made in the SEI, added after the sending, with the name starting with "Notificação" and the number of the empenho in the text.

## Window

- The block of the company shows, for each empenho already sent: "Enviado em 28/05/2026. Prazo até 29/06/2026." and, when it is the case, "Atrasado há 78 dias."
- A company with overdue empenhos comes ticked for the charge. One e-mail for each company, with all its ticked overdue empenhos.
- The same button and the same order, one at a time (D19): "Abrir cobrança: {empresa}". A company with a new empenho to send and another one overdue has two e-mails, first the new empenho. Situation and ticks are kept today by CNPJ only: here the key is the CNPJ and the kind (empenho or charge).
- A charge does not need pregão, dispensa or prazo: `falta()` asks for them only for a new empenho.
- Recipients: the outside addresses of the first e-mail, plus the ones the window already finds. Copies as in D4.
- Attachment: only the PDF of each overdue empenho. It is also what lets the extension recognise the charge later.

## E-mail

The first line is the subject. Editable in the settings, with "Voltar ao modelo original".

> Atraso na entrega - {empenhos} - {empresa}
>
> Prezado fornecedor,
>
> {atraso}
>
> Pedimos que responda em até 5 (cinco) dias úteis{paraResposta}, com:
> - o motivo do atraso
> - a data prevista para a entrega
> - o comprovante de faturamento ou de expedição, se houver
>
> Se a empresa não for fornecer o material, informe por escrito no mesmo prazo.
>
> Se o material já foi entregue, desconsidere a cobrança e envie a nota fiscal com a data da entrega.
>
> Processo SEI nº {processo}.
>
> Atenciosamente,
> {assinatura}

- `{atraso}`, one empenho or several with the same dates: "O prazo de entrega da Nota de Empenho nº 2026NE102, enviada em 28/05/2026, terminou em 29/06/2026 e não localizamos a entrega do material." Several: "das Notas de Empenho nº X e Y, enviadas em …".
- Different dates: "Não localizamos a entrega do material destas Notas de Empenho:" and one line for each, "- nº 2026NE102, enviada em 28/05/2026, com prazo até 29/06/2026".
- New date typed: "terminou em" uses it.
- Partial delivery ticked by the person: "não localizamos a entrega de todo o material".
- `{paraResposta}`: ", para a@… e b@…", with the addresses of `{resposta}` of the model file; empty when there is none. It must not be `{resposta}`: `tirarLinhasVazias` would take out the whole line.
- Fields of this model: `{empenhos}`, `{empresa}`, `{atraso}`, `{paraResposta}`, `{processo}`, `{assinatura}`.

## Technical part

What changes in the code, what to reuse and the tests: `enviar-empenhos-fornecedores-atrasos-tecnico.md`. Read it before any stage.

## Stages

- [x] **Stage 9a - Rules.** `comum/atraso-empenho.js` with its tests first.
- [x] **Stage 9b - Reading:** dates of sending, invoices, answers and notifications.
- [x] **Stage 9c - Window:** lines, reasons, new date, notice of the folders. Browser test first.
- [x] **Stage 9d - E-mail and closing.** Model in the settings, button "Abrir cobrança", rules in `docs/regras/enviar-empenhos.md` (including its line "Never a fixed 30 dias", which stays valid only for the text of the empenho e-mail), manual, history. **Critical** manual test: to the person's own address and in a **test process**, because an address outside ifto.edu.br counts as sent or charged.
