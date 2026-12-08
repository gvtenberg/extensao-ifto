# Automated browser tests: pages to save and cards not yet checked

**Sections**: Pages to save · Cards not yet checked

Moved from `testes-automaticos.md` on 07/12/2026 (nothing removed). Map and commands: `testes-automaticos.md`; single list of files still missing: `testes-automaticos-pendencias.md`.

## Pages to save

**06/12/2026:** the list of files still missing, the possible extension bugs, the tests that need a fix and the out-of-date cards are in `docs/testes-automaticos-pendencias.md`. Files saved by the user on 06/12/2026 (all used): `SEI - 23236.021491_2026-10.html`, `ateste-3400587.html`, `NOTA_1-SEI-3400582.pdf` (T431), `SEI_IFTO - 3412700 - Folha de Encaminhamento.html` (T392), `Nota-HM-3626.pdf`, `ateste-nota-HM-3384848.html` (T71, T404, T63). New test files of the round: `sei-editor-a*`, `sei-listas-b*`, `c*`, `g*`, `h*`, `contratos-ic-d*`, `e*`, `h*`, `sites-f*`, `sei-editor-h2` (letter = group of the agent).

Pages the automated tests need and that are not in `ferramentas-de-teste/` (the tests are skipped until they exist). Each stage adds its lines: site, click path, file name.

Save with Ctrl+S, "Página web completa", into `ferramentas-de-teste/paginas-sei/` (PDFs into `notas-fiscais/`). Stage 3 pages saved by the user on 05/12/2026 (all checked, usable): `documento-assinado-sem-extensao.html` (T132), `ateste-3403068.html` + `notas-fiscais/nota-965.pdf` (T369, process `SEI - 23236.010366_2024-12.html`), `incluir-documento-restrito.html` (T255), `processo-documento-outra-unidade.html` (T256), `depois-de-salvar-documento-externo.html` (T259, T316, T374, T375; the tree after saving; the SEI's POST reply is built by the test), `processo-folha-pendente.html` + `empenho-2026NE195.pdf` (T390, T393), `processo-sem-folha.html` (T395), `consultar-alterar-processo.html` (T218, T219, T224).

Also saved (05/12/2026): `enviar-processo-sei.html`, `janela-atribuir-processo.html`, `concluir-processo.html`, `pesquisar-dentro-do-processo.html` (search inside the current process), `pesquisa-sei.html`, `painel-de-controle.html`, `acessibilidade-sei.html`, `SEI - Lixeira.html`, `SEI - Marcadores.html`, `SEI - Textos Padrão da Unidade CGOC_GAC_DAP_PAL_REI_IFTO.html`.

Saved on 05/12/2026 (all checked with `scripts/ler-arquivo.js`; processes by full number). Nothing is left to save from the stage 3–7 list.

- T63, T94, T85: `SEI - 23236.010039_2022-91.html` (Sicaf 3400098, Consulta 3400099 and Anexo 3400100 after Folha 248) with `notas-fiscais/sicaf-3400098.pdf` and `consulta-3400099.pdf`; also `SEI - 23236.003685_2025-44.html` (Sicaf 3409574, Consulta 3409575).
- T95: `SEI - 23236.003379_2026-99.html` (Sicaf 3412490 without PDF, Consulta, Anexo, then Folha 299).
- T338: process 23236.017252/2025-76 with `ateste-nota-9852-empenho-2026NE103-empresa-incorporada-alteracao-cnpj.html` and `notas-fiscais/009852.pdf` (same value R$ 24.868,02; CNPJ 44.914.992/0027-77 on the note, 19.444.651/0001-07 on the ateste).
- T153, T154: `SEI-ateste-nota-servicos.html` (Ateste 3379672, "Palmas, 09 de setembro de 2026", signed on 09/11/2026: wrong month, but already signed, so it does not show the "Assinar" step).
- Trees with all folders open (T313, T368, T419…T430, T434, T463…T468): 23236.001586/2022-85, 23236.017252/2025-76, 23236.010366/2024-12, 23236.021489/2026-32, 23236.021490/2026-67, 23236.023830/2025-11 (with Ateste 3388446 open), 23236.003685/2025-44 (fatura 5971, T372), 23236.027495/2022-70.
- PDFs: T71 `nota-fiscal-hm-processo-23236.023830_2025-1.pdf`; T332 the Sicaf and Consulta above; T352/T353 `ateste-processo-23236.010039.2022-91.html`.
- Editor: T272 Despacho 3412516; T163 Ofício 3412517; T227 Notificação 3412518; T393 Folhas 3412521 and 3412522; T293 comments: Termo de Referência 3378468 (process 23236.005567/2026-51) and Minuta de Edital 3384558 (`recuperacao-3384558/`, 19 comments by another person).
- T367: `SEI - 23236.016496_2023-70-documento-externo-completo.html` and `-editor.html`.
- Contratos.gov.br (T334…T356, T414): `paginas-contratos-ic-2026-12/` and `pagina-adesao-ata/`.

Manual tests whose E: line no longer matches the extension (texts or buttons changed; fix the card, never the test): T03, T04, T18, T20, T31, T32, T45, T47, T52, T62, T70, T94, T113, T140, T164, T166, T171, T182, T199, T210, T221, T223, T331, T340, T390, T415, T449, T463. (Cards fixed on 05/12/2026: the pending ones; the rest are closed cards, whose text lives only on GitHub; T45, T182, T331, T340, T390, T415, T449 checked or not verifiable, left as they are.)

Pages that do not work as saved (the form is swallowed by a pasted iframe at the top): `SEI-Novo-doc-externo.html`, `SEI-pagina-assinar-documento.html`.

## Cards not yet checked

Card review of 05/12/2026 (user will come back to each one). Cards fixed that day (T60 T71 T75 T84 T85 T187 on the same day, second pass; T115 T141 T143 T296 third pass): T49 T50 T51 T53 T57 T61 T64 T78 T81 T88 T92 T114 T116 T150 T214 T282 T283 T284 T285 T289 T303 T347 T351 T402. **Not checked or not fixed:**

- **Pending, checked against the code on 05/12/2026 (fifth pass):** T164, T210 and T340 fixed; T45, T166, T182, T199, T331, T390, T415 and T449 checked, texts still right (a check only reads names and flows in the code, it does not run the test). T45: "Permitir no SEI" is in `janela/index.html` (the first checker did not read `janela/`).
- **Found by `npm run conferir-cartoes`, checked on 05/12/2026 (fourth pass: T14 T196 T295 T334 fixed; the rest are names the code builds on the fly, buttons of other sites or the browser's own prompt, so cards are right):** T89, T93, T105, T339, T377, T396, T406, T407, T408, T416, T435, T78, T92. Run the script again to see what is left.
- **Closed cards** from the old list (text lives only on GitHub, not touched): T03, T04, T18, T20, T31, T32, T47, T52, T62, T70, T94, T113, T140, T171, T221, T223, T463.
- The script only sees names after "clique em", "botão" or ">"; other outdated text (e.g. results in the E: line) is not caught.
