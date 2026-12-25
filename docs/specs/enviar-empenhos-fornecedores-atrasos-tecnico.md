# Send material empenhos to the suppliers: overdue deliveries, technical part

**Sections**: What changes · Reuse: what exists and what is new · Reuse · Tests

Continuation of `enviar-empenhos-fornecedores-atrasos.md` (stage 9). Checked against the code of v0.65.1: much was added after stages 1 to 6 (v0.62.0), such as the kept readings, the checks of the invoices and the SUAP report.

## What changes

- **First of all, in 9a:** `lerEmailEnviado` (`comum/sicaf-certidoes.js`) gives an empty subject for the real SEI e-mails, because the page has it in the line after "Assunto :" (checked in 3359596, 3196665 and 3437632). Without it no charge is recognised. Failing test with 3359596 first; the subject in the same line must still work (`testes/folha-fora-e-sicaf-vencido.test.js`).
- New `comum/atraso-empenho.js` (pure): last day, situation of each empenho, invoices of an empenho, `{atraso}`. `comum/envio-empenho.js` has 422 lines and another purpose. It enters `manifest.json` after `comum/conferencia-nota.js` and before the `enviar-empenhos*` files.
- `sites/sei/enviar-empenhos-leitura.js`: reads invoices, answers and notifications after the first sending, only when there is an empenho already sent. `enviar-empenhos.js` and `enviar-empenhos-envio.js`: lines and button. The tick of a charge does not go through `semEnvio` (it unticks a company with everything sent).
- Setting `empenhoAtrasoModelo`: `comum/configuracoes.js`, `configuracoes/index.html` (text box, list of fields, "Voltar ao modelo original") and `configuracoes/index.js`, next to `empenhoEmailModelo`.
- `montarEmailDoEmpenho` does not serve: it only fills the fields of the empenho model. Use `enviarEmail.preencherModelo` and `camposForaDaLista`. `marcarEnviados` is extended with all the dates.
- No new site or permission.

## Reuse: what exists and what is new

Searched on 25/12/2026, by name and by what it does, and checked again after the fixes of the code review (`d50c5da`). Search again before writing: other branches change the code. A function used by two files goes to the shared one, with its line in `docs/arquitetura/ajudas*.md`; never a second version.

| Need | Use | Where |
| --- | --- | --- |
| Open closed folders | `menuDocumento.abrirPasta`, already called by the reading of this window | `sites/sei/menu-documento.js`, `enviar-empenhos-leitura.js` |
| Invoice: value, CNPJ, kept for 7 days | `leituras.nota(doc, ler)`, where `ler` is `seiPedidos.leituraDoDocumento(doc)` | `sites/sei/leituras.js`, `sites/sei/sei-pedidos.js` |
| Invoice that is only an image | `notaImagem.completar`, as in `leituraDaNota` of the Sicaf button (same setting `lerNotaImagem`) | `sites/sei/nota-imagem.js`, `sites/sei/sicaf.js` |
| Company in the tree name of an invoice | `sicaf.empresaNoNome` | `comum/sicaf-arvore.js` |
| Empenho of an invoice: SUAP entry report (invoice, empenho, value in cents) | `relatoriosDoSuap(documentos, notas)`: reads and matches. Private today: export it. `relatoriosDasNotas` alone reads nothing | `sites/sei/conferencias-da-nota.js` |
| Empenho of an invoice: ateste, then text | `notaDocumentos.atestesDoIntervalo` (which to read), `leituras.ateste`, `notaDocumentos.atesteDaNota`, `notaEmpenho.empenhoCitado`; same path in `folha-pendencias.js`. Checked: 3413157 gives 2026NE181 through the ateste 3423723 | `comum/nota-documentos.js`, `sites/sei/leituras.js`, `comum/nota-empenho.js` |
| "Nota de Empenho nº 181" in the text (invoice 3413157; `empenhosDoTexto` and `numerosParaProcurar` find nothing) | extend `empenhosDoTexto` only if the two lines above do not solve it: many screens use it | `comum/sicaf-ateste.js` |
| Sum of the invoices of an empenho | what `conferenciaNota.conferirLote` does; take the sum out of it if it does not serve as it is | `comum/conferencia-nota.js` |
| Dates "dd/mm/aaaa" as days, last date | `ajudas.partesDaData`. Three functions turn a date into a number: `emDias` (`envio-empenho.js`), `dia` (`conferencia-nota.js`) and `dataEmNumero` (`ordens-pendentes.js`). Join them in one of `ajudas.js`, on top of `partesDaData`, with `ultimaData` | `comum/ajudas.js` |
| Values in cents and back | `ajudas.centavos`, `ajudas.valorDeCentavos` | `comum/ajudas.js` |
| Company in the text of an answer | `cnpjsDaNota`, `nomeCitado`, `ajudas.extrairEmails` | `comum/sicaf*.js`, `comum/ajudas.js` |
| Sent e-mail: date, recipients, subject, attachments | `lerEmailEnviado`, `anexosDoHtml`, `emailEmpresa.empenhosDosAnexos` | `comum/sicaf-certidoes.js`, `sites/sei/email-empresa.js` |
| SEI e-mail window, one at a time | the path of "Enviar empenhos" | `sites/sei/enviar-empenhos-envio.js` |

New, nothing found: last day moved from the weekend, situation of an empenho, sentence `{atraso}`, new date typed by the person.

## Tests

- `npm test`: 28/05/2026 gives 29/06/2026; last day on a Saturday, on a Sunday and on a weekday; the last day itself is not overdue, the next one is; turn of the year; two empenhos and the invoice of one; invoice without the number, with one and with two empenhos; partial value; annulled; sent twice before the deadline (first date counts, no charge); charge 14 and 15 days ago; new date before and after today; notification of another empenho; folder not read; text with one, several and different dates.
- Also: subject of a real e-mail; charge after the model was changed, and with a model that starts with a field; folder not searched between the empenho and the end; boleto with its own number; invoice only as an image; sent again after the last day to another address (not a charge); first and last sending; "Nota de Empenho nº 181"; invoice and boleto of the same value; answer before and after the typed date.
- "Today" is always a parameter of the rules, and fixed in the browser tests.
- Browser (9b and 9c), on the process 23236.025670 mounted as in stage 10, with the invoice, ateste and payment documents taken out of the tree (no saved process has an overdue empenho): overdue company, company with an answer, company charged, invoice put back (not overdue), folder that does not open. The answers and charges are made up: the process has none.
- Browser (9d): subject, text, recipients and attachments of the SEI window of the charge; new empenho first, then the charge of the same company; situation after the window closes; changed model in the settings. "Enviar" is never clicked.
