# Ordens Bancárias into SEI processes (Finance, CEF)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stages 1–4 coded (v0.43.0, round `rodada/v0.43.0`, 04/12/2026); next: the user runs the critical test T439, then stage 5 (first save the process page with "Concluir Processo" as evidence)
- **Requested on:** 04/12/2026 · **Deadline or priority:** first feature for Finance (CEF)
- **Planned version:** next free middle number at stage 1 (master is 0.42.0; local rounds already use up to v0.47.x: check `git branch --list 'rodada/*'`)

## 1. Goal (what for)

Finance (unit `CEF/DAP/PAL/REI/IFTO`, Coordenação de Execução Financeira) prints each Ordem Bancária (OB) from SIAFI to PDF and must attach each one to its own SEI process, then conclude the process in the unit. The extension gets a window, like the director's list (`regras/lista-direcao.md`), where the person adds several OB PDFs at once; the extension reads each PDF, opens its process, includes it as an "Ordem Bancária" (in the blank one already there or in a new one) and helps conclude the processes. It worked when every PDF is in its process with the right tree name and the processes are concluded in CEF.

## 2. Out of scope

- Reopening or sending processes; signing; any other document type.
- Reading the OB from SIAFI directly (the person still prints the PDF).
- Scanned PDFs (image only): "Não consegui ler este PDF" (reason in the console).
- The financeiro module of Contratos.gov.br (separate idea in `ideias-plano.md`).

## 3. Decisions to confirm

None open (all answered in the chat on 04/12/2026, recorded in section 4).

## 4. Decided rules

Sources: the 11 sample PDFs in `ferramentas-de-teste/documentos-externos-sei/` (SIAFI "CONOB – Consulta Ordem Bancária", "Microsoft: Print To PDF", 1 page, text) and the saved pages `paginas-sei/SEI - 23236.019425_2022-48.html` and `paginas-sei/documento-externo-criado-por-outra-unidade.html` (blank OB created by CEF, seen from CGOC with the process closed there); `SEI - 23236.019425_2022-48-aberto-cgoc.html` (same process reopened in CGOC).

**Reading the PDFs**
- **D1 Start:** bar button (`ExtensaoIFTO.barra`) "Ordens Bancárias" opens the extension window (`janela.abrir`, movable, `aoCancelar` stops the flow and erases what it saved). PDFs go in with an "Escolher arquivos" button (several at once) **and** by dragging them onto the window; more can be added before starting.
- **D2 Who:** setting like the other unit features: **Automática** (default) = only in `CEF/DAP/PAL/REI/IFTO`; **Sempre ligada** = any unit; **Desligada** = nowhere. No Google login needed.
- **D3 Fields:** `PROCESSO : 23236.019425/2022-48`, `NUMERO : 2026OB000627` (OB), `FAVORECIDO : 34779102/0001-79 - C M S MATOS LTDA` (name after the CNPJ/CPF), `PAGAMENTO DA NF: 1299,` in OBSERVACAO (NF = text after "NF:" up to the comma, kept as written, e.g. "008.724.752"). The PDF repeats the screen header: use the first value. No process number = line in red.
- **D4 Company name:** remove the endings LTDA, LTDA., S/A, SA, S.A., ME, EPP, EIRELI and a lone last letter cut by SIAFI ("… EMPRESARIAL L" → "… EMPRESARIAL"), repeatedly. Examples: "C M S MATOS", "PRIMASOFT INFORMATICA", "BANCO DO BRASIL".
- **D5 Tree name:** `<name> - NF <nf>` ("C M S MATOS - NF 1299"). **Without NF** (user, 04/12/2026): if OBSERVACAO has "PAGAMENTO DA <n>ª … PARCELA" (e.g. OB 2026OB000673, PRONATEC grants: "PAGAMENTO DA 11ª (DÉCIMA PRIMEIRA) PARCELA DAS BOLSAS…"), the name is "REF PAGAMENTO 11ª PARCELA" (the number in words in parentheses and the rest of the sentence are dropped; no company name); otherwise `<name> - OB <ob>`. Editable in the window; 50-letter limit (`sicaf.nomeNaArvore` rule).
- **D6 Same OB twice** ("… LTDA.pdf" and "… LTDA (2).pdf"): the copy stays listed, unchecked (user); every OB has a checkbox.

**Checking each process (before writing)**
- **D7 Process open in the unit:** the SEI only allows adding a document or attaching a file to a blank one while the process is open in the current unit (user, 04/12/2026: a blank document in a process concluded in the unit cannot get its file until the process is reopened). Open = the process node of the tree has the action "Incluir Documento" (closed shows only "Consultar Processo"). Not found or not open: not sent, red line "O processo não está aberto nesta unidade"; the others go normally. The extension never reopens a process.
- **D8 Blank document:** a blank "Ordem Bancária" (icon `documento_sem_conteudo`) whose tree name has the **same NF number** (only digits compared, leading zeros ignored). Without NF: a blank whose name has the same installment ("11ª PARCELA" or "PARCELA 11"), else the same OB number, else a new document. Closed folders read too (`menuDocumento.arvoreCompleta`). It must have "Consultar/Alterar Documento Externo" in its tree actions **and** have been created by the current unit: the SEI attaches only to blank documents of the same unit, but with the process open in both units the tree shows "Consultar/Alterar" to the other unit too (saved pages, 04/12/2026), so the tree is not enough. Check: open its Alterar page (read only, GET) and compare `hdnIdUnidadeGeradoraProtocolo` (creating unit, e.g. 110000228) with `infra_unidade_atual` (current unit, e.g. 110000225 in CGOC). If the SEI still refuses the save, the line shows the SEI's message.
- **D9 Blank of another unit:** create a new one and warn "O documento vazio 3400572 foi criado por outra unidade; criei um novo. Peça à unidade que o criou para excluí-lo."
- **D10 Two usable blanks with the same NF:** use the first in the tree, with a warning.
- **D11 Already has an "Ordem Bancária" WITH file for the same NF:** confirm mode asks "Já existe a Ordem Bancária da NF 1299 com arquivo neste processo. Incluir mesmo assim?"; automatic mode skips it with a warning.

**Writing**
- **D12 Blank found:** only the file is added, the blank's name, date and fields are kept (`seiPedidos.anexarAoExterno` › `alterarExterno`). **No blank:** new external document (`seiPedidos.incluirExternos`): type "Ordem Bancária", date **today**, **no Número**, Nato-digital, Público, tree name from D5.
- **D13 Confirm mode (default, setting "Incluir sem pedir confirmação" off):** **one stop per OB** (two OBs of one process = two stops). The extension opens the stop's process in the SEI page (quick search, as `lista-assinaturas.js`; state kept so the window survives the reload) and the window shows the OB data (company, NF, OB, value, tree name editable, blank found / will create / warnings) with "Incluir", "Pular", Anterior/Próximo. After "Incluir" it **stays** on the process showing the new document, with "Concluir processo e ir para o próximo" (when auto-conclude is off) and "Próximo".
- **D14 Automatic mode (setting on, off by default):** the window lists every PDF with its status (D7–D11) and one click "Incluir todas" includes them without opening the processes, one at a time, with Parar (time limits as `incluirNaJanela`). Then Anterior/Próximo open each included document for viewing.
- **D15 Concluding:** setting "Concluir os processos depois de incluir" (off by default). A process is concluded only **after its last OB** is included and only if all its OBs were included without error; before that the button says "Falta incluir a OB 670 neste processo". With the setting off: "Concluir este processo" (per stop; the click confirms) and "Concluir todos" (only the processes the extension finished; asks once "Concluir 7 processos nesta unidade?"). Concluding only closes the process in the current unit (the SEI's "Concluir Processo"). Note in the settings: after concluding, the attached file can no longer be changed.
- **D16 Summary:** one line per PDF: "incluída no documento vazio 3412345", "criada (3412399)", "não enviada: <motivo>", "processo concluído"; each process number is a link.
- **D17 Console:** `Extensão IFTO: Ordens Bancárias: …` lines for each step (file read, fields found, process id, open or not, blank found or why not usable, SEI answer, conclude answer, why it failed).
- **D18 OB PDF dragged onto the tree** (user, 04/12/2026; the user already has a personal rule "OB" at the start of the file name = type "Ordem Bancária"): in the existing tree drag (`regras/sei-documentos.md`, v0.27.1), a PDF whose text is a SIAFI OB (D3) gets type "Ordem Bancária" and the tree name from the PDF (D5) instead of the file name, and the blank of the same NF is reused (D8; same unit and open-process checks, D7). OB of another process: warning on the line "Esta OB é do processo 23236.…" and not sent unless the person confirms. Other files: unchanged.

## 5. What changes

- Sites and pages: `sei.ifto.edu.br` only. Writes to SEI: external documents and "Concluir Processo", in the processes listed, after the person's click (confirm mode) or the settings they turned on (automatic).
- Data read: the PDFs (in the browser, `pdfTexto`); SEI quick search (number → process) and the process tree.
- Extension screens: bar button, window (list, files, drag, editable names, Incluir/Pular/Anterior/Próximo, Concluir este/todos, Parar, summary); options page: the unit setting (D2) and the two on/off settings (D14, D15).
- Likely code files: `comum/ordem-bancaria.js` (pure rules), `sites/sei/ordem-bancaria.js` (button, window, SEI steps), `comum/sei.js` (`UNIDADE_CEF`), options page, `manifest.json`, `testes/`. Reuse: `pdf-texto.js`, `sicaf-janela.js`, `janela-movel.js`, `barra-extensao.js`, `sei-pedidos.js` (`incluirExternos`, `anexarAoExterno`, `incluirNaJanela`), `menu-documento` (`arvoreCompleta`), `lista-assinaturas.js` (quick search, Anterior/Próximo, saved state), the unit-setting code of `compras-ifto`/`formatacaoAgu`.

## 6. Stages

- [x] Stage 1 – Pure rules `comum/ordem-bancaria.js` + Node tests: fields from the PDF text **as pdf.js gives it** (fixtures = short excerpts in `testes/`, never the real files), D4, D5, D6, NF match and blank choice from tree nodes and actions (D7–D11), "last OB of the process" (D15). Test: `npm test`.
- [x] Stage 2 – Settings (D2, D14, D15 switches only), bar button and window (D1): add PDFs, read them, list process / OB / tree name / warnings. Read only. Test: CEF, the 11 sample PDFs.
- [x] Stage 3 – Confirm mode, read only part: open each OB's process (quick search, saved state, Anterior/Próximo/Pular), check D7–D11 and show it. Test: process with a CEF blank, with another unit's blank, not open in the unit.
- [x] Stage 4 – Confirm mode writing: "Incluir" (D12), stay to check, D11 question, summary (D16), console (D17). **Critical test** (first real write).
- [ ] Stage 5 – Concluding (D15): buttons and auto-conclude. Before coding, save the process page with "Concluir Processo" (evidence of the SEI request). Critical test.
- [ ] Stage 6 – Automatic mode (D14): "Incluir todas" without opening processes, Parar, then Anterior/Próximo viewer.
- [ ] Stage 7 – OB PDF dragged onto the tree (D18), reusing stages 1 and 4. Test: drag an OB PDF onto a process with a CEF blank of the same NF.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Critical: stages 4 and 5 (write to SEI).
