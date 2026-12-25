# Supplier qualification check: CNJ (stage 9)

**Sections**: Checked on the site · Rules · What changes · Tests · Decided while coding

Detail of stages 9a and 9b of `consulta-habilitacao-licitacao.md`. It completes D4, D7, D9, D9a, D11 and D17 of `consulta-habilitacao-licitacao-regras.md`. Planned on 25/12/2026, no open decision.

## Checked on the site (25/12/2026)

Read in the saved pages and tried with a public CNPJ that has no record. Base address: `https://www.cnj.jus.br/improbidade_adm/`. No login, captcha or cookie was needed.

- **Count of records:** POST to `consultar_requerido.php?validar=form`, form-encoded, the call that the page makes to choose the button (`verificaRequerido` in `consultar_requerido.js`): `rs=verificaRequeridoPossuiCertidao`, `rst=`, `rsrnd=<number>` and six `rsargs[]`, in this order: document (digits only), name (empty), type (`F` or `J`), `I`, `POSICAO_INICIAL_PAGINACAO_PHP0`, `QUANTIDADE_REGISTROS_PAGINACAO15`.
- **Answers:** no record: `+:var res = ''; res;`. Invalid document: `+:var res = { 0: '<span …>CNPJ inválido, favor verificar.</span>', … }; res;`. With records: a number greater than zero, according to the page's script (`retornarBotaoGerarCertidao`); **not seen in a real answer**.
- **Certificate:** GET `certidao.php?tipoCertidao=N|P&cpfCnpj=<digits>&tipoPessoa=F|J`, the address opened by "Gerar Certidão". It answers `application/x-download` with the PDF ("Certidão Negativa", with date and control number). The `N` type was tried; the `P` type was not.
- The type of certificate is chosen by the page, not by the site: whether the site refuses `N` for someone with a record was not tried. That is why C2 exists.
- The answers come in ISO-8859-1.

## Rules

- **C1 Direct request:** two requests from the background (count, then certificate), without a tab (D17), one document at a time, `credentials: 'omit'`. Limit, counting the reading of the answer: 20 seconds for the count, 30 for the certificate.
- **C2 Never a negative certificate by default:** `N` only when the count answer is exactly the empty one; `P` only when it is a whole number greater than zero. Anything else (error text, new format, zero, empty body, HTML, status other than 200) = "Não feito", with the reason, and no certificate is asked for. The answer is read with a regular expression, never with `eval`.
- **C3 PDF check:** kept only if it starts with `%PDF`.
- **C4 With a record:** the PDF is kept like the others, and the window shows a warning with the link of the site: "CNJ: há registro de condenação para o CPF 123.456.789-00. Confira a certidão." (or "para o CNPJ"). The person decides (nothing is called "inabilitada").
- **C5 New line:** "CNJ (CPF do responsável legal)", after "CGU (CPF do responsável legal)", checked, one PDF per CPF: `CNJ - CPF 123.456.789-00.pdf`. The CPFs are the ones already read in the SICAF (D9). No CPF: the line shows the reason, as in the CGU. One CPF fails: the others go on and the line says which one failed.
- **C6 By CNPJ (D11):** no line of its own. It runs right after the TCU, only when the TCU answer has the CNJ register as unavailable or with an error. File: `CNJ - CNPJ.pdf`, listed in the TCU line. It worked: the TCU warning about the CNJ is replaced by "O TCU não conseguiu consultar o CNJ. A certidão foi tirada no site do CNJ." It failed: the TCU warning with the link stays, and the TCU line stays "Pronto".
- **C7 "Tentar de novo":** the warnings of a repeated line are removed before it runs again, so they do not show twice.
- **C8 Privacy:** the console shows the CPF only through `cpfParaConsole`; never the address of the request, which has the CPF. The Settings text says that the CPF is used "na CGU e no CNJ".
- **C9 Cancel:** closing the window aborts the request in progress (D19).
- **C10 The site is down often** (25/12/2026, user): the check never gets stuck and finishes normally. Down (time out, network error, HTTP 5xx or a page instead of the answer): no other CPF or CNPJ is asked in the same check, all get the reason. An error of one document only (e.g. invalid CPF): the others go on (C5). The line stays "Não feito", with a short text, "Abrir o site" and "Tentar de novo", which asks only the CNJ and forgets that it was down. The other checks, the saving and "Incluir no processo" do not depend on the CNJ; with the CNJ down, the TCU line stays "Pronto" with today's warning (C6).

## What changes

- New `comum/cnj.js` (pure, like `comum/tcu.js`): addresses, body of the count, reading of the count (`'negativa'`, `'positiva'` or an error), type `F`/`J` by the number of digits. Loaded where `comum/tcu.js` is loaded in the background.
- New `fundo/busca-cnj.js`: `buscarCnj(documento, sinal)`, with the two requests.
- `comum/habilitacao.js`: line `cnj-cpf` in `VERIFICACOES` (`porCpf: true`, `site: 'cnj'`), fixed name for the CNPJ file, and the comment that says the CNJ is missing goes away.
- `fundo/busca-habilitacao.js`: `passoCnj` after the CGU and the Portal; the CNPJ check inside `passoTcu`. The loop "one document at a time, failures per CPF" exists in `passoCgu`: take it to one function used by both, do not copy it.
- `comum/tcu.js`: `lerCertidaoTcu` also says if the CNJ register failed (`tipo` equal to `CNJ` in the answer), and marks that warning so that C6 can replace it. The CNPJ window and the IC use the same function and keep their behaviour.
- `configuracoes/index.html`: the two texts of the "Licitação (CCL)" card (list of sites and CPF).
- Permission: `https://www.cnj.jus.br/*` is already in `ORIGENS_HABILITACAO`, so there is no new request to the person.
- Reuse: `ajudas.soDigitos`, `regras.cnpjValido`, `hab.cpfValido`, `hab.formatarCpf`, `hab.cpfParaConsole`, `regras.paraBase64`, `guardarArquivo`, `marcarLinha`, and the reading of ISO-8859-1 answers of `comum/sei.js` (extend it if it only serves the SEI). `nomeParaArvore` already takes the CPF out of the name in the SEI tree, and `tipoNoSei` already gives "Consulta".
- Docs: `docs/arquitetura/comum.md`, `geral.md` and the `ajudas*.md` tables; user manual; `docs/historico.md`. Version: last number +1, since the feature exists.

## Tests

Written before the code, with invented CPFs only.

- `testes/cnj.test.js`: the three kinds of answer above, zero, empty body, HTML page, unknown format (C2: none of them may give "negativa"); body and addresses for CPF and CNPJ.
- `testes/habilitacao-fundo.test.js` with a false `fetch`: two CPFs with one failure; record found = `P` asked and warning shown; strange answer = no certificate asked; answer that is not a PDF; TCU with the CNJ unavailable (worked and failed); TCU without the problem = no request to the CNJ; repeated line without a double warning; cancel in the middle; no full CPF in the console lines.
- `testes/navegador/habilitacao.navegador.js`: the new line shows, checked, after the CGU by CPF.
- Manual cards (`TESTES-PENDENTES.md`, in Portuguese, next free number): CNJ by CPF on the real site; TCU with the CNJ unavailable, when it happens; company or partner **with** a record, when one appears (**critical**: the certificate must be the positive one).

## Decided while coding

- "Tentar de novo" keeps the CNJ certificates that already came (and their record warnings) and asks only for the missing ones, because the site may fail again. Warnings of other repeated lines are removed (C7).
- Documents that failed for the same reason share one sentence: "111.***.***-35 e 529.***.***-25: O site do CNJ não respondeu."
- "Tentar de novo" repeats every failed line, as before; with only the CNJ failed, only the CNJ is asked.
- A status other than 200 below 500 (e.g. 403) is an error of that document only.
- The time limit uses `ajudas.comPrazo`, extended to take an `AbortSignal` (time limit and cancel in one).
- Found by the browser test and fixed here: the final screen of the window never showed (`const vazios` declared after `return janela`, since v0.55.3), and missing parts showed as "null".
- 9b: the CNJ register in the TCU answer is taken as failed when the situation is `ERRO` or `SISTEMA_INDISPONIVEL` and `tipo` is `CNJ` or `CNIA` (or the manual link is on cnj.jus.br): the saved pages show the manager "CNJ" and the register "CNIA", not the value of the field. Not found in the TCU does not count.
- The spec stays in `docs/specs/` until the test on the real sites.
