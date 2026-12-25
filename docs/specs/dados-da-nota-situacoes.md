# Less common situations of the invoices

**Sections**: Rules · Texts · Tests

Rules S1 to S13, decided by the user on 24/12/2026. They complete `dados-da-nota.md` (D) and `folha-encaminhamento-material.md` (F). Where they differ, this file wins. "Unticked" = the invoice starts unticked in the Folha window, with the reason; the person can always tick it.

## Rules

- **S1 Invoice left out of a Folha:** today the Folha window only looks after the last Folha, and other windows call "já enviada" any invoice placed before a Folha (`folhaQueLevouANota`).
  - An invoice was sent only when a Folha has its link (`idNota` of `lerFolha`) or, without link, the same number and company. Each signed Folha is read once and the result kept; one without signature is read every time, because it can still change.
  - Not in any Folha and without Ordem Bancária (`comOrdemNaArvore`): it appears in the next Folha window, **unticked**, yellow, with the Folha it missed (its name in the tree, else its SEI number).
  - **How far:** by itself, the extension only uses what is already open in the tree and opens no folder for this. An invoice counts as left out only when every folder from its own to the end is open; otherwise, today's rule by position. The button "Procurar notas mais antigas" searches the whole process, only when the person clicks, with progress and a way to stop. It must work also when there is no new invoice after the last Folha.
  - **Competência** of a service invoice left out: the month before its issue, never the month after the last Folha. The dates of F11 still apply: red after day 25 of the month of issue, because of the taxes. Material: F10.
  - Official site (F13): consulted only when the person ticks the invoice.
  - Its Sicaf and Consulta are looked for after the last Folha, like those of the other invoices.
  - Without link and with another invoice of the same number and company but another type (S3): today's rule by position.
  - A Folha that could not be read: today's rule by position stays for it.
- **S2 Documents out of the usual order:** the usual order is invoice, ateste, report, but corrected documents end up elsewhere. The ateste and the report are looked for **near the invoice, before and after it**, the closest first, then up to the end of the process, even after another Folha. What is written in the document (number and CNPJ) decides, never the position. Two atestes for the invoice: the newest signed one. A report whose number and CNPJ are of another invoice of the process goes to that invoice, whatever its name.
- **S3 Same number, same company, different type** (NF-e 51 and NFS-e 51): the type and the access key are compared too. They are not a repeated invoice, and a SUAP report never goes to a service invoice.
- **S4 Total of the invoice:** the total value of the invoice is what counts. It must be equal to the total entered in SUAP and to the value paid in SIAFI. The sum of the items (quantity × unit value) is compared with it. A discount already taken from the item is not counted again in the general one.
  - Equal: no warning.
  - Different, and freight, insurance, "outras despesas", taxes added to the price (IPI, ICMS-ST) or discount **printed on the invoice** explain the exact difference: yellow, showing the sum.
  - Different and not explained, more or less: red, not unticked, with today's text.
  - SUAP total different from the invoice total: always red and unticked (D9), explained or not. When the totals are equal and the difference is explained, a different unit value in SUAP gives no warning, because SUAP is filled item by item.
- **S5 One invoice, one SUAP entry:** each delivery has its own invoice, and SUAP does not accept two entries for one invoice. Values of two reports are **never added**. Two reports of the same kind (one was corrected): yellow, not unticked, the newest one already chosen and used in the checks and in the column; the person can change it (F15).
- **S6 Mixed invoice:** consumption and permanent, or material and service, in the same invoice is not allowed. Found by the natureza of its empenhos: red and unticked.
- **S7 One ateste, several invoices, only some "consumo imediato":** not allowed. Red, and **all** the invoices of that ateste unticked. Found when the text ties "consumo imediato" to only some of the invoices, or when the ateste says "consumo imediato" and some of them, but not all, have a SUAP report (all of them: S8 on each). "Consumo imediato" said for all of them and no report: allowed, no warning. The usual sentence ("das referidas notas fiscais") means all of them; it means only some when it names their numbers.
- **S8 "Consumo imediato" with a SUAP report:** the ateste or the SUAP entry is wrong. Red and unticked, asking to correct one of them. If the person ticks it, the column gets the report and the competência follows it. The dates of F11 and S10 apply then. Permanent items too, but only with the text of F4 (D12). With S7 on the same ateste, only the S7 warning appears (D12).
- **S9 Value in the ateste:** the ateste must have the gross value, which is what IFTO spends. The net value goes to the company and the rest is tax.
  - Equal to the net value (`valoresLiquidos`): yellow, **not** unticked: tell the sector to use the gross value. Today it gives no warning on purpose (v0.47.0, `ic-nota.js`): this rule changes that.
  - Any other different value: red and unticked: check with who signed the ateste. Image-only invoice: the net value is unknown, so it falls here.
  - Several invoices and one value only: red and unticked, with today's text.
  - Values swapped between two invoices keep their own warning, only that one.
- **S10 Turn of the year:** consumption that goes to stock, entered in SUAP in one year and sent in the next: red and unticked as in F11, with its own text. Permanent items: no warning, because SUAP and SIAFI are not compared for them yet (setting off, F12). It follows the settings of F12: turned on for permanent, it applies to them too.
- **S11 Expired SICAF:** already expired on the date of the Sicaf, without an e-mail to the company about it since then: red and unticked. Everything about it: `dados-da-nota-sicaf.md`.
- **S12 Balance of the empenho:** the balance shown by Contratos.gov.br is right (compared with SIAFI by the user on 23/12/2026). It is shown with the date and time of the reading. An empenho used in another process is rare: no extra check. The query only works while SIAFI is open, usually Monday to Friday, 7h to 20h; at the end of the year, usually Monday to Saturday, 6h to 23h. The hours change, so the extension never blocks by the clock: without an answer, it says so and goes on (D16).
- **S13 Two empenhos in one invoice:** only an invoice of a contract can have them, because the Instrumento de Cobrança does not link two "substitutivo de contrato" empenhos to one invoice (user). Material invoice outside a contract with two empenhos: red and unticked. If they are of different natureza, only the S6 warning.
  - What counts (S6 too): the empenhos cited **for that invoice**, or the ones the person ticked for it. An ateste with several invoices links each one to its empenho (`empenhoDasNotas`); a doubtful link (`empenhoDuvidoso`) does not count there. An ateste with **one** invoice: all its empenhos are of that invoice, although `lerAteste` marks them as doubtful when they are on the same line and keeps only the first in `empenhoDasNotas`. Ateste 3388446 has two invoices and two empenhos: no S6 or S13 warning.
  - Type of the process: `tipoProcesso` of `seiPedidos.arvoreAberta()` (invoice, CNPJ and IC windows) or of `lida` (Folha window), passed to the pure check. **Every type that starts with "Gestão de Contrato" is a contract** (user). `processoDeContrato` accepts only "Gestão de Contrato: Processo de Pagamento" and the IC search uses it: do not change it, make another function. Type not read: yellow, not unticked, with the text of S13.

## Texts

| Rule | Text |
| --- | --- |
| S1 | Nota 51: ficou fora da Folha 41. / Already sent or paid: Nota 51: já enviada na Folha 41. / Nota 51: já tem Ordem Bancária. |
| S2 | Nota 51: há dois atestes. Usei o mais novo. |
| S4 explained | Nota 51: itens R$ 950,00 + frete R$ 50,00 = R$ 1.000,00. |
| S5 | Nota 51: há dois comprovantes do SUAP. Usei o mais novo. |
| S6 | Nota 51: consumo e permanente na mesma nota não é permitido. / Nota 51: material e serviço na mesma nota não é permitido. |
| S7 | Ateste 3073486: só parte das notas é de consumo imediato. Peça um ateste para cada caso. |
| S8 | Nota 51: o ateste diz "consumo imediato", mas há comprovante do SUAP. Corrija o ateste ou a entrada no SUAP. |
| S13 | Nota 51: dois empenhos na mesma nota só é permitido em contrato. |
| S9 net | Nota 51: atestada pelo valor líquido (R$ 900,00). Avise o setor: o ateste deve ter o valor bruto (R$ 1.000,00). |
| S9 other | Nota 51: ateste R$ 800,00, nota R$ 1.000,00. Confira com quem atestou. |
| S10 | Nota 51: entrou no SUAP em 12/2026, e o ano já virou. |
| S11 | SICAF de 10/12/2026 com certidão vencida, sem e-mail à empresa no processo. |
| S12 | Não consegui ler o saldo: o SIAFI pode estar fechado. |

## Tests

- S9 and S11, real files: `dados-da-nota-casos.md`.
- S7, real files where "consumo imediato" is for all: atestes of 9750/9751 and 2195/2190.
- S4, S7 (only some), S8 and S9 (net value): searched on 24/12/2026, no real example; use synthetic data. S1 and S3: not searched.
- S4: freight, IPI and discount, alone and together. Today's tolerance (1 cent per item) stays: inside it from the explained value, yellow; beyond it, red.
- S13: ateste 3388446; one invoice with two empenhos on the same line and on two lines, in the two types of contract, outside a contract and with the type not read.
- S1: Folha without signature; folders closed between the invoice and the end; the button stopped in the middle.
- The net value (S9) changes a behaviour of v0.47.0: update its tests and tell the user.
