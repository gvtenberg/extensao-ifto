# Instrumento de Cobrança: the Contratos.gov.br site

**Sections**: Samples · Login · Reaching the IC list · Unidades Descentralizadas · IC form fields · Still unknown

Part of `instrumento-cobranca.md` (decisions and stages live there). Read from pages saved on 01/12/2026, after the site update.

## Samples

- `ferramentas-de-teste/paginas-contratos-ic-2026-12/` (outside git); older folders are outdated (site updated in late Nov 2026). Two files saved on 01/12/2026 landed in the old folder `paginas-contratos-instrumento-cobranca/` (`Contratos.gov.br.html`, `Adicionar Instrumentos de cobrança __ Contratos.gov.br.html`): they count as new.
- SEI: `ferramentas-de-teste/paginas-sei/SEI - 23236.010039_2022-91.html`: the tree has "Anexo Instrumento de Cobrança NF nº 2026 1238 (3400100)" with the empty-document icon (`documento_sem_conteudo.svg`): the PDF of contract 144270's IC goes there.

- Invoice sample: `ferramentas-de-teste/notas-fiscais/NOTA_1238___IFTO_PALMAS.pdf` (NFS-e Palmas, RG Segurança, contract 11/2022, period OUTUBRO/2026, R$ 42.705,02, net R$ 31.836,60, Simples Não, INSS/IR/PIS-COFINS-CSLL/ISS withheld). Text PDF. The number is not printed as text: it is inside the 50-digit "Chave de Acesso da NFS-e Nacional" (positions 24–36 = 2026000001238 = year 2026 + number 1238), hence the tree name "NF nº 2026 1238".
- NFS-e de Palmas (user, 01/12/2026): IC "Número" = **1238** (only the sequential number); "Série" and "Chave NFE" stay **blank**.

## Login

- Not logged in: `https://contratos.comprasnet.gov.br/login` (`Entrar __ Contratos.gov.br.html`) → button `#acessogov` "Entrar com gov.br" → Gov.br page, same as the SICAF: "Certificado digital em nuvem" → SerproID → QR code page `serproid.serpro.gov.br/oauth/…` → user types the code → `https://contratos.comprasnet.gov.br/inicio` (`Contratos.gov.br.html`), UASG 158131.
- Two domains: `contratos.comprasnet.gov.br` (login, `gescon`) and `contratos.sistema.gov.br` (`meus-contratos`). The permission must cover both.
- Opening `…/meus-contratos/<id>/instrumento-cobranca/` directly may show the login page (instability during the update); clicking login opened it without a new login.

## Reaching the IC list

- Direct: `https://contratos.sistema.gov.br/meus-contratos/<id>/instrumento-cobranca/`.
- By menu: "Gestão contratual" → "Contratos" → "Remover Filtros" (`https://contratos.comprasnet.gov.br/gescon/contrato`); the search box takes empenho number, CNPJ, contract number, ID or company name (`pagina-pesquisa-contrato-pelo-id-144270.html`); the contract's gear button "Mais" opens its actions (`drop-down-opcoes-contrato.html`); "Instrumentos de Cobrança" = `https://contratos.comprasnet.gov.br/autenticarautomatica-v2?destino=meus-contratos%2F<id>%2Finstrumento-cobranca`. Usable to learn the ID from CNPJ, contract or empenho (D23).
- List: `Instrumentos de cobrança __ Contratos.gov.br.html`, `lista-ic-contrato-144270.html`. "Cadastrar instrumento de cobrança" → `…/<id>/instrumento-cobranca/create` (`Adicionar Instrumentos de cobrança __ Contratos.gov.br.html`, `abas-ic-contrato-144270.html`).

## Unidades Descentralizadas

Contracts of the empenho type (empenho substitutivo): before the IC, Campus Palmas must be a descentralized unit, otherwise Palmas' Finance cannot find the IC in the financeiro module.
- Actions menu "Unidades Descentralizadas" → `https://contratos.comprasnet.gov.br/gescon/contrato/<id>/contratounidadedescentralizada` (`Unidades Descentralizadas __ Contratos.gov.br.html`, `UnidadesDescentralizadas.html`). 144270 already has Palmas.
- Missing: "Adicionar unidades" → `…/contratounidadedescentralizada/create` (`Adicionar unidades __ Contratos.gov.br.html`) → type 158336 (`pagina-pesquisa-unidade-descentralizada-158336.html`) → pick "158336 - IFTO/CAMPUS PALMAS" → "Salvar e voltar". Writes to an official system: needs the user's confirmation (link with `empenho-substitutivo.md`).

## IC form fields

Form `…/create`, 6 tabs (`#tab_dados-basicos`, `#tab_itens`, `#tab_trd`, `#tab_outras-informacoes`, `#tab_tributacoes`, `#tab_liquidacao`); `*` = required. Every tab repeats the contract header (Unidade, Contrato, Fornecedor, Contratante, Amparo Legal, Nº Processo de Contratação, Vigência, Objeto): read-only, useful to check the contract and CNPJ. Hidden: `contrato_id`, `fornecedor_id`, `situacao=PEN`, `ugDescentralizada`, `dataLimiteDias=10`.

- **Dados básicos:** Unidade do Instrumento de Cobrança* (`unidade_id`, select; "158336 - IFTO/CAMPUS PALMAS" = value 9298) · Número Processo Sei (`processo`, came filled with 23235.005358/2021-11, the contracting process) · Tipo Lista (`tipolistafatura_id`: Fornecimento de bens, Locações, Pequenos credores, Prestação de serviços, Realização de obras, Vinculações específicas) · Tipo de Instrumento de Cobrança (`tipo_de_instrumento_de_cobranca_id`: Nota Fiscal Eletrônica, Nota Fiscal, Fatura, Apólice de Seguro, Boleto, Guia de Recolhimento, Multa, …) · Dt. Emissão* (`emissao`, dd/mm/aaaa) · Número* (`numero`) · Série (`serie`) · Chave NFE (`chave_nfe`) · Arquivo do Instrumento de Cobrança (`arquivo_do_instrumento_de_cobranca`, file).
- **Itens:** Glosa (`glosa`) · Descontar glosa do valor total? (`descontar_glosa`, Não/Sim) · Juros (`juros`) · Multa (`multa`) · Histórico do contrato* (`contratohistorico_id`: termos aditivos/apostilamentos with dates) · Itens do histórico* (`contratoitem_id`, filled after the histórico) · item rows: Item, Valor unitário*, Quantidade*, Valor total*, País de fabricação*.
- **TRD** (termo de recebimento definitivo): table Situação, Número, Valor of the TRD; checkbox "selecionar todos".
- **Outras informações:** Repactuação? (`repactuacao`, Não/Sim) · Referência* (`contratofaturasmesano`, repeatable: month/year) · Empenhos* (`contratofaturasempenhos`, repeatable) · Informações Complementares (`infcomplementar`) · Arquivo Complementar (file).
- **Tributações:** Optante pelo simples (`optante_simples`, Não/Sim) · tax rows (`contratofaturatributacao`, repeatable).
- **Liquidação:** Dt. Recebimento* (`protocolo`) · Dt. Liquidação de Despesa* (`ateste`) · Dt. Limite Pagamento* (`vencimento`) · Justificativa Dt. Limite Pagamento* (`justificativa_vencimento_id`: Art. 9º incisos I–V, Outra; "Outro:" text) · Atestado Por (`contratofaturaateste`, repeatable).
- Buttons: save (`_save_action=save_action_one`).

- **Repeatable groups** (`ic-preenchido-contrato-144270.html`): item row `contratofaturasitem[0][valorunitario_faturado|quantidade_faturado|valortotal_faturado|paisfabricacao_id]` ("Não se aplica"), with hidden `saldohistoricoitens_id`, `contratohistorico_id`, `quantidade`, `valorunitario` and the item text (e.g. "24015 - SERVIÇO DE VIGILÂNCIA ARMADA"); Referência `contratofaturasmesano[0][mesref|anoref|valorref]`; Empenhos `contratofaturasempenhos[0][empenho|subelemento|valorref]` (subelemento e.g. "03 - VIGILANCIA OSTENSIVA"). Hidden `valorfaturado`/`valorliquido` follow the items (42.705,02); `data_max_vencimento` is computed by the site (04/01/2027 for emission 11/11/2026?).
- "Copy outer HTML" does **not** keep typed values (only attributes): to see a filled form, use the read-only console line in the chat of 01/12/2026 or the "Ver" page.

## After filling: save, find, print

- "Criar Instrumento de Cobrança" → back to the list → filter Situação = Pendentes (`?situacao=PEN`, `ic-situacao-pendente.html`). List of one contract; columns Contrato, UG do Contrato, Fornecedor, Tipo Lista, Tipo de Instrumento, Número - Série, Dt. Limite de Pagamento, Valor, Situação, Ações. Old ICs from 2025 still "Pendente"; numbers written in many ways ("704", "00001202", "576.1"): compare without leading zeros, plus value.
- "Visualizar" = `…/meus-contratos/<id>/instrumento-cobranca/<ic>/show` (`detalhes-ic.html`; old folder: `Visualizar Instrumentos de cobrança __ Contratos.gov.br.html` and its printed `.pdf`). Shows every field, "Arquivo do Instrumento do Cobrança: Baixar Arquivo" (`/storage/contratofatura/…pdf`, the invoice uploaded), Editar, Excluir. Printer link = `window.print()`; the user saves to PDF and attaches it in the SEI.

## Sample filled IC (1238, contract 144270)

Read with the console line (`valores-ic-preenchido.json`, from the Edit page) and `detalhes-ic.html`: Unidade 158336 · Processo **23236.010039/2022-91** (payment process, replacing the prefilled contracting one) · Tipo Lista Prestação de serviços · Tipo Nota Fiscal · Número 1238 · Emissão 20/06/2026 (wrong: the unstable site changed the dates; correct = invoice date 11/11/2026) · Glosa, Juros, Multa 0,00 · one item, quantity 1, unit = total = 42.705,02, país Não se aplica · Repactuação Não · Referência 10/2026 (invoice "Período: OUTUBRO/2026") 42.705,02 · Empenho 2026NE000013 (list text "2026NE000013 - (UG 158336) - CNPJ - date - Saldo Empenho a Liquidar"), subelemento 03, 42.705,02 · Optante Não · Recebimento and Liquidação 17/11/2026 · Limite 02/12/2026 (= site's `data_max_vencimento`) · Tributações, Atestado Por, TRD, Informações Complementares: blank.

## Sample filled IC of materials (NF-e 64)

`visualizar-ic-preenchido-materiais.html` and `…Contratos.gov.br2.pdf` (old folder): Contrato = empenho 2026NE000176 (UG 158131, descentralizada 158336) · Tipo Lista Fornecimento de bens · Nota Fiscal Eletrônica · Número 64 · Emissão 13/10/2026 · R$ 1.079,00 · Processo 23236.023830/2025-11 · Recebimento = Liquidação 04/11/2026 · Empenhos: 2026NE000176 sub 26 (R$ 160,00) + sub 29 (R$ 919,00) · Referência 10/2026 · Optante Sim · Situação "Siafi Apropriado" (Doc. Origem Siafi 2026NP000322; exclusion not allowed).

## Still unknown

- Sub-fields of Tributações and Atestado Por (appear after their "+").
- Where each value comes from (D9): the user will describe.
