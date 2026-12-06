# A nota de empenho como referência

Manual de uso. Voltar ao [README](../../README.md) · [direção, pagamento e execução financeira](funcionalidades-direcao-e-pagamento.md).

O ateste, a nota fiscal e os nomes dos documentos na árvore do SEI são digitados por pessoas e podem ter erro. Por isso a extensão procura, na árvore do processo, a **nota de empenho** (o PDF "Nota de Empenho – Impressão Completa" do SIAFI) e usa os dados dela como referência: CNPJ, nome da empresa, número do empenho e valor.

- **Como acha:** pelo nome do documento na árvore, que precisa ter o número do empenho (por exemplo, "Nota de Empenho 2026NE18"). Se houver mais de um PDF do mesmo empenho, vale o mais recente.
- **Onde aparece:** na janela das notas ("Buscar SICAF e Simples"), na janela do CNPJ selecionado, na janela do Instrumento de Cobrança e na janela da Folha de Encaminhamento.
- **Avisos:** "CNPJ conferido com a nota de empenho."; "CNPJ diferente da nota de empenho…" (vermelho); "Empresa diferente da nota de empenho."; "Empenho diferente…"; valor da nota maior que o do empenho (vermelho para material, amarelo para serviço, com "precisa de reforço"). Valor menor está certo.
- **Não achou a nota de empenho:** aparece "Não encontrei a nota de empenho no processo." e o campo "Número SEI da nota de empenho". Digite o número SEI do documento e clique em "Usar". Se deixar em branco, tudo segue como antes, com a nota fiscal e o ateste.
- **Dois empenhos diferentes** (um na nota, outro no ateste): a extensão lê os dois e marca o que confere com o CNPJ e o valor; você escolhe.
- **Nota fiscal só em imagem:** usa o CNPJ da nota de empenho; sem ela, usa o do ateste com um aviso em vermelho.
- **Folha de Encaminhamento:** quando a empresa ou o empenho do ateste é diferente do PDF, a janela mostra os dois e você escolhe um por campo (o da nota de empenho já vem marcado). A Folha é escrita com o que você escolheu, e você ainda confere antes de salvar.

A extensão só lê. Nada é escrito no SEI além do que já escrevia, e a decisão é sempre sua: nenhum item é escondido.
