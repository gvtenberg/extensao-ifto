# Send material empenhos to the suppliers: empenho of a dispensa, without an ata (stage 10)

**Sections**: Decisions · Sample process · Rules · E-mail · What changes · Reuse: what exists and what is new · Reuse · Stages · Tests

Continuation of `enviar-empenhos-fornecedores.md` (D16). Planned on 25/12/2026, no open decision. Reviewed twice on 25/12/2026; the findings were checked and are answered here. Code it **before** stage 9.

## Decisions (user, 25/12/2026)

- [x] E1 - Text: the current model, with the opening sentence, the sentence on the description and the attachments changed (below). One model in the settings.
- [x] E2 - Button with "Automática", in the almoxarifado: in "Finanças: Execução Financeira", as today, and in any other type of process when the tree shows a document with the name of an empenho. The sample is of the type "Ensino: Atividade(s) Pedagógica(s)".
- [x] E2a - The tree only has the documents of the folders already open (in the sample, the empenho is in folder III and folder IV has none). So, in the almoxarifado, the button also shows when the tree has a closed folder. Without an empenho in the process, the window says that it found none.
- [x] E3 - "Aviso de Dispensa Eletrônica": shown, unticked.

## Sample process

23236.025670/2025-37, Dispensa Eletrônica nº 108/2026, empenho 2026NE181, one company. In `ferramentas-de-teste/paginas-sei/`: page `SEI - 23236.025670_2025-37.html`, tree `…_files/controlador_F7qZ.html` (4 open folders, 65 documents) and folder `SEI_23236.025670_2025_37` (the file of 64 of them; only the ateste 3416129 is missing). Mounted in the test browser on 25/12/2026, with the option "Sempre": the window opens and reads everything.

| Read today | Result |
| --- | --- |
| Empenho, value, 14 items with prices | right |
| Address of the supplier (Solicitação) | right |
| Deadline, Termo 3279400 (PDF) | right: 15 days, item 5.1 |
| Deadline, Termo 3267381 (made in the SEI) | not found: the numbers of the items are not in the page text |
| Prices of the 14 items in the Proposta, with `temValor` | all found |
| Two Termos | none ticked, "há mais de um: escolha" |
| Pregão, Edital, ata | empty, "Não encontrei…", and the e-mail cannot be opened |
| Requesting area | not found: the Pedido has no "Fornecedor:" and the empenho does not name it |

- The real e-mail (3359596) had three attachments: empenho, Termo 3279400 and Proposta 3321673.
- The item 1.7 of the Termo says that the empenho, with the Termo and the proposta, is the contract instrument. The description of the empenho is the generic one of the catalogue (globe of 33 cm; Termo and Proposta: 43 cm).
- In the downloaded page of the e-mail the attachments have no link; in the SEI they have. The test puts the links back, otherwise the e-mail does not count as sent.

## Rules

- **Dispensa:** the "Amparo Legal" of the empenho PDF has "DISPENSA DE LICITACAO". Read in `lerItensDoEmpenho`: `lerNotaEmpenho` does not give it (its `modalidade` is "Ordinário"), and a new field there would be missing from the readings kept for 7 days. Number: "AVISO DE CONTRATACAO DIRETA Nº 108/2026" (or "DISPENSA ELETRONICA Nº") in the description of the empenho; without it, the title of the Aviso; without it, the person types it ("Digite a dispensa." at the foot, in place of "Digite o pregão.").
- An empenho of a dispensa comes ticked, without looking for an ata. Any other empenho without an ata stays as today: unticked, "sem ata de registro de preços".
- The top of the window shows "Dispensa Eletrônica" in place of "Pregão". A process has one bid only: with empenhos of the two kinds, the kind of the most empenhos counts and the others come unticked, with the reason.
- No notice about ata or Edital in a dispensa, and the search in the folders does not look for them: it looks for the Termo, the Proposta and the Pedido. The Pedido needs its own condition: this empenho names none, and `faltaDocumento` only looks for the ones that are named.
- **Names in the tree:** Proposta = starts with "proposta"; Aviso = starts with "aviso de dispensa" or "aviso de contratacao direta" (no accents, no case).
- **Proposta:** name as above, and the CNPJ of the company in the text. The last one added comes ticked in the block of the company; an older one is unticked, "há uma mais nova". None: yellow "Não encontrei a proposta desta empresa." It takes the place of the atas in the block.
- **Termo de Referência, two or more:** in a dispensa, the last one added comes ticked and the others unticked, "há um mais novo". The deadline is read from the ticked one. In a pregão nothing changes.
- **Price check:** `conferirPrecos` is built around the items of the atas and, without atas, says "Não consegui conferir os valores.": in a dispensa it is not called. Take out of it the comparison of one item with one text (`comDuasCasas`, `temValor`) and use it for the Proposta, without item numbers: "2026NE181, item 2: R$ 239,00 no empenho; não encontrei este valor na proposta."
- **Requesting area:** the empenho names no Pedido and no Pedido has the CNPJ: the area of the only Pedido of the process. Two or more: not read, as today.
- Already sent, copies, addresses, one at a time and overdue deliveries: the same rules.

## E-mail

Two new fields in the model; the rest does not change.

| Field | Pregão | Dispensa |
| --- | --- | --- |
| `{material}` | as today | "material" |
| `{contratacao}` | "do Pregão Eletrônico SRP nº 124/2026" | "da Dispensa Eletrônica nº 108/2026" |
| `{descricaoValida}` | "da Ata de Registro de Preços e a proposta aceita na fase de julgamento" | "do Termo de Referência e da proposta aceita" |
| `{condicoes}` | as today | "no Termo de Referência, em anexo"; with the Aviso ticked, "no Aviso de Dispensa e no Termo de Referência, em anexo"; only the Aviso, "no Aviso de Dispensa, em anexo"; none ticked, "no Aviso de Dispensa e no Termo de Referência" (never "no Edital") |
| `{anexos}` | as today | also "Proposta (SEI 3321673)" and "Aviso de Dispensa (SEI 3303767)" |

- Lines of the model: "Encaminhamos em anexo {osEmpenhos} para o fornecimento do {material} {contratacao}. Processo SEI nº {processo}." and "Forneça o material conforme a descrição, a marca e o modelo {descricaoValida}." In a pregão the final text must be the same as today, except for the comma before "do Pregão".
- Model already changed by the person: `{pregao}` keeps working. In a dispensa, the exact words "do Pregão Eletrônico SRP nº {pregao}" and "da Ata de Registro de Preços e a proposta aceita na fase de julgamento" are replaced by the ones of the dispensa **in the model, before the fields are filled**. If "pregão" is still in the final text, yellow notice: "O texto cita pregão. Confira."

## What changes

- `comum/envio-empenho.js`: kind of the bid, number of the dispensa, proposta, new fields (also in `CAMPOS_DO_EMPENHO`, otherwise the settings refuse them). It has 422 lines; if it goes over 600, the model and the e-mail go to a file of their own.
- `comum/sicaf-certidoes.js`: `proposta` and `aviso` in `NOMES_NA_ARVORE`, without entering `DOCUMENTOS_COM_EMAIL` ("Avisar a empresa" does not change).
- `sites/sei/enviar-empenhos.js` (button, top, block), `-leitura.js` (`faltaDocumento`, proposta) and `-envio.js` (`falta`, attachments).
- `configuracoes/index.html`: the two new fields in the list of the model.

## Reuse: what exists and what is new

Searched on 25/12/2026, by name and by what it does. Checked against v0.65.1; search again before writing, because the code changed a lot after stages 1 to 6 (v0.62.0). A function used by two files goes to the shared one, with its line in `docs/arquitetura/ajudas*.md`; never a second version.

| Need | Use | Where |
| --- | --- | --- |
| Open closed folders and read each document | `abrirPasta` and `lerTodos` of the reading, with one more type | `sites/sei/enviar-empenhos-leitura.js` |
| Know if there is a closed folder (button) | `menuDocumento.numerosDasPastas` and the folder of each document, as in `pastasFechadas` of the pending OBs: take it to `menu-documento.js` and use it in both | `sites/sei/ordens-pendentes.js` |
| Empenho by its name in the tree (button) | `tipoNoEnvio(doc) === 'empenho'` | `comum/envio-empenho.js` |
| CNPJ and company of the proposta | `sicaf.cnpjsDaNota`, `mesmaRaizDeCnpj` | `comum/sicaf.js`, `comum/envio-empenho.js` |
| Prices | `comDuasCasas`, `temValor` | `comum/envio-empenho.js` |
| Deadline, area, addresses, fields of the model | `lerPrazo`, `areasDaEmpresa`, `enderecosDosFornecedores`, `montarEmailDoEmpenho` (extended) | `comum/envio-empenho.js` |

New, nothing found: Amparo Legal and number of the dispensa, choice of the proposta.

## Stages

- [x] **Stage 10a - Rules** and texts, tests first, with the real documents and made-up ones.
- [x] **Stage 10b - Button, reading and window**, browser test first, on the mounted process.
- [x] **Stage 10c - E-mail and closing:** attachments, rules in `docs/regras/enviar-empenhos.md`, manual, history. Update there: button, "sem ata… (until stage 10)", "Pregão" at the top and "the person picks" (two Termos). Also `-modelo.md` (text and fields) and `-busca.md` (in a dispensa: no Edital or ata, but the Proposta). Manual test to the person's own address, in a **test process**: an address outside ifto.edu.br counts as sent.

## Tests

- Rules: number of the dispensa from the three places; proposta of another company; two propostas; two Termos; price that is not in the proposta; Pedido without "Fornecedor:"; e-mail of the pregão unchanged; changed model.
- Browser: `testes/navegador/envio-comum.js` receives the process as an option (today its paths are fixed). Button in "Ensino: …": empenho in the tree, closed folder without a visible empenho (shows), all folders open and no empenho (does not show); e-mail 3359596 taken out of the tree = "A enviar" and everything ticked; with it, and with the links put back = "Enviado em 19/10/2026"; attachments: empenho, Termo 3279400 and Proposta 3321673.
