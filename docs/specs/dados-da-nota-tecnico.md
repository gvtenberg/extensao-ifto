# Invoice data: what changes in the code

**Sections**: How it will be coded · Protect what already works · What changes · What the kept data must have · What today's code does not do yet · Official site in a window (D13)

Detail of `dados-da-nota.md` (rules D1 to D17). Read it before coding any stage of it or of `folha-encaminhamento-material.md`.

## How it will be coded

- Only after the user's authorization (24/12/2026). Then all the stages of `dados-da-nota.md` and, right after, all of `folha-encaminhamento-material.md`, without waiting for a yes between stages.
- One round, one version, published together, when the user asks. Each stage still has its own tests and commit.
- Before the first stage, bring the work branch up to date with `master` and read again the files that v0.60.20 (not merged on 24/12/2026) changes: `sicaf-certidoes.js`, `ordens-pendentes.js` (`comum/` and `sites/sei/`), `sicaf-ateste.js`, `avisar-empresa.js` (`abrir` gets a third value, the button), `ic-empenho-pagina.js` and `quadro.js`.
- What needs the user is brought together at the end: critical tests, the list of sites (stage 9) and doubts, with suggestions. The trial of the official site (stage 7) needs the user to solve the challenge: prepare it, go on with what does not depend on it and ask for it at the end.

## Protect what already works

Mandatory in every stage of both specs.

- Adapt what works today, do not rewrite it. Only what the spec lists as replaced or removed goes away.
- Before changing a shared function, list every place that uses it (`grep` in `comum/ fundo/ sites/`) and name them in the reply.
- If today's behaviour of that function has no automatic test, write one first. It must pass before the change.
- A new rule enters as an option; other screens keep today's result (e.g. `recentes` stays 24 h for whoever does not ask for 7 days).
- At the end run `npm test`, `npm run conferir` and the browser tests of the other screens that use the function.
- Old tests pass unchanged, except where a decided rule changes the behaviour or the test confirmed an error (E1 to E5): tell the user which test changed and why.
- Update, in the same stage and commit, every test affected by the change or whose code or test file changed: `testes/`, `testes/navegador/` with its `mapa-testes.json`, and the steps of the open cards in `TESTES-PENDENTES.md` (never the title of a test already in master, `docs/testes.md`). Search the tests for each changed function, message and file. A test changes only to follow a decided rule; none is deleted or skipped to finish a stage. The reply lists the tests updated and why.
- A new SEI feature has its browser test first, then the manual card (`AGENTS.md`, "Tests").
- One separate commit per stage, so it can be undone alone.

## What changes

- **Sites:** SEI (reading only) and Contratos.gov.br (keeps the balance already read). Nothing new is written.
- **Kept data:** `storage.local`, by SEI document number, cleaned at 7 days and by "Apagar todos os dados da extensão". The Folha (`fundo/folha.js`, which already removes `notasLidas`) removes the invoice, its site check and its reports; the ateste and the empenho wait for the 7 days, because other invoices may use them. Update `docs/manual/dados-lidos-e-guardados.md`.
- **Screens:** warnings in the windows that exist (invoices, selected CNPJ, IC). The only new window is the official site's (D13).
- **New files (likely):** `comum/comprovante-suap.js` (reads the report), `comum/conferencia-nota.js` (all checks, pure), `comum/leituras.js` and `sites/sei/leituras.js` (kept data). Add each one to the lists of `manifest.json` where it is used, the background too when `fundo/` uses it.
- **Warnings:** the checks return the items of `ajudas.criarAvisos` (`nivel`, `texto`, `duplo`) plus a mark that says "unticks". Only the Folha window uses the mark.
- **Reuse:**
  - Reading: `seiPedidos.leituraDoDocumento`, `lerAtesteDoSei`, `sicaf.lerAteste`, `instrumentoCobranca.lerNotaParaIc`, `produtosDaNota`, `lerPdfDoIc`, `notaEmpenho.lerNotaEmpenho`, `procurar` of `notaEmpenhoArvore.criar(...)`, `conferirAntesDoCadastro` (`sicaf-notas.js`, already consults the site before the IC).
  - Checks: `sicaf.conferirNota`, `notaEmpenho.conferirNotaComEmpenho`, `conferirContasDaNota`, `portalNfe.avisosDoPortal`, `chaveNota.camposDaChave`, `sicaf.valorDaNota`, `notaEmpenho.diferencasComEmpenho`, `comOrdemNaArvore`, `ajudas.criarAvisos`, `ajudas.semRepetir`; for S9 the field `valoresLiquidos` returned by `lerNotaParaIc` (`ic-nota.js`); for S11 `lerCertidoes`, `certidoesVencidas`, `lerEmailEnviado`, `cnpjsDoEmail`, `donoDoEmpenho` (`sicaf-certidoes.js`) and `avisarEmpresa.abrir` (`sites/sei/avisar-empresa.js`); for S1 `lerFolha`; for D17 `sei.pesquisaRapida` (opens a process by its number in another tab).
  - Site window: the flow of `fundo/busca-nota.js` and `portalNfePagina.rodarNaPagina` (notice on the site).
  - Keeping: `ajudas.recentes` (24 h today: gets the number of days) and `notasLidas` (`chaveNota.CHAVE_LIDAS`, written by `nota-imagem.js`), which moves into the new store instead of a second one.
- **Shared functions that change (other users, checked 24/12/2026):** `recentes` (`dados-processo.js`, `fundo/editor.js`, `nota-imagem.js`); `lerAteste` (CNPJ and invoice windows, "Avisar a empresa", Ordens Bancárias, Folha); `conferirNota`, `conferirNotaComEmpenho` (invoice and CNPJ windows); `lerNotaEmpenho` (every empenho search, "Avisar a empresa"); `produtosDaNota` (IC data, invoice accounts).
- **Replaced:** `lerUmaVez` in `sites/sei/sicaf.js` (only in the page's memory), for the documents of D1 (the Sicaf and Consulta texts it also serves stay as today), and the direct readings in `sites/sei/folha-encaminhamento.js`.

## What the kept data must have

Today's checks receive the **text** of the invoice, and D1 forbids keeping it. So the record keeps their results, and the checks accept the record as well as the text:

- Invoice: every CNPJ found (the recipient's too), numbers, values, net values, empenhos cited, key, dates, products, whether it is optante do Simples and whether the company name was found. `conferirNota`, `conferirPelaChave`, `conferirComEmpenho`, `pacoteDoCadastro` and `lerDadosDaNota` use them.
- Key of the record: the SEI number of the label (`sicaf.numeroSei(rotulo)`). `nota-imagem.js` uses `doc.sei || doc.id`, and tree documents have no `sei`.
- Balance (D11): by empenho number, with date and time. It is read in `sites/contratos/ic-empenho-pagina.js` and arrives as `saldosUsados` in `instrumento-cobranca-preencher.js`.
- The PDF of the invoice is still downloaded once to be attached to the IC. It is not kept.

## What today's code does not do yet

S11: `dados-da-nota-sicaf.md`. Read in v0.60.19; the stage that codes the rule adds it. Errors E1 to E5, with their causes: `dados-da-nota-casos.md`.

- **D4:** `lerNotaEmpenho` returns `tipo` = "servico" also when the natureza was not read. Look at the natureza, not at `tipo`.
- **D17:** nothing reads the tree of another process from this window. Try it first in stage 4; if it is not possible, only today's field stays, and tell the user. `procurar` returns `foraDoProcesso` and an empty `aviso` when the ateste has the SEI number of the empenho: the PDF was not read, so D17 applies.
- **Settings (as in D6):** with `conferirNotaAteste` off, the new checks still run in the Folha window; the other windows stay without them, as today.
- **S9:** `valoresLiquidos` includes the gross value. Compare with the gross value first; only a different one is looked for in the list. The net value is accepted today in two places: `resumoDaNota` (`ic-nota.js`) and `conferirNota`, which accepts any value written in the invoice.
- **S4:** nothing reads the freight, IPI or general discount printed on the invoice. `conferirContasDaNota` adds the item totals, already without the item discount.
- **S7:** `lerAteste` marks `consumoImediato` for the whole ateste. It needs the result per invoice. Also used by the CNPJ and invoice windows, "Avisar a empresa" and Ordens Bancárias.
- **S6, D4:** `juntarEmpenhos` keeps only the natureza of the first empenho. `partes` exists only with 2 or more. Look at every empenho cited for that invoice (S13), even when the person picks one. An empenho that only the ateste cites, different from the invoice's, is "empenho diferente", not a mixed invoice.
- **Folha, new data:** `montarFolha` runs in the window and again in the background with the saved task (`folhaPendente`). Type, entry date in SUAP, date of the ateste's signature, SEI number and link of the report and the mark "left out" go in the task; today `dadosDaNota` passes only the link of the ateste. `editorCombina` and the row count in `fundo/folha.js` must still agree.
- **F14:** a new column also changes the header, the cell attributes by position (`abreCelulas`) and the `colspan` of the signature row.
- **S1:** `folhaQueLevouANota` is used only by `notasDaSelecao` (called in `sites/sei/sicaf-cnpj.js`; the result `enviadaNaFolha` is also read in `comum/sicaf-inclusao.js`), which is pure: pass the links of the Folhas to it. `situacaoDoProcesso`, `trechoPendente` and `jaTemNoTrecho` only see one stretch, and the window stops with "Não encontrei nota fiscal com PDF depois da última Folha de Encaminhamento.".
- **S1, Sicaf and Consulta:** `jaTemNoTrecho` with `doc` looks only from the invoice to the next Folha. For a left-out invoice call it without `doc` (after the last Folha), or an old Sicaf is used.
- **S1, reuse:** `sites/sei/ordens-pendentes.js` already reads Folhas, matches by `idNota` and opens the folders backwards with progress and stop (`lerFolhas`, `daLinha`, `procurarNasFolhas`); `acharPendentes` (`comum/ordens-pendentes.js`) pairs ateste and invoice. Share them, do not copy. The first three are private and tied to that window (`tela`, `passo`): take the reading out of the screen first. `acharPendentes` looks for the ateste only after the invoice and takes the first signed one: S2 needs both sides and the newest.
- **D2, D6, F13:** `conferirNotaNoPortal` returns any kept reading of the same key, meudanfe included. It must respect the 24 hours (the page memory, `naPagina`, keeps no date), and "Conferir novamente" must skip the kept one. `avisosDoPortal` gives yellow without permission; D6 asks for red.
- **D6, setting off:** `conferirNoSite` returns null and `avisosPortal` becomes `[]`, so `conferirAntesDoCadastro` thinks the site was consulted and skips it. No function consults the site for a text invoice with the setting off: add the option.
- **D16, F13:** a failure is not kept (D3), but must be remembered during the flow. `lerNotaEmImagem` also consults the site: the same invoice is not asked twice; only "Conferir novamente" asks again. When the Portal fails, `fundo/busca-nota.js` opens meudanfe for up to 2 more minutes.
- **Unit value above the empenho's; IC different from the invoice:** `lerNotaEmpenho` reads no unit value, and `lerPdfDoIc` reads only number and issue date. Add the fields when the PDF has them.

## Official site in a window (D13)

- The challenge (hCaptcha) belongs to the site: the site's own page is shown, never the challenge alone copied to the SEI page. The extension never solves it.
- **Inside the extension's window in the SEI page: probably not possible for the Portal da NF-e.** Checked on 24/12/2026: its answer has no header against being embedded, but the session cookie is `SameSite=Lax`, which browsers do not send to a site embedded in another one. Not tried in a browser.
- **Plan:** the trial of stage 7 tests the embedded page once; if it fails, a small separate browser window over the SEI (`windows.create`, as in `fundo/compras-ifto.js`) with the text of D13; last, the tab of today. Never remove security headers nor change cookies of a site.
