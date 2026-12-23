# Direct query of the empenho balance: technical part

**Sections**: What changes · How the site answers

Goal, decisions, rules and stages: `consulta-direta-saldo-empenho.md`.

## What changes

- **Pages:** IC create page of `contratos.sistema.gov.br` (stages 1 to 3). No new permission. **Writes:** nothing on the server.
- **Screens:** list in the IC window (stages 2 and 3); menu (stage 4).
- **Likely files:**
  - `comum/saldo-empenho.js` (new, pure: address, strict reading, order), as `ExtensaoIFTO.saldoEmpenho`, outside the facade `comum/instrumento-cobranca.js`.
  - `sites/contratos/ic-pagina.js`: the two readers, the list and the change. It runs in the page (world MAIN) and returns the list already in order.
  - `sites/contratos/instrumento-cobranca-preencher.js`: shows the list; the 20 s `manterAcordado` becomes a small function used by the three requests.
  - `fundo/preencher-ic.js`: injects the new file; runs the list and the change without injecting again.
  - `fundo/fundo.js`: messages `icEmpenhos` and `icTrocarEmpenho`. `comum/recado-fundo.js`: both in `SEM_LIMITE` (the common limit is 45 s).
  - `manifest.json`: version only.
  - Docs: `docs/arquitetura/` (`ajudas.md`, `geral.md`), "Balance and ties" of `docs/regras/nota-empenho.md`, `docs/historico.md`.
- **Reuse:** `centavos`, `valorDeCentavos`, `empenhoDoCampus`, `empenhoCombina`, `empenhosDoAno`, `anosDoEmpenho`, `normalizarEmpenho`, `empenhoLongo` (`comum/ic-*.js`); `escolherNaBusca`, `lerSaldoDoEmpenho` (becomes the fallback), `escreverValorFirme`, `avisarMudanca` (`ic-pagina.js`); the window that already exists; `recadoFundo.pedir`. New because nothing existing does it: the direct query, the list reader and the order. The route name appears in one code file only ("only here" check in `testes/padroes.test.js`).

## How the site answers

Checked on 21/12/2026 by the user in the browser console, logged in, on the IC create page:

| Request | Answer |
| --- | --- |
| `/consultasaldocontabilempenho/14236723/1` (2026NE000006) | `306.969,36`, same as the screen |
| `/consultasaldocontabilempenho/14237423/` + 0, 1, 2, 3 or 999999 | `82,77` in all: the subelemento made no difference |
| `/consultasaldocontabilempenho/1/1` (taken as an id that does not exist) | status 200, `0,00` |
| Text instead of the id | status 200, empty |

- The query worked for an empenho of another contract than the one open on the screen.
- In the site's code (`instrumento-cobranca.js`, `consultarSaldoEmpenho`) it is a plain GET made when the subelemento changes. The site then writes the text after " - Saldo Empenho a Liquidar: ".
- The empenho list (`/api/listaempenhosparainstrumentocobranca?contrato_id[0]=<contract>`) returns `id` and `descricao`, in pages when the answer has `data`. The site's jQuery already sends `X-CSRF-TOKEN`.
- Each empenho selected on the screen also fires `/api/consultaimpedimentoempenhocipi/<id>`, which can show an error notice. The direct reading avoids it for the candidates.
- **Not checked:** whether the balance equals the SIAFI at that moment; empenhos of other units; the answer when the login expires; the real page size of the list and whether it limits the results without `q`.
