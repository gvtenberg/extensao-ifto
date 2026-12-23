# Oldest empenho with balance: technical part

**Sections**: What changes · Double check · How the site writes the balance · Reuse · Tests that change · Not checked

Goal, decisions, rules and stages: `empenho-mais-antigo-com-saldo.md`.

## What changes

- **Pages:** IC create page of `contratos.sistema.gov.br`; the package made in the SEI; the settings page. No new permission.
- **Writes:** only fields of the open form. Nothing on the server.
- **Files:**
  - `comum/saldo-empenho.js`: pure rule `escolherEmpenhos({ empenhos, valor, citado, excecao })`, which returns the rows and the notices. Its line in `docs/arquitetura/ajudas-telas.md` and its "only here" check in `testes/padroes.test.js` go in the same commit.
    Also `saldoConfirmado(leituras)`: the value when the last two readings are equal, otherwise `null`.
  - `comum/nota-empenho.js`: pure function that says whether the empenho was named, so `npm test` covers it. `empenhoDaNota` (`comum/sicaf-ateste.js`) falls back to the first empenho of the ateste and is used elsewhere: do not change it, tell the two cases apart here.
  - `sites/sei/nota-empenho-arvore.js` (`procurar`, `empenhosEscolhidos`) and `sites/sei/sicaf-notas.js` (`pacoteDoCadastro`): pass on what was named, what the person picked and what came only from the tree. The person's choice must keep its mark when `procurar` returns it from memory.
  - `comum/ic-preencher.js` (`montarPacote`, `planoDoCadastro`): carry the mark, the exception and the type Empenho flag.
  - `sites/contratos/instrumento-cobranca-preencher.js`: finds the exception and the type Empenho by the contract number of the header, for every invoice (today `contratoTipoEmpenho` is only looked at when there are products, and never reaches the choice of the empenho). Moves the `submit` listener to before the filling: today a failed or stopped filling returns before it. `icSubmetido` stays as it is after a complete filling.
  - `sites/contratos/ic-pagina.js`: uses the rule. The row index, today fixed at 0, goes into `garantirLinha`, `escolherSubelemento`, `esperarSaldoDoSite`, `lerSaldoPeloSite`, `saldoDaLinha`, `escolherPorNumero`, `completarLinhaDoEmpenho`, `itensDoEmpenho` and `NOME_VALOR_EMPENHO`. Each row gets its own amount as `valor` and `alvo`.
  - `comum/configuracoes.js`, `configuracoes/index.html`, `configuracoes/index.js`: the list, kept as **text** (like `uasgsContratos`): `itemValido` refuses a list of plain texts when the copy of the settings is loaded. The notice of skipped lines is new on that page.

## Double check

- A balance counts only when **the last two readings are equal**. Every candidate, the named one included, is read twice by the direct query, the second time at least 3 s after the first. Different, or one failed: a third reading. This also covers an old 0,00 and a balance higher than the real one.
- Still different, or fewer than two readings: **not confirmed**, treated as not read.
- After the empenho and its subelemento are chosen, the balance the site writes is one more reading. Different from the confirmed one: one more direct reading. Equal to the site's: that is the balance, and the choice is made again, once. Otherwise yellow "O saldo do 2025NE45 veio diferente (R$ 82,77 e R$ 42.790,67): confira."
- The list of the window reads every balance again after the filling. One that differs from the balance used: yellow "O saldo do 2025NE45 mudou: confira." Nothing is changed by itself.

## How the site writes the balance

Read on 23/12/2026 in the saved script of the site (`consultarSaldoEmpenho`, `instrumento-cobranca_6FLK.js`): when the subelemento changes, it asks `/consultasaldocontabilempenho/<empenho>/<subelemento>` and writes the answer after " - Saldo Empenho a Liquidar: ". Same address as our direct query, so it is a second reading, not a second source. If its request fails, it writes nothing: an old text may stay, so the text counts only after the subelemento was chosen in this filling.

## Reuse

- `ordenarEmpenhos`, `doCampusDosAnos`, `lerSaldo` (`saldo-empenho.js`); `empenhosDoCampus`, `saldoDireto`, `comLimite` (`ic-pagina.js`); `cobreANota`, `centavos`, `normalizarEmpenho`, `anosDoEmpenho`, `contratoTipoEmpenho`, `problemasAoSalvar`, which already adds up several rows; `ajudas.tirarZeros`.
- Reading the list and the balances: take the core out of `listarEmpenhos` into one function used by the window and by the filling. Do not call `listarEmpenhos` inside `preencher`: it sets `parado = false` and would undo the closing of the window.
- Double check: `saldoDireto` already does one reading (null when it fails); call it in two rounds with `comLimite`. `completarLinhaDoEmpenho` already reads again when the balance is below the invoice: the double check replaces that part, keeping its console lines.
- Today's way stays for the list not read and for contracts of type Empenho.

## Tests that change

T371, T614, T634 and T659 (`contratos-ic-e11` to `e13`): read each one before stage 3 and change only what the new rule changes. The warning "menor que o valor da nota" stays with a single row, so the assertions of T371 and T659 about it should still pass. Years computed from today.

## Not checked

- Whether the site accepts two rows as we fill them, and whether the second row shows subelemento and balance the same way. The saved pages have only row 0.
- Whether a saved page adds rows by the button like the real site; if not, the fake site of the tests has to do it.
