# Invoice checks (empenho, ateste, SUAP report, official site)

Decided rules D1 to D17: `../specs/dados-da-nota-decisoes.md`. Texts and colours: `../specs/dados-da-nota-conferencias.md`. Cases from real processes: `../specs/dados-da-nota-casos.md`.

- **Which document wins:** empenho PDF for company, CNPJ and maximum value; invoice (or the official site) for number, date, key, value and items; ateste only for "consumo imediato" and the date of receipt.
- **Material or service:** the natureza of the empenho decides.
- **The person decides:** every check only warns; a red one asks for confirmation. Nothing is changed or written without being shown.
- **One warning per problem** (`conferenciaNota.umPorProblema`).
- **Tree names are not trustworthy:** number and CNPJ are compared with what is printed in the invoice or in its access key.
- **Where:** pure rules in `comum/conferencia-nota.js`, `comum/nota-documentos.js`, `comum/comprovante-suap.js`; reading in `sites/sei/conferencias-da-nota.js`. With `conferirNotaAteste` off, the invoice, CNPJ and IC windows do not run them.
