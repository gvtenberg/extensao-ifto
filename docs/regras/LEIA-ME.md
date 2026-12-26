# Decided rules

Read **only the file for the task's subject**. When a new rule is decided with the user, record it in the right file (or create a new one and add it here).

Budget business rules (demands, commitments, contracts, commitment requests) live in the main system, in `../sistema-orcamento-ifto/docs/regras/`. Only the extension's rules are here.

| File | Subject |
| --- | --- |
| `nota-empenho.md` | Empenho PDF (SIAFI) as the truth: found by tree name, compared with the invoice and the ateste, choice in the Folha |
| `ic-produtos-da-nota.md` | IC of a material invoice in a regular contract: one item row per DANFE product, sums checked |
| `contratos-empenho-material.md` | Material invoice: contract of type Empenho on Contratos.gov.br (search by empenho, modal, Minutas de empenho) |
| `dados-da-nota.md` | Invoice checks against empenho, ateste, SUAP report and official site; kept data |
| `codigo-repetido.md` | Repeated code: the checks of `npm test`, the known lists, the reuse review before publishing |
| `geral.md` | Browsers, login and spreadsheet access, installation, costs |
| `../padrao-visual-janelas.md` | Windows and colours: one frame (`comum/quadro.js`), one colour list, buttons, focus (spec `quadro-unico-e-cores`) |
| `sei.md` | IFTO SEI: version, login and signing, tree and buttons |
| `sei-documentos.md` | Creating and including documents (external, internal, dropped files) |
| `sei-editor.md` | SEI editor: tables, long numbers, MINUTA mark, automatic save |
| `sei-editor-formatacao.md` | SEI editor: hidden boxes and typed numbers, AGU formatting, typing fixes |
| `sei-processo.md` | New process, process screen, duplicate a document |
| `sicaf.md` | Automatic SICAF: goal, settings and units, invoices without SICAF, invoice × ateste check |
| `sicaf-busca.md` | SICAF search; Sicaf/Consulta/Anexo in the SEI |
| `sicaf-cnpj.md` | Documents for a selected CNPJ |
| `sicaf-certidoes.md` | Expired SICAF certificates: warning, addresses of the company, e-mail in the SEI |
| `ordens-bancarias-pendentes.md` | Attested invoices without Ordem Bancária: pairing by tree name, ateste of each invoice, what comes ticked, empty documents |
| `folha-encaminhamento.md` | Folha de Encaminhamento filled by the extension: button, data and rules, task for the editor, never saves |
| `contratos-saldo-empenho.md` | Contratos.gov.br: menu "Consultar Saldo Empenho" |
| `contratos-trocar-uasg.md` | Contratos.gov.br: switch UASG when the CNPJ search finds no contract |
| `contratos-unidade-descentralizada.md` | Contratos.gov.br: add UASG 158336 as unidade descentralizada before filling the IC |
| `compras-editor.md` | "Título vertical" button in the Compras.gov.br document editor: what it does, undo, settings, the one write exception |
| `compras-ifto.md` | Compras IFTO pieces into the SEI (CCL): site and permission, message format, list of pieces, type, access level, create, fill and save (never sign) |
| `conferir-documento.md` | Checking SEI documents: process number, before signing, cabeçalho and footer, date, switches |
| `conferir-documento-espacamento.md` | Checking SEI documents: spacing between parts |
| `lista-direcao.md` | List of documents for the director to sign: menu, panel, copied text, who is signing, automatic assignment and undo |
| `lista-assinaturas.md` | Signature list in the SEI (Director-General): accepted formats, panel, sign and next, unit, settings |
| `habilitacao.md` | "Consultar habilitação": the CNJ certificate, only negative on the exact empty answer, site often down; files already in the company folder; SICAF that does not open |
| `enviar-empenhos.md` | "Enviar empenhos": window, what comes ticked, addresses, deadline, one e-mail at a time, already sent |
