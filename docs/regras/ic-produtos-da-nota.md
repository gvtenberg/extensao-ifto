# Contratos.gov.br: IC of a material invoice, one item row per invoice product

Since v0.47.0 (spec done: `specs/feitas/ic-produtos-da-nota.md`). Code: `comum/instrumento-cobranca.js` (`produtosDaNota`, `planoDosItens`, `contratoTipoEmpenho`), SEI side `pacoteDoCadastro` in `sites/sei/sicaf.js`, page side `preencherProdutos` in `sites/contratos/ic-pagina.js`.

- **When:** the invoice's ateste is a material one (`ateste.material`, "Ateste Fatura Materiais") and the contract is a **regular** one with **one item** in "Itens do histórico". Otherwise the item is filled as before (one row, quantity 1, whole value).
- **Contract of type Empenho** (D2): number of the instrument is an empenho (`2026NE000105`, header of the create page) or the IC came through the type-Empenho flow (`cadastrarNoEmpenho`): one row, as before. Own spec later (`ideias.md`).
- **Products** (D1, D7): read from the DANFE table "DADOS DOS PRODUTOS / SERVIÇOS" by the position of each PDF piece (columns QUANTIDADE/QTDE., UNITÁRIO, DESCONTO, TOTAL/LÍQUIDO; 2 or 4 decimals). A row counts only when quantity × unit = total (cents). Discount ≠ 0, a sum that does not match, or no table (scanned PDF, unknown layout) = item not filled, red "não consegui ler os produtos da nota" (D5).
- **Sum** (D6): sum of products ≠ invoice value = item not filled, red with both values. After filling, the totals read back from the site are summed again; different = red.
- **Unit value** (D3): compared with the contract's (hidden field `contratofaturasitem[0][valorunitario]`, DB format "20.05"; else the visible one). Lower = invoice value, yellow warning every time; higher = item not filled, red with both values.
- **Several items** (D4): as before + yellow "a nota tem N produtos: divida o item à mão".
- **Rows** (D8): the site's copy button `button.copy-item.btn-acao-item` once per extra product; each row `contratofaturasitem[i]` gets unit value, quantity and total, and País "Não se aplica". Rows not there in 15 s: red, nothing else written.
- **Site formats:** quantity is read by the site with `parseFloat` (comma or dot = decimal): written without thousands dot ("2859"). Unit value and total with the money mask ("20,05"). The row total is read-only and recalculated by the site on keyup.
- **Console:** products read (count, quantity × unit = total, no names), contract type, each row created, totals read back, why the item was not filled.
- **Item math warning** (v0.49.0, spec `ateste-valores`, V5): besides refusing the item, `pacoteDoCadastro` runs `conferirContasDaNota` and puts the red lines in `pacote.avisosVermelhos`; the fill summary shows them as "Nota fiscal: …". Never blocks. The same check runs in the payment check window (`docs/regras/sicaf.md`).
