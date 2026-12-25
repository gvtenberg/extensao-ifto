# Consultar habilitação: CNJ

Other rules of the check: D1–D20 in `../specs/consulta-habilitacao-licitacao-regras.md`. Detail of the CNJ: `../specs/consulta-habilitacao-licitacao-cnj.md` (v0.65.1).

- A negative certificate is asked only when the count of records answers exactly empty; a number above zero asks the positive one; anything else is "Não feito", with no certificate.
- The CNJ is asked by the CPF of each legal representative (a line of its own) and by CNPJ only when the TCU could not ask the CNJ (inside the TCU line).
- The CNJ site is often down: 20 s for the count and 30 s for the certificate; once down, nothing else is asked from it in that check; "Tentar de novo" asks only what is missing. Nothing else of the check depends on it.
- A record shows a warning with the link; the person decides.
- The full CPF never goes to the console; neither does the address of the request.
