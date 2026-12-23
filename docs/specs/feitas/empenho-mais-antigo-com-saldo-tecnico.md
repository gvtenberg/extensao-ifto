# Oldest empenho with balance: technical part

**Sections**: What changes · Double check · How the site writes the balance · Reuse · Tests that change · Not checked

Goal, decisions, rules and stages: `empenho-mais-antigo-com-saldo.md`.

## What changes

- **Pages:** IC create page of `contratos.sistema.gov.br`; the package made in the SEI; the settings page. No new permission.
- **Writes:** only fields of the open form. Nothing on the server.
- **Files:**
  - `comum/saldo-empenho.js`: pure rule `escolherEmpenhos({ empenhos, valor, citado, excecao })`, which returns the rows and the notices. Its line in `docs/arquitetura/ajudas-telas.md` and its "only here" check in `testes/padroes.test.js` go in the same commit.
    Also `saldoConfirmado(total, saldosDosSubelementos)`: the value when the sum is equal to the total, otherwise `null`.
  - `comum/nota-empenho.js`: pure function that says whether the empenho was named, so `npm test` covers it. `empenhoDaNota` (`comum/sicaf-ateste.js`) falls back to the first empenho of the ateste and is used elsewhere: do not change it, tell the two cases apart here.
  - `comum/sicaf-ateste.js` (`lerAteste`): a line with two or more empenhos gives the first one to every invoice still without empenho. Mark those links as doubtful, in a new field; `empenhoDasNotas` and `empenhoDaNota` stay the same (type Empenho uses them). Doubtful = not named.
  - `sites/sei/nota-empenho-arvore.js` (`procurar`, `empenhosEscolhidos`) and `sites/sei/sicaf-notas.js` (`pacoteDoCadastro`): pass on what was named, what the person picked and what came only from the tree. The person's choice must keep its mark when `procurar` returns it from memory.
  - `comum/ic-preencher.js` (`montarPacote`, `planoDoCadastro`): carry the mark, the exception and the type Empenho flag.
  - `sites/contratos/instrumento-cobranca-preencher.js`: finds the exception and the type Empenho by the contract number of the header, for every invoice (today `contratoTipoEmpenho` is only looked at when there are products, and never reaches the choice of the empenho). Moves the `submit` listener to before the filling: today a failed or stopped filling returns before it. `icSubmetido` stays as it is after a complete filling and also keeps the invoice value: when the site refuses the save, the page that comes back returns before the listener, so the check on save must be turned on there too, with that value.
  - `sites/contratos/ic-empenhos-janela.js`: receives the balances used ("mudou: confira"), marks as "em uso" the empenho of every row, and watches the subelementos (subelementos file). `fundo/preencher-ic.js` and `fundo/fundo.js`: the new message for it.
  - `sites/contratos/ic-pagina.js`: uses the rule. The row index, today fixed at 0, goes into `garantirLinha`, `escolherSubelemento`, `esperarSaldoDoSite`, `lerSaldoPeloSite`, `saldoDaLinha`, `escolherPorNumero`, `completarLinhaDoEmpenho`, `itensDoEmpenho` and `NOME_VALOR_EMPENHO`. Each row gets its own amount as `valor` and `alvo`.
  - `comum/configuracoes.js`, `configuracoes/index.html`, `configuracoes/index.js`: the list, kept as **text** (like `uasgsContratos`): `itemValido` refuses a list of plain texts when the copy of the settings is loaded. The notice of skipped lines is new on that page.

## Double check

- **Two different questions, not the same one twice.** Reading 1: `/<id>/0` (the sum). Reading 2: the sum of `/<id>/<subelemento>` for every subelemento of the site's list. Equal: confirmed, 0,00 included. The same address repeated proves nothing: `/14237423/0` answered 82,77 every time (`consulta-direta-saldo-empenho-tecnico.md`), and 82,77 was seen for an empenho whose balance was 42.790,67.
- Different, or one failed: both again after 3 s. Still not equal, or no subelemento list: **not confirmed**, treated as not read.
- **Fewer requests:** reading 1 for every candidate; reading 2 from the oldest on, 0,00 included, only until the confirmed ones cover the invoice. The named one is always confirmed.
- **The balance the site writes** is compared with the reading of the same subelemento, never with the sum. Only the site's own answer to the exact `/<id>/<subelemento>` counts, heard by `ajaxSuccess` of its jQuery (our requests use `global: false`, so they do not appear there), with the listener on before choosing. The text in the field may belong to an earlier choice: the site writes it on whatever is selected when the answer arrives.
- Site's answer different: read that subelemento once more. Equal to the site's: that is the balance, and the choice is made again, once, only if there is still a single row. Otherwise yellow "O saldo do 2025NE45 veio diferente (R$ 82,77 e R$ 42.790,67): confira."
- The list of the window reads every balance again after the filling. One that differs from the balance used: yellow "O saldo do 2025NE45 mudou: confira." Nothing is changed by itself.

## How the site writes the balance

Read on 23/12/2026 in the saved script of the site (`consultarSaldoEmpenho`, `instrumento-cobranca_6FLK.js`): when the subelemento changes, it asks `/consultasaldocontabilempenho/<empenho>/<subelemento>` and writes the answer after " - Saldo Empenho a Liquidar: ". Same address as our direct query, so it is not a second source. If its request fails, it writes nothing and an old text may stay.

## Reuse

- `ordenarEmpenhos`, `doCampusDosAnos`, `lerSaldo` (`saldo-empenho.js`); `empenhosDoCampus`, `saldoDireto`, `comLimite` (`ic-pagina.js`); `cobreANota`, `centavos`, `normalizarEmpenho`, `anosDoEmpenho`, `contratoTipoEmpenho`, `problemasAoSalvar`, which already adds up several rows; `ajudas.tirarZeros`.
- Reading the list and the balances: take the core out of `listarEmpenhos` into one function used by the window and by the filling. Do not call `listarEmpenhos` inside `preencher`: it sets `parado = false` and would undo the closing of the window.
- Double check: `saldoDireto` already does one reading (null when it fails); give it the subelemento and call it with `comLimite`. `completarLinhaDoEmpenho` already reads again when the balance is below the invoice: the double check replaces that part, keeping its console lines.
- Today's way stays for the list not read and, in contracts of type Empenho, for the choice of the empenho only: the subelemento rule and its double check apply to them.

## Tests that change

T371, T614, T634, T636 and T659 (`contratos-ic-e11` to `e13`): read each one before stage 3 and change only what the new rule changes. The warning "menor que o valor da nota" stays with a single row, so the assertions of T371 and T659 about it should still pass. T659's fake site is wrong only the first time: add a case where `/0` is always wrong, also with 0,00. T634 expects "troquei pelo", which becomes "usei o", and a single empenho with the balance not read still filled. T636 expects "Escolha o subelemento.", which stays when the sum is not equal. Update the steps of the same tests in `TESTES-PENDENTES.md`, never their titles. Years computed from today.

## Not checked

- Whether the site accepts, on saving, the rows as we fill them. On the screen, rows 1 and 2 show subelemento and balance like row 0 (saved page).
- Whether the site gives the rows back after refusing a save. Either way, rows already there are not filled again.
