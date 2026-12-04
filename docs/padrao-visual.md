# Extension visual pattern

**Sections**: Icon window and settings (the extension's own pages) · What the extension adds to pages (SEI and other sites)

Follows the system's pattern (`../sistema-orcamento-ifto/docs/padrao-visual.md`), so the extension looks like part of it. Only the differences are here.

## Icon window and settings (the extension's own pages)

- Same colors, font (IBM Plex Sans, in `fontes/`, loaded only by `comum/estilo.css`), corners and text sizes as the system. **One colour list** (v0.43.0, spec `quadro-unico-e-cores`): `CORES` in `comum/quadro.js`, copied in `comum/estilo.css` (a test compares them): `--marca` #1E5E33, `--texto` #1B2420, `--texto-2` #5B6660, `--linha` #E2E6E3, `--borda-forte` #D5DBD7, `--fundo` #F5F6F4, `--cartao` #FFFFFF, `--erro` #9B1C1C / `--erro-fundo` #FDE7E4, `--pendente` #7A4B00 / `--pendente-fundo` #FFF1D6, `--ok` #1E5E33 / `--ok-fundo` #E7F2EA. **No other colour** anywhere: `npm test` fails (`npm run conferir-cores` shows where; colours written inside SEI documents carry `conferir-cores: ignorar`).
- Cards: 8 px corners, 14 × 16 px inside (user, 04/12/2026: borders were too big); icon window = no border of its own (user, 04/12/2026): the browser draws its frame and corners; a green border was cut or doubled.
- Buttons and fields 44 px tall; only one main button per area (icon window: "Configurações" is secondary). Ordinary buttons: green outline on light green (user, 04/12/2026); support actions as a link (`.botao.discreto`, "Procurar atualização"). Danger = red outline (`.botao.perigo`, "Apagar todos os dados da extensão"). Keyboard focus = 2 px green outline; disabled = opacity .55.
- Settings cards: title `h3` (page `h1`, group `h2`), subtitle `h4`. In Geral, "Cópia das configurações" comes before "Dados da extensão".
- Messages close to the action; long explanations behind a (?) button.
- **Texts for the people who use the extension** (12/11/2026, v0.4.1): campus staff, not from IT, in Portuguese. No instructions for the programmer (GitHub, Actions, "push the code", signed version, file names, technical terms). Say what happened and what the person can do (e.g. "Ainda não há versão para instalar. Tente de novo mais tarde."). Applies to the icon window, the settings and what the extension adds to pages.
- **Clear and correct wording** (user, asked many times; saved 03/12/2026, adjusted the same day): the readers are university teachers and staff, not from IT. Simple, correct standard Portuguese: neither informal (no slang, neologisms or colloquial words: "Não encontrei", never "Não achei"; "é possível editar", not "dá para editar") nor stiff or bureaucratic (no legal or official-letter style, no technical terms). Short, direct sentences that say what happened and what to do. Check every new text against this before committing.

## What the extension adds to pages (SEI and other sites)

Moved to `padrao-visual-janelas.md` (frame, colours, movable, no overlap, right side, ×, closing stops the flow, each kind of window).
