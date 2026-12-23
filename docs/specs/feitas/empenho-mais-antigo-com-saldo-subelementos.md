# Oldest empenho with balance: subelementos

**Sections**: Rules · Balance by subelemento · Saved page

Decisions D10 to D13 and stages: `empenho-mais-antigo-com-saldo.md`.

## Rules

- The balance belongs to the subelemento; the direct query with `0` gives the sum of the empenho, used only to choose the empenho.
- **One row per subelemento** when the amount of that empenho (the whole invoice, or its part in a split) is equal, to the cent, to the sum of the subelemento balances and two or more have balance. Value = its balance; the ones with 0,00 get no row. Yellow "2026NE166 dividido em 3 subelementos: confira."
- So, in a split, an empenho used whole gets one row per subelemento, and the last one, used in part, gets one row.
- Any other case, only one subelemento with balance included (D12): one row and the person picks, with "Escolha o subelemento.".
- When the person picks, in any row: balance lower than the value of the row shows yellow "Saldo do subelemento (R$ 50,95) menor que o valor (R$ 514,00): confira."; it goes away when the choice or the value is corrected.
- All the subelementos are confirmed before any row is created. If the site then writes a different balance in one of them: stop, keep the rows as they are, red "O saldo do subelemento 26 mudou: confira os valores." The rest is never put in another subelemento.
- List or any balance not read, or a sum different from the confirmed balance of the empenho: one row, the person picks.
- Also in contracts of type Empenho and of the exception list, once their empenho is filled, and in the change by click (D13). A second row already there, or a value the person typed, is never overwritten: with any of them, no row is created. A value equal to the one the extension wrote in that row does not count as typed: the extension remembers what it wrote. In the change by click it becomes the whole invoice value again, also when the person removed the other rows of a split; a typed value stays.

## Balance by subelemento

Checked on the real site on 23/12/2026, empenho 2026NE166 (id 15464979):

| Address ending | Answer |
|---|---|
| `/0` | 4.907,08 (the sum) |
| `/3007` (17 - TIC) | 50,95 |
| `/3016` (26 - electric) | 4.413,00 |
| `/3014` (24 - building upkeep) | 443,13 |

- `enderecoDoSaldo(id)` always ends in `/0`: give it an optional subelemento, `0` by default, digits only, taken from the site's list of subelementos (below). `saldoDireto` passes it on.
- **With several subelementos the site leaves the field empty**: its `selecionarSubelementoUnico` only adds the option when there is exactly one, and `escolherSubelemento` only reads options already in the field, so it waits (up to 60 s) and returns nothing. Read the list like the site does: POST through its jQuery to the field's `data-data-source` with `empenho_id` and `page`, all pages, as `empenhosDoCampus` does with the empenhos. This also ends the long wait.
- To choose one in a row: `escolherNaBusca` with the field of that row. Then compare the text of the site with the direct reading of the same subelemento.
- Pure function `linhasPorSubelemento(saldos, valor)` in `comum/saldo-empenho.js`: the rows, or `null` when the person picks. `valor` is the gross value of the invoice (the one the IC uses), or the part of that empenho.
- Warning when the person picks: the select2 of the site only warns through its jQuery, so the one-second clock of `ic-empenhos-janela.js`, which already watches the rows, also looks at the subelemento and value of each one. When the choice changes, it asks for the balance by message, on the same path as `icTrocarEmpenho` (`empenhosNaPagina`), because `saldoDireto` only exists in the page script. An answer that arrives after another choice is ignored.
- The item rows of the form (16 in the saved page) do not depend on the empenho rows.

## Saved page

`ferramentas-de-teste/paginas-contratos-ic-2026-12/Adicionar Instrumentos de cobrança - mesmo empenho varios subelementos com saldo.html` (not in git): three rows (`contratofaturasempenhos[0]` to `[2]`) of the same empenho, each with subelemento, balance and value; they add up to the `valorliquido`, 4.907,08. It shows how the filled rows look; it is **not** the page of the browser tests, because it is already filled.

The tests use the empty `CADASTRO` page of `testes/navegador/ic-e4-comum.js`, where T636 already adds a row by the button. Its fake site must change: list of subelementos by `empenho_id`, balance by empenho and subelemento, and the readings of the extension told apart from the ones of the site (today everything not ending in `/0` counts as the site).
