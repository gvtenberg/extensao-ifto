# Ordens Bancárias (Execução Financeira, CEF)

**Sections**: Incluir os PDFs · Arrastar o PDF · Ver notas sem Ordem Bancária

Manual de uso. Voltar ao [README](../../README.md) · [direção, pagamento e execução financeira](funcionalidades-direcao-e-pagamento.md).

## Incluir os PDFs

O botão "Ordens Bancárias" (na tela Controle de Processos ou num processo aberto na sua unidade; com uma lista em andamento, em qualquer página) abre uma janela para escolher (ou arrastar) os PDFs das Ordens Bancárias impressas do SIAFI. A extensão lê cada PDF (processo, OB, empresa, nota fiscal e valor), abre o processo de cada uma e mostra se vai pôr o PDF no documento "Ordem Bancária" vazio da mesma nota fiscal, feito pela unidade, ou criar um documento novo com o nome "EMPRESA - NF 1299" (que você pode mudar). As OBs do mesmo processo ficam juntas. Processo fechado na unidade: “Reabrir e incluir”. Depois de incluir, a última OB do processo oferece “Concluir e próximo”. OB que já está no processo: a extensão mostra o documento e oferece “Incluir mesmo assim”. Com “Incluir sem pedir confirmação” (Configurações › Execução Financeira), o botão “Incluir todas” abre cada processo e inclui sozinho; a caixa “Concluir os processos” conclui cada um depois da última OB. No fim, o resumo mostra o resultado de cada OB por processo e, com duas ou mais incluídas, os botões "Anterior" e "Próximo" abrem o processo e o documento de cada uma (dá para desligar em Configurações). Fechar a janela apaga a lista.

## Arrastar o PDF

**Arrastar o PDF da OB direto para a árvore do processo** (só com “Reconhecer Ordens Bancárias ao arrastar arquivos” ligada em Configurações › Execução Financeira; desligada, arrastar não lê o PDF): a linha já vem com o tipo "Ordem Bancária" e o nome da empresa e da nota; se há um documento "Ordem Bancária" vazio da mesma nota feito pela sua unidade, o PDF entra nele (o nome e os campos dele ficam), senão vira um documento novo. OB de outro processo, OB que já está no processo e cópia da mesma OB vêm desmarcadas, com o motivo; marque "Incluir mesmo assim" se quiser. Solto num documento em branco de outra nota, aparece um aviso amarelo.

## Ver notas sem Ordem Bancária

1. Abra o processo na sua unidade, clique em "Ordens Bancárias" e em **"Ver notas sem Ordem Bancária"** (o botão some quando há PDFs na lista).
2. Escolha quanto ler: **Processo todo**, **Últimas pastas** ou **Folhas de Encaminhamento** (marque uma ou mais; "Mostrar mais antigas" traz as anteriores) e clique em "Procurar". "Parar" interrompe a leitura.
3. A lista traz as notas atestadas sem Ordem Bancária, da atestada mais recente para a mais antiga. Vêm marcadas as atestadas nos últimos 12 meses. Vêm desmarcadas, com o motivo: nota cancelada, nota sem número (escreva o número no nome para poder marcar) nota em dúvida ("confira a Ordem Bancária …", também quando a OB tem o mesmo número e o nome de outra empresa) e nota com ateste há mais de 12 meses.
4. Confira o nome de cada uma e clique em **"Criar documentos vazios"**. Cada um é um documento externo "Ordem Bancária" com a data de hoje, sem arquivo. Depois, coloque o PDF da OB nele (pela janela "Ordens Bancárias" ou arrastando).

A nota que ganhar uma Ordem Bancária enquanto a lista está na tela é pulada. A leitura vale pelo nome de cada documento na árvore: uma Ordem Bancária com o número errado no nome conta como falta.
