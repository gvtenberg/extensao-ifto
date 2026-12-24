# Expired SICAF certificates: decisions

**Sections**: Decisions · E-mail model

Continuation of `certidoes-sicaf.md`. The rules that came from them are in its section 4.

## Decisions

All answered on 23/12/2026.

- [x] D1 - What counts as pending? Only an expired certificate.
- [x] D2 - How is it sent? The SEI e-mail window opens filled in; the person clicks "Enviar". It stays recorded in the process.
- [x] D3 - Where do the addresses come from? SICAF Nível I, plus the ones found in documents of the open process, plus a field to type others.
- [x] D4 - When is it checked? Only in the search, on the PDF just downloaded.
- [x] D5 - Which documents are searched for e-mails? Chosen in the settings. On by default: Solicitação de Nota de Empenho and e-mails sent before by the SEI. Off by default: Pedido de Aquisição and Ata de Registro de Preços. The addresses found come already checked.
- [x] D6 - Text? The extension's own model, with the deadline and the articles, editable in the settings. The SEI has a unit model "SICAF com CNDs vencidas": not used.
- [x] D7 - Where is the button? In the window after the inclusion.
- [x] D8 - Does an expired certificate stop the inclusion? No, and no second click: only the warning.
- [x] D9 - Attachment? The e-mail always carries the Sicaf.
- [x] D10 - Detail? The text lists each expired certificate with its date, in place of today's general "uma ou mais certidões".
- [x] D11 - Old sent e-mail that names neither the CNPJ nor the company? Its addresses are shown unchecked, "o e-mail não cita esta empresa". The others stay checked (D5).
- [x] D12 - "Folha de Encaminhamento" ticked and an expired certificate? The final window stays open with both buttons. Without an expired one, straight to the Folha, as today.
- [x] D13 - Sent e-mail that does not name the company, but carries its empenho? Counts as this company's: the empenho is searched in the text and in the attachments (material empenhos always go to the company attached to an SEI e-mail). D11 is for what is left after this search.

## E-mail model

Subject (first line) and text, editable in the settings.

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
