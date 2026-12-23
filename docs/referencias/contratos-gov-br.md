# Contratos.gov.br: source code and routes

**Sections**: Source code · Two sites · UG of the session · Empenho id from the number · Balance of an empenho · Subelementos · Routes that write · Tests to repeat

Read this before investigating or coding anything on Contratos.gov.br, and add here what is learned. Each fact says where it comes from: **site** = tested on the real site, **code** = only read in the copy below.

## Source code

- Public copy, not the official one: https://gitlab.com/load-test3/comprasnet-contratos-464 (project 87564795, branch `master`, last commit 09/10/2026). `gitlab.com/comprasnet/contratos` answered 404 on 23/12/2026.
- Laravel with Backpack (PHP). It is the code of `contratos.comprasnet.gov.br`. The site may be newer: **code is a clue, the site is the proof**. If the copy disappears, search GitLab for "comprasnet contratos".
- Read one file or list one folder without cloning (`/` in the file path becomes `%2F`):

```
curl -s "https://gitlab.com/api/v4/projects/87564795/repository/files/routes%2Fbackpack%2Fcustom.php/raw?ref=master"
curl -s "https://gitlab.com/api/v4/projects/87564795/repository/tree?path=app/Http/Controllers/Execfin&per_page=100"
```

| File | What |
| --- | --- |
| `routes/backpack/custom.php` | Routes of the logged-in screens, internal `/api/...` included (start here) |
| `routes/api.php` | API with its own token (`/api/v1/...`): not for the extension |
| `app/Http/Controllers/Execfin/EmpenhoCrudController.php` | Gestão orçamentária > Empenho |
| `app/Http/Controllers/Empenho/MinutaEmpenhoCrudController.php` | Gestão orçamentária > Minutas de Empenho |
| `app/Http/Controllers/Api/EmpenhoController.php` | Empenho searches used by the site's fields |
| `app/Http/Controllers/Api/SaldoContabilController.php` | Balance read from the SIAFI |
| `app/Models/` | Tables (`Empenho.php`, `MinutaEmpenho.php`) |

## Two sites

- `contratos.comprasnet.gov.br`: side menu, contracts, minutas, empenhos. The copy is of this one.
- `contratos.sistema.gov.br`: Instrumento de Cobrança (IC) screens. Its code was not found.
- A route of one may not exist in the other. `/consultasaldocontabilempenho/...` answers on `sistema` and gives 404 on `comprasnet` (site, 23/12/2026).

## UG of the session

- The lists show only the UG in the site's header ("UG/UASG"), whatever page is open (site).
- The campus uses the site mostly in UG **158131**. Most empenhos are made in its Minutas de Empenho, with **158336** as the "Unidade Emitente do Empenho" (user, 23/12/2026).
- **The same number exists in both UGs, with another id and another supplier.** 2026NE000006 (site, 23/12/2026): 158336 = id 14236723; 158131 = id 14220335. Never use an id without checking the UG of the row.

## Empenho id from the number

| Way | Depends on the header UG | Checked |
| --- | --- | --- |
| `POST /execfin/empenho/search?ano=<year>` | Yes: finds only the empenhos issued by that UG | site |
| `POST /empenho/minuta/search?ano_criacao=<year>` | Yes: the UG of the minuta, so 158131 lists those issued by 158336 | site (list); the id in it is the **minuta's**, not the empenho's |
| `POST /api/empenho/autocomplete/select2` with `fornecedor` ("CNPJ - name"), `unidade_id` (SIAFI code, 158336) and `query` (number) | **No**: from 158131 it found the empenhos of 158336. Needs the supplier's CNPJ | site |
| `GET /api/empenho/<id>` | No: gives the data of an id, useful to check it | code |

- **From 158131 to an empenho of 158336** (site, 23/12/2026, two empenhos): search the minutas by the long number, keep the row of the wanted issuing UG, take the CNPJ from the row, ask `autocomplete` for the id. Keep only the exact number (the site searches by part of it).
- The minutas search needs the long number (2026NE000123) and brings one row per issuing UG. The hidden columns come too, the "Credor" (CNPJ) included. The first cell has a whole script of the site: read by cell, never the row as one text.
- An empenho made directly in the SIAFI may have no minuta, so it would not be in that list (code).
- `/execfin/empenho/search`: body `draw`, `start`, `length`, `search[value]`; headers `X-CSRF-TOKEN` (page's `meta[name="csrf-token"]`) and `X-Requested-With`. The answer has `recordsFiltered` and `data` (cells in HTML). The id is in the link `/execfin/empenho/<id>/empenhodetalhado`; the first cell is the issuing UG.
- `ano` is the year of issue; without it, only the current year (code).
- `/gescon/consulta/empenhos` lists only empenhos linked to contracts (code): not enough.

## Balance of an empenho

- `GET https://contratos.sistema.gov.br/consultasaldocontabilempenho/<empenho id>/<subelemento id>` answers "1.234,56". An id that does not exist answers "0,00" (site). Rules: `../regras/nota-empenho.md`; measurements: `../specs/consulta-direta-saldo-empenho-tecnico.md`.
- **To confirm:** in the copy, a similar function asks the SIAFI by number + subelemento and saves the answer as the empenho's balance. Without a valid subelemento (`/0`) it seems to answer the last value saved, without asking the SIAFI. Manual test T637 compares with the SIAFI.
- The money columns of `/execfin/empenho` are values saved on the site, updated at the time in "Atualizado em"; do not show them as the current balance. The same goes for the values in the `autocomplete` answer (one empenho came with -1650.00 as "empenhado").

## Subelementos

| Way | Site | Checked |
| --- | --- | --- |
| `POST /api/listasubelementoparainstrumentocobranca` with `empenho_id`: ids and names, used by the extension on the IC page | `sistema` | site, on the IC page; from another page: not checked |
| `/execfin/empenho/<id>/empenhodetalhado`: one row per subelemento with saved values; answers 403 if the empenho is not of the header UG, so it does not serve 158336 from 158131 | `comprasnet` | code |

The balance route needs the subelemento's id, not its code ("26").

## Routes that write

From the code. Never call them to investigate, even the ones that are a GET:

- `GET /empenho/minuta/buscar-empenho-siafi`: creates a minuta.
- `GET /empenho/minuta/<id>/deletarminuta`: deletes the minuta.
- `GET /empenho/minuta/<id>/atualizarsituacaominuta`, `GET /execfin/empenho/<id>/atualizar-saldo` and `GET /execfin/migracaoempenhos`: update data.

## Tests to repeat

On 23/12/2026 the SIAFI and the gov.br login were down. The number and id searches answered normally; the balance could not be tested. Repeat with both working:

- `https://contratos.sistema.gov.br/consultasaldocontabilempenho/14236723/0` in a new tab, logged in only on `comprasnet`: it came empty.
- The subelemento list asked from outside the IC page.
- `/0` compared with the SIAFI (T637).
