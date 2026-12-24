# Menu "Consultar Saldo Empenho" (Contratos.gov.br)

Spec: `specs/feitas/consulta-direta-saldo-empenho-menu.md`. Routes, ids and UG: `referencias/contratos-gov-br.md`. Code: `sites/contratos/saldo-empenho-menu.js`, `fundo/saldo-empenho.js`, rules in `comum/saldo-empenho.js`.

- Only with the setting "Consultar Saldo Empenho" (Execução Financeira, on at first since v0.60.6; nothing appears until the person allows Contratos.gov.br, with "Permitir no Contratos.gov.br" in the card below or by turning the setting on). Read-only.
- **Extension bar** on every page of `contratos.comprasnet.gov.br`, at the top right, at the height of the line of the title (`section.content-header`, the one with the breadcrumb), always in the same place, because each sector sees only its own menus. Never together with the window: it hides when the window opens and comes back when it closes. It remembers its place and if it was collapsed.
- Also in the side menu, below "Empenho", for who has that menu.
- Accepts "2026NE123" and "2026NE000123"; searches the long number in the minutas of that year. The field starts with the current year ("2026NE", `saldoEmpenho.comecoDoEmpenho`); the year can be changed.
- All issuing UGs, **158336 first** (the only one the extension is tested with). One result: balance at once. The UG and the supplier are always on the screen.
- The id comes from credor, issuing UG and number of the chosen row; none or more than one: no balance.
- Total = sum of the subelementos, never `/0`. Not read is never 0,00. SIAFI down (a subelemento repeats the saved total): nothing is shown as balance.
- The list hides after the choice; "▼ Mostrar a lista completa (N)", right above it, shows it again (only with two or more).
- After a search: "Trocar UG/UASG" and "Limpar" (stops the reading, empties the window). The side menu with the window open also starts clean. Closing the window stops the reading and erases the number saved for the UG switch.
- Console: counts, UG, number and id; never the supplier.
