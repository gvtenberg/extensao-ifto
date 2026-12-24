# Menu "Consultar Saldo Empenho" (stage 4)

**Sections**: Rules · Before coding

Decisions D10 to D12: `consulta-direta-saldo-empenho.md`. Routes and what was checked on the site: `../../referencias/contratos-gov-br.md` (**read it first**).

## Rules

- The total is the **sum of the subelementos**, never `/0`, which can be old or wrong (measured on 23/12/2026: `../../referencias/contratos-gov-br.md`).
- Item in the side menu of `contratos.comprasnet.gov.br`, Gestão orçamentária, below "Empenho"; opens an extension window with one field.
- Accepts "2026NE123" and "2026NE000123"; always searches the long number, in the year of the number.
- Each row of the list: number, issuing UG, supplier. The same number exists in several UGs with different ids: the UG is always on the screen, also next to the balance.
- The id comes from the CNPJ, UG and number of the chosen row, exact number only. No id, or more than one: say so, never show a balance.
- Balance not read = "saldo não lido", never 0,00. Never show the values saved on the site as the balance. One subelemento not read: the others are shown and the total is "não lido".
- Not found: "Não encontrei o 2026NE123 na UG <header UG>." with "Trocar UG/UASG" and "Procurar novamente".

## Before coding (kept for the record)

- Reuse: `somaDosSubelementos` and the reading order of `lerSaldos` (`ic-empenho-pagina.js`), `empenhoLongo`, `lerSaldo`, `enderecoDoSaldo`, `quadroContratos`, `trocarUasgJanela`.
- Checked on the site (23/12/2026): balance and subelemento list outside the IC page. The subelementos were equal to the SIAFI (two empenhos), and reading the first one last leaves the saved total right. Still to test: login only on `comprasnet`.
- Browser tests: short and long number, 158336 first, one result, not found, balance and subelementos not read, two UGs with the same number.
