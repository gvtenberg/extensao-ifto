# One window frame and one set of colours (quadro-unico-e-cores)

**Sections**: 1. Goal · 2. Out of scope · 3. Decisions to confirm · 4. Decided rules · 5. What changes · 6. Stages · 7. Manual tests

- **Status:** done (all 6 stages, 04/12/2026)
- **Requested on:** 04/12/2026 · **Deadline or priority:** after the round v0.43.0 is merged; user: "keep the system as standardized as possible"
- **Version:** v0.43.0 (coded as 0.44.0 on 04/12/2026 and renumbered into the open round v0.43.0, so the pull request check accepts it)
- **Origin:** Opus review of 04/12/2026 (critique + normalize), findings 1–9 and 14–20; line "Pending from the review of 04/12/2026" in `melhorias-futuras.md`.

## 1. Goal (what for)

Every extension window, on the SEI and on other sites, looks and behaves the same (one frame, one set of colours, same buttons, keyboard focus visible), so nothing looks like it came from another extension. Done when `npm run conferir-cores` (stage 1) finds no colour outside the shared list and every window opens with the same frame.

## 2. Out of scope

- New features or new texts (wording review stays a separate pending item in `melhorias-futuras.md`).
- Moving windows to new places: each window keeps its default place and behaviour (D3).
- Font on pages of other sites (D9): windows over the SEI and other sites keep the system font.
- The extension bar and the items of the SEI document menu do not become windows (D10): only tag, colours and font.

## 3. Decisions to confirm

None open: all answered on 04/12/2026 (below).

- [x] D1 – How to build the frame? **(a) new module `comum/quadro.js`** (frame, IFTO tag, ×, –, Esc, focus on open, colour list), used on the SEI and other sites; `sites/sei/sicaf-janela.js` uses it inside. Each window migrates in its stage.
- [x] D2 – Which look? **Like the SICAF window, lighter:** white background, 1 px green border (#1E5E33), 8 px corners, bold title with the IFTO tag, "–" and "×" on the right, thin line (#E2E6E3) above the buttons.
- [x] D3 – Place and behaviour? **Unchanged**: editor box stays bottom right, signature list keeps remembering its position, review panel stays on the left. Only frame, buttons and colours change.
- [x] D4 – Sizes on windows over pages: **buttons 32 px; × and – 28 × 28 px.** Extension pages (icon window, settings) keep 44 px.
- [x] D5 – One main (filled green) button per window. **In the editor notice box all buttons are outlined** (no filled green there).
- [x] D6 – "Apagar todos os dados da extensão": **danger style (red outline)** and the "Cópia das configurações" block moves **above** "Dados da extensão".
- [x] D7 – Framed cards: **plain lists with a thin line between items everywhere** (SICAF notes, director's list, Compras IFTO, drag files); the click on a line still marks/unmarks the note.
- [x] D8 – Font: **include IBM Plex Sans in the extension** (licence SIL OFL) …
- [x] D9 – … **only on the extension's own pages** (icon window and settings). Windows over the SEI and other sites use the system font, so no site can notice the extension through the font file (no `web_accessible_resources` for it).
- [x] D10 – Extension bar, editor notice box and SEI document-menu items: **same IFTO tag, colours and font rule**; the editor box uses the frame (it is a window).
- [x] D12 – Notices of what the extension did on the SEI document form ("Incluir Documento", own SEI documents and external ones: "data de hoje marcada", "nível de acesso Público", duplicated document filled, etc.; `avisarNoFormulario` in `comum/documento-externo.js`, level `feito`, green today): **alert colour, yellowish, from the palette already used** (`--pendente` text on `--pendente-fundo` band, like the level `dica`), user 04/12/2026. Errors stay red.
- [x] D11 – Alerts (SEI version warning, "Assinar mesmo assim?"): **standard frame + yellow (or red) band inside**, like the notices of the SICAF window; no more orange or coloured borders.

## 4. Decided rules

- One frame for every extension window: `comum/quadro.js`. A new window never writes its own frame CSS.
- One colour list (CSS variables), defined once in `comum/quadro.js` and copied in `comum/estilo.css`; a test fails if they differ:
  - `--marca` #1E5E33 (main button, tag, border), `--texto` #1B2420, `--texto-2` #5B6660, `--linha` #E2E6E3, `--fundo` #F5F6F4, `--cartao` #FFFFFF,
  - `--erro` #9B1C1C with band `--erro-fundo` #FDE7E4; `--pendente` #7A4B00 with band `--pendente-fundo` #FFF1D6; `--ok` #1E5E33 with band `--ok-fundo` #E7F2EA.
  - Exact band values are chosen in stage 1 among today's ones (no new colour).
- Visible keyboard focus everywhere: `:focus-visible { outline: 2px solid var(--marca); outline-offset: 2px }`.
- `:disabled` = opacity .55, normal cursor.
- Buttons: main = filled green (one per window, none in the editor notice box); secondary = white with green outline; danger = red outline (`--erro`).
- IFTO tag: text "IFTO", 10 px bold, white on `--marca`, padding 1px 4px, corner 4 px. Never "Extensão IFTO" as the tag text.
- Notices on the SEI document form of what the extension did (level `feito`): yellow band (`--pendente-fundo`, text `--pendente`), same as `dica` (D12).
- Lists inside windows: plain, thin line between items, no frames (`docs/padrao-visual.md`).
- Every window keeps the top rules: movable (`comum/janela-movel.js`), "–" when it can be big, ×/Esc/"Fechar"/"Cancelar" stop its flow (`aoCancelar`), focus goes into the window when it opens (so Esc works).

## 5. What changes

- **Sites and pages:** SEI (all windows), Compras.gov.br, Simples Nacional, Contratos.gov.br; the icon window and the settings page.
- **Data:** none read or written; no new permission. The font is only in the extension's own pages.
- **Screens:** every extension window (same frame); settings page (danger button, block order, card titles `h3`); icon window (one green button: "Configurações" becomes secondary).
- **Likely code files:**
  - new: `comum/quadro.js`, `fontes/` (IBM Plex Sans, regular and semibold, `.woff2`, with `OFL.txt`), `scripts/conferir-cores.js` (`npm run conferir-cores`), tests `testes/quadro.test.js`;
  - SEI: `sites/sei/sicaf-janela.js` (uses the frame; its own `arrastar` gives way to `janelaMovel`), `caixa-editor.js`, `painel-revisao.js`, `salvamento-automatico.js` (Diferenças), `janela-assinar.js`, `todas-as-paginas.js`, `lista-assinaturas.js` (its own `permitirArrastar` gives way to `janelaMovel`, position memory kept), `lista-direcao.js`, `cnpj-selecionado.js`, `barra-extensao.js`, `comum/documento-externo.js` (`avisarNoFormulario` colours, D12), card lists in `sicaf.js`, `compras-ifto.js`, `arrastar-arquivos.js`;
  - other sites: `comum/aviso-do-site.js`, `sites/compras/aviso.js`, `sites/contratos/quadro-contratos.js`, `instrumento-cobranca.js`, `instrumento-cobranca-preencher.js`;
  - extension pages: `comum/estilo.css`, `janela/index.html`, `configuracoes/index.html`, `configuracoes/index.js` (console lines `Extensão IFTO:` on errors);
  - `manifest.json` (the frame in every content-script group that opens a window; `fundo/` injection lists), `docs/padrao-visual.md`, `README.md` only if something visible to users changes in the manual.

## 6. Stages

Each stage fits in a short conversation (`/etapa quadro-unico-e-cores <n>`) and ends with tests, version and commit. Windows migrate one group per stage, so a problem shows up in one place only (`nao-quebrar-o-que-funciona`).

- [x] Stage 1 – **Base:** `comum/quadro.js` (colour list, frame CSS, `criarQuadro({ titulo, recolher, aoCancelar })` with tag, –, ×, Esc, focus on open, `janelaMovel`); `comum/estilo.css` with the same variables, `--erro`, `:disabled`, `:focus-visible`; IBM Plex Sans in `fontes/` with `@font-face` only in `estilo.css`; `scripts/conferir-cores.js` listing colours written outside the list (report only, no failure yet). Tests: same values in both files, frame pieces present. No window changes yet.
- [x] Stage 2 – **SEI windows of `janela.abrir`** (`sites/sei/sicaf-janela.js`: SICAF, Simples, IC, CNPJ selected, Compras IFTO, drag files, Ordens Bancárias, Folha): use the frame; drop the copy of `arrastar`; one main button per window. Manual test on the SICAF and IC windows.
- [x] Stage 3 – **Lists instead of cards** inside those windows (`sicaf.js`, `compras-ifto.js`, `arrastar-arquivos.js`) and in `lista-direcao.js`; the click on the line still marks/unmarks.
- [x] Stage 4 – **Other SEI windows:** editor notice box (`caixa-editor.js`, buttons outlined), review panel, "Diferenças", "Assinar mesmo assim?" and SEI version warning (yellow band inside), signature list panel (keeps position memory; its `permitirArrastar` gives way to `janelaMovel`), extension bar and document-menu items (tag and colours); notices of the SEI document form (`avisarNoFormulario`, level `feito`) in yellow (D12).
- [x] Stage 5 – **Other sites:** `comum/aviso-do-site.js`, `sites/compras/aviso.js`, `quadro-contratos.js`, "Salvar este contrato?", "Preenchendo o cadastro…" use the frame (injected with `comum/quadro.js`).
- [x] Stage 6 – **Extension pages and closing:** icon window (one green button), settings (danger button, "Cópia" above "Dados", `h3` card titles, console lines), `conferir-cores` now fails on any stray colour (added to `npm test`), `docs/padrao-visual.md` and `docs/regras/` updated, this spec to `feitas/`.

## 7. Manual tests

Each stage's tests go to `TESTES-PENDENTES.md` (numbers T…, in Portuguese). Main checks: every window opens with the same frame; drag by the title; "–" collapses; × and Esc close and stop the flow; Tab shows a green outline; only one filled green button per window; no colour or border different from the others.
