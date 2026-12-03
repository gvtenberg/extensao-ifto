# Contratos.gov.br: contracts of type Empenho (evidence for stage 4d)

**Sections**: Saved pages · 1. Contract list searched by empenho · 2. Modal "Minutas de Empenho Substitutivas de Contrato" · 3. Minutas de empenho (Gestão orçamentária) · States of an empenho

Evidence for stage 4d of `instrumento-cobranca-preencher.md` (F15, F22–F24), saved by the user on 03/12/2026. A material invoice ("Ateste Fatura Material") is paid by an empenho that must first become a "contrato do tipo Empenho" (empenho substitutivo de contrato); only then it has a contract ID and an IC can be created.

## Saved pages

In `ferramentas-de-teste/paginas-contratos-ic-2026-12/` (never in git; they hold a session token): `contratos-pesquisa-empenho.html`, `minutas-empenho-substitutivas-de-contrato.html`, `contratos-pesquisa-empenhos-modulo-gestao-orcamentaria.html`.

## 1. Contract list searched by empenho

- Same list as the CNPJ search (`/gescon/contrato`, `#crudTable`, "Pesquisar" box `#crudTable_filter input[type=search]`); the search text is the empenho in long form (`2026NE000105`).
- Columns: Número do instrumento (= the empenho number), Fornecedor ("CNPJ - NAME…"), Vig. Início, Vig. Fim, Valor Global, Núm. Parcelas, Valor Parcela, Antecipa Gov, Atualizado em, Data Encerramento, Ações. Contract ID in the link `/gescon/contrato/<id>`.
- **The same empenho number appears for several suppliers** (sample: 2026NE000105 three times, three CNPJs): each campus (UG emitente) numbers its own empenhos. Match = empenho number **and** the invoice CNPJ.
- Only empenhos that already became contracts appear here.

## 2. Modal "Minutas de Empenho Substitutivas de Contrato"

- Opened by the list's button "Criar Contratos do tipo Empenho" (`data-target="#modal-lista-minutas-empenho-forca-contrato"`, `abrirModalCriarContratoTipoEmpenho` only toggles it): **the rows are already in the list page HTML** (no extra request).
- Columns: Número do empenho, CNPJ do fornecedor, Nome do fornecedor, Data de Emissão, Valor do Empenho. Each row has a checkbox `input.minuta-check[name="minuta[]"]` whose value is the minuta ID; clicking the row toggles it.
- Button `#submeter-dados` "Criar Contrato(s) do tipo Empenho" submits `#form_criar_contratos_tipo_empenho` (POST `/gescon/contrato/contrato-tipo-empenho`): **writes to the official system** (F22: the person clicks).
- The list also has "Inserir Instrumento de Cobrança" for several checked contracts of the same supplier (`/gescon/contrato/<id>/criar-ic-multiplos-contratos`): out of 4d (F24).

## 3. Minutas de empenho (Gestão orçamentária)

- Page `https://contratos.comprasnet.gov.br/empenho/minuta` (remove filters, search the empenho number); `#crudTable`, minuta ID in `/empenho/minuta/<id>`.
- Columns: Unidade da Minuta do Empenho, **Unidade Emitente do Empenho** ("158336 - IFTO/CAMPUS PALMAS"), UASG Compra, Modalidade, Tipo de Minuta, Número/Ano da Compra, Mensagem SIAFI (= empenho number), Situação, Atualizado em, Ações. Same number for several campuses: filter by Unidade Emitente 158336.
- "Ações" dropdown (`button.dropdown-toggle[title="Mais"]`): "Definir substitutivo de contrato" or "Remover substitutivo de contrato" (`/empenho/minuta/<id>/toogleforcacontrato`, writes). Disabled option = `href="#"` with `class="disabled"`.

## States of an empenho

| Seen on page 3 | Meaning | Next step (F22, F23: the person clicks) |
|---|---|---|
| "Definir substitutivo" active | not a substitutivo yet | define it, then the modal (page 2) |
| "Definir substitutivo" disabled | used in a regular contract | not a material empenho: CNPJ search (F14) |
| "Remover substitutivo" active | substitutivo, contract not created | modal; not in the modal: remove and define again |
| "Remover substitutivo" disabled | already a contract | page 1 (search again) |
| not found | wrong number or site problem | warn; the person checks |
