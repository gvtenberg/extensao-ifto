# Console messages in every feature

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** stage 1 done (v0.44.0, T485); stages 2–5 coded in round v0.49.0 (T523–T527); open: add `comum/registro.js` to the `manifest.json` content-script groups that lack it, then switch the files marked "comum/registro.js ainda não está neste grupo" from `console.*` to `registro.criar`
- **Requested on:** 03/12/2026 (planned 05/12/2026) · **Deadline or priority:** urgent
- **Planned version:** stage 1 = 0.44.0 (with the cleanups, `rodada/v0.44.0`); stages 2–5 = 0.45.0 (own round `rodada/v0.45.0`, after v0.44.0 is merged; user, 05/12/2026). Order in round v0.44.0 (05/12/2026, user): 1) `dividir-sicaf-sei`; 2) `mensagens-console` stage 1 (`comum/registro.js`); 3) `juntar-pedir-ao-fundo`; 4) `ordens-bancarias-conclusao` (moved into this round by the review); 5) `juntar-arvore-e-quadros`; then round v0.45.0 (user, 05/12/2026): `mensagens-console` stages 2–5, after v0.44.0 is merged. Start only after round v0.43.3 is merged (it also changes `sites/sei/sicaf.js` and `caixa-editor.js`).

## 1. Goal (what for)

Every feature writes `Extensão IFTO: …` lines to the browser console (step, data used, the site's answer and, above all, why it failed), so the user can copy them into the chat and errors are fixed without guessing. Today 37 of 112 code files do it; 75 write nothing.

## 2. Out of scope

- No change to what the features do or show on the page (only console lines and the diagnostic button).
- No sending of lines anywhere (no server, no e-mail): the user copies and pastes them.
- Rewording of the extension's texts (separate pending item).

## 3. Decisions to confirm

None open (all answered in the chat on 05/12/2026).

## 4. Decided rules

- R1 – Lines are **always** written to the console (no setting to turn them on). Short, one per step; every failure has a line with the reason.
- R2 – Data allowed: SEI process and document numbers, company CNPJ, values, dates, site names and the site's answer. **Never** passwords, keys, CPF or people's names.
- R3 – One shared helper (reuse): `comum/registro.js`, e.g. `const log = ExtensaoIFTO.registro('Ordens Bancárias')` → `log('passo', dado)`, `log.erro('motivo', erro)`. The existing `const log = (...) => console.log('Extensão IFTO: …')` in each file move to it.
- R4 – Pure rules in `comum/` (also run in Node by `npm test`) stay quiet: the page code (`sites/`) and the background (`fundo/`) that call them write the lines, including what the rule returned. Exception: a rule may return a "reason" text that the caller logs.
- R5 – The extension keeps the **last 200 lines always** (also with the checkbox off), in the browser's session memory (`storage.session`, erased when the browser closes).
- R6 – Settings, at the end, part "Avançado": checkbox **"Mostrar botão Copiar diagnóstico"**, off by default. On: the icon window shows **"Copiar diagnóstico"** and **"Apagar diagnóstico"**. Most people never see them.
- R7 – The copied text starts with the extension version and the browser (Firefox/Chrome), then the lines with time (hh:mm:ss) and site.
- R8 – Last stage: `npm run conferir` fails when a file in `sites/` or `fundo/` has no log line (list of exceptions for tiny files, if any, in the check itself).

- Review 05/12/2026 (Opus): `comum/registro.js` sends its lines to the background with a plain `runtime.sendMessage` and never logs its own send failures (no loop); it loads before `comum/recado-fundo.js`, which uses it.
- Review 05/12/2026 (Opus): world MAIN files (`editor-*`) and `func:` scripts cannot send messages: they only write `Extensão IFTO: …` to the console (not kept in the 200 lines).

## 5. What changes

- Sites and pages: all where the extension acts (SEI, SICAF, Simples Nacional, TCU, Compras.gov.br, Contratos.gov.br, Compras IFTO bridge, printing).
- Data read or written: none new; only the browser's session memory for the last 200 lines.
- Extension screens: settings ("Avançado" part, one checkbox); icon window (two buttons, only with the checkbox on).
- Likely code files: new `comum/registro.js`; `fundo/base.js` or `fundo/fundo.js` (receive and keep lines); `configuracoes/index.*`; `janela/index.*`; `comum/configuracoes.js` (new setting); then every file in `sites/` and `fundo/` without lines; `scripts/` check for R8.

## 6. Stages

Each stage: `npm test`, `npm run conferir`, `npm run testar-navegador`; stage 1 = 0.44.0, stages 2–5 = 0.45.0 (one round = one version, `AGENTS.md`).

- [x] Stage 1 – Helper `comum/registro.js`, keeping the last 200 lines (R5), setting + "Copiar diagnóstico"/"Apagar diagnóstico" (R6, R7); the existing `const log` files move to the helper. Test: turn the checkbox on, use Ordens Bancárias or Mudar UG, copy and paste.
- [x] Stage 2 – External sites: `fundo/busca-sicaf.js`, `busca-simples.js`, `copia-downloads.js`, `fundo.js`, `sites/compras-ifto/ponte.js`, `sites/contratos/quadro-contratos.js`, `sites/impressao/paisagem.js`, and the results of the rules they call (SICAF, Simples, TCU, IC). Test: one SICAF and one Simples search, lines in the console and in the copy.
- [x] Stage 3 – SEI features that create, sign or move documents: `documento-externo`, `documento-visualizar`, `lista-direcao` (+ `-atribuir`), `assinar-conferir`, `assinar-e-proximo`, `janela-assinar`, `lista-assinaturas-teclas`, `bloco-assinatura`, `botao-blocos-internos`, `dados-processo`, `data-documento`, `menu-copiar`, `pdf-texto`, `arvore-nomes`, `campo-senha` (no password in the lines). Test: include an external document and sign one in the list.
- [x] Stage 4 – SEI editor: `editor-*` (agu, caixas, digitacao, espacamento, estilos, numeracao, preencher, tabelas), `caixa-editor`, `salvamento-automatico`, `numeracao-caixas`, `numeracao-edital`, `minuta-edital`, `formatacao-agu`, `espacamento-documento`, `todos-os-estilos`, `tabelas`, `digitacao`. Test: open a document in the editor, auto-save and AGU formatting.
- [x] Stage 5 – The rest (`barra-extensao`, `todas-as-paginas`, any file left) and the guard in `npm run conferir` (R8); update `docs/convencoes.md` (point to the helper). Test: `npm run conferir` fails on a test file with no line.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Stage 1 has the only new screen: checkbox, two buttons, copied text with version and browser.
