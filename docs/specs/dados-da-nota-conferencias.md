# Invoice checks: sources, colours and what unticks

**Sections**: Which document wins · Problems already seen · Problems not seen yet · Texts

Detail of `dados-da-nota.md` (rules D1 to D17) and `folha-encaminhamento-material.md` (F1 to F15). S1 to S13: `dados-da-nota-situacoes.md`. "Unticks" = starts unticked in the Folha window, with the reason; the person can tick it. "Today" = a check already exists in the windows before the Folha; the Folha window itself only compares company and empenho number.

## Which document wins

| Data | Wins | Compared with | When missing |
| --- | --- | --- | --- |
| Company CNPJ | Empenho PDF | Invoice, ateste, SUAP, key | Invoice, then ateste (red) |
| Company name | Empenho PDF | Invoice, ateste, SUAP (similar names accepted) | Invoice, then ateste, then tree name |
| Recipient CNPJ | Fixed: 10.742.006/0003-50 | Invoice, official site | Red |
| Invoice number | Official site, then invoice | Ateste, SUAP, IC, key, tree name | IC, then ateste, then tree name |
| Issue date | Official site, then invoice | SUAP, IC, month and year of the key | IC PDF, then official site, then OCR |
| Total value | Official site, then invoice | Ateste, SUAP, IC, sum of the items | IC, then ateste |
| Items | Invoice | SUAP (quantity and unit value) | Not checked |
| Empenho number | Empenho PDF | Ateste, invoice, SUAP, IC | Ateste, then invoice |
| Access key | Official site, then invoice (check digit) | Barcode or QR (image-only invoices) | Not checked |
| Consumo imediato | Ateste | Natureza of the empenho | SUAP report required |

A company may change its name: same CNPJ and different name is only yellow. Different CNPJ with the same first 8 digits (head office and branch) is still red, and the text says it is a branch.

## Problems already seen

| Problem | Colour | Unticks | Today |
| --- | --- | --- | --- |
| Invoice cancelled | Red | Yes | Yes, when the site was consulted; a "Cancelamento" document in the tree already unticks in the Folha |
| Official site did not answer, or only meudanfe did (the person can go on, D16) | Red | Yes | Yes, does not untick |
| Recipient is not the campus | Red | Yes | Yes |
| Company CNPJ differs between invoice, ateste and empenho | Red | Yes | Yes |
| Invoice differs from the official site: value or CNPJ | Red | Yes | Yes |
| Invoice differs from the official site: number, series, date | Red | No | Yes |
| Quantity × unit value differs from the item total | Red | No | Yes |
| Items do not add up to the total, not explained by freight, taxes or discount (S4) | Red | No | Yes, but freight and taxes also give it |
| Items do not add up, explained by freight, taxes or discount (S4) | Yellow | No | No |
| Ateste with several invoices and one value only | Red | Yes, all of that ateste | Yes, does not untick |
| Ateste with the net value (S9) | Yellow | No | No, accepted on purpose |
| Any other value different from the ateste (S9); an ateste without any value: no warning, as today | Red | Yes | Partly: accepts the value of any invoice of the same ateste |
| Material invoice above an empenho Ordinário or Global, or its balance | Red | Yes | Value yes (red for any material empenho), balance only in the IC |
| Service invoice, or material with an empenho Estimativo, above it or its balance | Yellow, "precisa de reforço" | No | Value yes |
| Material invoice whose empenho PDF is not in the process (D17) | Red, with a field for the SEI process number | Yes, until the empenho is read | Yellow, with a field for the document number |
| Material without "consumo imediato" and without SUAP report | Red | Yes | No |

## Problems not seen yet

| Problem | How it is detected | Colour | Unticks |
| --- | --- | --- | --- |
| SUAP number of the invoice is different (D10) | Report × invoice | Red | Yes |
| SUAP CNPJ or total is different | Report × invoice | Red | Yes |
| SUAP empenho, date or campus is different | Report × empenho and invoice | Red | No |
| SUAP item with another quantity or unit value | Report × invoice items, same number of rows (unit value: not when S4 explains it) | Yellow | No |
| Same SUAP report used for two invoices | Two rows with the same document | Red | Yes |
| Permanent item with "consumo imediato" (not allowed) | Natureza 449052 + ateste | Red | Yes |
| "Consumo imediato" with a SUAP report (S8); permanent: only the row above | Ateste × report | Red | Yes |
| One ateste, only some invoices "consumo imediato" (S7) | Text of the ateste, reports | Red | Yes, all of that ateste |
| Consumption and permanent, or material and service, in one invoice (S6) | Natureza of its empenhos | Red | Yes |
| Two SUAP reports of the same kind (S5) | Same invoice number and CNPJ in both | Yellow, newest used | No |
| Two empenhos in a material invoice outside a contract (S13) | Empenhos cited for that invoice, type of the process | Red | Yes |
| Invoice left out of a previous Folha (S1) | Links of the Folhas | Yellow | Yes |
| Sicaf already expired on its own date, no e-mail to the company since then (S11) | "(*)" in the Sicaf, "Emitido em", e-mails | Red | Yes |
| Consumption for stock sent in the year after the entry in SUAP (S10) | Dates | Red | Yes |
| Invoice already in a previous Folha or with Ordem Bancária | `folhaQueLevouANota` (today only as `enviadaNaFolha` of `notasDaSelecao`, by position; S1: by the links of the Folha), `comOrdemNaArvore` | Red | Yes |
| Same invoice twice in the process | Same key, or same number, CNPJ and type (S3) | Red | Yes, the second one |
| Two invoices swapped in the ateste | Each value matches the other invoice | Red, one warning for both | Yes |
| Two atestes for one invoice (S2) | Both cite the invoice | Yellow, newest signed used | No |
| No ateste, or ateste without signature | Tree and text of the ateste | Red | Yes |
| Date written in the ateste differs from the signature by more than a month | Text × signature | Yellow | No |
| Ateste signed before the invoice was issued | Dates | Red | No |
| Invoice issued before the empenho | Dates | Red | No |
| Empenho annulled whole | Value 0,00 in the newest PDF (E2) | Red | Yes |
| Empenho annulled in part, PDF not read | "Empenho (-)" with the same number in the tree | Yellow | No |
| Key does not match the printed number, CNPJ or month | `camposDaChave` | Red | No |
| Return or shipment invoice, or DANFE of type 0 (entrada) | "Natureza da operação" in words, type | Yellow | No |
| Correction letter | Official site | Yellow (today) | No |
| Unit value above the empenho's | Only when quantity and total find one single item | Yellow | No |
| IC differs from the invoice: number, date, value or empenho | IC PDF in the process | Red | No |
| Ateste type does not match the empenho (material × service) | Name of the ateste × natureza | Yellow | No |

## Texts

New ones only. Others: today's text, `dados-da-nota-situacoes.md` (S) or `folha-encaminhamento-material-casos.md` (Folha window).

| Problem | Text |
| --- | --- |
| Number in SUAP (D10) | Nota 51: o comprovante do SUAP é da nota 52. Peça a correção ao almoxarifado. |
| CNPJ, total, empenho, date or campus in SUAP | Nota 51: total no SUAP R$ 900,00, na nota R$ 1.000,00. |
| Item in SUAP | Nota 51: item de R$ 160,00 na nota, R$ 150,00 no SUAP. |
| Same report twice | Notas 51 e 52: usam o mesmo comprovante do SUAP. |
| Permanent with "consumo imediato" | Nota 397: material permanente não pode ser de consumo imediato. |
| Empenho annulled whole | Empenho 2026NE85 anulado. |
| Empenho not in the process (D17) | Nota 51: não encontrei o PDF do empenho. Informe o processo do SEI onde ele está. |
| Material × service (D4) | Nota 51: o ateste é de serviço, mas o empenho é de material. |
| Repeated invoice | Nota 51: repetida no processo. |
| Swapped invoices | Notas 2195 e 2190: valores trocados no ateste. |
| Official site (D13); NFS-e: "site da NFS-e" | Title: Consulta da nota na Receita Federal. / Nota 51: a Receita pede este desafio para mostrar se a nota foi cancelada. Resolva e clique em Continuar. |
| Site down, or only meudanfe (D16), in place of today's text | Não consegui consultar a Receita Federal. |
| Above the balance (D11, D14) | Nota 51 (R$ 1.000,00) acima do saldo do empenho 2026NE32 (R$ 900,00 em 23/12/2026 10:15). Yellow: ends with "precisa de reforço." |
| No ateste / without signature | Nota 51: não encontrei o ateste. / Nota 51: o ateste não está assinado. |
| Dates | Ateste 3073486: data 19/02/2025 no texto, assinado em 19/02/2026. / Nota 51: atestada antes da emissão. / Nota 51: emitida antes do empenho. |
| Annulled in part | Empenho 2026NE85: não consegui ler a anulação. Confira o valor. |
| Key | Nota 51: a chave de acesso é da nota 52. (or CNPJ, month) |
| Return, shipment or entrada | Nota 51: confira a natureza da operação (devolução). |
| Unit value above the empenho's | Nota 51: item de R$ 160,00 na nota, R$ 150,00 no empenho. |
| IC | Nota 51: valor no Instrumento de Cobrança R$ 900,00, na nota R$ 1.000,00. |
