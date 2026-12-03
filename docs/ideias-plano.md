# Ideas: suggested order, other sites, distribution

**Sections**: Suggested order (to confirm with the user) · Other sites (fill in and capture data) · Distribution

Continuation of `ideias.md` (one line each; **[spec]** = already has a spec).

## Suggested order (to confirm with the user)

1. Extension base and SEI improvements (replacing SEI++, which stopped working on the IFTO SEI): New document button, pre-filled external document, drag files with the type recognized **[spec]** → `specs/base-e-sei.md`
   - Process types and checklists (stage 4 taken out of `specs/base-e-sei.md` on 18/11/2026): waits for D8 there (does a new invoice restart the checklist?).
   - Default external document type per process (18/11/2026, user): a settings rule with the process number and its default type (e.g. the ~5 contract-oversight processes with dedicated labour, where almost every external document is "Demonstrativo"). Fits with D14 of `specs/base-e-sei.md`; to plan.
   - Add files directly to a SEI 5 process (12/11/2026): already stage 3 of the spec ("Arrastar arquivos"). An IFTO colleague managed this in their own extension on SEI 5: ask for the extension's name or address and note it in `referencias/` before stage 3.
   - Later: **automatic PDF compression** inside the extension (26/10/2026): compress, compare sizes, report how much is saved on the Rectorate file server, and show the original and compressed PDF side by side so the user sees the quality difference and picks one. Mandatory above 10 MB. Preferably without sending the file to outside sites (D13 of the spec).
   - **Payment documents (CGOC)**: done (T36 passed 19/11/2026; spec in `specs/feitas/documentos-pagamento.md`, rules in `regras/sei.md`). Ideas left:
     - Later, after the automatic SICAF (13/11/2026): **invoice type checks** — materials invoice: ateste must be "Ateste Fatura Materiais" and the Folha must have the "Comprovante SUAP" column; services invoice: ateste must be "Ateste Fatura Serviços" and the Folha has no "Comprovante SUAP" column. Warn when they do not match.
     - Later (13/11/2026): **forwarding deadline warning** — materials invoices: forward by about day 25 of the month (IFTO and federal systems must record the asset/stock entry in the same month); services invoices: by about day 22 (Finance needs time to pay the taxes on time). Warn when forwarding after the date ("most" invoices: the user decides; exact days to confirm).
     - Later (13/11/2026): **RANFS for services from another municipality** — a services invoice from a city other than Palmas almost always needs a RANFS, whose data must match the invoice exactly; check that it exists and compare. Waiting for a RANFS sample from the user.
     - **[spec]** `specs/folha-encaminhamento.md` (03/12/2026). After the automatic SICAF (13/11/2026): **the extension makes and fills the Folha de Encaminhamento** (CGOC) from the invoices, atestes, Sicaf, Consulta and empenhos in the tree, to avoid typing errors. Table per company: invoice number, invoice SEI number, period, ateste, SICAF, Simples Nacional, empenho and its SEI number. Samples: `ferramentas-de-teste/paginas-sei/SEI-folha-encaminhamento-1.html` (materials) and `-2.html` (services).
     - Later: attach the other PDFs automatically: TCU consolidated lookup (instead of the Simples in some processes; ask the user when).
     - **[spec]** Instrumento de Cobrança (Contratos.gov.br) registered and attached: `specs/instrumento-cobranca.md` (filling the form: `specs/instrumento-cobranca-preencher.md`). Left for later: "Importar XML NFe" (button on the site's list page; needs the invoice XML, so more steps; not tested by the user yet); contract IDs read from the main system through an API.
     - **[spec]** Switch UASG on Contratos.gov.br when the CNPJ search finds no contract ("Trocar UASG", UASG list in the settings): `specs/trocar-uasg-contratos.md` (03/12/2026).
     - **[spec]** Empenho substitutivo de contrato (find or create, add Campus Palmas): `specs/empenho-substitutivo.md`, after the Instrumento de Cobrança.
     - Later (24/11/2026, user): **issue an empenho** (laborious today) and **top up an empenho** (simpler): first the credit breakdown (detalhamento de crédito) in SIAFI, then issue/top up in Contratos.gov.br; help with all of it. When issuing, remind the person to tick the "substitutivo de contrato" option.
     - Later (24/11/2026, user): **Finance**: help the financeiro module of Contratos.gov.br (invoice and empenho data in the appropriation, sent to SIAFI). Details to learn from Finance, who will also use the extension.
     - Later (24/11/2026, user): **links to the main systems** (SIAFI, Contratos.gov, SCDP…; several departments use them): each person chooses in the settings which links to see (and may add others) and where: extension bar in the SEI or icon window.
     - Later (23/11/2026, user): **late invoice warning** for continuing contracts. Most are billed monthly, each around its own day; sometimes the inspector is on vacation, the substitute is not told and nobody certifies the invoice. Warn the CGOC when a contract's invoice/bill of the month has not arrived or been certified by the expected date. To plan: expected day per contract (typed, or learned from earlier ICs), where the extension looks and where the warning appears.
     - Later: show the three-document button only for some process types (the user will say which).
   - **Search institutional documents** (17/11/2026, user): a search box in the extension (icon window) for manuals, normative ordinances and instructions, ODP, PDI and any institutional document published in the SEI (preferred) or on the IFTO site; search by the document name or words inside it; show the SEI link (or IFTO link). Suggestions to discuss when planning: (a) a curated list kept in a new tab of the system spreadsheet (title, type, number/year, keywords, SEI link, IFTO link, in force or revoked), fast and free, maintained by CGOC; (b) for words inside the text, open the SEI's own search (logged in) already filled, instead of the extension indexing PDFs; (c) search ignoring accents and capitals, with synonyms of acronyms (ODP, PDI, IN, PN); (d) show type, number, date and a "revoked" warning; favorites; (e) prefer links that open for any IFTO colleague (public/external access link), IFTO site as fallback.
   - **Standard profiles per SEI unit** (12/11/2026): Director-General, Contracts, Procurement etc., each with its own features on by default, recognized by the unit open in the SEI (`#lnkInfraUnidade`). The first profile feature is the signature list (Director-General).
2. Google login and reading the system spreadsheet (without login, only the SEI improvements).
3. Commitment note request in the SEI: fill the document with the text the system already builds (system v0.43.0; rules in `../sistema-orcamento-ifto/docs/regras/solicitacao-empenho.md`). Depends on the system's test T40 ("Colar no SEI").
4. Recording invoices paid per demand (feeds "liquidado" per demand and, later, the system's financial module). Decided on 19/10/2026: right after the commitment note request, after manual tests. Requires writing to the spreadsheet.

## Other sites (fill in and capture data)

- Contracts (Comprasnet Contratos).
- Purchases part 3 of the system: read the price-registration balances from Comprasnet pages (one option; the others are TG and some public Comprasnet service).
- SUAP.
- SIAFI.
- SICAF.
- Simples Nacional.

## Distribution

- Chrome version: free package without the store, done in v0.5.0 (`publicacao.md`, "Chrome version"). **[spec]** Chrome Web Store, unlisted, personal account (US$5 once; user, 18/11/2026): draft with step by step and privacy page in `specs/chrome-web-store.md`, to be planned better.
- **"What's new" between published versions** (19/11/2026, user): for each version published on GitHub (Releases), a list of the features added or removed compared with the previous published version (not commit by commit), in plain Portuguese for users, e.g. "adicionada opção para remover MINUTA de edital".
- When the extension leaves development: decide whether the "Procurar atualização" button leaves the icon window (12/11/2026).
- Mozilla "unlisted" signing via GitHub, with automatic updates: prepared in v0.1.1 and v0.1.2 (`publicacao.md`); the user still has to create the keys. Later, maybe, for campus colleagues. Colleagues currently use SEI Pro.
- **To plan (tests round 26/11/2026, user; run `/planejar` for each):**
  - Settings pages clearer, with folded explanations, and a new title for "Lista para a direção" on every page (T243).
  - Yellow warnings: new colour palette (T258).
  - Notices that close by themselves: a bar on top that starts full and shrinks until the notice closes; pauses with the mouse over it; "×" closes now; only for success notices (errors and questions stay) (T259, T267).
  - Simpler GitHub test cards: only version, commit and where (T262).
  - Screen in the settings to see and edit the unit data the extension saved (timbre, footer, signature) (T267).
- **[spec]** `specs/folha-encaminhamento.md`. Fatura and Nota fiscal: also add the "Folha de Encaminhamento" (and a real Instrumento de Cobrança, see `specs/instrumento-cobranca.md`), not only the blank Anexo (26/11/2026, user: later).
- SEI background colour option (26/11/2026, user).
- Make the project follow the LGPD (Brazil's data protection law) (#355, 26/11/2026).

- SICAF without opening a tab, reusing a valid gov.br session (01/12/2026, user): needs the network requests of the SICAF pages first (one-time codes per step); the Simples Nacional cannot (hCaptcha).
- Screen readers (01/12/2026, user): adjust the extension's windows, buttons and settings for people who use a screen reader.
- Search field in the settings page (01/12/2026, user): always on screen, whatever menu is open; finds any setting in any menu and jumps to it. Reads the texts already on the page, so new settings are found without changing the search; the text found is highlighted in yellow; ignores accents and capitals ("orcamento" finds "Orçamento"); nothing found shows "Nenhuma configuração com esse nome".
- Instrumento de Cobrança filled right after saving the contract (02/12/2026, user): when the "Salvar este contrato?" box on the Contratos.gov.br create page is saved (path "Abrir Contratos.gov.br" + CNPJ search), fill the form at once with the note data, as the "Cadastrar" button does. Today it only saves the contract: no note data was prepared for that path.
