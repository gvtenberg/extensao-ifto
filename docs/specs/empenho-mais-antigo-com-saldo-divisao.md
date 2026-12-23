# Oldest empenho with balance: split between empenhos

Decisions D2, D7 and D11, and stages: `empenho-mais-antigo-com-saldo.md`.

## Rules

- Each row takes the whole balance of its empenho, oldest first; the last takes what is missing. Sum in cents, exactly the invoice value.
- Each row is checked with the balance of the site before the next one is added. Different balance in the first row: filled again with the new choice; in a later one, only the value of that row changes. A value the person typed is never changed. Still not confirmed: that row is the last one and takes what is missing, with the yellow notice.
- No answer from the site: the confirmed balance is enough.
- Rows already there when the filling starts: no split, nothing overwritten.
- Lines of rows that the person removed leave the window.
- Notice, yellow: "Nota dividida: 2025NE45 R$ 500,00 e 2026NE12 R$ 1.500,00. Confira."
- Two or more rows and still not enough: red "Faltam R$ 300,00 de saldo: deixei no 2026NE12.", naming any candidate not read. With a single row, today's yellow "menor que o valor da nota" stays.
- A row the site does not create: stop, red notice with the value still missing.
- Closing the window stops between rows. What was filled stays on the page; nothing is saved.
- **The check on save (`problemasAoSalvar`) is turned on before the filling starts**, so rows that do not add up to the invoice ask for confirmation even when the filling stopped or failed.
- With two or more rows the list of balances only shows (rule of v0.57.0).
