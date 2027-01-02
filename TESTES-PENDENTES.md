# Testes pendentes: só a fonte dos cartões do GitHub (formato no CLAUDE.md, seção Testes)

## Lista de assinaturas no SEI (v0.2.0 a v0.4.0)
> Instale a versão nova e entre no SEI com a unidade PAL/REI/IFTO (Direção-geral).
### T13 – Colar a lista e abrir os itens (v0.2.0)
F: No SEI, clique em "Lista de assinaturas" (canto superior direito), cole a sua lista do dia, clique em "Conferir e começar" e depois em "Próximo ▶" algumas vezes.
E: O painel fica à direita da barra de botões do processo, mostra "1/28", o processo, o documento e o comentário; cada clique abre o documento certo (ou o processo, quando a linha não tem documento). Comente se a busca do SEI não abrir o documento.
### T14 – Linhas não reconhecidas (v0.2.0)
F: Clique em "Limpar lista", cole a lista com uma linha errada (ex.: "23236.0214/2026-95") e clique em "Conferir e começar".
E: A linha errada aparece em vermelho; dá para corrigir ou "Começar só com as N reconhecidas".
### T15 – Mover o painel e guardar a lista (v0.2.0)
F: Arraste o painel pela barra de cima, vá até o item 3, feche o Firefox, abra de novo e entre no SEI. Depois clique em "Lugar padrão".
E: O painel volta no lugar em que você o deixou e no item 3; "Lugar padrão" o devolve ao canto direito.
### T18 – Ciência, minimizar e atalhos (v0.3.0)
F: Vá a um item com "dar ciência", clique em "–" (minimizar) e depois em "▢"; com o documento aberto, aperte Alt+→ e Alt+←.
E: O item de ciência aparece em azul com "Só dar ciência"; minimizado, sobra uma barrinha com o contador; os atalhos passam para o próximo e voltam.
### T25 – Dar ciência e próximo (v0.5.0)
F: Num item de "dar ciência", clique em "Dar ciência e próximo" e confirme no OK do SEI.
E: A ciência é registrada e o painel abre o próximo item, com o anterior marcado ✓.
## Documentos do pagamento: preenchimento do documento externo (v0.6.0)
### T29 – Documento externo que já existe não muda (v0.6.0)
F: Abra um documento externo já incluído (com ou sem arquivo) e clique em Alterar; depois desmarque "Preencher documento externo novo" nas Configurações e repita o T28.
E: O documento existente fica como estava, sem aviso verde; com a opção desmarcada, o documento novo vem em branco, como no SEI.

## Documentos do pagamento: incluir os três documentos (v0.8.0)
> Use um processo de teste (ou um processo de pagamento que vá mesmo receber os três), na unidade CGOC.
### T35 – Parar a inclusão (v0.8.0)
F: Em outro processo de teste, comece a inclusão e, enquanto o botão mostra "Incluindo…", clique nele e confirme que quer parar.
E: Aparece qual documento já foi incluído e a extensão não inclui mais nada.

## Documentos do pagamento: inclusão rápida (v0.9.0)
> Use um processo de teste, na unidade CGOC. Antes, em Firefox › about:debugging, clique em "Recarregar" na extensão (ou instale a versão nova).
### T37 – Pergunta curta antes de incluir (v0.9.0)
F: No mesmo processo do T36, clique de novo no botão e leia a pergunta; clique em Cancelar.
E: A pergunta é curta: "Este processo já tem Sicaf, Consulta e Anexo sem arquivo. Incluir mais três?"; nada é incluído.

### T39 – Intervalo de documentos na lista (v0.9.2)
F: Na lista de assinaturas, cole "23236.022730/2026-41 - 3383754-3383903" e clique em "Conferir e começar".
E: O processo abre e a linha vira um item para cada documento do processo entre 3383754 e 3383903 (o contador aumenta); "Assinar e próximo" passa por eles um a um.

### T40 – Intervalo sem o processo (v0.9.2)
F: Cole só "3383754 a 3383903" e comece.
E: Abre o documento 3383754 no processo dele e a linha vira os documentos desse processo no intervalo.

### T41 – Intervalo com documento externo ou de outro setor (v0.9.3)
F: Cole um intervalo de um processo que tenha, entre o primeiro e o último, um arquivo incluído (externo) e um documento de outro setor que não foi enviado em bloco de assinatura; clique em "Assinar e próximo" em cada item.
E: O arquivo externo não entra na lista. No documento de outro setor, a extensão não assina e pede para clicar em "Próximo"; se ele estiver em bloco de assinatura, assina normalmente.

### T42 – Erros e sugestões nas configurações (v0.9.4)
F: Clique no ícone da extensão > Configurações e role até o fim da página; clique em "abrir um pedido".
E: Aparece o quadro "Erros e sugestões de melhoria" com a orientação de procurar a CGOC; o link abre a página de pedidos numa nova aba.

### T44 – Vários documentos separados por vírgula (v0.9.6)
F: Cole na lista de assinaturas "23236.022824/2026-10 - 3384598, 3384598, 3384645, 3384674" e clique em "Conferir e começar"; depois limpe e cole "23236.022824/2026-10 - 3384598 a 3384674".
E: Na primeira forma, a lista tem 3 itens (3384598, 3384645, 3384674; o repetido conta uma vez). Na segunda, ao abrir o processo, a linha vira um item para cada documento do processo entre os dois números.

### T45 – Painel continua na tela ao abrir o processo (v0.9.6)
F: Clique no ícone da extensão; se aparecer "Permitir no SEI", clique e confirme. Na Direção-geral, cole uma lista e clique em "Conferir e começar"; depois aperte F5.
E: O processo abre e o painel da lista continua na tela, também depois de recarregar a página, sem precisar clicar no ícone da extensão.

## SICAF automático: notas sem SICAF (v0.10.0)
> Na CGOC (CGOC/GAC/DAP/PAL/REI/IFTO), com a opção "SICAF da nota fiscal" em Automática (padrão).
### T48 – Sem aviso quando o SICAF já está no processo (v0.10.0)
F: Abra um processo em que todas as notas depois da última Folha já têm Sicaf com o PDF; depois, abra um processo sem notas.
E: O aviso não aparece em nenhum dos dois; em outra unidade (não CGOC) ele também não aparece.

## SICAF automático: CNPJ selecionado (v0.11.0)
### T49 – Botão ao selecionar um CNPJ (v0.11.0)
F: Num documento do SEI (ex.: um ateste), selecione com o mouse só o CNPJ da empresa e clique no botão "Incluir SICAF" (ou "Incluir documentos", se houver mais de um documento marcado nas configurações) que aparece logo abaixo.
E: Com um documento só, a busca começa direto; com vários, abre a janela "Incluir documentos do CNPJ" com o CNPJ e a mensagem "CNPJ válido." (ou "CNPJ conferido com a nota fiscal."). Selecionando um texto que não é CNPJ, o botão não aparece.
### T50 – Botão direito no PDF da nota (v0.11.0)
F: Abra no SEI o PDF de uma nota fiscal, selecione o CNPJ do emitente, clique com o botão direito > "Incluir documentos deste CNPJ". Faça no Firefox e, se usar, no Chrome.
E: A janela "Incluir documentos do CNPJ" (ou a busca direto, com um documento só) abre na página do SEI com esse CNPJ. Comente se o item não aparecer no menu do leitor de PDF.
### T51 – Colar ou digitar o CNPJ (v0.11.0)
F: Abra a janela do CNPJ (T49, ou o menu do botão direito sem CNPJ selecionado), apague o CNPJ e digite um errado (mude o último número); depois cole um certo e clique em "Incluir".
E: Com o errado aparece em vermelho "CNPJ com número errado: confira os dois últimos dígitos."; com o certo, "CNPJ válido." e a busca começa.

## SICAF automático: conferência da nota com o ateste (v0.12.0)
### T53 – Diferença entre nota e ateste (v0.12.0)
F: Num processo em que o ateste tem um número, valor, empenho ou CNPJ diferente da nota (ou nota para outra unidade do IFTO), clique no aviso da barra ("… sem SICAF ou Simples – Buscar") e depois em "Buscar SICAF e Simples de …".
E: A diferença aparece em vermelho; o primeiro clique troca o botão para "Continuar mesmo assim" e só o segundo continua. Nome da empresa escrito diferente aparece só em amarelo.
### T54 – Nota escaneada (v0.12.0)
F: Num processo com uma nota fiscal que é só imagem (escaneada), clique no aviso.
E: Aparece em vermelho "Nota em imagem e sem nota de empenho: CNPJ só do ateste." (com a nota de empenho no processo, em amarelo, usando o CNPJ dela) e a opção de escolher o CNPJ do ateste ou digitar outro.

## SICAF automático: PDF do SICAF (v0.13.0)
### T56 – Pedir SICAF de novo no mesmo dia (v0.13.0)
F: Depois do T55, clique de novo em "Buscar" e "Buscar no SICAF" no mesmo processo.
E: Não abre o SICAF de novo: a janela "SICAF" aparece logo, com o mesmo PDF.
### T57 – CNPJ selecionado vai ao SICAF (v0.13.0)
F: Selecione um CNPJ num documento do SEI e clique em "Incluir SICAF".
E: O SICAF desse CNPJ é buscado como no T55 e volta para o SEI com o PDF.

## SICAF automático: incluir no SEI (v0.14.0)
### T59 – Duas notas da mesma empresa (v0.14.0)
F: Num processo com duas notas da mesma empresa sem SICAF, faça o T55 e o T58.
E: Aparecem um Sicaf e uma Consulta e dois Anexos, um com o número de cada nota.
### T60 – "Incluir Sicaf, Consulta e Anexo" continua igual (v0.14.0)
F: Na CGOC, abra um processo com nota sem SICAF, clique no aviso da barra ("… sem SICAF ou Simples – Buscar"), faça a busca e clique em "Incluir no processo".
E: O Sicaf e a Consulta aparecem na árvore, como antes.

## SICAF automático: botão "Incluir SICAF" em qualquer unidade (v0.15.0)
> Nas configurações, "SICAF da nota fiscal" em "Sempre ligada".
### T61 – Incluir SICAF em outra unidade (v0.15.0)
F: Numa unidade que não é a CGOC, abra um processo, clique em "Incluir SICAF" no alto à direita, cole um CNPJ e clique em "Incluir"; depois, "Incluir no processo".
E: Volta do SICAF com o PDF e a janela mostra só "Sicaf <empresa>"; depois de incluir, a árvore mostra só esse Sicaf com o PDF (sem Consulta nem Anexo).
## SICAF automático: só na CGOC e documentos em branco (v0.16.0)
### T63 – Preencher Sicaf, Consulta e Anexo em branco (v0.16.0) (Crítico)
F: Num processo com nota sem SICAF, clique antes em "Incluir Sicaf, Consulta e Anexo" (cria os três em branco); depois faça o T55 e, na janela, clique em "Incluir no processo".
E: A janela diz "no Sicaf em branco …", "já existe em branco" e "no Anexo em branco …"; depois, a árvore mostra os mesmos três documentos (sem novos), o Sicaf com o nome da empresa e o PDF, o Anexo com o nome da nota.
### T478 – CNPJ selecionado fora da CGOC com Automática (v0.16.0)
F: Com "SICAF da nota fiscal" em Automática e nenhum documento marcado em "Ao selecionar um CNPJ no SEI, mostrar", numa unidade que não é a CGOC, selecione um CNPJ num documento; depois clique com o botão direito > "Incluir documentos deste CNPJ".
E: O botão "Incluir SICAF" não aparece; o menu abre a janela "Incluir documentos do CNPJ" dizendo que nenhum documento está marcado, com o botão "Abrir configurações".

## Consulta do Simples Nacional: PDF em texto (v0.17.0)
> O PDF de exemplo está no computador de desenvolvimento, na pasta ferramentas-de-teste/simples-nacional.
### T65 – PDF da consulta com texto (v0.17.0)
F: Abra o arquivo "exemplo-ConsultaOptantes_14159957000190_2026-11-13.pdf" e procure (Ctrl+F) "14.159.957/0001-90" e "optante".
E: O PDF mostra os mesmos dados da página do Simples Nacional (com acentos) e a linha "Consulta feita em …"; a busca encontra o CNPJ e a palavra.

## Consulta do Simples Nacional no site (v0.17.2)
> Nas configurações, clique de novo em "Permitir acesso ao Compras.gov.br e ao Simples Nacional" e confirme.
### T68 – Consulta com SICAF já buscado hoje (v0.17.2)
F: Repita o "Buscar" no mesmo processo no mesmo dia.
E: Não abre o SICAF nem o Simples Nacional de novo (os PDFs de hoje já servem).
## SICAF: correções depois do primeiro teste (v0.17.3)
> Na CGOC, num processo com nota sem SICAF (ex.: 23236.023830/2025-11). Antes, saia do Compras.gov.br (ou use outro navegador) para testar o login.
### T71 – Nota da HM lida pelo texto (v0.17.3)
F: No processo 23236.023830/2025-11, clique em "1 empresa sem SICAF ou Simples – Buscar".
E: A nota 3626 mostra o CNPJ 14.159.957/0006-02 tirado da nota, sem o aviso de "imagem". Se aparecer "Não consegui ler a nota", comente.
### T73 – Incluir no processo com o PDF (v0.17.3) (Crítico)
F: Depois do T72, na janela "Incluir no processo…", clique em "Incluir no processo".
E: A árvore recarrega com "Sicaf <nome da empresa>" (abre o PDF do SICAF), "Consulta" e "Anexo Instrumento de Cobrança NF nº 3626 …", sem a mensagem de erro 404.

### T74 – Botões da extensão juntos numa caixa só (v0.17.4)
F: no SEI da CGOC, abra um processo com nota sem SICAF.
E: no alto à direita aparece uma caixa pequena com "IFTO" e os botões um embaixo do outro ("1 nota sem SICAF – Buscar" e "Incluir Sicaf, Consulta e Anexo"), sem cobrir os links do SEI; cada botão funciona como antes.

### T75 – Nota e PDF do SICAF lidos (v0.17.5)
F: no SEI da CGOC, abra um processo com nota sem SICAF, clique em "1 empresa sem SICAF ou Simples – Buscar" e faça a busca até voltar ao SEI.
E: o cartão da nota mostra o CNPJ lido da nota (sem "não consegui ler"); depois da busca, não aparece "Não consegui ler o PDF do SICAF para conferir o CNPJ".

### T78 – Botão único na CGOC (v0.18.0)
F: abra um processo de pagamento com nota fiscal depois da última Folha de Encaminhamento, sem Sicaf nem Consulta.
E: a barra mostra só "1 empresa sem SICAF ou Simples – Buscar"; o botão "Incluir Sicaf, Consulta e Anexo" não existe mais. Num processo sem notas pendentes, o botão das notas não aparece (podem aparecer "Folha de Encaminhamento" e "Enviar para o financeiro").

### T80 – Incluir os três no processo (v0.18.0) (Crítico)
F: na janela do T79, clique em "Incluir no processo".
E: aparecem na árvore o Sicaf com o PDF, a "Consulta Simples Nacional NOME DA EMPRESA" com o PDF (dá para procurar o CNPJ com Ctrl+F) e o Anexo em branco de cada nota; o botão da barra some.

### T81 – CNPJ selecionado (v0.18.0)
F: na CGOC, selecione um CNPJ num documento do SEI. Depois, em outra unidade com só o SICAF marcado, faça o mesmo.
E: na CGOC aparece "Incluir documentos" (janela com as caixas dos documentos marcados nas configurações); na outra unidade aparece "Incluir SICAF" e a busca começa direto.

### T84 – PDFs buscados na hora e cópia opcional (v0.18.2)
F: Em Configurações, desmarque "Guardar uma cópia do PDF do SICAF na pasta Downloads"; num processo da CGOC, selecione o CNPJ do fornecedor, clique em "Incluir documentos" e depois em "Incluir" duas vezes seguidas (cancelando a primeira inclusão).
E: Nas duas vezes o SICAF e o Simples Nacional abrem e buscam de novo; o nome do fornecedor aparece limpo (só o nome da empresa); só o PDF do Simples vai para Downloads.

### T85 – Não incluir de novo o Sicaf e a Consulta que já estão no processo (v0.18.2)
F: Num processo onde a extensão já incluiu o Sicaf e a Consulta da nota, recarregue a página (F5); depois selecione o CNPJ do fornecedor, clique em "Incluir documentos" e em "Incluir".
E: Depois do F5, o aviso "… sem SICAF ou Simples" não aparece para essa nota; com o CNPJ selecionado, a janela mostra "SICAF – já tem: …" e "Simples Nacional – já tem: …", com as duas caixas desmarcadas; ao clicar em "Incluir", pede "Marque pelo menos um documento" e nenhum site abre.
## SICAF: escolher as notas e site fora do ar (v0.18.5)
> antes de testar: um processo da CGOC com duas ou mais notas fiscais depois da última Folha de Encaminhamento.
### T88 – Escolher as notas que serão consultadas (v0.18.5)
F: Clique no aviso da barra ("… sem SICAF ou Simples – Buscar"), desmarque a caixa no começo da linha de uma nota e clique em "Buscar SICAF e Simples de …".
E: Todas vêm marcadas; a desmarcada fica apagada e não é buscada; no fim, ela não ganha Sicaf, Consulta nem Anexo.
### T89 – Site sem responder: aviso e "Pular o SICAF" (v0.18.5)
F: Comece a busca e, na aba do SICAF, não entre com o Gov.br; volte ao SEI e espere uns 45 segundos; clique em "Pular o SICAF".
E: Aparece em amarelo "O SICAF não responde há mais de 45 segundos e pode estar fora do ar…"; ao pular, a busca segue para o Simples Nacional e a janela final mostra o SICAF como "Não consultado".
### T90 – "Cancelar e voltar" durante a busca (v0.18.5)
F: Comece a busca, desmarque antes uma nota, e no SEI clique em "Cancelar e voltar".
E: A aba do SICAF fecha, você volta ao SEI e a janela das notas reabre com a mesma nota desmarcada.
### T91 – Fechar a aba do site no meio da busca (v0.18.5)
F: Comece a busca e feche a aba do SICAF (ou do Simples Nacional) antes do fim.
E: A janela do SEI não fica parada: mostra o que já veio e o que faltou como "Não consultado: a aba do site foi fechada antes do fim", com o botão "Voltar".
### T92 – SICAF pulado: Sicaf sem PDF antes da Consulta (v0.18.6) (Crítico)
F: Num processo de teste com uma nota sem SICAF, clique no aviso da barra ("… sem SICAF ou Simples – Buscar"), depois em "Buscar SICAF e Simples de …", clique em "Pular o SICAF", deixe o Simples terminar e clique em "Incluir no processo".
E: A janela lista "Sicaf <empresa> – sem PDF (complete depois…)", a Consulta e o Anexo; na árvore ficam nessa ordem, o Sicaf com o nome da empresa e sem PDF.
### T93 – SICAF e Simples pulados: nada incluído (v0.18.6)
F: Comece a busca e clique em "Pular o SICAF" e depois em "Pular o Simples Nacional".
E: A janela final não oferece incluir nada dessa empresa (nem o Anexo); a nota continua sem SICAF.
### T95 – Aviso de Sicaf sem PDF antes da Folha (v0.18.6)
F: Num processo com um Sicaf sem PDF e uma Folha de Encaminhamento depois dele, abra o processo.
E: A barra da extensão mostra em vermelho "Sicaf sem PDF: <empresa>"; ao clicar, explica como anexar o PDF à mão.

## Peças do Compras IFTO no SEI (v0.19.0 a v0.21.0)
> Entre no SEI na CCL/GAC/DAP/PAL/REI/IFTO. O Compras IFTO do Render precisa estar com a versão que tem o botão "Enviar ao SEI". Use um processo de teste.
### T96 – Permitir no Compras IFTO e botão "Enviar ao SEI" (v0.19.0)
F: Ícone da extensão > Configurações > quadro "Licitação (CCL)" > "Permitir no Compras IFTO" e confirme. Abra o Compras IFTO, um processo e a fase Termo de Referência; aperte F5.
E: Ao lado de "Copiar para o SEI" aparece "Enviar ao SEI". Sem a permissão (ou com a extensão desligada), o botão não aparece.
### T97 – Peça chega à lista do SEI (v0.19.0)
F: No Compras IFTO, clique em "Enviar ao SEI" em duas fases (ex.: DFD e Termo de Referência). No SEI, abra o processo de teste.
E: O Compras IFTO diz "Peça enviada à extensão"; no SEI aparece no alto à direita "2 peças do Compras IFTO", que abre a lista com as duas; "Tirar da lista" tira uma. Enviar a mesma fase de novo não duplica.
### T98 – Janela de confirmação (v0.19.0)
F: Na lista, clique em "Incluir neste processo" no Termo de Referência. Troque o tipo, marque Restrito e veja a prévia. Feche sem criar.
E: O tipo "Termo de Referência" (ou o mais parecido) já vem escolhido; Restrito mostra a lista de hipóteses legais do SEI; a prévia mostra o texto da peça; se o NUP do Compras for de outro processo, aparece um aviso vermelho. Comente se o tipo sugerido estava errado.
### T99 – Criar o documento no processo (v0.20.0) (Crítico)
F: Na lista de peças, "Incluir neste processo" no Termo de Referência, confira o tipo, deixe Público e clique em "Criar e salvar".
E: Aparece "Documento criado: Termo de Referência …" e o documento novo aparece na árvore, com o cabeçalho do modelo e sem assinatura. Comente a mensagem se der erro.
### T100 – Texto no corpo e salvo, sem assinar (v0.21.0) (Crítico)
F: Repita o T99 com outra peça (ex.: DFD). Espere a janela do editor abrir e fechar sozinha.
E: A janela diz "Pronto: … criado com o texto da peça e salvo. Ele não foi assinado."; o documento na árvore tem o texto do Compras IFTO no corpo, com o cabeçalho e o rodapé do modelo; a peça sai da lista. Copie aqui a linha "Editor do SEI: …" que aparece na janela.
### T101 – Documento restrito (v0.21.0)
F: Inclua uma peça escolhendo Restrito e uma hipótese legal.
E: O documento é criado restrito (ícone de chave na árvore), com a hipótese legal escolhida e o texto salvo.
### T102 – Aviso de documento repetido (v0.21.0)
F: Envie de novo pelo Compras IFTO a mesma peça já incluída no T100 e clique em "Incluir neste processo".
E: A janela avisa em amarelo que o processo já tem um documento desse tipo e só cria depois de marcar "Criar mesmo assim".
### T103 – Fora da CCL (v0.21.0)
F: Com peças na lista, troque o SEI para outra unidade e abra um processo.
E: O botão "peças do Compras IFTO" não aparece. Com "Sempre ligada" nas configurações, aparece.

### T105 – Opção do SerproID desligada ou recusada (v0.21.3)
F: Em Configurações › SICAF, leia a explicação do SerproID; marque a opção e clique em "Não permitir". Depois busque um SICAF sem estar logado.
E: A explicação diz o que a extensão acessa e o que se perde; a opção volta a ficar desmarcada e, no Gov.br, nada é clicado (você clica em "Seu certificado digital em nuvem" e "SerproID").

### T108 – Depois do Gov.br, o SICAF abre sozinho na mesma aba (v0.21.6)
F: Saia do Compras.gov.br e, no SEI, use "Adicionar Sicaf" (com a opção do SerproID ligada). Faça o login no Gov.br.
E: Na Área de Trabalho do Compras, a mesma aba vai sozinha para o SICAF e a busca continua. Se o SICAF não abrir, em até 20 segundos o aviso diz onde clicar; se você abrir o SICAF em outra aba, o aviso "Abrindo o SICAF…" some.

### T109 – Abas do SICAF e do Simples fecham ao terminar (v0.21.6)
F: No SEI, use o botão que busca SICAF e Simples Nacional de uma nota e espere até o fim.
E: Quando os PDFs chegam ao SEI, a aba da busca (SICAF e depois Simples Nacional) fecha sozinha e o SEI volta a aparecer.

> antes de testar: SEI na unidade PAL/REI/IFTO (Direção-geral), com a extensão atualizada.

### T114 – Mudar a data de um Ofício para hoje e salvar (v0.23.0) (Crítico)
F: Abra no editor um Ofício com data antiga, clique em "Corrigir data para …" (a data de hoje), confira e clique em Salvar; feche e abra o documento de novo.
E: A data passa a ser a de hoje e continua a de hoje depois de salvar e abrir de novo; o resto do texto fica igual.

### T115 – Mudar a data de uma Portaria para hoje (v0.23.0)
F: Abra no editor uma Portaria com data antiga, clique em "Corrigir data para …" (a data de hoje) e depois em Salvar.
E: Só a data da linha "PORTARIA … nº …, de …" muda para hoje; as datas citadas no texto (decretos, leis) ficam iguais.

### T116 – Aviso só quando a data já passou (v0.23.0)
F: Abra no editor um Ofício criado hoje e depois um Despacho antigo.
E: Nos dois não aparece o aviso "A data do documento precisa de correção".

### T126 – Mudar uma margem em pixels (v0.25.1)
F: Na mesma janela, troque só o campo Esquerda para 28 e clique em OK; abra a janela de novo.
E: A tabela vai para a esquerda com 28 px de recuo, as outras margens não mudam e o campo Esquerda mostra 28.

### T128 – Só um botão de Alinhamento marcado (v0.25.3)
F: Em "Propriedades da tabela", clique em "à esquerda", depois em "Alinhar com o texto", depois em "Centralizar" e por fim em "à esquerda"; clique em OK.
E: Em cada clique só o botão clicado fica marcado (nunca dois ao mesmo tempo); no fim a tabela fica alinhada à esquerda.

### T131 – Cadastrar duas unidades (v0.26.0)
F: Em "Minhas unidades", clique em "Adicionar unidade" duas vezes, preencha sigla, telefone, e-mail e linhas do setor de cada uma, feche a página e abra as Configurações de novo.
E: As duas unidades continuam lá com os dados digitados; "Remover unidade" pede confirmação e tira a unidade.

### T135 – Edital com o processo errado no título (v0.26.2)
F: Abra no editor um Edital ou Minuta copiado de outro processo, com o título "(Processo Administrativo n° …)" de outro processo.
E: Aparece o aviso com os dois números, sem botão de correção, dizendo para apagar o número e colocar o link do processo certo.

### T138 – "Assinar e próximo" com o número do processo errado (v0.26.4) (Crítico)
F: Na lista de assinaturas, chegue a um documento com o número do processo errado e clique em "Assinar e próximo"; na janela, clique em "Não, corrigir antes".
E: A janela "Assinar mesmo assim?" aparece antes da assinatura; com "Não" o documento não é assinado, o editor abre e o painel avisa que o documento não foi assinado (não fica esperando).

### T139 – Intervalo de documentos com números errados (v0.26.4) (Crítico)
F: Cole na lista um intervalo ("3383754 a 3383903") de um processo em que um ou mais documentos têm o número do processo errado e abra o processo.
E: Aparece uma janela só com a lista dos documentos errados (número e os dois processos); com "Assinar mesmo assim", "Assinar e próximo" assina esses documentos sem perguntar de novo; com "Não", a pergunta aparece em cada um.

### T479 – Corrigir cabeçalho (timbre) no editor (v0.26.5)
F: Abra no editor esse documento e clique em "Corrigir cabeçalho"; confira e clique em Salvar.
E: O brasão fica; as linhas ficam "Ministério da Educação … Campus Palmas" e as linhas do setor cadastradas (a linha "Reitoria", se houver, fica); Ctrl+Z desfaz antes de salvar.

### T480 – Guardar este cabeçalho como padrão da unidade (v0.26.5)
F: Num documento com o timbre certo do seu setor, mas com a unidade sem as linhas cadastradas (ou com outras), clique em "Guardar este cabeçalho como padrão da unidade …" e confirme.
E: A janela mostra as linhas do setor; depois de confirmar, elas aparecem em Configurações > Minhas unidades na sua unidade.

### T145 – Assinar o bloco inteiro na lista de blocos (v0.26.6) (Crítico)
F: Em "Blocos de Assinatura", clique no ícone "Assinar Documentos do Bloco" desse bloco (e, noutra vez, marque o bloco e clique no botão "Assinar"); clique em "Não, corrigir antes".
E: Depois de um instante aparece uma janela com a lista dos documentos errados (número e os dois processos); "Não" não assina nada; "Assinar mesmo assim" abre a assinatura do SEI. Bloco sem erro: a assinatura abre direto.

### T146 – Assinar dentro do bloco (v0.26.6) (Crítico)
F: Entre no bloco (clique no número do bloco), clique no ícone de assinar da linha do documento errado e, noutra vez, marque documentos e clique em "Assinar".
E: A mesma janela aparece só com os documentos errados entre os escolhidos; documentos certos assinam direto.

### T147 – Assinar pela janela do documento no bloco (v0.26.6) (Crítico)
F: Dentro do bloco, clique no número do documento errado e, na janela que abre, clique em "Assinar Documento".
E: Aparece "O número do processo está errado (documento no processo X, texto diz Y). Assinar mesmo assim?"; "Não" fecha a pergunta sem assinar.

### T148 – Rodapé com telefone e e-mail de outro setor do campus (v0.26.7)
F: Sem telefone e e-mail cadastrados em "Minhas unidades", abra um documento cujo rodapé tem 63 3236-4023 e gise.palmas@ifto.edu.br; depois cadastre outro telefone e e-mail na unidade e abra de novo.
E: Sem cadastro, não aparece aviso sobre telefone nem e-mail (e "Corrigir rodapé" os mantém); com cadastro, o aviso pede o telefone e o e-mail cadastrados.

### T149 – Todos os avisos numa janela só (v0.26.8)
F: Abra no editor um documento com número do processo errado e rodapé errado (num edital, também a marca MINUTA); arraste a janela pela barra de cima e role a página.
E: Os avisos aparecem juntos numa janela no canto inferior direito, cada um com seu botão e seu ×; a janela vai para onde foi arrastada e fica parada na tela ao rolar.

### T150 – Aviso de data com mês errado na página do documento (v0.26.9)
F: Num documento não assinado, ponha a data com o mês passado (ex.: "Palmas, 18 de outubro de 2026."), salve e clique no documento na árvore do processo.
E: Aparece o aviso "A data do documento precisa de correção:", dizendo que o mês ou o ano está errado, com o botão "Corrigir data no editor".

### T151 – Corrigir a data no editor (v0.26.9)
F: Abra no editor o mesmo documento, clique no botão "Corrigir para …" do aviso da data e depois em Salvar.
E: A data vira a de hoje, no padrão ("Palmas, 18 de novembro de 2026."), e o aviso não aparece mais ao abrir de novo.

### T152 – Data fora do padrão (v0.26.9)
F: Num documento não assinado, escreva um dia deste mês com zero na frente e sem o ponto (ex.: "Palmas, 05 de novembro de 2026") e abra o editor.
E: O aviso pede o dia sem o zero e o ponto final; "Corrigir para …" deixa "Palmas, 5 de novembro de 2026." (o dia continua o mesmo).

### T153 – Data no fim do texto (Ateste) (v0.26.9)
F: Num Ateste não assinado com a data no fim do texto, antes do nome de quem assina, ponha um mês errado.
E: O aviso da data aparece do mesmo jeito, na página do documento e no editor.

### T154 – Parar antes de assinar com a data errada (v0.26.9) (Crítico)
F: Com a data de mês errado, clique em "Assinar Documento" na barra do SEI; depois abra o editor e clique em "Assinar".
E: Antes de assinar aparece "Este documento tem uma possível divergência. Assinar mesmo assim?" com a data errada; "Não, corrigir antes" abre o editor. A data de hoje com o mês em maiúscula não para a assinatura.

### T155 – Documento assinado não tem aviso de data (v0.26.9)
F: Abra um documento já assinado que tenha a data de outro mês.
E: Nenhum aviso sobre a data.

### T156 – Lista de assinaturas e Bloco com data errada (v0.26.9)
F: Ponha um documento com data errada num Bloco de assinatura (ou na lista de assinaturas da extensão) e clique em assinar.
E: A janela pergunta "Este documento do bloco tem possíveis divergências. Assinar mesmo assim?" (na lista da extensão: "da lista") e mostra "Data: o texto diz …, mas hoje é …"; os botões são "Assinar mesmo assim" e "Não, corrigir antes".

### T157 – Desligar a conferência da data (v0.26.9)
F: Nas configurações > Documentos do SEI, desmarque "Data do documento" e abra um documento com data errada.
E: Nenhum aviso de data; ao marcar de novo, o aviso volta.

## SICAF: outras unidades e janela das notas (v0.26.10)
### T158 – Outras unidades: só "Incluir SICAF" (v0.26.10)
F: (Mudou na v0.55.0.) Nas configurações da extensão, veja as opções de "SICAF e Simples Nacional". No SEI, entre numa unidade que não é a CGOC e veja a barra de botões.
E: Só "Automática" e "Desligada", cada uma explica para quem serve. A barra não tem o botão "Incluir SICAF" (a janela abre pelo menu do CNPJ).
### T159 – Desligada (v0.26.10)
F: Nas configurações da extensão, em "SICAF e Simples Nacional", marque "Desligada". No SEI, na CGOC, abra um processo com nota fiscal sem SICAF e selecione um CNPJ num documento.
E: Nenhum botão do SICAF aparece: nem o aviso das notas, nem o "Incluir SICAF" no alto, nem botão ao selecionar o CNPJ.
### T161 – SICAF e Simples esperam o resultado (v0.26.10)
F: Na CGOC, num processo com nota sem SICAF, clique no aviso "notas sem SICAF – Buscar" e depois em "Buscar SICAF e Simples". Se o Compras.gov.br pedir, entre com o Gov.br.
E: Depois da Área de Trabalho do Compras.gov.br, o SICAF abre sozinho em poucos segundos; o SICAF e o Simples Nacional só fecham depois de mostrar o resultado, e o SEI recebe os dois PDFs.

## Espaço entre as partes do documento (v0.26.11)
### T163 – Espaço entre as partes num Ofício (v0.26.11)
F: Abra o editor de um Ofício ainda não assinado com partes grudadas, confira e clique em Salvar.
E: A caixa lista onde a linha foi posta; o Ofício salvo mostra o espaço só nesses lugares.
### T164 – Espaço antes e depois da data no fim do Ateste (v0.26.11)
F: Abra o editor de um Ateste em que corpo, data e nome de quem assina estão grudados.
E: A caixa "As seções do documento estavam grudadas…" lista a data e o nome; aparece uma linha de espaço antes da data e outra antes do nome.
### T165 – Desfazer o espaço (v0.26.11)
F: Na caixa do espaço, clique em "Desfazer", depois em "Refazer". Depois desfaça de novo, clique em Salvar, feche e abra o editor de novo.
E: (Mudou na v0.57.1.) O aviso mostra "✓ Espaço entre seções ajustado." com o botão cinza "Desfazer"; depois do clique, a frase muda e o botão vira verde "Refazer". O espaço some e volta a cada clique. Desfeito e salvo, o espaço some do documento salvo; ao abrir de novo, a extensão põe o espaço outra vez e mostra o aviso.
### T166 – Espaço desligado e documento que já tem espaço (v0.26.11)
F: Desligue "Espaço entre as partes do documento" nas configurações e abra um editor; ligue de novo e abra o editor de um documento já salvo com o espaço.
E: Nos dois casos nada muda e a caixa do espaço não aparece.

## Data do documento: interruptor (v0.26.12)
### T167 – Desligar a data do documento (v0.26.12)
F: Nas configurações, desligue "Data do documento" e abra o editor de um documento com a data de outro mês.
E: A caixa da data e o botão "Corrigir para …" não aparecem; ligando de novo, aparecem.

## Documento externo pré-preenchido (v0.27.0)
### T168 – Documento externo com os valores das configurações (v0.27.0)
F: Em Configurações › Documentos do SEI, marque Restrito, escreva "Informação Pessoal" em Hipótese legal e marque Digitalizado com "Cópia Simples"; depois, num processo, clique em Incluir Documento › Externo.
E: A página abre com a data de hoje, Digitalizado com Cópia Simples, Restrito com a hipótese "Informação Pessoal" e o aviso verde "Preenchido pela extensão: confira…"; nada é salvo.
### T169 – Tipo pelo nome do arquivo no documento externo (v0.27.0)
F: Em Incluir Documento › Externo, sem escolher o tipo, clique em "Anexar Arquivo..." e escolha um PDF chamado "Nota Fiscal 123.pdf".
E: O tipo fica "Nota fiscal", o Nome na Árvore fica "123" e aparece o aviso "Pelo nome do arquivo, a extensão escolheu…"; ao salvar, o documento entra com esse tipo. Com um tipo já escolhido antes, o tipo não muda.
> os arquivos de teste estão no computador de desenvolvimento (ferramentas-de-teste/arquivos-sei).
## Cópia das configurações (v0.27.2)
### T174 – Baixar e carregar cópia das configurações (v0.27.2)
F: Em Configurações › Cópia das configurações, clique em "Baixar cópia das configurações"; mude duas opções; clique em "Escolher o arquivo…", escolha o arquivo baixado e confirme.
E: O arquivo "configuracoes-extensao-ifto-AAAA-MM-DD.json" vai para Downloads; depois de carregar, a página recarrega com as duas opções de volta como estavam.
### T175 – Carregar arquivo errado (v0.27.2)
F: Em Cópia das configurações, clique em "Escolher o arquivo…" e escolha um PDF ou outro arquivo qualquer.
E: Aparece o aviso "Este arquivo não é uma cópia das configurações da extensão…" e nada muda.

## Aviso de versão do SEI
> antes de testar: no computador de desenvolvimento, desative a extensão instalada e carregue como extensão temporária o manifest.json da pasta ferramentas-de-teste/extensao-sei-nao-testado (ela acha que o SEI mudou de versão); no fim, remova-a e ative de novo a instalada
### T176 – Aviso no SEI com versão não testada (v0.28.0)
F: Instale a cópia temporária e abra o SEI.
E: No alto à direita aparece a caixa "O SEI do IFTO mudou para a versão…", com "Continuar usando" e "Desativar a extensão no SEI"; em "Continuar usando" ela some e não volta nas próximas páginas.
### T177 – Desativar a extensão no SEI (v0.28.0)
F: Ainda na cópia temporária, clique no ícone da extensão, em "Desativar a extensão no SEI", e abra outra página do SEI (um processo).
E: Nenhuma função da extensão aparece no SEI (barra IFTO, lista de assinaturas, avisos do editor, senha); o ícone mostra "A extensão está desativada no SEI" e o botão "Ativar de novo".
### T178 – Ativar de novo (v0.28.0)
F: Em Configurações › Geral clique em "Ativar de novo" e abra outra página do SEI.
E: As funções da extensão voltam no SEI; o cartão mostra "Extensão ligada no SEI".

## Todos os estilos em todos os documentos
### T182 – Estilo aprendido de outro tipo (v0.29.1)
F: Abra no editor um documento de outro tipo (ex.: Portaria) e depois um Despacho; abra a lista de estilos do Despacho.
E: Os estilos da Portaria que o Edital não tem (ex.: "★ IFTO_Item_Nvl_1") também aparecem com "★".
### T183 – Opção desligada com estilos da extensão (v0.29.2)
F: Em Configurações › Documentos do SEI, desligue "Todos os estilos em todos os documentos" e abra no editor o Despacho do T181; clique em "Ligar de novo".
E: Aparece o aviso "Este documento usa estilos da extensão…"; depois do clique, a opção volta a ficar ligada e os estilos com "★" voltam à lista.

## Correções dos testes de 19/11/2026 (v0.29.3)
### T184 – Espaço depois do timbre, do Assunto e em volta da assinatura (v0.29.3) (Crítico)
F: Num Despacho ainda não assinado, abra o editor, confira a caixa "As partes do documento estavam grudadas…", clique em Salvar e gere o PDF.
E: Há uma linha de espaço depois da última linha do timbre, depois da linha "Assunto", antes do nome de quem assina e depois do cargo; onde já havia uma linha em branco, não aparece outra.
### T185 – Arquivo ConsultaOptantes escolhe o tipo Consulta (v0.29.3)
F: Em Incluir Documento › Externo, anexe um arquivo chamado "ConsultaOptantes_51866043000195_2026-11-19.pdf".
E: O Tipo do Documento fica "Consulta" sozinho.
### T187 – SICAF abre sozinho depois da Área de Trabalho (v0.29.3)
F: Saia do Compras.gov.br, clique em "… sem SICAF ou Simples – Buscar" e em "Buscar SICAF e Simples de …" e faça o login com Gov.br.
E: Ao chegar à Área de Trabalho, aparece "Abrindo o SICAF…" e, assim que o seu nome aparece no alto, a aba vai sozinha para o SICAF e a busca continua.
## Salvamento automático no editor do SEI
> antes de testar: em Configurações > Editor do SEI, ligue "Salvamento automático (neste computador)" e "Botões Copiar conteúdo e Colar conteúdo"; use um documento de teste, ainda não assinado.
### T193 – Restaurar depois de fechar sem salvar (v0.31.0) (Crítico)
F: Num documento com negrito, cores, uma tabela, uma imagem e um comentário, mude o texto, espere 30 segundos, feche a janela sem salvar e abra o editor de novo; clique em "Restaurar esta versão".
E: O aviso mostra a hora em que foi salvo; depois de restaurar aparece "Conferido: texto, formatação e comentários iguais aos da versão salva" e o texto mudado volta, com tudo igual (formatação, tabela, imagem, comentário). Nada é salvo até você clicar em Salvar.
### T194 – Desfazer a restauração (v0.31.0)
F: Depois de restaurar uma versão salva, clique em "Desfazer" (cinza) e depois em "Refazer" (verde).
E: (Mudou na v0.57.1.) O texto que o SEI tinha volta ao editor e o aviso com "Restaurar esta versão" aparece de novo; o "Refazer" restaura a versão outra vez. Se você escreveu depois, a extensão pergunta antes de trocar o texto.
### T196 – Cópia apagada ao salvar e ao descartar (v0.31.0)
F: Escreva, espere 30 segundos, clique em Salvar; em outro documento com versão salva, abra de novo e clique em "Descartar versão salva".
E: Depois de salvar aparece "Salvo no SEI hoje às… A versão deste computador foi apagada."; ao descartar, a extensão pede confirmação e, ao abrir o documento de novo, não há aviso.
### T197 – Documento salvo depois da cópia (v0.31.0)
F: Abra o documento em duas janelas do editor; na segunda, escreva algo, espere 30 s e feche sem salvar; na primeira, mude outra coisa e salve; abra de novo.
E: A segunda janela avisa que o documento está aberto em outra janela; ao abrir de novo, o aviso diz em vermelho que o documento foi salvo no SEI depois desta versão e "Restaurar" pede confirmação.
### T198 – Copiar e colar conteúdo entre janelas (v0.31.0)
F: Numa janela do editor, mude o texto e clique em "Copiar conteúdo"; feche sem salvar, abra o mesmo documento e clique em "Colar conteúdo". Depois clique em "Desfazer" e em "Refazer".
E: (Mudou na v0.57.1.) Pede confirmação e põe o texto copiado (com formatação e comentários). Depois mostra o botão cinza "Desfazer"; o "Desfazer" tira a colagem e o botão vira verde "Refazer", que cola de novo. Em outro documento, "Colar conteúdo" avisa que o conteúdo é de outro documento.
### T199 – Cópia desligada (v0.31.0)
F: Com as duas opções desligadas nas configurações, abra um documento no editor.
E: Não aparece nada da extensão ao lado do botão Salvar.
## Dados da extensão
### T201 – Voltar às configurações padrão (v0.31.1)
F: Em Configurações > Geral, mude alguma opção e clique em "Voltar às configurações padrão"; confirme.
E: A página recarrega com as opções do início; as outras informações da extensão continuam.
### T202 – Apagar todos os dados da extensão (v0.31.1)
F: Com uma versão salva de um documento, clique em Configurações > Geral > "Apagar todos os dados da extensão"; confirme e abra o documento no editor.
E: As configurações voltam às do início e o documento abre sem o aviso de versão salva.

### T203 – Salvamento automático para ao apagar os dados com o editor aberto (v0.31.1)
F: Com o salvamento automático ligado, abra um documento no editor do SEI e escreva algo. Em outra aba, vá em Configurações > Geral > "Apagar todos os dados da extensão" e confirme. Volte ao editor e espere 1 minuto.
E: Ao lado do botão Salvar aparece "Salvamento automático desligado nas configurações". Ao fechar e abrir o documento de novo, não aparece "Restaurar esta versão".

### T204 – Outra aba de configurações não desfaz o "Voltar às configurações padrão" (v0.31.1)
F: Abra as Configurações em duas abas. Na primeira, clique em "Voltar às configurações padrão" e confirme. Vá à segunda aba.
E: A segunda aba recarrega sozinha e mostra as escolhas do início; mudar algo nela não traz de volta as escolhas antigas.
### T208 – Salvamento automático funciona no editor (v0.31.2)
F: Com o salvamento automático ligado, abra um documento no editor, escreva uma frase e espere 30 segundos.
E: Ao lado do botão Salvar aparece "Salvo neste computador hoje às…" com a hora, sem a mensagem "O editor do SEI não respondeu".
### T209 – Restaurar deixa o botão Salvar ligado (v0.31.3) (Crítico)
F: Com o salvamento automático ligado, escreva no documento, espere 30 segundos, feche sem salvar, abra de novo e clique em "Restaurar esta versão"; depois clique em Salvar.
E: Fica só uma linha de botões do editor, o botão Salvar está ligado logo após restaurar e o SEI salva o texto restaurado.
### T210 – Ver diferenças sem travar a página (v0.31.3)
F: Com uma versão salva neste computador, clique em "Ver diferenças" e role o documento com a janela aberta.
E: As diferenças aparecem num painel à direita, sem escurecer a página; o documento rola normalmente; Esc ou o × fecham.
### T211 – Aviso discreto ao lado do Salvar (v0.31.3)
F: Com o salvamento automático ligado, escreva, espere 30 segundos e passe o mouse sobre o texto ao lado do botão Salvar.
E: O texto é curto e pequeno (ex.: "Salvo neste computador hoje às…"); a frase completa aparece ao passar o mouse.
### T212 – Erro de conexão explicado (v0.31.3)
F: Com um documento aberto no editor e o salvamento automático ligado, recarregue a extensão (ou atualize-a) e espere 30 segundos.
E: Ao lado do Salvar aparece "⚠ Feche e abra o editor de novo.", sem texto em inglês e sem nada para clicar (v0.43.3).
## Processo e Capa de Processo (v0.33.0)
> Recarregue a extensão (versão 0.33.0) e entre no SEI.
### T224 – SEI lento na tela do processo (v0.33.0)
F: Com a internet lenta ou o SEI demorando, clique no número do processo.
E: Depois de até 20 segundos aparece, em cinza, "Não consegui ler os dados do processo agora…"; a página do SEI continua funcionando.
### T227 – Espaço depois do timbre e do número (v0.34.2)
F: Abra no editor a Notificação 3394735 (ou outro documento não assinado), confira a caixa do espaço, clique em Salvar, veja o documento e abra o editor de novo.
E: Há uma linha e meia entre o timbre e o número e uma linha entre o número e "Assunto:"; os outros espaços continuam; na segunda vez a caixa "A extensão atualizou o espaçamento entre as seções do documento…" não aparece.
### T228 – Data que já passou em qualquer documento (v0.34.2)
F: Abra no editor a Notificação 3394735, com "Palmas, 10 de novembro de 2026." no fim, e clique em "Corrigir para …".
E: A caixa diz que a data já passou e o botão troca só essa data pela de hoje; as outras datas do texto não mudam.
### T230 – Documento já assinado não é conferido (v0.34.2)
F: Na árvore, na lista de assinaturas e no Bloco de assinatura, vá assinar um documento que outra pessoa já assinou e que tem outra data ou outro número de processo.
E: A janela "Assinar mesmo assim?" não aparece e nenhuma correção é sugerida.
## Lista para a direção (v0.35.0)
> Entre no SEI pela unidade PAL/REI/IFTO.
### T232 – Adicionar um documento à lista da direção (v0.35.0)
F: Na árvore de um processo, clique no ícone de um documento da sua unidade e em "Adicionar à lista da direção". Abra também uma pasta fechada e faça o mesmo num documento dela.
E: O painel "Lista para a direção" abre com os documentos, e o botão no alto mostra a quantidade. As outras opções do menu continuam copiando.
### T233 – Adicionar só para ciência (v0.35.0)
F: Clique no ícone de um documento que a sua unidade não pode assinar (por exemplo, um PDF).
E: O menu mostra "Adicionar só para ciência" e, na lista, o comentário já vem com "ciência".
### T234 – Adicionar vários (v0.35.0)
F: No menu do ícone do processo (topo da árvore), clique em "Adicionar vários à lista da direção" (ou "Adicionar vários" no painel), marque alguns documentos na árvore e clique em "Adicionar".
E: As caixas aparecem só nas pastas abertas; só os documentos que podem ser assinados podem ser marcados; os marcados entram na lista na ordem da árvore e as caixas somem. (Mudou na v0.61.0.)
### T235 – Documento repetido ou já assinado (v0.35.0)
F: Adicione um documento que já está na lista, um de uma lista já enviada e um já assinado por quem está assinando.
E: O primeiro não entra de novo; os outros dois perguntam antes de entrar.
### T236 – Copiar e abrir no painel da direção (v0.35.0)
F: Escreva um comentário, mude a ordem com ▲ e ▼, clique em "Copiar para o WhatsApp" e cole o texto na "Lista de assinaturas".
E: No painel, ▼ troca a ordem dos dois documentos; o texto copiado tem uma linha por documento com comentário diferente ("processo - documento comentário", ex.: "… - 3400095 urgente"); colado na Lista de assinaturas, abre os mesmos itens, sem linha em vermelho.
### T237 – Já enviei e listas enviadas (v0.35.0)
F: Clique em "Já enviei, começar outra" e depois em "Listas enviadas" > "Copiar de novo".
E: A lista fica vazia e a enviada aparece com data, hora e quantidade; o texto copiado é o mesmo.
### T238 – Escolher quem assina (v0.35.0)
F: Com um processo da unidade aberto, clique em "Escolher quem assina", escolha diretor, substituto (com a data final) e chefia e clique em "Gravar". Confira em Configurações > Direção-geral.
E: O painel mostra "Assinando agora:" com o substituto e a data; as configurações mostram os mesmos nomes. Com a data final já passada, vale o diretor.
### T239 – Atribuir o processo ao adicionar (v0.35.0) (Crítico)
F: Com a chefia registrada como você, ligue "Atribuir o processo a quem está assinando" em Configurações > Direção-geral. Num processo de teste aberto na unidade, adicione um documento e depois abra o processo no SEI.
E: O painel mostra "Atribuído a" e o nome, e o SEI mostra o processo atribuído para a mesma pessoa.
### T240 – Processo que está com outra pessoa (v0.35.0)
F: (Mudou na v0.66.3.) Atribua um processo de teste a outra pessoa pelo SEI e adicione um documento dele; responda Cancelar e depois clique em "Tentar novamente".
E: A extensão pergunta antes; com Cancelar, o documento entra, aparece "Não atribuído" e o SEI não muda.
### T241 – Devolver a atribuição (v0.35.0) (Crítico)
F: Tire da lista o único documento de um processo que a extensão atribuiu e clique em "Voltar a atribuição para…" (ou "Retirar a atribuição").
E: Nada muda antes do clique; depois dele, o SEI mostra o processo com a pessoa de antes (ou sem ninguém).
### T242 – Atribuição só pela chefia de gabinete (v0.35.0)
F: Com a opção ligada, registre outra pessoa como chefia de gabinete e adicione um documento à lista.
E: O documento entra na lista e a atribuição no SEI não muda.
### T243 – Desligar a lista para a direção (v0.35.0)
F: Em Configurações > Direção-geral, desmarque "Usar a lista para a direção" e recarregue o SEI; marque de novo. Troque também para outra unidade.
E: Desligada ou em outra unidade, o botão e as opções do menu somem; ligada de novo, a lista continua guardada.

## Cargo da diretora-geral e Campus em itálico (v0.35.2)
### T245 – Cargo da diretora-geral no editor (v0.35.2)
F: Primeiro escreva a pessoa e o cargo em "Pessoas e cargos" (configurações). Na unidade PAL/REI/IFTO, num documento de teste não assinado com "Diretora-Geral Pro Tempore" abaixo do nome da diretora-geral, abra o documento e depois o editor; clique em "Corrigir para…". Repita só com "Diretora-Geral" e sem cargo abaixo do nome.
E: O aviso aparece na página do documento e no editor; o botão deixa "Diretora-Geral do Campus Palmas", com só Campus em itálico. Nada é salvo sem clicar em Salvar. Em outra unidade, o aviso do cargo não aparece.
### T246 – Cargo da diretora-geral antes de assinar (v0.35.2)
F: Primeiro escreva a pessoa e o cargo em "Pessoas e cargos" (configurações). Na PAL/REI/IFTO, com o cargo errado, clique em Assinar na árvore, no editor, na lista de assinaturas e no Bloco de assinatura; responda "Não, corrigir antes".
E: Aparece "Assinar mesmo assim?" com o cargo errado. Só a falta de itálico em outras partes do texto não pergunta.
## Documentos externos e linhas de quem assina (v0.36.1)
> Entre no SEI com a extensão na versão 0.36.1 e abra um processo de teste da sua unidade.
### T261 – Mensagem ao anexar em documento em branco e erro na inclusão (v0.36.1)
F: Solte um PDF na página de um documento externo em branco e clique em "Anexar"; em outra vez, inclua três arquivos e clique em "Parar" no meio.
E: Ao anexar, a mensagem some sozinha e o documento abre com o arquivo. Ao parar, a janela continua aberta com o aviso.
## Enter na janela de arrastar arquivos (v0.37.0)
> Entre no SEI com a extensão na versão 0.37.0 e abra um processo de teste da sua unidade.
### T281 – Enter no Nome na Árvore inclui o documento (v0.37.0)
F: Arraste um arquivo para a árvore, clique no campo "Nome na Árvore" e aperte Enter (com um arquivo sem tipo, aperte Enter antes de escolher o tipo).
E: Com o tipo escolhido, o Enter faz o mesmo que "Incluir no processo"; sem tipo, nada acontece e o aviso pede para escolher o tipo.
## Numeração em documentos de modelo antigo (v0.37.0)
> Use uma cópia da Minuta de Ata 3399532 (ou outro documento de modelo antigo) e só clique em Salvar quando o teste pedir.
### T282 – Aviso das caixas escondidas (v0.37.0)
F: Abra o editor da cópia da Minuta de Ata e espere a janela de avisos da extensão.
E: Aparece "Parte do texto está dentro de … caixas escondidas…" com o botão "Tirar texto das caixas escondidas". Num documento novo, feito com o modelo atual, esse aviso não aparece.
### T283 – Tirar o texto das caixas (v0.37.0)
F: Clique em "Tirar texto das caixas escondidas". Depois mude o parágrafo "3.1. O órgão gerenciador…" para o estilo "Item_Nivel2" (apague o "3.1." digitado).
E: O aviso diz "Texto retirado das caixas escondidas…". O parágrafo mostra 3.1 (não 3.3) e o texto não mudou de lugar nem de formatação. Ctrl+Z desfaz.
### T284 – Converter os números digitados e salvar (v0.37.0) (Crítico)
F: Clique em "Revisar números digitados à mão". Na lista à esquerda, clique numa linha laranja, desmarque um item, clique em "Converter os marcados" e depois em Salvar. Veja o documento e gere o PDF.
E: A linha clicada leva o texto até o parágrafo, com um contorno laranja. Os marcados perderam o número digitado e mostram a numeração automática (4.2 digitado passa a 4.1); o desmarcado ficou igual. No documento salvo e no PDF os números são os mesmos do editor.
### T285 – A lista não abre sozinha e fecha sem mudar nada (v0.37.0)
F: Abra o editor e não clique em nada. Depois clique em "Revisar números digitados à mão" e feche a lista no ×.
E: A lista só aparece depois do clique. Fechada no ×, nada muda no texto.
### T286 – Documento sem caixas nem números digitados (v0.37.0)
F: Abra o editor de um Edital ou Despacho comum.
E: Nenhum dos dois avisos novos aparece; "Corrigir a numeração" dos números longos continua como antes.
## Tipo do documento externo pela sigla (v0.37.0)
### T287 – NF e RANFS no começo do nome do arquivo (v0.37.0)
F: Num processo de teste, arraste para a árvore três arquivos: "NF 123.pdf", "NFS-e 45.pdf" e "RANFS 7 Empresa.pdf" (não precisa incluir; só veja a lista de conferência).
E: Os dois primeiros vêm com o tipo Nota Fiscal e Nome na Árvore "123" e "45"; o terceiro vem com o tipo Documento e Nome na Árvore "RANFS 7 Empresa".
## Remover Formatação da AGU (v0.37.0)
> Entre no SEI com a extensão na versão 0.37.0, na CCL (ou ligue em Configurações › Licitação (CCL) › Remover Formatação da AGU › Sempre ligada). Use os documentos de teste (Edital 3399512, Minuta de Contrato 3399534, TR 3399829) e não salve, a não ser no T290.
### T288 – Opção nas configurações (v0.37.0)
F: Abra as Configurações da extensão e vá até "Licitação (CCL)".
E: Há o cartão "Remover Formatação da AGU" com Automática (só na CCL), Sempre ligada e Desligada; a Automática vem marcada.
### T289 – Aviso e lista só com o clique (v0.37.0)
F: Abra o editor do Edital 3399512 e não clique em nada; depois clique em "Remover formatação da AGU" na janela de avisos.
E: O aviso conta os trechos riscados, as "Justificativa Modificação Item(ns)" e os trechos coloridos. A lista à esquerda só abre com o clique, com tudo marcado; clicar numa linha leva o texto até o trecho, com um contorno laranja.
### T290 – Remover, conferir e salvar (v0.37.0) (Crítico)
F: Na lista do Edital 3399512, desmarque um trecho riscado e clique em "Remover os marcados". Confira o texto e clique em Salvar; depois gere o PDF.
E: O riscado sumiu sem juntar palavras ("modalidade PREGÃO ELETRÔNICO"); os parágrafos todo riscados e as "Justificativa…" sumiram; o texto ficou preto (links com a cor deles); o trecho desmarcado continua riscado. O documento salvo e o PDF ficam iguais ao editor.
### T291 – Ctrl+Z desfaz tudo de uma vez (v0.37.0)
F: No Edital 3399512, remova tudo e aperte Ctrl+Z uma vez (não salve).
E: O texto volta inteiro como estava, com riscado, cores e "Justificativa…".
### T292 – Texto em branco e marcas do Word (v0.37.0)
F: Abra o editor da Minuta de Contrato 3399534 e clique em "Remover Formatação da AGU".
E: A lista tem as linhas "trecho em branco (invisível) é apagado" e "marcas de comentário do Word saem". Depois de remover, o "1." escondido em branco não aparece no texto e o fundo amarelo das "Justificativa…" sumiu junto com elas.
### T293 – Comentários do SEI (v0.37.0)
F: Num documento de teste, ponha um comentário seu (botão de comentário do editor) num trecho, salve, abra o editor de novo e clique em "Remover Formatação da AGU".
E: O comentário aparece na lista com seu nome; depois de remover, ele some do painel de comentários e, depois de Salvar e abrir de novo, não volta. Comentário de outra pessoa aparece apagado na lista e fica.
### T294 – Fora da CCL e documento sem marcas (v0.37.0)
F: Com a opção em Automática, abra um documento numa unidade que não é a CCL; depois, na CCL, abra um Despacho comum.
E: Nos dois casos não aparece "Remover Formatação da AGU".
## Correções da rodada de testes de 26/11 (v0.37.0)
> Entre no SEI com a extensão na versão 0.37.0 e use documentos de teste não assinados da sua unidade.
### T295 – Linha depois da última pessoa que assina e sem espaço duplo (v0.37.0)
F: Abra no editor a Solicitação de nota de empenho 3399442 (duas pessoas assinam), clique em "Adicionar linhas em branco perto de quem assina", salve, feche e abra de novo. Repita num Despacho, clicando logo que o aviso aparecer.
E: Fica uma linha em branco antes do primeiro nome e outra depois de "Ordenador de despesa" (antes do rodapé). Nenhum lugar fica com dois espaços, e ao abrir de novo a extensão não muda nada.
### T481 – Cabeçalho corrigido não pede para guardar de novo (v0.37.0)
F: Numa unidade com timbre já guardado em "Minhas unidades", abra no editor um documento com o timbre diferente e clique em "Corrigir cabeçalho".
E: O botão "Guardar este cabeçalho como padrão da unidade …" some junto com o de corrigir. Num outro documento, mude o cabeçalho à mão para ficar igual ao guardado e clique em "Guardar este cabeçalho como padrão da unidade …": a extensão diz que ele já é o padrão e não guarda nada.
### T297 – CNPJ com máscara e conferido antes de buscar (v0.37.0)
F: No SEI, abra a busca do SICAF por CNPJ e digite 07783734000133; depois apague e digite um CNPJ com o último número trocado.
E: Enquanto digita, aparecem os pontos, a barra e o hífen (07.783.734/0001-33). Com o número trocado, a janela avisa que o CNPJ está errado e não busca. Com o certo, o campo CNPJ da página do SICAF fica preenchido e a busca termina.
### T298 – SICAF sem "falha do sistema" (v0.37.0)
F: Busque o SICAF de duas ou três notas seguidas.
E: Todos os PDFs chegam. Se o SICAF mostrar "falha do sistema", a extensão espera e tenta sozinha mais duas vezes antes de avisar.
### T299 – SICAF abre sozinho pela Área de Trabalho (v0.37.0)
F: Saia do Compras.gov.br, busque o SICAF de uma nota e faça o login quando pedir.
E: Na Área de Trabalho a extensão abre o SICAF sozinha, na mesma aba, sem pedir para clicar no seu nome. Se ainda aparecer o aviso para clicar no nome, salve a página com o menu do seu nome aberto (Ctrl+S) na pasta de testes.
### T300 – Foco não pula para o outro monitor (v0.37.0)
F: Com dois monitores, comece uma busca do SICAF no segundo e vá digitar num documento ou site no primeiro, até a busca terminar.
E: O cursor continua onde você está digitando; a aba do SEI fica pronta no segundo monitor, esperando você voltar.
### T301 – Janelas abaixo dos botões do SEI (v0.37.0)
F: Num processo com muitos botões na barra do SEI, abra a janela do SICAF e a lista de assinaturas.
E: As janelas abrem no canto de cima, à esquerda, da área do processo, abaixo da barra de botões, sem cobrir nenhum botão; dá para arrastar como antes.
### T302 – Arquivo do SICAF reconhecido pelo nome (v0.37.0)
F: Arraste para a árvore o arquivo consultarSituacaoFornecedor_07783734000133_2026-11-26.pdf.
E: O tipo vem como Sicaf e o Nome na Árvore como 07.783.734/0001-33.
### T303 – Anexar em documento em branco abre o documento certo (v0.37.0)
F: Crie 3 documentos externos em branco, anexe um arquivo no do meio (arrastando o arquivo para a página dele) e depois solte 2 arquivos de uma vez em outro.
E: Depois de anexar, abre à direita o documento que recebeu o arquivo (não o último da árvore). Com 2 arquivos, aparece a lista para escolher um, com "Anexar" e "Cancelar".
### T304 – Arrastar 4 arquivos: todos entram (v0.37.0)
F: Arraste para a árvore os 4 PDFs do T275 (NF 10.2026 - IFTO Palmas 03.pdf, RANFS 10.2026 - IFTO – Palmas 03.pdf, NF … 04.pdf, RANFS … 04.pdf) e clique em "Incluir no processo".
E: Os tipos vêm sozinhos (NF = Nota fiscal, RANFS = Documento) e os 4 documentos entram no processo.
### T305 – Fatura também pede SICAF e Simples (v0.37.0)
F: Num processo com uma Fatura (documento externo do tipo Fatura) depois da última Folha de Encaminhamento, sem Sicaf nem Consulta, abra o processo e clique no botão do SICAF na barra.
E: O botão aparece para a Fatura como para a nota fiscal; a busca inclui Sicaf, Consulta e o Anexo em branco com o nome "Instrumento de Cobrança Fatura nº …".
### T307 – Área de Trabalho não fica parada em "Abrindo o SICAF…" (v0.37.0)
F: Saia do Compras.gov.br, busque o SICAF de uma nota, faça o login e espere na Área de Trabalho, sem clicar em nada.
E: A extensão abre o menu do seu nome, rola a lista até "SICAF" e clica; o SICAF abre na mesma aba, espera uns 3 segundos e vai sozinho para "Situação do Fornecedor", espera mais 1 segundo e só então preenche o CNPJ, sem "Sessão expirada" nem erro; a busca continua sozinha. Se falhar: aperte F12, clique em "Console", copie as linhas "[extensão IFTO] …" e cole aqui.
### T308 – Nunca duas janelas iguais (v0.37.0)
F: Comece uma busca de SICAF e Simples Nacional, feche as páginas do SICAF/Simples antes do fim, volte ao processo no SEI e comece a busca de novo, até o fim.
E: Aparece só uma janela de cada (uma para buscar e uma com "Incluir no processo"), nunca duas iguais uma sobre a outra.
### T311 – PDFs do processo abrem no Firefox (v0.37.0)
F: Abra o processo 23236.010039/2022-91 (nota da RG Segurança e Vigilância, com Sicaf 3400098 e Consulta 3400099 depois da última Folha) e clique no botão do SICAF na barra.
E: A barra não pede Sicaf nem Consulta para essa nota; na janela das notas aparece "Este fornecedor já tem Sicaf neste trecho do processo." e o mesmo para a Consulta. No console (F12 > Console) não aparece "Permission denied". Se falhar: copie as linhas "Extensão IFTO: …" e cole aqui.
### T312 – Sicaf ou Consulta que não abre conta pelo nome (v0.37.0)
F: Só se o T311 ainda mostrar "Não consegui abrir…": faça a busca do SICAF dessa nota até a janela de incluir no SEI.
E: A janela diz "Não consegui abrir … Pelo nome na árvore, contei como já incluído para este fornecedor. Confira na árvore." e não oferece incluir Sicaf nem Consulta de novo.
### T314 – Nome inteiro do documento na árvore (v0.38.0)
F: Abra um processo com documentos de nome comprido (do SEI e externos) e pare o mouse sobre o nome de um deles na árvore; abra também uma pasta fechada da árvore e faça o mesmo.
E: Aparece o nome inteiro do documento numa caixinha, nos documentos do SEI e nos externos, também nos da pasta aberta depois.
### T315 – Duplicar documento do SEI abre o editor (v0.38.0) (Crítico)
F: Num processo de teste, clique no ícone de um documento feito no SEI, na árvore, e em "Duplicar documento".
E: A extensão cria o documento novo sozinha (mesmo tipo, com o original como modelo, mesma descrição, interessados, assuntos e nível de acesso) e o SEI abre o editor dele, como num documento novo feito à mão. Se algum dado não pôde ser copiado, o formulário fica aberto com o aviso, esperando você clicar em Salvar.
### T316 – Duplicar documento externo, vazio (v0.38.0) (Crítico)
F: Num processo de teste, clique no ícone de um documento externo com arquivo (por exemplo, uma Nota Fiscal) e em "Duplicar documento"; depois faça o mesmo com um documento externo vazio.
E: Aparece "Cópia de … criada, sem o arquivo." e o documento novo entra no fim da árvore, vazio, com o mesmo tipo, nome na árvore, data, número, remetente, interessados, classificação, observações e nível de acesso do original, e já aberto à direita. Solte um PDF na página dele: o arquivo é anexado.
### T317 – "R$" mantém o negrito do valor (v0.38.0)
F: No editor de um documento de teste, escreva um valor em negrito (por exemplo, 1.234,56), selecione-o e clique no botão "R$" (valor por extenso). Faça o mesmo com um valor sem negrito.
E: No primeiro caso, o valor e o texto por extenso ficam em negrito; no segundo, sem negrito. Não salve.
### T318 – Linha em branco mantém a formatação (v0.38.0)
F: No editor, num parágrafo com estilo (por exemplo, "Item_Nivel1" ou texto em negrito), aperte Enter duas vezes seguidas; repita dentro de uma célula de tabela.
E: As duas linhas novas ficam com a mesma formatação da linha de cima (antes, a segunda ficava sem formatação). Não salve.
### T319 – Lista de estilos abre no estilo em uso (v0.38.0)
F: No editor de um Edital, ponha o cursor num parágrafo com um estilo do fim da lista (por exemplo, "Edital nível 1") e abra a lista de estilos.
E: A lista abre já rolada até esse estilo, com ele marcado.
### T320 – Pessoas e cargos por unidade nas configurações (v0.38.0)
F: Abra as configurações › Documentos do SEI e veja "Pessoas e cargos". Acrescente uma linha com a sua unidade, o seu nome e um cargo (por exemplo, "CGOC/GAC/DAP/PAL/REI/IFTO = Seu Nome = Coordenador de Gestão Orçamentária do Campus Palmas"). Num documento de teste dessa unidade, ponha o seu nome sozinho numa linha e outro cargo embaixo.
E: A lista começa vazia e aceita a linha. O documento mostra o aviso do cargo e, no editor, o botão "Corrigir para …" põe o cargo certo, com "Campus" em itálico. Não salve.
### T321 – Caixas do que incluir na janela das notas (v0.38.0)
F: Num processo de pagamento com notas sem SICAF, clique no botão das notas na barra.
E: No alto da janela aparecem 4 caixas: SICAF, Simples Nacional e Instrumento de Cobrança marcadas; Consulta consolidada do TCU desmarcada. Ao desmarcar SICAF e Simples, o botão muda para "Incluir … de N empresas (M notas)"; sem nenhuma caixa marcada, o botão fica cinza.
### T322 – Consulta Consolidada TCU em branco (v0.38.0) (Crítico)
F: Num processo de teste com nota sem SICAF, marque também "Consulta consolidada do TCU" e faça a busca até a janela de incluir; confira a lista e clique em "Incluir no processo".
E: A lista mostra, por empresa, Sicaf, Consulta Simples Nacional, "Consulta Consolidada TCU <empresa> – em branco" e, por nota, o Anexo. Na árvore entram nessa ordem; a do TCU vazia. Clicando de novo no botão, a do TCU não é pedida outra vez.
### T323 – SICAF, Simples e editor depois da divisão do fundo (v0.38.1)
F: Faça uma busca de SICAF e Simples numa nota (até a janela de incluir, sem incluir); depois abra um documento no editor e use um botão da extensão (por exemplo, "Corrigir timbre").
E: Tudo funciona como antes (a parte de trás da extensão foi dividida em arquivos menores; nada muda na tela). Se algo parar, copie as linhas "[extensão IFTO]" do console (F12 > Console) e cole aqui.

## Imprimir em paisagem (v0.39.0)
> Instale a versão nova. Se o Firefox pedir permissão para os sites do sistema.gov.br, aceite.
### T324 – Paisagem no Contratos.gov.br (v0.39.0)
F: No Contratos.gov.br, abra "Visualizar Solicitar adesão" e aperte Ctrl+P.
E: A tela de impressão mostra a escolha Retrato/Paisagem; em Paisagem, a página sai deitada.
### T325 – Desligar a impressão em paisagem (v0.39.0)
F: Nas configurações da extensão (Geral), desmarque "Liberar a escolha Retrato/Paisagem ao imprimir", recarregue a página do Contratos.gov.br (F5) e aperte Ctrl+P. Depois marque de novo.
E: Desmarcada, a tela de impressão volta a ser só como o site quer (sem Retrato/Paisagem).
### T326 – Liberar em todos os sites (v0.39.0)
F: Nas configurações (Geral), clique em "Liberar em todos os sites" e aceite o pedido do navegador. Abra outro site que só imprime em retrato, recarregue (F5) e aperte Ctrl+P.
E: Aparece "Liberado em todos os sites" no lugar do botão; no outro site, a tela de impressão mostra Retrato/Paisagem.
### T327 – Remover de todos os sites (v0.39.0)
F: Depois do T326, nas configurações (Geral), veja o grupo "Licitação": o botão "Permitir no Compras IFTO" deve continuar lá. Depois clique em "Revogar acesso", no cartão da impressão, e imprima de novo o outro site (F5, Ctrl+P).
E: "Permitir no Compras IFTO" não some por causa do T326; depois de remover, volta o botão "Liberar em todos os sites" e o outro site volta a imprimir só em retrato (o sistema.gov.br continua com paisagem).

## Instrumento de Cobrança, etapa 1 (v0.40.0)
> Rode `npm run rodar-sei`. Use um processo de pagamento da CGOC com nota fiscal depois da última Folha (ex.: 23236.010039/2022-91, contrato 144270). Nada é salvo no Contratos.gov.br nestes testes.
### T328 – Ligar a opção do Instrumento de Cobrança (v0.40.0)
F: Configurações › SICAF e Simples › marque "Mostrar o botão Instrumento de Cobrança…" e aceite o pedido do navegador. Depois desmarque e marque de novo, recusando o pedido.
E: Aceito: a caixa fica marcada. Recusado: a caixa volta a ficar desmarcada.
### T329 – Botão no SEI sem contrato salvo (v0.40.0)
F: Com a opção ligada, abra o processo de pagamento na CGOC e clique em "Instrumento de Cobrança" na barra da extensão, depois em "Abrir o Contratos.gov.br".
E: O botão só aparece em processo com nota ou fatura; a janela explica onde clicar no site e o Contratos.gov.br abre em outra aba.
### T330 – Salvar o contrato na tela de cadastro (v0.40.0)
F: Logo depois do T329, no Contratos.gov.br abra o contrato, "Instrumentos de cobrança" › "Adicionar". No quadro "Salvar este contrato?" confira o processo, escolha o Tipo Lista e clique em "Salvar". Feche a aba sem salvar o Instrumento de Cobrança.
E: O quadro mostra o contrato e a empresa certos, com o número do processo do SEI; depois de salvar, o contrato aparece na lista "Contratos salvos" das configurações. Abrir a tela de novo não mostra mais o quadro.
### T331 – Botão no SEI com contrato salvo (v0.40.0)
F: Depois do T330, recarregue o processo no SEI (F5) e clique em "Instrumento de Cobrança".
E: Abre a janela "Nota … – Contrato …" (nota conferida com o ateste); ao clicar em "Abrir o cadastro", abre em outra aba a tela "Cadastrar instrumento de cobrança" do contrato salvo. Com duas ou mais notas sem Instrumento, antes pede "Escolha a nota do Instrumento de Cobrança (uma de cada vez):".
### T332 – Aviso de nota sem Instrumento de Cobrança (v0.40.0)
F: Com a opção do Instrumento de Cobrança ligada, abra na CGOC um processo cuja nota já tem Sicaf e Consulta, mas o "Anexo Instrumento de Cobrança" está sem PDF (ex.: 23236.010039/2022-91). Depois desligue a opção nas configurações.
E: Ligada: a barra mostra "1 nota sem Instrumento de Cobrança – Buscar". Desligada: o aviso some.
### T333 – Caixas marcadas só para o que falta (v0.40.0)
F: No mesmo processo, clique no aviso da barra.
E: Na janela das notas, só a caixa "Instrumento de Cobrança" vem marcada; SICAF, Simples e TCU vêm desmarcadas. O botão diz "Buscar Instrumento de Cobrança de 1 empresa (1 nota)".
### T334 – PDF do Instrumento de Cobrança no Anexo (v0.40.0) (Crítico)
F: Com o contrato salvo para o processo (T330), clique em "Instrumento de Cobrança" na barra e, na janela, no botão verde de buscar ("… Instrumento de Cobrança de 1 empresa (1 nota)"). Se o Contratos.gov.br pedir, entre com o gov.br. Na janela final, clique em "Ver o PDF" e depois em "Incluir no processo".
E: A aba do Contratos.gov.br abre, mostra o aviso da extensão e fecha sozinha. A janela mostra o número, a situação e o valor do Instrumento; o PDF tem os dados da página "Visualizar". Depois de incluir, o Anexo que já estava no processo ganha o PDF e continua com o mesmo nome (nenhum Anexo novo).
### T335 – Buscar de novo um SICAF que já está no processo (v0.40.0)
F: Num processo com nota que já tem Sicaf e Consulta, mas sem Instrumento de Cobrança, abra a janela das notas, marque também "SICAF" e clique no botão.
E: A extensão busca o SICAF de novo e, no fim, oferece incluir um novo Sicaf com o PDF de hoje (o antigo continua no processo).
### T336 – Botão Instrumento de Cobrança: nota que já tem Instrumento (v0.40.0) (Crítico)
F: No processo 23236.010039/2022-91 (nota 1238, Instrumento já cadastrado no site e Anexo sem PDF), clique em "Instrumento de Cobrança" na barra. Entre no Contratos.gov.br se pedir. Depois clique em "Pôr o PDF no Anexo".
E: A janela diz que a nota já tem Instrumento de Cobrança (número, situação e valor), não oferece abrir o cadastro e mostra "Ver o PDF". Depois do clique, o Anexo que já estava no processo ganha o PDF e mantém o nome.
### T337 – Botão Instrumento de Cobrança: nota nova conferida (v0.40.0)
F: Num processo com contrato salvo e uma nota ainda sem Instrumento de Cobrança no site, clique em "Instrumento de Cobrança". Com duas ou mais notas, escolha uma.
E: A janela mostra "A nota ainda não tem Instrumento de Cobrança no Contratos.gov.br" e o resultado da conferência (ou "Nota, ateste e contrato conferem"); "Abrir o cadastro" abre a tela de cadastro do contrato.
### T338 – CNPJ ou valor diferente pede duas confirmações (v0.40.0)
F: Num processo cuja nota tem valor ou CNPJ diferente do ateste (ou o contrato salvo é de outra empresa), clique em "Abrir o cadastro" (botão Instrumento de Cobrança) ou em "Buscar SICAF e Simples" (janela das notas) três vezes.
E: 1º clique: aviso vermelho e botão "Continuar mesmo assim". 2º clique: o aviso aparece de novo com as diferenças e o botão "Sim, continuar mesmo assim". Só o 3º clique segue. Com outra diferença em vermelho (ex.: número da nota), basta o 2º clique.
### T339 – Consulta Consolidada do TCU com o PDF (v0.40.0) (Crítico)
F: Configurações › SICAF e Simples › clique em "Permitir acesso ao Compras.gov.br, ao Simples Nacional e ao TCU" e aceite. Num processo com nota, abra a janela das notas, marque "Consulta consolidada do TCU" e clique no botão. Na janela final, clique em "Ver o PDF" do TCU e depois em "Incluir no processo".
E: Nenhuma aba do TCU abre; a janela "Consultando o TCU" aparece por alguns segundos. O PDF é o mesmo do botão "Baixar PDF" do site. A Consulta Consolidada TCU entra no processo com o PDF e o nome da empresa. Se um cadastro (ex.: CNJ) estiver fora do ar, aparece um aviso amarelo com "Consultar à mão".
### T340 – Botões da janela das notas e escolha guardada no processo (v0.40.0)
F: Abra a janela das notas (clique no aviso da barra). Em "Incluir no processo:", desmarque "SICAF" e marque "Consulta TCU", clique no botão de buscar e depois em "Cancelar". Abra a janela das notas de novo (F5 e clique no aviso).
E: Aparecem só 4 caixas (SICAF, Simples Nacional, Consulta TCU, Instrumento de Cobrança), marcadas quando ligadas. Na segunda vez, voltam como você deixou (SICAF desmarcado, TCU marcado), mas só marcados os que ainda faltam no processo. Em outro processo sem escolha guardada, vêm marcados SICAF, Simples e Instrumento (só os que faltam). Na segunda vez aparece "Guardado para este processo" embaixo das caixas. Desmarcando as 4 caixas, o botão de buscar fica cinza com "Ligue pelo menos um documento".

### T341 – Pausas de 1 segundo na busca do SICAF (v0.40.0)
F: Faça uma busca do SICAF de uma nota, do login até o PDF.
E: A busca fica mais rápida e termina com o PDF. Se aparecer "Sessão expirada" ou "falha do sistema" mais de uma vez, comente no cartão (as pausas voltam a ser maiores).

## Documentos do CNPJ selecionado
### T342 – Configurações: documentos ao selecionar um CNPJ (v0.40.0)
F: Configurações › SICAF e Simples › "Ao selecionar um CNPJ no SEI, mostrar": veja o que já vem marcado. Marque só "SICAF" e selecione um CNPJ num documento do SEI; depois marque também "Consulta do Simples Nacional" e selecione de novo; por fim desmarque tudo e selecione de novo.
E: Na CGOC (que usava "Automática") já vêm marcados SICAF e Simples (e Instrumento de Cobrança, se essa opção estava ligada). Só SICAF: o botão ao lado do CNPJ diz "Incluir SICAF". Dois marcados: "Incluir documentos". Nada marcado: nenhum botão aparece.
### T343 – Instrumento de Cobrança liga junto (v0.40.0)
F: Com "Instrumento de Cobrança (Contratos.gov.br)" desligado, marque "Instrumento de Cobrança" em "Ao selecionar um CNPJ no SEI, mostrar". Depois desligue "Instrumento de Cobrança (Contratos.gov.br)".
E: Ao marcar, o navegador pede o acesso ao Contratos.gov.br e a opção "Instrumento de Cobrança (Contratos.gov.br)" fica ligada. Ao desligá-la, o "Instrumento de Cobrança" do CNPJ selecionado fica desmarcado.
### T344 – Incluir SICAF e Simples de um ateste antigo (v0.40.0)
F: Com SICAF, Simples e Consulta TCU marcados nas configurações, abra um ateste que está antes da última Folha de Encaminhamento, selecione o CNPJ da empresa e clique em "Incluir documentos". Desmarque "Consulta TCU" e clique em "Incluir".
E: A janela mostra o CNPJ e uma caixa para cada documento, todas marcadas. Depois da busca, Sicaf e Consulta do Simples entram no fim do processo; a Consulta TCU não. Abrindo a janela de novo, as três caixas voltam marcadas.
### T345 – Mesma janela no botão da barra e no menu do PDF (v0.40.0)
F: Num documento do SEI, abra o menu do botão direito sem CNPJ selecionado e escolha incluir documentos do CNPJ. Depois, num PDF aberto no navegador, selecione um CNPJ, clique com o botão direito e escolha "Incluir documentos deste CNPJ".
E: As duas formas abrem a janela com o campo do CNPJ e as caixas dos documentos marcados nas configurações (só o campo, se houver um só documento).
### T346 – Instrumento de Cobrança pelo CNPJ do ateste antigo (v0.40.0) (Crítico)
F: Com "Instrumento de Cobrança" marcado em "Ao selecionar um CNPJ no SEI, mostrar" e o contrato salvo, abra o processo 23236.023830/2025-11, abra o ateste da Fatura (antes da última Folha), selecione o CNPJ e clique em "Incluir documentos". Deixe marcados só "Instrumento de Cobrança" e a nota, clique em "Incluir"; na janela final, clique em "Incluir no processo" e depois em "Sim, incluir".
E: A janela lista a nota do ateste ("Nota 3626 (3384844) – vai para o Anexo vazio …"), marcada. A extensão busca o Instrumento no Contratos.gov.br; a janela final pergunta "Colocar o PDF no Anexo Instrumento de Cobrança … (nº SEI)?" e só depois do "Sim, incluir" o PDF entra nesse Anexo vazio (mesmo antes da Folha), sem criar outro.
### T347 – Instrumento de Cobrança pelo número SEI da nota (v0.40.0)
F: Clique em "Incluir SICAF" na barra (ou selecione um CNPJ num documento que não é ateste nem nota), deixe marcado "Instrumento de Cobrança" e digite o número SEI de uma nota do processo; tente também um número que não é de nota.
E: Com o número da nota, a busca segue para essa nota. Com outro documento aparece "O documento … não é uma nota fiscal nem uma fatura."; com número que não existe, "Não encontrei neste processo um documento com o número SEI …". Sem Anexo vazio da nota, um Anexo novo entra no fim do processo.
### T348 – Nome da empresa e "já tem" no ateste (v0.40.0)
F: No processo 23236.012601/2024-82, com SICAF, Simples e TCU marcados nas configurações, abra o ateste da Fatura, selecione o CNPJ e clique em "Incluir documentos".
E: A janela mostra "Empresa: <nome do ateste>". SICAF e Simples vêm desmarcados com "já tem: Sicaf … (nº SEI)" e "já tem: Consulta …" (os que estão depois desse ateste, antes da próxima Folha); TCU vem marcado. Marcando o SICAF de novo, ele é buscado e incluído outra vez.
### T349 – Filial sem SICAF: buscar a matriz (v0.40.0)
F: Selecione o CNPJ de uma filial (final diferente de 0001-xx) que não tem SICAF próprio e busque o SICAF (pela janela do CNPJ ou pela janela das notas). No resultado, clique em "Buscar a matriz …".
E: O cartão da empresa mostra o erro do SICAF e o botão "Buscar a matriz" com o CNPJ da matriz (mesmos 8 primeiros números + 0001). Depois da busca, a mesma janela volta com o PDF do SICAF da matriz no lugar do que faltou e um aviso amarelo; o resto (Simples, TCU, Anexos) continua como estava, sem buscar de novo.
### T350 – Configurações antes da primeira visita ao SEI (v0.40.0)
F: Com a extensão recém-atualizada (sem escolha gravada para "Ao selecionar um CNPJ no SEI, mostrar"; ou apague essa escolha), abra as Configurações e veja o grupo do CNPJ; depois abra o SEI com as Configurações ainda abertas.
E: Antes do SEI, as quatro caixas vêm desmarcadas com o aviso "Abra o SEI uma vez para ver aqui os documentos que você já usava…"; marcar uma caixa grava só o que está na tela e some com o aviso; ao abrir o SEI com a página aberta e sem escolha, as caixas se acertam sozinhas e o aviso some.
### T351 – Sem contrato salvo: botão "Abrir Contratos.gov.br" e busca pelo CNPJ (v0.40.1)
> Antes: ligue "Instrumento de Cobrança" nas configurações e entre no Contratos.gov.br com o gov.br. Use um processo sem contrato salvo.
F: Selecione o CNPJ de uma nota, deixe só "Instrumento de Cobrança" marcado e busque. No aviso amarelo clique em "Abrir Contratos.gov.br".
E: Abre a lista de contratos do site, os filtros saem, o CNPJ é pesquisado e aparece o quadro "Extensão IFTO" com o contrato da empresa; clicar nele abre o cadastro do Instrumento de Cobrança com o quadro "Salvar este contrato?".
F: Faça o teste com a sessão do Contratos.gov.br fechada (sem login).
E: O site cai na entrada, a extensão clica em "Entrar com gov.br" e, na página do gov.br, em SerproID (só com a opção ligada nas configurações; QR code e código são seus). Depois do login a aba volta sozinha à lista e o CNPJ é pesquisado.
F: Repita com o site na UASG errada (ou com um CNPJ sem contrato).
E: O quadro diz que o contrato pode ser de outra UASG e que é preciso trocar a unidade no site; depois de trocar, "Procurar novamente" acha o contrato.
### T352 – Instrumento de Cobrança: o que a extensão leu da nota (v0.41.0)
> Antes: "Instrumento de Cobrança" ligado nas configurações; processo com contrato salvo, nota e ateste. Nada é preenchido no site nesta etapa.
F: No processo, clique em "Instrumento de Cobrança" e escolha a nota (teste com uma NFS-e, uma NF-e/DANFE e uma Fatura, em processos diferentes).
E: Na janela, depois dos avisos, aparece "O que li da nota para o cadastro:" com Tipo, Emissão, Número, Série (NF-e), Chave (NF-e), Mês de referência, Valor e Optante pelo Simples, todos iguais à nota. O que não deu para ler vem num aviso amarelo.
F: Compare o Valor com o da nota (na fatura de água "Fatura Agrupada", deve ser o "Total da fatura").
E: O valor e o mês de referência (o do período escrito na nota) conferem; sem Consulta do Simples no processo, o Optante sai do texto da nota ou "Não" com aviso amarelo.
### T353 – Instrumento de Cobrança: preencher o cadastro sem salvar (v0.41.0) (Crítico)
> Antes: "Instrumento de Cobrança" ligado; processo com contrato salvo (com Tipo Lista), nota e ateste assinado. Use o contrato 144270 / processo de vigilância. A extensão nunca salva: só você, no botão do site.
F: No SEI, clique em "Instrumento de Cobrança", escolha a nota e clique em "Abrir o cadastro". Espere o quadro "Cadastro preenchido (não salvo)" (pode levar uns 15 segundos).
E: A tela do site abre preenchida: Unidade 158336, Processo (o de pagamento), Tipo Lista, Tipo de Instrumento, Dt. Emissão, Número, Glosa/Juros/Multa 0,00, Histórico (o termo mais recente) e Itens; na aba Itens a linha com quantidade 1 e valor = valor da nota; Referência (mês da nota) e Empenho com o valor; Optante; Dt. Recebimento e Dt. Liquidação = dia em que o ateste foi assinado. Campos que ela não conseguiu ficam com borda vermelha e aparecem no quadro. Nada é salvo: não clique em criar se algo estiver errado.
F: Confira a aba "Dados básicos", o campo "Arquivo do Instrumento de Cobrança" e a aba "Outras informações".
E: O PDF da nota está no campo Arquivo; Repactuação "Não"; Referência e Empenho certos. Diga no cartão o que ficou errado ou em branco.
### T354 – Instrumento de Cobrança: item, empenho, UASG e outros modelos (v0.41.0) (Crítico)
F: Com um contrato que tem mais de um item no histórico (ou mais de um empenho), repita o teste e escolha você o item/empenho que a extensão deixou em vermelho; depois abra de novo com outra nota do mesmo contrato.
E: Na segunda vez a extensão já usa o item que você escolheu na primeira (o empenho não fica guardado: um contrato pode ter vários).
F: Troque a unidade do site para outra UASG e clique de novo no botão do SEI; repita com uma NF-e (DANFE) e uma Fatura.
E: Com a UASG trocada, o quadro diz "Não preenchi o cadastro" e pede para trocar a unidade. Na NF-e entram Número, Série e Chave (sem espaços); na Fatura, o Tipo "Fatura".
### T356 – Depois de salvar o Instrumento de Cobrança, o PDF vai para o Anexo vazio (v0.41.1) (Crítico)
> Antes: "Instrumento de Cobrança" ligado; processo aberto no SEI com o Anexo vazio da nota (ex.: "Anexo Instrumento de Cobrança NF nº 4 AGRIC. FAMILIAR DO", número SEI 3400884). Nada é gravado no SEI sem o seu clique.
F: No processo 23236.021490/2026-67, selecione o CNPJ no ateste 3400637, clique no botão da extensão e olhe a janela do CNPJ, com "Instrumento de Cobrança" marcado.
E: A janela mostra que a nota vai para o seu Anexo vazio ("Nota 4 → vai para o Anexo vazio 3400884"); ao confirmar, o PDF entra nesse Anexo, sem criar documento novo.
F: Em outro processo, deixe a extensão abrir o cadastro de uma nota, confira e clique em "Salvar" no site.
E: O site volta para a lista; um aviso da extensão diz que está procurando o Instrumento salvo; a aba do SEI vem para a frente com a janela "Instrumento de Cobrança salvo", o link "Ver o PDF" e o Anexo de destino. Só ao clicar em "Pôr o PDF no Anexo" o PDF entra no processo. Com duas notas salvas, as duas aparecem na mesma janela.
F: Salve um cadastro com o processo fechado no SEI.
E: O aviso no site pede para abrir o processo no SEI e recarregar a página (F5); depois disso o PDF vai para o SEI.
### T357 – PDF do Instrumento de Cobrança igual ao do site (v0.41.1)
F: Abra o PDF de um Instrumento posto pela extensão e compare com a impressão da página "Visualizar" do site (botão da impressora > Salvar como PDF).
E: Mesmo cabeçalho (seu nome, UASG, CNPJ, órgão), mesmos campos na mesma ordem, linhas listradas, tabelas de Empenhos e Histórico com as colunas; "Baixar Arquivo" abre o PDF da nota e, em Ações, "Editar" e "Visualizar" abrem o Instrumento no site. Diga no cartão o que ficou diferente.
### T358 – Empenho achado no cadastro do Instrumento de Cobrança (v0.41.1)
F: Num processo cuja nota traz o empenho na forma curta (ex.: 2026NE25), abra o cadastro do Instrumento de Cobrança pela extensão.
E: O campo Empenho vem preenchido com o empenho certo (o site mostra 2026NE000025), sem o aviso "o empenho … não está na lista do site".
### T359 – Nota com número de 1 ou 2 dígitos é achada na lista do site (v0.41.1)
F: No SEI, peça o Instrumento de Cobrança de uma nota com número curto (ex.: nota 7 ou 45) que já tenha Instrumento no site.
E: Na aba do site, a Situação muda sozinha para "Pendente", a extensão acha a nota e leva o PDF; no fim a Situação volta para "-". Se a nota não estiver pendente (ex.: paga), a extensão tira o filtro, lê a lista inteira (demora mais) e acha do mesmo jeito.
### T360 – Entrada automática no Contratos.gov.br na busca do Instrumento de Cobrança (v0.41.1)
F: Com "Entrar com SerproID" ligado nas configurações e a sessão do Gov.br vencida (ou depois de sair do Contratos.gov.br), peça no SEI o Instrumento de Cobrança de uma nota.
E: A aba do Contratos.gov.br abre na entrada, a extensão clica sozinha em "Entrar com gov.br" e, na página do Gov.br, em SerproID; você só lê o QR code ou digita o código. Depois da entrada, a aba volta sozinha para a lista de Instrumentos de Cobrança do contrato e a busca continua. Se o site voltar para a página de entrada logo depois do login, a extensão clica de novo em "Entrar com gov.br" sozinha (até 3 vezes) e entra sem pedir nada.
### T361 – Entrada automática depois de salvar o Instrumento de Cobrança (v0.41.1)
F: Abra o cadastro do Instrumento de Cobrança pela extensão e deixe a aba parada até a sessão do Gov.br vencer (ou saia do Gov.br em outra aba); depois clique em "Salvar".
E: Se o site pedir a entrada, a extensão clica em "Entrar com gov.br" e em SerproID como na busca; depois da entrada a aba volta sozinha para a lista do contrato, acha o Instrumento novo e o SEI pergunta se põe o PDF no Anexo. (Se o site perder o que foi preenchido ao pedir a entrada, anote no card.)
### T362 – Sessão vence no meio da busca ou ao abrir o cadastro do Instrumento de Cobrança (v0.41.1)
F: Com "Entrar com SerproID" ligado, peça no SEI o Instrumento de Cobrança de uma nota e, enquanto a aba do Contratos.gov.br procura (ou quando ela vira a tela de cadastro), saia do Gov.br em outra aba. Repita deixando a sessão vencer antes de a extensão abrir o link.
E: Sempre que o site mostrar a página de entrada, a extensão clica sozinha em "Entrar com gov.br" (e em SerproID no Gov.br). Depois da entrada, a aba volta sozinha para a lista do contrato (a busca recomeça) ou para a tela de cadastro. A nota nunca aparece como "sem Instrumento de Cobrança" só porque a sessão venceu.
### T355 – Nota sem Instrumento de Cobrança: a aba da busca vira o cadastro (v0.41.0)
F: Na janela das notas (SICAF/Simples) com "Instrumento de Cobrança" ligado, busque uma nota que ainda não tem Instrumento de Cobrança no site (ex.: fatura 28942859, contrato 358350). Olhe a aba do Contratos.gov.br que abre.
E: Na lista do site, a extensão digita o número da nota na caixa "Pesquisar..." e espera o resultado. Sem Instrumento de Cobrança, a mesma aba (sem fechar) vira a tela de cadastro; depois de o site terminar de carregar, ela se preenche sozinha (como no T353), sem salvar. A fatura 28942859 entra com número 28942859, emissão 26/11/2026, referência 11/2026 e valor 29.430,00.
F: Repita com uma nota que já tem Instrumento de Cobrança, mas que não aparece na primeira página da lista.
E: A extensão acha o Instrumento pela pesquisa e põe o PDF dele no Anexo (não abre cadastro).
F: Se a tela do site mostrar "Leitura da nota no SEI" em amarelo, copie o texto para o cartão.
### T363 – Contrato salvo com a janela do SEI ainda aberta (v0.41.1)
F: Num processo sem contrato salvo, na janela das notas (SICAF/Simples) clique em "Abrir Contratos.gov.br", escolha o contrato e salve-o no quadro "Salvar este contrato?". Volte à aba do SEI, sem fechar a janela, e clique de novo em "Abrir Contratos.gov.br".
E: A extensão não pesquisa o CNPJ de novo: procura a nota na lista do contrato salvo e, se ela não tiver Instrumento de Cobrança, abre o cadastro já preenchido (sem salvar). O aviso amarelo na janela do SEI troca para o resultado dessa busca.

### T364 – Ateste numa pasta anterior, com nota que começa com o ano (v0.41.1)
F: Abra o processo 23236.021969/2024-31. Abra o ateste da nota 2026-1800 (fica numa pasta anterior à última Folha de Encaminhamento), selecione o CNPJ da FENIX e peça o Instrumento de Cobrança.
E: A janela mostra a caixa "Nota 1800 (3398462)" marcada, sem pedir o número SEI da nota, e uma nota só (não aparece uma "Nota 2026" a mais). Seguindo, o cadastro no Contratos.gov.br vem com o número 1800.

### T365 – Contrato salvo: o aviso muda e a janela sem utilidade fecha (v0.41.1)
F: Num processo sem contrato salvo, peça o Instrumento de Cobrança de uma nota. Na janela do SEI, clique em "Abrir Contratos.gov.br", escolha o contrato e salve-o. Volte à aba do SEI sem fechar a janela e clique no botão do aviso.
E: Ao voltar, o aviso já diz "contrato salvo" e o botão se chama "Procurar a nota no contrato". Ao clicar, a janela antiga fecha (se não tinha SICAF ou Simples para incluir) e só fica a janela "Procurando no Contratos.gov.br"; o cadastro abre preenchido. Se a janela tinha SICAF ou Simples para incluir, ela continua aberta, com o aviso da nota atualizado.

### T366 – Instrumento salvo vai para o Anexo vazio de uma pasta anterior (v0.41.1)
F: Abra o processo 23236.021969/2024-31 (o "Anexo Instrumento de Cobrança NF nº 2026 1800" vazio fica numa pasta anterior à última Folha de Encaminhamento). Salve o Instrumento de Cobrança da nota 1800 no Contratos.gov.br e volte à aba do SEI.
E: A janela "Instrumento de Cobrança salvo" diz "vai para o Anexo vazio Anexo Instrumento de Cobrança NF nº 2026 1800 (3400113)" e o botão é "Pôr o PDF no Anexo". Ao clicar, o PDF entra nesse Anexo (não é criado um Anexo novo).

### T367 – Duplicar documento externo com a data de hoje (v0.41.1)
F: Num processo, clique no ícone de um documento externo com data antiga, na árvore, e escolha "Duplicar documento".
E: O documento novo aparece na árvore com o mesmo tipo e nome, mas com a data de hoje (confira em "Consultar/Alterar Documento Externo").

### T368 – Aviso das notas sem SICAF com "Sempre ligada" na CGOC (v0.41.1)
F: (Mudou na v0.55.0.) No SEI, na unidade da CGOC, abra o processo 23236.010366/2024-12 e aperte F5.
E: No alto da página aparece o aviso das notas (por exemplo "1 empresa sem SICAF ou Simples (2 notas) – Buscar") e nenhum botão "Incluir SICAF". Em outra unidade, nenhum dos dois.

### T369 – Aviso de valor diferente mostra os dois valores (v0.41.1)
F: No processo 23236.010366/2024-12 (na CGOC), clique no aviso das notas sem SICAF ("– Buscar") e veja o cartão da nota 965.
E: (Mudou na v0.64.0.) O aviso diz "Ateste R$ 334,12, nota R$ 344,12. Confira com quem atestou."

### T370 – Janela das notas igual à janela do CNPJ (v0.41.1)
F: No processo 23236.010366/2024-12 (na CGOC), clique no aviso das notas sem SICAF ("– Buscar"). Depois, feche, selecione um CNPJ num ateste e abra a janela do CNPJ.
E: As duas janelas têm o mesmo jeito: "Incluir no processo:" com caixas de marcar (SICAF, Simples Nacional, Consulta TCU, Instrumento de Cobrança), sem os botões grandes; as notas em lista simples, sem moldura. Marcar e desmarcar uma caixa muda o texto do botão de buscar; com as quatro desmarcadas, o botão fica cinza.

### T371 – Instrumento de Cobrança escolhe só empenho do campus Palmas (v0.41.2)
F: Abra o cadastro de Instrumento de Cobrança pela extensão num contrato sem empenho de 2026 do campus (como o do teste anterior) e depois num contrato com um só empenho de 2026 do campus.
E: Nunca escolhe empenho de outra unidade. A extensão olha os empenhos de 2024, 2025 e 2026 e usa o mais antigo com saldo: sem nenhum do campus, aparece em vermelho "não há empenho de 2026, 2025 nem 2024 do campus (UG 158336)"; se encontrar um de 2025, aparece em amarelo o número dele na forma curta, por exemplo "Empenho 2025NE45 (restos a pagar)". No segundo, aparece o número na forma curta, por exemplo "Empenho 2026NE13" (sem os zeros depois do NE); se o saldo do sistema for menor que o valor da nota, aparece em amarelo o saldo e o valor da nota. Numa nota seguinte do mesmo contrato, a extensão não repete o empenho escolhido antes.

### T372 – Fatura com CNPJ sem pontos e mensagens sem "achei" (v0.41.2)
F: No processo da fatura 5971 (TELECOMUNICAÇÕES BRASÍLIA), abra a janela das notas sem SICAF ou Simples, ou selecione o CNPJ no ateste da fatura.
E: A linha da fatura mostra "Nota 5971 – Novembro/2026" (o nome do documento na árvore; não "Nota ? – fornecedor"). Não aparece aviso vermelho de tomador nem de CNPJ do fornecedor: a extensão reconhece o CNPJ 18.843.645/0001-51 e o do Campus Palmas, mesmo escritos na fatura sem pontos. Nenhuma mensagem da extensão usa "Não achei": aparece "Não encontrei".

### T373 – Sicaf, Consulta e Instrumento de Cobrança incluídos de uma vez, sem Anexo repetido (v0.41.2)
F: Num processo com nota sem SICAF, sem Simples e sem Instrumento de Cobrança, selecione o CNPJ e peça os três documentos. Na aba de cadastro do Contratos.gov.br que abrir, confira e salve. Volte ao SEI sem clicar ainda em "Incluir no processo".
E: A tela de cadastro não mostra o aviso "não consegui usar a Consulta do Simples Nacional": o campo de optante vem da consulta que a busca acabou de fazer. Depois de salvar, não abre uma segunda janela: a janela "Incluir no processo" ganha o aviso verde "Instrumento de Cobrança nº … salvo" e o Anexo da nota passa a dizer "(com o PDF)". Ao clicar em "Incluir no processo", entram Sicaf, Consulta e um único Anexo, já com o PDF do Instrumento.

### T374 – Duplicar documento externo que já tem arquivo (v0.41.2) (Crítico)
F: Com o Console aberto (F12 › Console), num processo, clique no ícone de um documento externo que já tem o PDF (por exemplo, uma Nota Fiscal) e escolha "Duplicar documento". Repita com um documento externo digitalizado, se houver.
E: A cópia aparece na árvore, sem o arquivo, com a data de hoje, o mesmo formato (Nato-digital ou Digitalizado) e o mesmo nível de acesso (Público ou Restrito) do original. Não aparece "O SEI não salvou a cópia.". No Console aparecem as linhas "Extensão IFTO: duplicar documento externo: dados da cópia." e "… cópia salva pelo SEI.". Se der erro, copie a linha "Extensão IFTO: o SEI não salvou a cópia…" e envie no chat.

### T375 – Duplicar documento externo abre a página de alteração da cópia (v0.41.2)
F: Com o Console aberto (F12 › Console), num processo, clique no ícone de um documento externo e escolha "Duplicar documento". Depois, nas configurações da extensão, desmarque "Abrir a cópia de documento externo para alteração" e duplique de novo.
E: Na primeira vez, a cópia aparece na árvore e, logo depois, abre à direita a página "Alterar Registro de Documento Externo" da cópia (a mesma em que se anexa o arquivo), com o campo "Nome na Árvore" já selecionado: ao digitar, o nome antigo é trocado pelo novo. No Console aparecem "Extensão IFTO: duplicar documento externo: página de alterar a cópia aberta." e "… campo \"Nome na Árvore\" selecionado.". Na segunda vez, a cópia só aparece na árvore, sem abrir a página de alteração. Se a página não abrir, copie a linha "Extensão IFTO: duplicar documento externo: não consegui abrir…" e envie no chat.

### T376 – Instrumento de Cobrança: unidade, valor unitário, quantidade e valor total (v0.41.2)
F: Com o Console aberto (F12 › Console), abra o cadastro pelo botão "Instrumento de Cobrança" do SEI numa nota de um contrato. Se puder, use também um contrato em que a unidade 158336 não esteja cadastrada.
E: A unidade vem "158336 - IFTO/CAMPUS PALMAS"; sem ela, o quadro mostra aviso vermelho "a UASG 158336 não é unidade descentralizada deste contrato…", o campo fica com borda vermelha e nenhuma outra unidade é escolhida. Se o site preencher sozinho um valor unitário ou uma quantidade diferentes, o quadro mostra aviso amarelo com o valor do site e o item fica com o valor da nota e quantidade 1. Valor total do item, Referência e Empenho valem o da nota; se não, aviso vermelho. No Console aparecem linhas "Extensão IFTO: cadastro do Instrumento de Cobrança…".

### T377 – Confirmação ao criar o Instrumento de Cobrança com unidade ou valor diferentes (v0.41.2) (Crítico)
F: Na tela já preenchida, troque o Valor total do item por outro valor (ou a unidade, se houver outra) e clique em "Criar Instrumento de Cobrança". Depois repita com tudo certo.
E: Com a diferença, aparece uma pergunta listando o que está diferente; "Cancelar" não cria nada e a tela continua como está; "OK" cria. Com tudo certo, não aparece pergunta e o instrumento é criado normalmente.
## Trocar UASG no Contratos.gov.br

### T378 – Campo "UASGs do Contratos.gov.br" nas configurações (v0.42.0)
F: Abra as configurações da extensão, no cartão do Instrumento de Cobrança, digite no campo "UASGs do Contratos.gov.br": 158131 158336, 15833, 158131 e saia do campo. Feche e abra as configurações de novo.
E: O campo guarda só "158131, 158336" (sem repetir e sem o número de 5 dígitos). Apagando tudo, o campo fica vazio.

### T380 – Janela da lista de contratos se arrasta e "Procurar novamente" (v0.42.0)
F: (Mudou na v0.58.0.) Na janela da extensão sobre a lista de contratos, arraste-a pelo topo (onde está "Extensão IFTO"). Depois, com um CNPJ sem contrato, confira os botões.
E: A janela se move e os botões continuam clicáveis. Os botões se chamam "Trocar UG/UASG" e "Procurar novamente" (nunca "Procurar de novo").

### T381 – Várias UASGs: lista dentro da janela e UASG acrescentada às configurações (v0.42.0)
F: (Mudou na v0.58.0.) Com um usuário que tenha mais de duas UASGs no "Mudar UG/UASG" do site (ou, se só tiver duas, pule este teste), digite 158336 no campo das configurações, procure um CNPJ sem contrato e clique em "Trocar UG/UASG". Escolha na lista uma UASG que não esteja no campo.
E: A lista mostra primeiro as UASGs do campo e depois as outras do site (sem a que o site está usando). Ao escolher, a troca acontece e a UASG escolhida passa a aparecer no campo das configurações. Com o campo vazio, ele continua vazio.

### T382 – Troca pela página "Mudar UG" quando a troca em segundo plano falha (v0.42.0)
F: (Mudou na v0.58.0.) Abra o Console (F12 › Rede). Faça uma troca pelo botão "Trocar UG/UASG" (como no teste que já passou), deixando "Manter registros" marcado. Clique com o botão direito no pedido "mudaug", escolha "Bloquear URL" e volte à UASG anterior pelo botão "Trocar UG/UASG".
E: O site abre sozinho a página "Mudar UG/UASG", a extensão escolhe a UASG e clica em "Alterar", a lista de contratos volta e a janela diz "UASG trocada para …" e procura de novo. No Console, a linha "usando a página Mudar UG, porque…" explica o motivo.

### T383 – Fechar a janela do Instrumento de Cobrança para o fluxo (v0.42.1)
F: Com o Console aberto (F12 › Console), num processo do SEI sem contrato salvo, clique em "Instrumento de Cobrança" e depois em "Abrir o Contratos.gov.br"; na aba que abrir, clique no × do quadro da extensão. Feche a aba, atualize o SEI (F5) e abra você mesmo a lista de contratos do Contratos.gov.br. Repita, mas desta vez feche a janela do SEI com o × ou Esc antes de abrir o site.
E: Depois do × (no quadro do site ou na janela do SEI), a lista aberta por você aparece sem nenhum quadro da extensão e sem pesquisar CNPJ. No Console aparece "Extensão IFTO: … fluxo cancelado pela pessoa" ou "procura parada pela pessoa". Sem clicar no ×, depois de 10 minutos a lista também não pesquisa mais sozinha.

### T384 – × na janela "Procurando no Contratos.gov.br" interrompe a busca (v0.42.1)
F: Peça o Instrumento de Cobrança de uma nota que tenha contrato salvo; enquanto a janela "Procurando no Contratos.gov.br" está aberta, clique no × dela.
E: A janela fecha, a aba da busca fecha e a extensão não abre mais nada sozinha; o botão "Instrumento de Cobrança" do SEI funciona de novo normalmente.

### T385 – × cancela a busca do SICAF, do Simples e do TCU (v0.42.1)
F: Com o Console aberto (F12 › Console), selecione um CNPJ no SEI e peça o SICAF e a Consulta do Simples; enquanto a janela "Buscando no SICAF…" está aberta, clique no × (ou Esc). Depois peça de novo o TCU (e o Instrumento de Cobrança, se houver nota) e clique no × da janela "Consultando o TCU".
E: A janela fecha, a aba do SICAF/Simples fecha e a janela de resultado não aparece depois. Com o TCU, nenhuma janela "Incluir no processo" aparece e no Console há "Extensão IFTO: TCU: consulta cancelada pela pessoa". Pedir de novo funciona normalmente.

### T386 – × cancela o Compras IFTO, Duplicar documento e as janelas de leitura da lista da direção (v0.42.1)
F: (a) No Compras IFTO, inclua uma peça no processo e clique no × da janela "Incluindo: …" enquanto o editor abre. (b) Duplique um documento externo e clique no × logo em seguida. (c) Abra "Adicionar vários" na lista para a direção, marque documentos e clique no × da janela. (Mudou na v0.61.0.)
E: (a) A janela do editor fecha e o texto não é salvo por cima de nada (o documento criado fica no processo, vazio). (b) Nenhuma página de alterar a cópia abre sozinha. (c) As caixas somem da árvore e nada entra na lista.

### T387 – Nota de material: contrato do tipo Empenho achado pelo empenho (v0.45.0) (Crítico)
F: Com o Console aberto (F12 › Console), num processo com "Ateste Fatura Materiais" cujo empenho já virou contrato do tipo Empenho, sem contrato salvo, peça o Instrumento de Cobrança e clique em "Abrir Contratos.gov.br" na nota. Na lista que abrir, confira e clique no contrato. Não salve o cadastro.
E: O aviso do SEI fala em "contrato do tipo Empenho" e no empenho do ateste. A lista pesquisa o empenho (forma longa, 2026NE000…) e mostra só o contrato da empresa da nota (mesmo havendo o mesmo número de outros fornecedores). Ao clicar, a mesma aba abre o cadastro já preenchido com a nota, sem o quadro "Salvar este contrato?". No Console aparecem linhas "Extensão IFTO: contrato do tipo Empenho:".

### T388 – Empenho ainda não é contrato: janela de minutas substitutivas (v0.45.0)
F: Repita o T387 com um empenho de material de Palmas que já é substitutivo de contrato, mas ainda não virou contrato.
E: O quadro diz "Falta criar o contrato do tipo Empenho"; a janela "Minutas de Empenho Substitutivas de Contrato" do site abre com o empenho marcado e o botão "Criar Contrato(s) do tipo Empenho" destacado. A extensão não clica nele. Depois que você clicar e o site criar, a lista procura de novo e mostra o contrato (como no T387).

### T389 – Empenho que não está na janela: página Minutas de empenho (v0.45.0)
F: (Mudou na v0.58.0.) Repita o T387 com um empenho de material de Palmas que ainda não foi definido como substitutivo. Espere: a extensão abre sozinha a página "Minutas de empenho"; siga o que o quadro pedir e volte à lista.
E: O quadro da lista diz "Abrindo Minutas de empenho…". A página "Minutas de empenho" pesquisa o empenho, fica só com a linha da Unidade Emitente "158336 - IFTO/CAMPUS PALMAS", abre o menu dele e destaca "Definir substitutivo de contrato" (a extensão não clica). Depois de você definir, o quadro mostra o botão "Criar contrato do tipo Empenho". Com um número que não existe, o quadro diz "Empenho não encontrado".

## Folha de Encaminhamento preenchida pela extensão

### T390 – Botão e janela da Folha de Encaminhamento (v0.44.0)
F: Na CGOC, abra um processo de serviço que tenha, depois da última Folha, a nota, o ateste, o Sicaf e a Consulta. Clique em "Folha de Encaminhamento" na barra da extensão (Console aberto, F12).
E: A janela lista a nota (número, empresa em maiúsculas, data de emissão), o ateste, o Sicaf, a Consulta e o empenho, com os números SEI certos; avisos só para o que faltar (sem o ateste, vermelho e a nota desmarcada). Nada é criado. A janela se move; ×, Esc e Cancelar fecham sem deixar nada. No Console há "Extensão IFTO: Folha de Encaminhamento: dados lidos".

### T391 – Criar a Folha: cópia da última com a tabela nova, sem salvar (v0.44.0) (Crítico)
F: No mesmo processo, clique em "Criar Folha de Encaminhamento". Quando o editor abrir, confira a tabela. Depois feche o editor SEM salvar (ou salve, se estiver tudo certo).
E: O SEI cria a cópia e abre o editor; aparece "Folha preenchida pela extensão" e a tabela tem uma linha por nota: empresa em negrito + "Executado:" + data, número da nota (nota longa como 2026000001800 vira 2026-1800) com o link da nota, competência, links do ateste, Sicaf e Consulta e o empenho. Os links aparecem como links do SEI e continuam links depois de Salvar. O Assunto é o da Folha antiga e a linha da data (travada no SEI) não é mexida pela extensão. Nada foi salvo nem assinado pela extensão. Ctrl+Z desfaz.

### T392 – Competência, empenho e cabeçalho da Consulta (v0.44.0)
F: Repita o T391 em três casos: (a) empresa igual à da última Folha; (b) empresa diferente; (c) empenho diferente do da última Folha; (d) processo com Consulta do TCU em vez do Simples.
E: (a) competência = mês seguinte ao da Folha antiga; (b) mês anterior à emissão da nota; (c) aviso amarelo sobre o Assunto e o link do empenho achado na árvore (sem ele, número sem link e aviso); (d) o cabeçalho da coluna vira "CONSULTA TCU". Com duas notas, a Folha tem duas linhas.

### T393 – Fechar a janela da duplicação para o fluxo (v0.44.0)
F: Clique em "Criar Folha de Encaminhamento" e, na janela "Duplicar documento", clique em Cancelar (ou ×) antes de o editor abrir. Depois abra por conta própria outro documento no editor.
E: Nada é preenchido no editor aberto depois e no Console não há "cópia achada no editor". Com mais de 10 minutos sem usar, a tarefa também deixa de valer.

### T394 – Último passo do Sicaf + Consulta + Anexo (v0.46.0)
F: Num processo de serviço, selecione o CNPJ de uma nota e inclua Sicaf, Consulta e Anexo pela janela de inclusão.
E: Depois de "Pronto." a janela mostra o botão "Criar Folha de Encaminhamento"; ao clicar, a janela da Folha já lista o Sicaf e a Consulta recém-incluídos. O Sicaf e a Consulta (do Simples Nacional ou do TCU) que já estavam no processo com PDF também contam. Se faltar um dos dois, o botão não aparece e a janela fecha como antes.

### T395 – Processo sem Folha: modelo de outro processo (v0.46.0)
F: Num processo sem nenhuma Folha de Encaminhamento, abra "Folha de Encaminhamento", digite o número SEI de uma Folha de outro processo e clique em "Criar Folha de Encaminhamento". Confira o formulário do SEI e salve.
E: O formulário do documento novo abre com o tipo Folha de Encaminhamento e o outro documento como modelo (a extensão não salva sozinha, pois não lê o cadastro de outro processo). Depois de salvar, o editor abre com a tabela preenchida e o aviso amarelo para trocar o Assunto.

### T396 – Instrumento de Cobrança com Série preenche até o fim (v0.46.1)
F: No SEI, num processo com nota fiscal que tenha Série, clique para cadastrar o Instrumento de Cobrança e deixe a extensão preencher a tela do Contratos.gov.br.
E: O preenchimento vai até o fim (Série, itens, empenho, datas), mesmo passando de 1 minuto, e mostra a janela com o resultado; não aparece "Não consegui preencher" ("não respondeu" ou "Receiving end does not exist"). O console mostra "preenchimento do Instrumento de Cobrança levou N s". Nada é salvo sozinho.

### T397 – Nota de material: produtos lidos no SEI (v0.47.0)
F: No SEI, abra um processo com nota de material (ateste "Ateste Fatura Materiais") de contrato comum, por exemplo a nota da C M S MATOS. Abra o console (F12 > Console) e clique para cadastrar o Instrumento de Cobrança.
E: O console mostra "Extensão IFTO: Instrumento de Cobrança, nota de material …: 2 produto(s) lido(s) do DANFE – 2.859,00 × 20,05 = 57.322,95; 7.210,00 × 12,05 = 86.880,50; contrato comum (uma linha por produto)".

### T398 – Cadastro do Instrumento de Cobrança com uma linha por produto da nota (v0.47.0) (Crítico)
F: Com a mesma nota do T397, deixe a extensão preencher a tela de cadastro do Contratos.gov.br. Não salve.
E: A aba Itens tem 2 linhas do item: 2859 × R$ 20,05 = R$ 57.322,95 e 7210 × R$ 12,05 = R$ 86.880,50, as duas com País "Não se aplica"; a soma é R$ 144.203,45 (valor da nota). A janela da extensão mostra em verde "Item: 2 linha(s), uma por produto da nota" e em amarelo "valor unitário da nota (R$ 12,05) menor que o do contrato (R$ 20,05): usei o da nota". Nada é salvo sozinho.

### T399 – Nota de material que não divide o item (v0.47.0)
F: Se tiver: (a) nota de material de contrato do tipo Empenho; (b) nota de material de contrato com mais de um item; (c) nota escaneada (PDF só com imagem). Deixe a extensão preencher o cadastro de cada uma. Não salve.
E: (a) Uma linha só, quantidade 1 e o valor da nota, como antes. (b) Uma linha para cada produto da nota, sem o aviso "divida o item à mão" (desde a v0.47.0). (c) Os valores do item ficam em branco e a janela mostra em vermelho "não consegui ler os produtos da nota: preencha o item à mão".

### T400 – Número da fatura cujo nome no SEI parece um ano (v0.47.1)
F: No SEI, abra o processo 23236.000808/2025-95 (faturas da CORP TRAVEL nº 2094 e nº 2126) e clique para cadastrar o Instrumento de Cobrança.
E: A lista "Escolha a nota do Instrumento de Cobrança (uma de cada vez):" mostra "Nota 2094" e "Nota 2126" (antes mostrava "Nota 1" para a 2094); na janela de cada nota, "Número: 2094" (ou 2126) e nenhum aviso de número diferente do nome no SEI.

### T401 – Valor bruto da fatura de passagens aéreas (v0.47.2)
F: No SEI, abra o processo 23236.000808/2025-95 (faturas da CORP TRAVEL nº 2094 e nº 2126), abra o console (F12 > Console) e clique para cadastrar o Instrumento de Cobrança de cada fatura. Não salve.
E: O valor é o "Bruto s/imp." da fatura: "Valor: R$ 4.455,65" na 2094 e "R$ 3.259,44" na 2126 (antes vinham 4.299,28 e 3.145,02). O console mostra "Extensão IFTO: Instrumento de Cobrança: valor da nota 2094 - rótulo: Bruto s/imp. , valor lido: 4.455,65 , …".

### T402 – Cópia das configurações dentro de Geral (v0.47.3)
F: Clique no ícone da extensão > Configurações. Veja o menu da esquerda e o grupo Geral. Em "Cópia das configurações", clique em "Baixar cópia das configurações" e depois em "Escolher o arquivo…" e carregue o arquivo baixado.
E: O menu não tem mais "Cópia das configurações". No fim de Geral, logo antes de "Dados da extensão", aparece o quadro "Cópia das configurações" com as partes "Baixar cópia" e "Carregar cópia". Baixar e carregar funcionam como antes.

### T403 – CNPJ selecionado no ateste de materiais procura o empenho no Contratos (v0.42.1)
F: No SEI, abra o processo 23236.023830/2025-11 e o documento "Ateste Fatura Materiais 3384848". Abra o console (F12 > Console). Selecione o CNPJ 14.159.957/0006-02 no texto do ateste e, na janela da extensão, clique no botão para abrir o Contratos.gov.br.
E: O aviso diz "Nota fiscal 3626 (material)", "Empenho 2026NE174, tirado do ateste" e "A extensão procura este empenho no Contratos.gov.br e você confirma." No Contratos.gov.br, a extensão pesquisa 2026NE000174 (não o CNPJ). O console mostra "Extensão IFTO: Instrumento de Cobrança: abrindo a lista de contratos para procurar o empenho 2026NE174 (nota de material)".

### T404 – Chave da NF-e e Consulta do Simples em pasta fechada (v0.42.1)
F: No SEI, abra o processo 23236.023830/2025-11 (nota 3.626 da HM, ateste 3384848 na Pasta IX). Abra o console (F12 > Console). Selecione o CNPJ 14.159.957/0006-02 no ateste e siga até a tela do Instrumento de Cobrança no Contratos.gov.br. Não salve.
E: O campo da chave de acesso vem preenchido com 42260914159957000602550010000036261444817420. Não aparece mais o aviso da Consulta "A A ROCHA": "Optante pelo Simples" vem "Não" lido da "Consulta Simples Nacional HM COMERCIO IMPORTACAO E (3385630)". O console mostra "a nota não está na pasta aberta: procurando nas pastas de antes".

### T405 – Contrato que já tem a UG 158336 continua igual (v0.43.0)
F: No SEI, abra um processo de nota com contrato salvo que já tem a UG 158336 (por exemplo 23236.010039/2022-91) e clique no botão "Instrumento de Cobrança" até abrir a tela de cadastro no Contratos.gov.br. Abra o console (F12 > Console). Não salve.
E: A extensão preenche o cadastro como antes, sem aviso de unidade. O console mostra "Extensão IFTO: unidade descentralizada: contrato … UASG 158336 está nela".

### T406 – Adicionar a UG 158336 ao contrato e preencher o cadastro (Crítico) (v0.43.0)
F: No SEI, abra o processo 23236.023830/2025-11 (nota de material, contrato do tipo Empenho 1086787, sem a UG 158336) e siga até a tela de cadastro do Instrumento de Cobrança. Abra o console (F12 > Console). Confira que nenhum campo foi preenchido e que a janela da extensão mostra o aviso vermelho, o link "Ver as unidades descentralizadas do contrato" e o botão "Adicionar a UG 158336 a este contrato". Clique no botão. Não salve o cadastro.
E: O botão mostra "Adicionando…"; depois a página recarrega sozinha e a extensão preenche o cadastro, com "158336 - IFTO/CAMPUS PALMAS" em Unidade e o PDF anexado. No link, o contrato passa a ter a UG 158336 (e nenhuma outra mudança). O console mostra as linhas "Extensão IFTO: unidade descentralizada:" com o código 9298, a resposta do envio e "está na lista Unidade". Se der errado, a janela diz o motivo em vermelho e a página não recarrega. Teste também: abra de novo num contrato sem a UG e clique em "Fechar" (ou Esc): a janela some e a extensão não faz mais nada nessa tela.

### T407 – Lista de contratos avisa que falta a UG 158336 (v0.43.0)
F: No SEI, numa nota de material cujo contrato do tipo Empenho ainda não tem a UG 158336, clique em "Abrir Contratos.gov.br". Na janela da extensão na lista de contratos, escolha o contrato do tipo Empenho. Abra o console (F12 > Console).
E: A janela mostra "Conferindo o contrato…" e depois "Falta a UG no contrato" com o link e o botão "Adicionar a UG 158336 a este contrato". Ao clicar, a extensão cadastra a UG, confere e segue para o cadastro ("Abrindo o cadastro…"). Num contrato que já tem a UG, segue direto para o cadastro. O × fecha a janela e para tudo.

## Avisos curtos no editor, data com zero e cabeçalho (v0.43.0)
> Entre no SEI com a extensão na versão 0.43.0, com todas as opções de "Documentos do SEI" ligadas, numa unidade do Campus Palmas. Use documentos de teste não assinados.

### T408 – Data com zero antes do dia é aceita (v0.43.0)
F: Num documento de teste não assinado, escreva a data de hoje com o zero antes do dia, como o SEI faz (ex.: "Palmas, 03 de dezembro de 2026."), salve e abra o editor. Depois troque por "Palmas, 3 de dezembro de 2026.", salve e abra de novo.
E: Nas duas vezes não aparece aviso da data. Com uma data de outro dia (ex.: "Palmas, 2 de dezembro de 2026."), o aviso mostra o botão "Corrigir data para 03 de dezembro de 2026" e, ao clicar, a data fica "Palmas, 03 de dezembro de 2026.".

### T409 – Avisos curtos com o botão (?) (v0.43.0)
F: Abra no editor um documento com vários problemas (data antiga, número do processo errado, partes grudadas). Clique no (?) de um aviso e depois de novo.
E: (Mudou na v0.57.1.) A janela de avisos ficou mais estreita; cada aviso mostra só o botão com o que ele faz (ex.: "Corrigir data para …", "Corrigir processo para …"). O aviso do espaço mostra a frase "✓ Espaço entre seções ajustado." e o botão "Desfazer". O (?) mostra a explicação e a esconde no segundo clique; ao abrir outro documento, as explicações começam escondidas.

### T410 – Linhas em branco do cabeçalho saem sozinhas (v0.43.0)
F: Num documento de teste, ponha uma linha em branco entre duas linhas do cabeçalho (abaixo do brasão), salve e abra o editor de novo. Abra o console (F12 > Console).
E: (Mudou na v0.57.1.) A linha em branco já sumiu, sem clique; o aviso mostra a frase de que as linhas foram tiradas, com o botão cinza "Desfazer". O brasão continua no lugar e o espaçamento automático continua certo. O console mostra "Extensão IFTO: linhas em branco tiradas do cabeçalho: 1".

### T411 – Desfazer a remoção das linhas em branco do cabeçalho (v0.43.0)
F: No mesmo documento do T410, clique em "Desfazer" no aviso do cabeçalho, depois em "Refazer", e feche o editor sem salvar.
E: (Mudou na v0.57.1.) O "Desfazer" põe a linha em branco de volta no cabeçalho (também com o espaçamento automático ligado) e o botão vira verde "Refazer", que tira a linha de novo. Sem Salvar, o documento salvo não muda.

### T412 – "Timbre" virou "cabeçalho" e a opção continua ligada (v0.43.0)
F: Abra Configurações › Documentos do SEI e Minhas unidades. Num documento com o cabeçalho de outra unidade, abra o editor.
E: Em nenhum lugar aparece "timbre": a opção se chama "Cabeçalho (unidades do Campus Palmas)" e continua como estava antes (ligada ou desligada). O aviso mostra "Corrigir cabeçalho" e, se for o caso, "Guardar este cabeçalho como padrão da unidade …".

## Contrato do tipo Empenho e unidades no comprasnet (v0.43.0)

### T413 – Contrato do tipo Empenho nunca pergunta "Salvar este contrato?" (v0.43.0)
F: No Contratos.gov.br, abra por conta própria (sem clicar no SEI) a tela "Cadastrar instrumento de cobrança" de um contrato do tipo Empenho (número como 2026NE000105). Abra o console (F12 > Console). Depois, abra a mesma tela de um contrato comum que ainda não está salvo.
E: No contrato do tipo Empenho, a janela "Salvar este contrato?" não aparece e o console mostra "Extensão IFTO: contrato … é do tipo Empenho: não pergunto se deve ser salvo.". No contrato comum, a janela aparece como antes.

### T414 – Contrato do tipo Empenho: só o da UG 158336 vira botão (v0.43.0)
F: No SEI, numa nota de material ("Ateste Fatura Materiais"), clique em "Abrir Contratos.gov.br". Abra o console (F12 > Console).
E: A lista do site passa a mostrar a coluna "Unidade Gestora Origem do Contrato" sozinha, sem o menu "Visibilidade da coluna" abrir na tela. A janela da extensão mostra como botão só o contrato do empenho e da empresa com "158336 - IFTO/CAMPUS PALMAS". O console mostra "Extensão IFTO: contrato do tipo Empenho: coluna Unidade Gestora Origem do Contrato pelo código do site: ligada" e quantos contratos são da UG 158336 e de outras unidades.

### T415 – Botão "Mostrar contratos de outras unidades" (v0.43.0)
F: (Mudou na v0.58.0.) Repita o T414 com um empenho cujo número e empresa também existam em contrato de outra unidade do IFTO (raro; se não houver, marque como não testado). Se a extensão abrir as "Minutas de empenho", clique em "Voltar à lista de contratos".
E: Na lista, a janela mostra "Mostrar contratos de outras unidades (n)". Ao clicar, aparecem esses contratos, com "UG" e o código da unidade no botão, e um aviso para usar só se o empenho foi mesmo feito por outra unidade para o Campus Palmas.

### T416 – Um só contrato do tipo Empenho da UG 158336 abre o cadastro do IC sozinho (v0.43.0)
F: No SEI, numa nota de material ("Ateste Fatura Materiais") cujo empenho já é contrato do tipo Empenho, clique em "Abrir Contratos.gov.br". Abra o console (F12 > Console).
E: Sem nenhum clique, a janela da extensão mostra "Conferindo o contrato…" e depois abre o cadastro do Instrumento de Cobrança, já preenchido com a nota. O console mostra "um só contrato da UG 158336 (…): abrindo o cadastro do IC sem esperar o clique". Se faltar a UG no contrato, aparece o botão "Adicionar a UG 158336 a este contrato", como antes.

### T417 – Botão "–" recolhe as janelas grandes do Contratos.gov.br (v0.43.0)
F: Abra pelo SEI o cadastro do Instrumento de Cobrança (janela da extensão no canto de baixo, à esquerda) e clique no "–" do topo. Clique de novo. Faça o mesmo na janela da lista de contratos e na de "Minutas de empenho".
E: No primeiro clique, a janela fica só com o topo (selo "Extensão IFTO", título e botões). No segundo, volta inteira. Ela continua podendo ser arrastada, e o × continua parando e fechando.

### T418 – PDF anexado a um documento que já existia abre sozinho (v0.43.0)
F: No processo 23236.023830/2025-11 (ou outro com um "Anexo" sem PDF numa pasta fechada), use o "Instrumento de Cobrança" do SEI e clique em "Pôr o PDF no Anexo". Abra o console (F12 > Console).
E: Depois de incluir, o documento que recebeu o PDF abre à direita, mesmo estando numa pasta fechada. O console mostra "Extensão IFTO: abrir o documento incluído: … aberto pelo link da árvore".

### T419 – CNPJ selecionado no ateste reconhece Sicaf e Consulta com o nome abreviado (v0.43.0)
F: No processo 23236.023830/2025-11, abra o "Ateste Fatura Materiais 3388446" (duas notas da ARNOU ARAUJO ROCHA), selecione o CNPJ da empresa e abra o console (F12 > Console).
E: A janela mostra que o Sicaf e a Consulta do Simples já estão no processo ("Sicaf A A ROCHA LTDA" e "Consulta Simples Nacional A A ROCHA LTDA"). O console mostra "Extensão IFTO: CNPJ selecionado: documento … · empresa … · Sicaf: Sicaf A A ROCHA LTDA (3400023) · Consulta do Simples: Consulta Simples Nacional A A ROCHA LTDA (3400024)". Se não funcionar, copie essa linha do console.

### T420 – Ateste com duas notas: cada nota procura o seu empenho (v0.43.0)
F: No processo 23236.023830/2025-11, abra o "Ateste Fatura Materiais 3388446" e selecione o CNPJ 29.524.989/0001-14.
E: A janela mostra "Nota fiscal 2195 (material)" com "Empenho 2026NE167" e "Nota fiscal 2190 (material)" com "Empenho 2026NE171". Ao clicar em "Abrir Contratos.gov.br" da nota 2190, a extensão pesquisa 2026NE171.

### T421 – Ateste e nota de material sem empenho: a janela pede o empenho (v0.43.0)
F: Num processo com um "Ateste Fatura Materiais" sem a linha "Nota de Empenho" e uma nota de material (DANFE) que também não traz o empenho, selecione o CNPJ da empresa no ateste. Abra o console (F12 > Console). (Se não houver um caso real, marque como não testado.)
E: O aviso da nota diz "Nem o ateste nem a nota fiscal trazem o empenho." e mostra um campo "Empenho (ex.: 2026NE167)" antes de "Abrir Contratos.gov.br". Sem digitar, ou digitando algo fora do formato, aparece em vermelho "Digite o empenho no formato 2026NE167." e nada abre. Com o empenho certo, o Contratos.gov.br abre e procura esse empenho. Nota de serviço (NFS-e) ou ateste de serviço continuam procurando pelo CNPJ, sem o campo.

### T422 – IC de nota de material em PDF só com imagem (Crítico) (v0.43.0)
F: No processo 23236.023830/2025-11, selecione o CNPJ no "Ateste Fatura Materiais" 3388446 (notas 2195 e 2190, PDFs só com imagem) e siga até o cadastro do Instrumento de Cobrança da nota 2195. Abra o console nas duas páginas (F12 > Console). Não salve o cadastro.
E: No console do SEI aparece "o PDF da nota foi baixado, mas é só imagem (sem texto)". No cadastro: Tipo de Instrumento "Nota Fiscal Eletrônica"; valor R$ 273,70 (o da nota 2195 no ateste) no empenho e na referência; a quantidade e o valor unitário ficam como o site pôs (2 × R$ 136,85), com aviso amarelo para conferir, nunca trocados por 1; o país de fabricação fica para você escolher (sem "Não se aplica"); "Optante pelo Simples" vem da Consulta do processo, sem o aviso "não encontrei na Consulta nem na nota". Data de emissão e mês de referência ficam em vermelho com o aviso de que o PDF é só imagem.

### T423 – Nota de serviço continua com quantidade 1 e "Não se aplica" (v0.43.0)
F: Cadastre pelo SEI o Instrumento de Cobrança de uma nota de serviço (NFS-e) de contrato salvo. Não salve.
E: Como antes: quantidade 1, valor unitário = valor da nota, país "Não se aplica". O valor do empenho continua certo mesmo quando o site demora a mostrar o subelemento.

### T424 – Empenho já substitutivo: botão "Criar contrato do tipo Empenho" nas Minutas de empenho (Crítico) (v0.43.0)
F: Com um ateste de material cujo empenho já é substitutivo de contrato mas ainda não virou contrato (ex.: 2026NE000103, PLUS SPORT), siga pelo SEI até a lista de contratos do Contratos.gov.br. Abra o console (F12 > Console) em cada página. Se a extensão levar à página "Minutas de empenho", confira a linha destacada e clique em "Criar contrato do tipo Empenho" (isso grava no site: só clique se o empenho for mesmo para virar contrato).
E: Na lista, o console mostra "janela de minutas substitutivas: … · empenhos da janela: …" (copie essa linha se o empenho não for achado). Se o empenho estiver na janela do site, ela abre com ele marcado, como antes. Nas Minutas de empenho, a janela da extensão não pede mais para remover e definir de novo: mostra o botão "Criar contrato do tipo Empenho"; o console mostra "minuta 7240631 · chave do site lida" e, no clique, "criando o contrato do tipo Empenho pela minuta 7240631". O site cria o contrato e abre a lista de contratos; a extensão acha o contrato, confere se a UG 158336 está como unidade descentralizada (oferece o botão para cadastrá-la, se faltar) e abre o cadastro do Instrumento de Cobrança.

### T425 – Empenho ainda não substitutivo: definir e depois criar o contrato (v0.43.0)
F: Com um empenho de material que ainda não é substitutivo de contrato, siga até a página "Minutas de empenho" e clique em "Definir substitutivo de contrato" (destacado). (Se não houver um caso real, marque como não testado.)
E: Depois que o site marca o empenho, a janela da extensão mostra o botão "Criar contrato do tipo Empenho" (se não mostrar, "Procurar novamente" o faz aparecer). Fechar a janela (×) para tudo, como antes.

### T426 – Empenho no CNPJ de outra empresa: aviso amarelo e "seguir mesmo assim" (Crítico) (v0.43.0)
F: Com a nota 9852 (empresa que incorporou a PLUS SPORT, CNPJ 19.444.651/…), selecione o CNPJ no ateste do empenho 2026NE103 e siga até a lista de contratos do Contratos.gov.br. Abra o console (F12 > Console). Não salve o cadastro do Instrumento de Cobrança.
E: A janela mostra "O empenho é de outra empresa", com o aviso amarelo "O contrato do tipo Empenho 2026NE000103 da UG 158336 existe, mas é de outra empresa: 34.386.298/0001-31 – PLUS SPORT… A nota é do CNPJ 19.444.651/…" e o botão amarelo "É este empenho, seguir mesmo assim (34.386.298/0001-31)". Os contratos 2026NE000103 de Colinas e Araguatins não aparecem. O console mostra "o empenho 2026NE000103 da UG 158336 é contrato de outro CNPJ: …". Nada segue sem o clique. Ao clicar, a extensão confere a UG 158336 no contrato: como ela falta, mostra o botão para cadastrá-la como unidade descentralizada; depois de cadastrar, abre o cadastro do Instrumento de Cobrança preenchido com a nota. Repita com a outra nota da mesma empresa.

### T427 – Documento incluído pela extensão abre à direita, também o documento em branco que já estava na árvore (v0.43.0)
F: Num processo de pagamento com um Anexo em branco da nota, use "Pôr o PDF no Anexo" do Instrumento de Cobrança, com o Anexo em branco aberto à direita. Abra o console (F12 > Console). Repita incluindo dois arquivos de uma vez (arrastar arquivos) e criando uma peça pelo Compras IFTO.
E: Depois de incluir, a árvore recarrega e o SEI mostra à direita o Anexo que recebeu o PDF (não o último documento da árvore), mesmo numa pasta fechada. Com dois arquivos, abre o primeiro incluído. No Compras IFTO, abre o documento criado. O console mostra "Extensão IFTO: abrir o documento incluído: …" com o número do documento aberto. Repita com o Anexo em branco numa pasta (volume) fechada do processo: a extensão abre a pasta sozinha, mostra o Anexo à direita e o console diz "está na pasta N, que vou abrir".

### T429 – Aviso de empenho de outra empresa mostra também o nome da empresa da nota (v0.43.0)
F: Repita o T426 (nota da K.S. ARTIGOS ESPORTIVOS, empenho 2026NE104): no SEI, clique em "Abrir Contratos.gov.br" no aviso do Instrumento de Cobrança. Abra o console (F12 > Console). Não salve o cadastro.
E: O aviso amarelo termina com "A nota é do CNPJ 19.444.651/0001-07 – K.S. ARTIGOS ESPORTIVOS LTDA." (o nome como aparece no Sicaf). O console mostra "nome da empresa da nota: recebido do SEI".

### T430 – Aviso do Instrumento de Cobrança: empenho em negrito, de onde veio e se foi conferido na nota fiscal (v0.43.0)
F: Selecione o CNPJ 19.444.651/0001-07 e peça o Instrumento de Cobrança da nota 9853 (o ateste não traz o empenho; a nota traz o 2026NE104). Abra o console (F12 > Console). Depois, uma nota de material cujo ateste traz o empenho (e, se houver, uma em que o ateste e a nota fiscal trazem empenhos diferentes).
E: Aviso em linhas curtas, com negrito: "Nota fiscal **9853** (material)" / "Empenho **2026NE104**, tirado **da nota fiscal**" / "**Não conferido**: o ateste não traz o empenho." / "A extensão procura este empenho no Contratos.gov.br e você confirma." e o botão. Ateste e nota iguais: "tirado **do ateste**" e "**Conferido**: a nota fiscal traz o mesmo empenho." Diferentes: "**Atenção**: a nota fiscal traz outro empenho: **…**. Confira qual é o certo antes de seguir." O console mostra "Extensão IFTO: Instrumento de Cobrança: nota … · empenho no ateste: … · modelo da nota: … · empenhos na nota: … · conferido: …".

### T431 – Instrumento de Cobrança lê a nota com outro número no nome do SEI (v0.43.0)
F: No processo 23236.021491/2026-10, selecione o CNPJ no "Ateste Fatura Materiais 3400587" e peça o Instrumento de Cobrança da nota 7.921.421 (no SEI o nome da nota está "Nota fiscal Nº: 007.921.42"). Abra o console (F12 > Console).
E: O cadastro vem com Dt. Emissão, Referência, o PDF da nota e o optante preenchidos (o Empenho continua para escolher: há dois de 2026). Em "Confira" aparece: "não consegui achar a nota pelo número do ateste (7921421): usei "Nota fiscal Nº: 007.921.42 …", logo antes do ateste. O número da nota no nome dela no SEI não é o do ateste: devolva o processo ao setor de origem para corrigir o Ateste". O console do SEI mostra "a nota 7921421 do ateste não está na árvore com esse número; usei a nota logo antes do ateste".
F: Se a consulta do Simples Nacional der erro no site da Receita, olhe o aviso na janela da extensão no SEI.
E: A mensagem do site aparece uma vez só, sem o "×" na frente.

### T432 – Instrumento de Cobrança: valor do ateste sem ponto de milhar (v0.43.0)
F: No processo 23236.021491/2026-10, selecione o CNPJ no "Ateste Fatura Materiais 3400587", peça o Instrumento de Cobrança da nota 7.921.421, escolha o item e o empenho e clique em criar.
E: Não aparece o aviso "Confira antes de criar … (a nota é R$ 391,80)": o valor da nota é R$ 4.391,80, igual ao do item e do empenho.

### T433 – Simples Nacional fora do ar: mensagem clara na janela da extensão (v0.43.0)
F: Quando o site do Simples Nacional mostrar "Ocorreu um erro ao tentar consultar o CNPJ.", peça no SEI a busca do SICAF e do Simples Nacional de uma empresa (ou peça o Instrumento de Cobrança, que também consulta o Simples).
E: Na janela da extensão aparece "Simples Nacional: o site está com problema e não fez a consulta (ele respondeu: "Ocorreu um erro ao tentar consultar o CNPJ."). O problema é do site da Receita, não da extensão nem do CNPJ: tente de novo mais tarde." O console da aba do Simples Nacional mostra "Extensão IFTO: Simples Nacional recusou a consulta do CNPJ … - mensagem do site: …".

### T434 – Sicaf e Consulta do TCU reconhecidos com o nome da empresa escrito errado no ateste (v0.43.0)
F: No processo 23236.021489/2026-32, abra a pasta I, selecione o CNPJ no "Ateste Fatura Materiais 3400591" (empresa escrita "ASSOCIAO DOS AGRICULTORES…") e clique para inserir os documentos.
E: A extensão reconhece que o processo já tem o "Sicaf ASSOCIACAO DOS AGRICULTORES FAMILIARES E (3400868)" e a "Consulta Consolidada TCU ASSOCIACAO DOS AGRICULTORES (3400869)" e não pede para inseri-los de novo.

## Ordens Bancárias (CEF; testes feitos na CGOC)
> antes de testar: os PDFs de exemplo estão em ferramentas-de-teste/documentos-externos-sei/ (no computador de desenvolvimento). Os testes são na CGOC: o processo 23236.019425/2022-48 precisa estar aberto na CGOC (OBs 627 e 670 são dele).

### T435 – Ordens Bancárias: botão, janela e leitura dos PDFs (v0.43.0)
F: Na CGOC, em Configurações › Execução Financeira, marque "Sempre ligada". No SEI, clique em "Ordens Bancárias" na caixa IFTO, depois em "Escolher arquivos" e escolha os 11 PDFs de exemplo (ou arraste-os para a janela). Abra o console (F12 > Console).
E: Uma linha por OB ("OB 627 · 23236.019425/2022-48", empresa, NF e valor) com o nome na árvore: "C M S MATOS - NF 1299", "BANCO DO BRASIL - NF 008.724.752", "REF PAGAMENTO 11ª PARCELA" (OB 673). Cada OB tem uma caixa à esquerda do seu número, na mesma linha, marcada por padrão. As cópias "(2)" das OBs 638 e 671 também aparecem, desmarcadas, com "Mesma OB do arquivo …"; botão "Começar (9)". Marcar uma cópia muda para "Começar (10)"; desmarcar qualquer OB diminui o número. A janela arrasta pelo título. Console: "Extensão IFTO: Ordens Bancárias: arquivo lido: …".

### T436 – Ordens Bancárias: ligada só onde escolhido, e o × apaga a lista (v0.43.0)
F: Em Configurações › Execução Financeira, marque "Automática (só na CEF)" e recarregue o SEI (F5) na CGOC. Depois marque "Sempre ligada", recarregue, escolha 2 PDFs, feche a janela no × e clique de novo em "Ordens Bancárias".
E: Com "Automática", a CGOC não mostra o botão. Com "Sempre ligada", mostra. Depois do ×, a janela abre vazia.

### T437 – Ordens Bancárias: conferir cada processo sem incluir (v0.43.0)
F: Na CGOC, ponha os 11 PDFs, clique em "Começar" e passe pelas OBs com "Próximo" e "Anterior", sem clicar em "Incluir". Console aberto.
E: O processo de cada OB abre sozinho e a janela volta depois de a página recarregar. Processos que não estão abertos na CGOC: em vermelho "O processo não está aberto nesta unidade." No 23236.019425/2022-48, a OB 627 avisa que já existe a Ordem Bancária da NF 1299 com arquivo. Console: "Extensão IFTO: Ordens Bancárias: conferência: …".

### T438 – Ordens Bancárias: documento vazio criado por outra unidade (v0.43.0)
F: Na CGOC, ponha só o PDF da OB 670 (NF 1301, processo 23236.019425/2022-48) e clique em "Começar". Não clique em "Incluir".
E: Aviso amarelo "O documento vazio 3400572 foi criado por outra unidade; vou criar um novo. Peça à unidade que o criou para excluí-lo." e a janela diz que vai criar um documento novo (o vazio é da CEF).

### T439 – Ordens Bancárias: incluir no documento vazio da unidade e em documento novo (v0.43.0) (Crítico)
> antes: no 23236.019425/2022-48, na CGOC, crie pelo SEI um documento externo vazio (Incluir Documento › Externo, tipo "Ordem Bancária", Nome na Árvore "C M S MATOS - NF 1301", sem arquivo) e anote o número dele.
F: Ponha o PDF da OB 670 e clique em "Começar" e em "Incluir". Depois ponha o PDF da OB 627, clique em "Começar", em "Incluir" e em "OK" na pergunta. Vá até o fim. Console aberto.
E: OB 670: a janela usa o vazio que você criou (avisa do 3400572 da CEF); o PDF entra nele, o nome e a data não mudam, e ele abre à direita ("Pronto: incluída no documento vazio …"). OB 627: nasce a "Ordem Bancária C M S MATOS - NF 1299" com data de hoje, Nato-digital e Público, e abre à direita ("Pronto: criada (…)"). No fim, o resumo por processo; "Fechar" apaga a lista. Depois exclua no SEI o documento repetido da NF 1299.

### T440 – Ordens Bancárias: OB que já tem arquivo no processo (v0.43.0)
F: Na CGOC, ponha o PDF da OB 627 (a NF 1299 já tem Ordem Bancária com arquivo no 23236.019425/2022-48), clique em "Começar" e em "Incluir"; na pergunta, clique em "Cancelar".
E: A janela avisa que já existe a Ordem Bancária da NF 1299 com arquivo; o "Incluir" pergunta "Já existe a Ordem Bancária da NF 1299 com arquivo neste processo. Incluir mesmo assim?" e "Cancelar" não inclui nada.

## Quadro único e cores (v0.43.0)

### T441 – Configurações e janela do ícone: fonte e contorno do teclado (v0.43.0)
F: Abra a janela do ícone da extensão e as Configurações; aperte Tab algumas vezes.
E: Os textos aparecem na fonte IBM Plex Sans (letras iguais às do sistema de orçamento); cada botão ou caixa que recebe o Tab ganha um contorno verde; nada mudou de lugar.

### T442 – Janelas do SICAF e do Instrumento de Cobrança com o quadro novo (v0.43.0)
F: Num processo da CGOC, abra "N notas sem SICAF ou Simples" e depois o Instrumento de Cobrança; em cada janela arraste pelo título, clique no "–", aperte Tab e depois Esc.
E: As duas janelas têm borda verde fina, cantos arredondados, etiqueta "IFTO", "–" e "×" à direita e só um botão verde cheio; arrastam pelo título; o "–" deixa só o título; o Tab mostra contorno verde; o Esc fecha e para a busca.

### T443 – Notas, peças e arquivos em lista simples (v0.43.0)
F: Abra "N notas sem SICAF ou Simples", a lista de peças do Compras IFTO e a janela de arrastar arquivos; clique numa linha de nota.
E: Os itens aparecem um embaixo do outro, separados só por uma linha fina, sem moldura em volta de cada um; o clique na linha da nota ainda marca e desmarca.

### T444 – Caixa de avisos do editor e painel de revisão com o quadro novo (v0.43.0)
F: Abra no editor do SEI um documento com aviso da extensão (ex.: data antiga) e, num documento com números digitados, abra o painel de revisão; aperte Tab e Esc no painel.
E: A caixa de avisos e o painel têm borda verde fina, etiqueta "IFTO" e "×"; na caixa de avisos todos os botões têm só contorno verde (nenhum verde cheio); o painel arrasta pelo título, o "–" recolhe e o Esc fecha sem mudar o texto.

### T445 – "Assinar mesmo assim?" e lista de assinaturas (v0.43.0)
F: Na Direção-geral, cole uma lista de assinaturas, arraste o painel para outro lugar e recarregue a página; depois tente assinar um documento com o número do processo errado.
E: O painel tem borda verde fina e topo branco com "IFTO", volta no lugar onde foi deixado; a pergunta abre num quadro igual às outras janelas, com a frase numa faixa amarela, e o Esc ou o × não assinam.

### T446 – Avisos do formulário "Incluir Documento" em amarelo (v0.43.0)
F: Inclua um documento externo no SEI (ou duplique um documento) e veja os avisos no alto do formulário.
E: Os avisos do que a extensão fez ("data de hoje marcada", "nível de acesso Público"…) aparecem em faixa amarela; os de erro continuam vermelhos; a barra da extensão e o item "IFTO" do menu do documento têm a mesma etiqueta das janelas.

### T447 – Avisos no SICAF, Simples Nacional e Compras.gov.br com o quadro novo (v0.43.0)
F: Num processo da CGOC, busque o SICAF e o Simples de uma nota; nas abas que a extensão abrir, arraste o aviso pelo título e depois aperte o ×.
E: Os avisos ("Busca do SICAF", "Consulta do SICAF", "Consulta do Simples Nacional") têm o mesmo quadro das janelas do SEI, arrastam pelo título, e o × para a busca (a extensão não clica mais na página).

### T448 – Janelas do Contratos.gov.br com o quadro novo (v0.43.0)
F: Abra o Instrumento de Cobrança de uma nota até a lista de contratos e até a tela de cadastro; em cada janela da extensão, arraste pelo título e use o "–".
E: "Procurando no Contratos.gov.br", "Salvar este contrato?" e "Preenchendo o cadastro…" têm o mesmo quadro das outras janelas, com "IFTO", "–" e "×"; o × e o Esc param o fluxo como antes; só um botão verde cheio em cada janela.

### T449 – Janela do ícone e Configurações: um botão verde e "Apagar" em vermelho (v0.43.0)
F: Abra a janela do ícone da extensão; depois, nas Configurações > Geral, desça até o fim.
E: Na janela do ícone, "Configurações" é botão branco com contorno (sem verde cheio); nas Configurações, "Cópia das configurações" vem antes de "Dados da extensão" e o botão "Apagar todos os dados da extensão" tem contorno vermelho.

### T450 – Janelas da extensão nunca uma sobre a outra, todas à direita (v0.43.0)
F: Num processo da CGOC, abra "N notas sem SICAF ou Simples" e, com ela aberta, outra janela da extensão (ex.: Instrumento de Cobrança ou Folha de Encaminhamento); depois feche a segunda.
E: Só uma janela da extensão fica na tela, no canto de cima, à direita, da área do processo. A segunda esconde a primeira, que volta quando a segunda fecha.

### T451 – Lista de assinaturas com × e texto mais legível (v0.43.0)
F: Na Direção-geral, clique em "Lista de assinaturas", aperte o × do alto; abra de novo, cole uma lista e comece; aperte o × do alto.
E: O texto de ajuda aparece escuro e legível; no "Colar lista" o × faz o mesmo que "Cancelar"; com a lista aberta, o × pergunta "Apagar a lista de assinaturas deste navegador?" e só apaga se você confirmar.

### T452 – Avisos do editor com botões em verde-claro (v0.43.0)
F: Abra no editor do SEI um documento com algo a corrigir (data, espaçamento, número do processo ou cabeçalho). Clique no botão do aviso.
E: (Mudou na v0.57.1.) Antes do clique, o botão do aviso tem fundo verde-claro com contorno verde. Depois do clique, o aviso mostra "✓ …" com o botão cinza "Desfazer"; depois de desfeito, o botão fica verde "Refazer". Nenhum botão verde escuro cheio na caixa de avisos.

### T453 – Botões comuns em verde-claro em toda a extensão (v0.43.0)
F: Abra uma janela da extensão no SEI (ex.: "N notas sem SICAF ou Simples"), a janela do ícone e as Configurações.
E: Os botões comuns têm fundo verde-claro com contorno verde; só o botão principal é verde escuro; "Apagar todos os dados da extensão" continua branco com contorno vermelho; na janela do ícone, "Procurar atualização" aparece como link sublinhado.

### T454 – Janela do ícone e Configurações com moldura menor (v0.43.0)
F: Clique no ícone da extensão e depois abra as Configurações.
E: A janela do ícone não tem mais a margem cinza em volta: o conteúdo fica perto da borda, com uma moldura só (a do navegador), sem borda verde; nas Configurações, os cartões têm cantos menos arredondados e menos espaço vazio por dentro.

### T457 – Ordem Bancária: reabrir pelo botão e concluir após a última OB (v0.43.2) (Crítico)
> antes: use um processo que possa reabrir e concluir na unidade, com duas OBs ainda por incluir. Em Configurações › Execução Financeira, marque “Concluir os processos depois de incluir” e recarregue o SEI.
F: Comece a lista com as duas OBs. Se o processo estiver fechado, clique em “Reabrir processo” e confirme. Clique em “Incluir” na primeira OB e em “Incluir e concluir processo” na segunda. Abra o resumo.
E: O primeiro PDF entra e o processo continua aberto. O segundo PDF entra antes de o processo ser concluído na unidade. O resumo mostra as duas inclusões e “Processo concluído nesta unidade”.

### T458 – Ordens Bancárias: Anterior e Próximo ficam nas pontas (v0.43.2)
F: Passe por uma OB com processo fechado na unidade e outra com processo aberto. Confira também a última OB.
E: À esquerda fica “Anterior”, no meio fica a ação verde “Reabrir processo” ou “Incluir” e à direita fica “Próximo”. Na última OB, “Ver o resumo” ocupa o lugar de “Próximo”.

### T459 – Configurações: textos maiores (v0.43.2)
F: Abra as Configurações da extensão e confira o menu, as opções de Execução Financeira e os campos da Direção-geral.
E: Os textos das opções e do menu estão maiores. Os rótulos e textos de ajuda também estão maiores e continuam legíveis numa janela estreita.

### T460 – Ordens Bancárias: resumo com lista compacta (v0.43.2)
F: Comece uma lista com OBs de pelo menos dois processos e avance sem incluir até “Ver o resumo”.
E: Abaixo do link de cada processo, cada linha mostra o número da OB junto do resultado, com pouco espaço entre as linhas. Quando houver um motivo ou aviso, ele aparece logo abaixo da OB correspondente. Quando a janela recebe o foco, o contorno fica junto à borda, sem uma linha branca entre os dois.

### T461 – Janelas se ajustam quando a barra IFTO cresce (v0.43.2)
F: Comece uma lista de Ordens Bancárias e recarregue o SEI com uma OB aberta. Observe a janela enquanto a caixa IFTO termina de carregar os botões, sem clicar na janela. Depois reduza a altura do Firefox.
E: A janela se ajusta assim que a caixa IFTO cresce, sem cobri-la. O título e os botões continuam na tela. Ao abrir duas janelas em um espaço apertado, elas dividem o espaço ou uma aguarda até a outra fechar.

### T466 – Cadastro do IC com série, número e valor da NOTA_12 e janela à esquerda (v0.43.2)
F: Faça o Instrumento de Cobrança da nota 7600 (NOTA_12.pdf) até abrir o cadastro no Contratos.gov.br.
E: A janela da extensão aparece desde o início no canto esquerdo de baixo. O cadastro vem com número 7600, série 1 e valor 15.974,15.

### T467 – Documento incluído abre direto, sem a árvore rolar para o lado (v0.43.2)
F: Num processo com pastas, inclua um PDF pela extensão num documento vazio (por exemplo, o IC no Anexo vazio).
E: A árvore abre já no documento, sem mostrar antes os dados do processo, e não rola para o lado: as pastas continuam visíveis.

### T468 – Janela do CNPJ avisa diferenças entre o ateste e a nota (v0.43.2)
F: No processo 23236.021490/2026-67, selecione o CNPJ no ateste 3400637 e clique no botão da extensão.
E: Aparece "CNPJ conferido com a nota fiscal." (com a nota atualizada, sem aviso de nome diferente). A linha da nota diz "Nota 4 → vai para o Anexo vazio 3400884". Num ateste com número ou valor diferente da nota, aparece o aviso vermelho com os dois valores.

### T469 – Aviso do Instrumento de Cobrança no topo, centralizado (v0.43.2)
F: Num processo com nota sem Instrumento de Cobrança no SEI, clique no botão da extensão para buscar o IC no Contratos.gov.br.
E: Na aba do Contratos.gov.br, o aviso "procurando o Instrumento de Cobrança…" aparece no topo, no centro da página. A janela "Cadastro preenchido" continua embaixo, à esquerda.

### T477 – "Assinar mesmo assim?": × e Esc só fecham (v0.43.2)
F: Num documento não assinado com a data de outro mês, clique em "Assinar Documento" na barra do SEI e feche a pergunta com o × (depois, com o Esc). Repita no Bloco de assinatura e na lista de assinaturas.
E: A pergunta fecha, o documento não é assinado e o editor não abre. Só "Não, corrigir antes" abre o editor.

## Correções do editor (v0.43.3)

### T482 – Aviso dos números longos volta depois de corrigir (v0.43.3)
F: No editor da Minuta de Edital com itens "10.10.", clique em "Corrigir espaço dos números longos"; depois tecle Ctrl+Z até a correção sair.
E: Fica "Números longos corrigidos…"; depois do Ctrl+Z o aviso volta com o botão.

### T483 – Janelas móveis dentro do processo (v0.43.3)
F: Num processo do SEI, selecione um CNPJ num documento (janela do CNPJ) e abra um documento externo novo ("Incluir Documento" › Externo); arraste a janela da extensão pelo título.
E: A janela vai para onde você soltar.
## Título vertical no editor do Compras (v0.45.0)
> antes de testar: use um rascunho de Termo de Referência no Compras.gov.br (o editor salva sozinho) e dê a permissão de acesso ao Compras.gov.br nas configurações.

### T490 – Título vertical: converter e gerar o PDF (v0.45.0) (Crítico)
F: No rascunho, abra o editor, selecione com o mouse as células do título da tabela 1.2 e clique em "Título vertical" (barra do editor). Depois gere o PDF do documento.
E: Os títulos viram texto vertical (de baixo para cima, com negrito, cor e linhas separadas como estavam), as colunas ficam estreitas e o PDF mostra a tabela inteira na página em retrato.

### T491 – Título vertical: voltar ao texto (v0.45.0)
F: Recarregue o editor, selecione as células com texto vertical e clique de novo em "Título vertical". Depois converta outra vez e use Ctrl+Z.
E: O texto volta igual ao de antes, com os estilos e a largura das colunas. O Ctrl+Z desfaz a última mudança.

### T492 – Título vertical: seleção mista e células sem texto (v0.45.0)
F: Selecione células com texto, células já em texto vertical e uma vazia, e clique no botão. Depois clique sem selecionar nada.
E: Só as células com texto viram imagem; as que já eram imagem e a vazia ficam como estão. Sem seleção aparece "Selecione as células do título.".

### T493 – Título vertical: interruptor nas configurações (v0.45.0)
F: Em Configurações, no grupo SICAF e Simples, desmarque "Botão Título vertical no editor de documentos do Compras" e recarregue o editor (F5).
E: O botão "Título vertical" não aparece na barra do editor; marcando de novo e recarregando, ele volta.
## Conferir os documentos incluídos (v0.46.0)

### T500 – Arrastar 3 arquivos e conferir um a um (v0.46.0)
F: (Mudou na v0.60.21.) Num processo aberto na sua unidade, arraste 3 PDFs para a árvore e clique em "Incluir no processo".
E: O 1º documento abre à direita e não aparece nenhuma janela de conferência.

### T501 – Sicaf, Consulta e Anexo e a Folha de Encaminhamento (v0.46.0)
F: (Mudou na v0.60.21.) Na CGOC, numa nota sem Sicaf, inclua Sicaf, Consulta e Anexo e depois clique em "Criar Folha de Encaminhamento".
E: Não aparece janela de conferência, a Folha abre no editor e o que foi escrito não se perde.

### T502 – Parar depois de 2 documentos (v0.46.0)
F: (Mudou na v0.60.21.) Arraste 4 PDFs, clique em "Incluir no processo" e em "Parar" depois do 2º.
E: Abre à direita o 1º documento incluído, sem janela de conferência.

### T503 – Um arquivo só: sem janela de conferência (v0.46.0)
F: Arraste 1 PDF para a árvore e inclua.
E: O documento abre à direita e não aparece a janela de conferência.

### T504 – Opção desligada (v0.46.0)
F: (Mudou na v0.60.21.) Em Configurações › Ordens Bancárias, desmarque "Anterior e Próximo no resumo" e veja o resumo de Ordens Bancárias de dois processos.
E: O resumo não tem os botões "Anterior" e "Próximo".

### T505 – Fechar a janela e sair do processo (v0.46.0)
F: (Mudou na v0.60.21.) Inclua 2 PDFs arrastados e abra outro processo.
E: Nenhuma janela de conferência aparece, nem no outro processo.

## Correções da revisão (v0.55.1)

### T590 – Fechar a janela para a inclusão no SEI (Crítico) (v0.55.1)
F: Num processo de teste, arraste 4 PDFs para a árvore, clique em incluir e, depois do primeiro documento, feche a janela no ×.
E: A inclusão para: no máximo mais um documento entra. Os outros não são criados.

### T591 – Ordem Bancária com NF que já está no processo (Crítico) (v0.55.1)
F: Num processo que já tem a Ordem Bancária de uma NF, envie outra OB com a mesma NF e marque "Concluir" no "Incluir todas".
E: A OB nova não entra sozinha, a janela diz para conferir e oferece "Incluir mesmo assim", e o processo não é concluído.

### T592 – "Reabrir e incluir" cancelado (v0.55.1)
F: Numa OB de processo concluído, clique em "Reabrir e incluir" e responda "Cancelar" à pergunta.
E: Os botões da janela voltam a funcionar.

### T593 – Ciência cancelada não marca o item (v0.55.1)
F: Na lista de assinaturas, clique em "Dar ciência e próximo", cancele a pergunta do SEI e clique em outro documento da árvore.
E: O item não fica marcado como feito.

### T594 – "Assinar e próximo" continua assinando (Crítico) (v0.55.1)
F: Na lista de assinaturas, com a senha salva no Firefox, use "Assinar e próximo" em 2 documentos.
E: Os dois são assinados e a lista avança.

### T595 – Consulta de habilitação para ao fechar o aviso ou recarregar (v0.55.1)
F: Comece uma consulta. No site do SICAF, feche o aviso no ×. Comece outra e recarregue a página do SEI (F5).
E: Nas duas vezes a consulta para e nenhuma aba nova abre depois. Uma nova consulta começa sem o aviso de "em andamento".

### T596 – Unidade descentralizada continua sendo cadastrada (v0.55.1)
F: No preenchimento de um Instrumento de Cobrança de contrato sem a unidade 158336 descentralizada, siga até a unidade ser cadastrada.
E: A unidade é cadastrada como antes, sem a mensagem "página não permitida".

### T597 – "Pessoas e cargos" começa vazio (v0.55.1)
F: Abra as configurações, "Documentos do SEI", e escreva uma linha em "Pessoas e cargos" (unidade = nome = cargo).
E: A lista não vem preenchida por ninguém (quem já tinha gravado continua com a sua) e a linha escrita é usada na conferência.

### T598 – Rodapé das configurações (v0.55.1)
F: Abra as configurações e passe por vários grupos do menu.
E: A barra no rodapé mostra o nome do autor, "CGOC IFTO Campus Palmas", a versão (v0.55.1) e o ano 2026.

### T599 – Folha de Encaminhamento: escolher as notas (v0.55.2)
F: Na CGOC, abra um processo com duas notas depois da última Folha, uma delas com "Anexo Cancelamento NF nº ..." na árvore, e clique em "Folha de Encaminhamento".
E: Cada nota aparece numa linha com caixa e o número SEI dela. A nota com cancelamento vem desmarcada e diz "cancelada"; as outras vêm marcadas. Desmarcar uma nota tira seus avisos e a escolha do empenho; "Criar Folha de Encaminhamento" usa só as marcadas.

### T600 – Folha de Encaminhamento: empenho da janela do CNPJ e modelo de outro processo (v0.55.2)
F: Em um processo sem Folha, informe o número SEI do empenho na janela do CNPJ, depois clique em "Folha de Encaminhamento", digite o número SEI de uma Folha de outro processo e clique em "Criar Folha de Encaminhamento".
E: A janela da Folha já usa o empenho informado antes, sem pedir de novo. O SEI cria a Folha com nível Público e abre o editor, sem ficar parado no formulário "Gerar Documento".

### T601 – Barra de botões recolhe sozinha enquanto há janela aberta (v0.55.2)
F: Com a barra de botões aberta, clique em "Folha de Encaminhamento" (ou outro botão que abre janela). Depois feche a janela com o ×. Repita abrindo a barra à mão com a janela aberta, e repita com a barra fechada no ×.
E: A barra vira só o topo "IFTO – ×" quando a janela abre, e a janela cabe ao lado direito sem ir para a esquerda. Ao fechar a janela a barra volta aberta. Se você abriu a barra à mão com a janela aberta, ela continua aberta. Barra fechada no × continua fechada.

### T602 – Folha de Encaminhamento oferecida depois do Instrumento de Cobrança (v0.55.2)
F: Na CGOC, num processo com Sicaf e Consulta já incluídos depois da última Folha, salve o Instrumento de Cobrança e clique em "Pôr o PDF no Anexo".
E: Terminada a inclusão, a janela mostra "Pronto." e o botão "Criar Folha de Encaminhamento". Sem Sicaf ou sem Consulta no processo, o botão não aparece.

### T603 – Consulta do TCU no documento vazio (v0.55.3)
F: Num processo com uma "Consulta Consolidada TCU" vazia depois da última Folha, selecione o CNPJ no ateste, clique em "Incluir documentos", marque só "Consulta TCU" e inclua.
E: A caixa diz "(documento vazio ...)" com o número SEI dele. Uma aba do TCU abre em segundo plano e fecha sozinha. O PDF entra no documento vazio, sem criar outro. Com "Criar documento novo" marcado, entra num documento novo.

### T604 – Consultar habilitação usa o documento vazio (v0.55.3)
F: Num processo com uma "Consulta CGU - CNPJ <empresa>" vazia, faça "Consultar habilitação" da empresa com "Incluir no processo" marcado.
E: Na lista final, o arquivo da CGU diz "(documento vazio ...)" e o PDF entra nele. Os arquivos sem documento vazio entram em documentos novos.

### T605 – Folha de Encaminhamento na janela do CNPJ (v0.55.4)
F: Na CGOC, num processo com nota e ateste depois da última Folha, selecione o CNPJ no ateste e clique em "Incluir documentos". Marque "Consulta TCU" e "Folha de Encaminhamento" e inclua. Depois repita marcando só "Folha de Encaminhamento".
E: Terminada a inclusão, a janela da Folha abre sozinha com nota, empresa, data de emissão, ateste, Sicaf, Consulta do TCU e empenho, cada documento com o número SEI. O que faltar aparece em amarelo. Na segunda vez, ela abre direto, sem incluir nada. A Folha só é criada depois do clique em "Criar Folha de Encaminhamento".
### T612 – Várias linhas em branco mantêm o estilo (v0.55.6)
F: No editor, num parágrafo com um estilo diferente do "IFTO_Item_Nvl_1" (por exemplo, "IFTO_Item_Nvl_2"), aperte Enter cinco vezes seguidas e escreva algo na última linha.
E: Todas as linhas em branco e a linha escrita ficam com o mesmo estilo da linha de cima. Não salve.

### T613 – Instrumento de Cobrança cancelado: incluir o certo (v0.55.7)
F: Num processo em que o Anexo do Instrumento de Cobrança foi cancelado, selecione o CNPJ da empresa no ateste, clique em "Incluir documentos" e marque "Instrumento de Cobrança".
E: A caixa "Instrumento de Cobrança" aparece na lista (desmarcada, se não estiver marcada nas configurações) e a nota vai para um documento novo ou outro Anexo vazio, nunca para o cancelado.

### T614 – Empenho sem saldo no cadastro do Instrumento de Cobrança (v0.55.7)
F: Abra o cadastro do Instrumento de Cobrança de uma nota da Pontual pela extensão. Não precisa salvar.
E: O empenho escolhido tem saldo (2026NE116, não o 2026NE11). Se o citado estiver com saldo 0,00, o quadro avisa em amarelo "está sem saldo: usei o …".

## Correções da revisão (v0.60.20)
### T728 – Notas com o mesmo número em duas empresas (v0.60.20) (Crítico)
F: Num processo com notas de mesmo número de duas empresas, clique em "Ordens Bancárias" e em "Ver notas sem Ordem Bancária". Não crie nada antes de conferir.
E: A nota já paga não aparece. A nota que tem uma Ordem Bancária com o nome de outra empresa aparece desmarcada, com "confira a Ordem Bancária" e o número dela.
### T729 – E-mails marcados em "Avisar a empresa" (v0.60.20) (Crítico)
F: Inclua um Sicaf com certidão vencida e clique em "Avisar a empresa". Confira a lista antes de abrir a tela do SEI.
E: Vêm marcados o e-mail do SICAF, os escritos junto do CNPJ da empresa e os de e-mail enviado só para ela. Os outros aparecem desmarcados, com o motivo. "Pular o SICAF" segue sem esperar o site.
### T730 – Fila de cadastros com nota de material (v0.60.20)
F: Peça o Instrumento de Cobrança de duas notas ainda sem cadastro e de uma nota de material. Com o cadastro da primeira aberto, escolha o contrato do tipo Empenho da nota de material. Depois salve a primeira.
E: O cadastro da nota de material abre logo. Depois de salvar a primeira nota, o cadastro da segunda abre sozinho.
### T731 – Esc fecha a janela em qualquer passo (v0.60.20)
F: Em "Ver notas sem Ordem Bancária", escreva 2 em "Últimas pastas", clique em "Procurar" e, com a lista na tela, tecle Esc.
E: A extensão lê só as últimas pastas, e o Esc fecha a janela.
### T732 – Acesso ao Contratos.gov.br revogado (v0.60.20)
F: Nas configurações, clique em "Revogar acesso" do Contratos.gov.br e veja "Instrumento de Cobrança" e "Consultar Saldo Empenho". Depois clique em "Permitir no Contratos.gov.br" num dos avisos.
E: As opções marcadas avisam que falta o acesso. Depois de permitir, os avisos somem.

## Onde abrir o site oficial da nota (v0.64.0)
> antes de testar: faça no Firefox e no Chrome. Use um processo com nota fiscal em PDF e ateste, na CGOC (como o 23236.017252/2025-76). Em Configurações, ligue "Ativar o debug", libere em "Notas fiscais" o acesso aos sites das notas e deixe "Conferir a nota no site oficial" ligada.
### T840 – Site oficial em janela pequena (v0.64.0) (Crítico)
F: Em Configurações > Notas fiscais, marque "Em uma janela pequena (em teste)". Abra o processo novamente, clique em "Buscar", resolva o desafio na janela e clique em "Continuar". Repita e, desta vez, feche a janela sem resolver.
E: Abre uma janela pequena por cima do SEI, com a chave preenchida e o aviso "Nota …: a Receita pede este desafio…". Depois de "Continuar", ela fecha sozinha e a janela das notas aparece. Ao fechar sem resolver, a busca para. Se falhar: no SEI, F12 > Console, copie as linhas "Extensão IFTO: nota em imagem".
### T841 – Site oficial dentro da página do SEI (v0.64.0) (Crítico)
F: Em Configurações > Notas fiscais, marque "Dentro da página do SEI (em teste)". Abra o processo novamente e clique em "Buscar". Veja se o site aparece na janela, resolva o desafio e clique em "Continuar".
E: O site aparece dentro de uma janela da extensão, com a chave preenchida; depois de "Continuar", a janela fecha e a janela das notas aparece. Se o site não aparecer, o desafio não funcionar ou voltar sempre ao começo: feche a janela e anote o que viu (com uma imagem, se quiser). Copie do Console (F12) as linhas "Extensão IFTO: site da nota" e "Extensão IFTO: nota em imagem".
### T842 – Escolher onde o site da nota abre (v0.64.0)
F: Depois de T840 e T841, escreva no cartão qual prefere: aba, janela pequena ou dentro da página. Marque "Em uma aba" e clique em "Buscar" num processo com nota.
E: Com "Em uma aba", tudo funciona como antes: o site abre numa aba, com o aviso "Resolva o desafio do site…".

## Enviar empenhos: compra por dispensa (v0.65.2)

> Na unidade do almoxarifado (SAL/CMM/GISE/DAP/PAL/REI/IFTO). O processo 23236.025670/2025-37 é do tipo "Ensino: Atividade(s) Pedagógica(s)". Ligue "debug" nas configurações.

### T910 – Botão "Enviar empenhos" em processo que não é de execução financeira (v0.65.2)
F: Abra o processo 23236.025670/2025-37. Depois abra um processo de ensino sem empenho e com todas as pastas abertas.
E: No primeiro o botão "Enviar empenhos" aparece. No segundo não aparece. (Com pasta fechada ele aparece, porque o empenho pode estar nela.)

### T911 – Leitura do processo de dispensa (v0.65.2) (Crítico)
F: No processo 23236.025670/2025-37, clique em "Enviar empenhos" e espere a leitura terminar.
E: No alto, "Dispensa Eletrônica" 108/2026 e prazo de 15 dias. O "Termo de Referência Digital" vem marcado; o outro Termo e o Aviso de Dispensa vêm desmarcados. A empresa vem com o empenho 2026NE181, a proposta e o e-mail dela, sem aviso de ata, de Edital ou de preço. Se falhar: copie do console as linhas "Extensão IFTO: enviar empenhos".

### T912 – E-mail de teste da dispensa num processo de teste (v0.65.2) (Crítico)
F: Num processo de teste com um empenho de dispensa (nunca no processo de verdade, porque um endereço de fora do IFTO conta como enviado), clique em "Enviar empenhos", desmarque o endereço da empresa, digite o seu próprio e-mail, desmarque as cópias, clique em "Abrir e-mail", confira a tela do SEI e clique em Enviar.
E: O assunto e o texto falam da "Dispensa Eletrônica", sem "pregão", ata ou Edital. Os anexos são o empenho, o Termo de Referência e a proposta, e todos abrem no e-mail recebido. Se falhar: copie do console as linhas "Extensão IFTO: enviar empenhos" e "Extensão IFTO: enviar e-mail".

### T913 – Processo de dispensa já enviado (v0.65.2)
F: No processo 23236.025670/2025-37, que já tem o e-mail 3359596 enviado à empresa, clique em "Enviar empenhos".
E: A empresa aparece como "Enviado", com o empenho desmarcado e "Enviado em 19/10/2026".

## Testes que passaram

### T628 – Nível Público ao enviar por e-mail (v0.56.3)
F: Em um documento da árvore, clique em "Enviar Documento por Correio Eletrônico". Repita com o processo selecionado ("Enviar Correspondência Eletrônica" do processo todo).
E: Na janela que abre, o nível de acesso "Público" já vem marcado, com o aviso da extensão. Se "Marcar o nível Público" (Configurações > Documentos do SEI > E-mail do SEI) estiver desligada, nada é marcado.

### T629 – Unidade sem e-mail cadastrado (v0.56.3)
F: Em uma unidade sem e-mail (ex.: uma comissão), abra "Enviar Documento por Correio Eletrônico" em um documento.
E: No alto da janela aparece "Esta unidade não tem e-mail cadastrado: não é possível enviar e-mail por ela." Numa unidade com e-mail, o aviso não aparece.

### T630 – Colar lista de e-mails (v0.56.3)
F: Na janela de enviar e-mail, cole no campo "Para": gise.palmas@ifto.edu.br; contratos.palmas@ifto.edu.br; palmas@ifto.edu.br (também teste sem espaço depois do ";" e com vírgula).
E: Os três viram e-mails separados na hora, inclusive o último, sem apertar Enter.

### T631 – Colar a linha "Para" de um e-mail enviado (v0.56.3)
F: Abra um e-mail já enviado na árvore, selecione a linha "Para : ..." com os nomes e e-mails, copie e cole no campo "Para" da janela de enviar e-mail.
E: Cada endereço vira um e-mail separado, só com o endereço (sem o nome), sem repetidos.

### T632 – Copiar os e-mails escolhidos (v0.56.3)
F: Com vários e-mails escolhidos no campo "Para", clique em "Copiar e-mails" e cole em outra janela de enviar e-mail. Depois selecione os e-mails com o mouse, aperte Ctrl+C e cole de novo.
E: Nos dois casos os e-mails colados viram um e-mail separado cada. As opções ficam em Configurações > Documentos do SEI > E-mail do SEI; desligadas, a função some.

### T633 – Ícone de e-mail escondido em unidade sem e-mail (v0.56.3)
F: Em uma unidade sem e-mail (ex.: uma comissão), abra um processo e olhe a barra de ícones do documento e do processo. Depois vá em Configurações > Documentos do SEI > E-mail do SEI, desligue "Esconder o ícone de e-mail nas unidades sem e-mail" e volte ao SEI sem recarregar a página.
E: O ícone "Enviar por Correio Eletrônico" não aparece nessa unidade. Ao desligar a opção, o ícone volta na hora. Numa unidade com e-mail, o ícone sempre aparece.
### T694 – Menu "Consultar Saldo Empenho": saldo igual ao SIAFI (Crítico) (v0.60.1)
F: No menu lateral, em "Gestão orçamentária", clique em "Consultar Saldo Empenho", digite 2026NE166, clique em "Procurar" e escolha a linha da UG 158336.
E: A UG 158336 aparece primeiro. O saldo e o de cada subelemento são iguais aos do SIAFI. Nada muda no site.
### T709 – Opção "Consultar Saldo Empenho" nas Configurações (v0.60.3)
F: Em Configurações > Execução Financeira, ligue "Mostrar a janelinha", aceite a permissão e recarregue o Contratos.gov.br. Depois desligue e recarregue novamente.
E: Ligada, aparecem a janelinha e o item do menu lateral. Desligada, os dois somem.
### T710 – Botão "Trocar UG/UASG" na lista de contratos e nas Minutas de empenho (v0.60.3)
F: Abra o Instrumento de Cobrança de uma nota cujo contrato não esteja na UG em uso.
E: "Trocar UG/UASG" tem a mesma cor e o mesmo formato de "Procurar novamente".

### T713 – "Consultar Saldo Empenho" já vem ligada (v0.60.6)
F: Abra Configurações > Execução Financeira sem mexer na opção. Clique em "Permitir no Contratos.gov.br", se o botão aparecer, e abra o contratos.comprasnet.gov.br.
E: A opção está marcada e a janelinha aparece no site.

## Ordens Bancárias: arrastar para a árvore (v0.48.0)

### T520 – Ordem Bancária arrastada para a árvore: documento vazio da mesma NF e documento novo (v0.48.0) (Crítico)
> antes: na CEF (ou "Ordens Bancárias" em "Sempre ligada"), um processo aberto na unidade com um documento "Ordem Bancária" vazio da NF do PDF, feito pela unidade. Tenha também o PDF de uma OB de outra NF do mesmo processo (sem documento vazio).
F: Arraste os dois PDFs de OB juntos para a árvore e leia a lista. Clique em "Incluir no processo".
E: As duas linhas têm o tipo "Ordem Bancária". A da NF com documento vazio diz "Vai para o documento vazio …" e não mostra o Nome na Árvore; a outra tem o nome "EMPRESA - NF …". Depois de incluir, o PDF está no documento vazio (nome e campos dele iguais) e o outro PDF é um documento novo.

### T521 – Ordem Bancária arrastada: desmarcadas com o motivo e arquivo comum junto (v0.48.0) (Crítico)
> antes: o processo do T520 já com a OB incluída; o PDF de uma OB de outro processo; um arquivo qualquer (ex.: "Nota Fiscal 123.pdf").
F: Arraste juntos: a OB que já está no processo, a OB de outro processo, a mesma OB duas vezes e o arquivo comum. Marque "Incluir mesmo assim" na OB de outro processo e clique em "Incluir no processo".
E: As três OBs vêm desmarcadas com "Já existe a Ordem Bancária da NF … com arquivo neste processo.", "Esta OB é do processo … (número em link)" e "Mesma OB do arquivo …". O arquivo comum segue as regras de sempre. Entram só o arquivo comum e a OB marcada (como documento novo). Com "Ordens Bancárias" desligada, a OB é um arquivo como os outros.

### T522 – PDF de Ordem Bancária solto num documento em branco de outra NF (v0.48.0)
> antes: um documento externo em branco aberto à direita, de uma NF diferente da OB.
F: Solte o PDF da OB na página desse documento (à direita) e leia a janela.
E: A janela de confirmação mostra um aviso amarelo: "Esta OB é da NF …, que não combina com o nome do documento em branco." (ou "Esta OB é do processo …, não deste."). Você ainda pode anexar; o nome do documento fica como está.
### T510 – IC de fatura de telefone pega o valor total (v0.47.0)
F: No processo de uma fatura de telefone (nota-965 ou CAMPUS_PALMAS), clique em preparar o Instrumento de Cobrança.
E: O resumo mostra "Valor R$ 344,12" (ou 330,78), não 0,16.

### T511 – IC de abastecimento pega o valor bruto, sem aviso do ateste (v0.47.0)
F: No processo de abastecimento (NF 547022), prepare o Instrumento de Cobrança; o ateste tem o valor 9.996,02.
E: O resumo mostra "Valor R$ 10.369,32" e não aparece o aviso "diferente do ateste".

### T512 – IC de energia pega o valor bruto (v0.47.0)
F: No processo da fatura de energia (008.979.801), prepare o Instrumento de Cobrança.
E: O resumo mostra "Valor R$ 158.468,19".

### T513 – IC de boleto do CIEE (v0.47.0)
F: No processo do boleto do CIEE, prepare o Instrumento de Cobrança.
E: O tipo é "Boleto Bancário", o número é "109/69033573-4" e o valor é "R$ 782,10".

### T514 – IC da nota 5971 (telecomunicação) lê o valor (v0.47.0)
F: No processo da nota 5971 (IF Palmas TO), prepare o Instrumento de Cobrança.
E: O resumo mostra "Valor R$ 1.708,00".

### T515 – Aviso amarelo quando a nota tem valor maior (v0.47.0)
F: No processo das notas Volus (Serviços e Produtos), prepare o Instrumento de Cobrança.
E: O valor lido é "R$ 4.598,49" e aparece o aviso amarelo "Confira o valor: a nota tem R$ 11.261,99." (na nota de Produtos o valor lido é R$ 6.663,50 e o aviso é o mesmo); nas notas de outros processos o aviso não aparece.

## Diagnóstico em todos os recursos (v0.49.0)
> antes: em "Avançado" das configurações, ligue "Mostrar botão Copiar diagnóstico".

### T523 – Diagnóstico da busca no SICAF e no Simples Nacional (v0.49.0)
F: No SEI, faça uma busca de SICAF e Simples Nacional de um CNPJ. Depois clique no ícone da extensão e em "Copiar diagnóstico", e cole num bloco de notas.
E: O texto traz linhas "busca no SICAF", "consulta do Simples Nacional" e "cópia em Downloads" com a hora; sem senhas, CPF ou nomes de pessoas.

### T524 – Diagnóstico da lista da direção e dos avisos do documento (v0.49.0)
F: No SEI, adicione um documento à lista da direção e abra um documento ainda não assinado. Depois copie o diagnóstico.
E: Aparecem linhas "hora site assunto: …": "lista da direção: adicionando 1 documento(s) do processo 23236…", "documento aberto: …" e "leitura de PDF: …" (estas sem número de documento); sem nomes de pessoas.

### T525 – Diagnóstico do editor do SEI (v0.49.0)
F: Abra um documento no editor, espere o salvamento automático e use "Remover formatação da AGU" e a numeração das caixas. Copie o diagnóstico e olhe o Console (F12).
E: O diagnóstico traz linhas "salvamento automático", "formatação da AGU", "numeração das caixas" e "avisos do editor"; o Console mostra as linhas "Extensão IFTO: editor, …" das partes que rodam dentro da página; nenhum texto do documento aparece.

### T526 – Diagnóstico: assinatura, bloco, documento novo e barra (v0.49.0)
F: No SEI, assine um documento pela lista de assinaturas, crie um documento externo novo com um arquivo e feche a barra da extensão. Copie o diagnóstico.
E: Aparecem linhas "lista de assinaturas: …", "barra da extensão: …" e "busca no SICAF (SEI): …" sem senha, CPF ou nomes de pessoas; o Console (F12) mostra linhas que começam com "Extensão IFTO: documento externo:", "Extensão IFTO: assinar e próximo:" e "Extensão IFTO: bloco de assinatura:".

### T527 – Conferência de arquivo sem linha no console (v0.49.0)
F: No terminal, na pasta da extensão, digite npm run conferir.
E: Termina sem erro e mostra "Todo arquivo de sites/ e fundo/ escreve ao menos uma linha no console."

## Valores errados no ateste e na nota (v0.49.0)

### T528 – Ateste com 2 notas e um valor só
F: Num processo com um ateste que cita 2 notas e traz um valor só, clique em "Buscar" das notas.
E: A janela das notas mostra uma vez, em vermelho, "O ateste tem 2 notas e um valor só. Peça para refazer o ateste com o valor de cada nota."; dá para continuar. No Instrumento de Cobrança o valor das notas fica em branco para você preencher.

### T529 – Nota com a conta dos itens errada
F: Num processo com nota fiscal (DANFE) em que quantidade × unitário não dá o total de um item, ou os itens não somam o valor da nota, clique em "Buscar" das notas.
E: A janela mostra em vermelho "Item 2: … = R$ …, mas a nota diz R$ …" ou "Os itens somam R$ …, mas a nota é R$ …", com "Peça à empresa outra nota fiscal."; dá para continuar. Notas certas não mostram nada novo.

### T530 – Conta errada na janela do Instrumento de Cobrança
F: Com a nota do T529 (ateste de material), inclua o Instrumento de Cobrança e abra o cadastro no Contratos.gov.br.
E: O resumo do preenchimento traz o mesmo aviso em vermelho ("Nota fiscal: Item 2: …"); o item não é preenchido, como antes, e nada é bloqueado.

## Nota de empenho como verdade (v0.49.0)

### T531 – Nota de empenho achada no processo, ou aviso com o campo do número SEI
F: Num processo com a nota de empenho (PDF do SIAFI) na árvore, com o número do empenho no nome (ex.: "Empenho 2026NE18"), clique em "Buscar" das notas. Depois faça o mesmo num processo sem a nota de empenho.
E: Com o PDF no processo, nenhum aviso de empenho. Sem ele, a nota mostra em amarelo "Não encontrei a nota de empenho no processo." e o campo "Número SEI da nota de empenho" com "Usar". Número de outro processo: "Não encontrei este documento no processo."; documento que não é empenho: "Este documento não é uma nota de empenho."; dá para continuar nos dois casos.

### T532 – CNPJ conferido com a nota de empenho
F: Com a nota de empenho no processo, selecione o CNPJ da empresa no ateste ou na nota (botão ao lado da seleção).
E: A janela do CNPJ mostra "CNPJ conferido com a nota de empenho." quando o CNPJ é o do PDF do empenho, ou "CNPJ diferente da nota de empenho (…)." em vermelho quando não é.

### T533 – CNPJ diferente da nota de empenho (janela das notas)
F: Num processo com a nota de empenho na árvore, em que o CNPJ da nota fiscal (ou do ateste) é diferente do CNPJ do PDF do empenho, clique em "Buscar" das notas.
E: Aparece em vermelho "CNPJ diferente da nota de empenho: nota …, empenho …."; o CNPJ "(da nota de empenho)" vem escolhido e dá para escolher o outro; para continuar são pedidas duas confirmações.

### T534 – Valor da nota acima do valor do empenho
F: Num processo com a nota de empenho na árvore, use uma nota fiscal de valor maior que o valor do empenho: uma de material (empenho 339030) e uma de serviço.
E: Material: vermelho "Nota … (R$ …) acima do empenho … (R$ …)." Serviço: amarelo com "precisa de reforço". Valor menor ou igual: nenhum aviso.

### T578 – Empenhos e valores do ateste 3388446 (notas 2195 e 2190)
F: Abra o processo 23236.023830/2025-11 (ateste 3388446, notas 2195 e 2190 da Arnou Araujo Rocha) e clique em "Buscar" das notas.
E: A nota 2195 mostra "Nota 2195 (R$ 440,96) acima do empenho 2026NE167 (R$ 273,70)." (o ateste trocou os valores das duas notas); a nota 2190 não tem aviso de valor. O aviso "Empenho diferente" só aparece quando a nota fiscal cita um empenho diferente do ateste: esse caso é testado só no navegador, com notas de teste.

### T536 – Nota fiscal em imagem
F: Num processo com nota fiscal só em imagem (sem texto), clique em "Buscar" das notas, uma vez com a nota de empenho no processo e outra sem ela.
E: Com o empenho: amarelo "Nota em imagem: usei o CNPJ da nota de empenho." Sem o empenho: vermelho "Nota em imagem e sem nota de empenho: CNPJ só do ateste."

### T537 – Instrumento de Cobrança com a nota de empenho
F: Clique em "Instrumento de Cobrança" numa nota com a nota de empenho no processo e confira a janela; depois abra o cadastro.
E: A janela mostra os mesmos avisos do empenho (e o campo do número SEI se não achou o PDF); o empenho preenchido no cadastro é o do PDF da nota de empenho, se a nota ou o ateste citam esse empenho; se não citam nenhum, é o mais antigo com saldo.

### T538 – Folha de Encaminhamento com a nota de empenho
F: Num processo com a nota de empenho (PDF) na árvore, em que a empresa ou o número do empenho no ateste é diferente do PDF, clique em "Folha de Encaminhamento", escolha o do ateste em um campo e o da nota de empenho em outro, clique em "Criar Folha de Encaminhamento" e olhe a Folha no editor (sem salvar).
E: A janela mostra "empresa/empenho diferente entre a nota de empenho e o ateste. Escolha:" com o da nota de empenho já marcado; a Folha no editor traz exatamente o que foi escolhido (empresa e Nº Empenho com o número SEI certo). Sem a nota de empenho: amarelo "Não encontrei a nota de empenho no processo." e o campo do número SEI; a Folha sai como antes.

### T539 – Tipo Lista sugerido para nota de material
F: Num processo com "Ateste Fatura Materiais" e nenhum contrato salvo, clique em "Instrumento de Cobrança" e abra a lista de contratos; espere mais de 10 minutos (ou abra o contrato na lista sem o empenho) e entre na tela de cadastro de um contrato para salvá-lo no processo.
E: A caixa "Salvar este contrato?" já vem com "FORNECIMENTO DE BENS" em Tipo Lista; dá para trocar. Numa nota que não é de material, o campo vem em "Escolha…".

### T540 – Diagnóstico: as outras telas (v0.49.0)
F: Em Configurações > Avançado, ligue "Mostrar botão Copiar diagnóstico". Use o SICAF no SEI (clique num CNPJ), o Instrumento de Cobrança (abrir o cadastro no Contratos.gov.br) e arrastar um arquivo para a árvore. Clique no ícone da extensão > "Copiar diagnóstico" e cole num bloco de notas.
E: O texto traz a versão e o navegador e linhas "hora site assunto: …" dessas telas ("SICAF no SEI: …", "Arrastar arquivos: …" e, ao abrir o cadastro no Contratos.gov.br, "Instrumento de Cobrança: …"); sem senhas nem CPF. As telas funcionam como antes.

### T541 – Margens da tabela no editor do SEI (v0.52.0)
F: No editor do SEI, insira uma tabela, clique com o botão direito nela > Propriedades da tabela e olhe a caixa "Margens, em pixels (px)".
E: Aparecem os 4 campos (Acima, Direita, Abaixo, Esquerda) com os valores de antes; o último botão de Alinhamento preenche 10, 0, 10 e 28; digitar e clicar em OK aplica as margens como antes.

### T542 – Título vertical: voltar ao texto (v0.52.0)
F: No editor do Compras (TR), selecione uma célula com texto e imagem, clique em "Título vertical" e depois clique de novo para desfazer.
E: A célula volta ao conteúdo de antes (texto, formatação, imagens e tabelas), como antes da mudança.

### T543 – Leitura de PDF no Firefox e avisos da Mozilla (v0.52.0)
F: No Firefox (`npm run rodar-sei`), abra um processo de pagamento e clique em "– Buscar" na barra para ler a nota fiscal em PDF; depois rode `npm run conferir` no terminal.
E: A janela das notas lê o PDF sem "Não consegui ler a nota"; o `conferir` termina sem erro e mostra "Avisos da Mozilla: só os aceitos.".

## Documentos vazios, Instrumento de Cobrança e árvore (v0.53.0)

### T551 – Documento vazio não é "já tem" e dá para criar um novo (v0.53.0)
F: No processo 23236.010366/2024-12 (ou outro com Sicaf e Consulta vazios da empresa, sem PDF), selecione o CNPJ no ateste e clique no botão da extensão.
E: Sicaf e Simples Nacional vêm marcados, com "(documento vazio NNN)" e, embaixo de cada um, a caixa "Criar documento novo" desmarcada; nenhum diz "já tem". Marcar a caixa muda o texto para "(novo documento externo)"; ao incluir, o PDF vai para um documento novo e o vazio fica como estava.

### T552 – Instrumento de Cobrança: texto com o nome do documento (v0.53.0)
F: Na mesma janela do CNPJ, olhe a parte do Instrumento de Cobrança com duas notas, uma com Anexo vazio e outra sem.
E: Título "PDF do Instrumento de Cobrança (Contratos.gov.br):"; a nota com Anexo vazio diz "Nota 965 → vai para o Anexo vazio 3412492" e tem a caixa "Criar documento novo"; a outra diz "Nota 798 → novo documento "Anexo Instrumento de Cobrança NF nº 798 EMPRESA"". Marcar a caixa troca o texto para o documento novo.

### T553 – Aviso "Sem PDF" no fim da barra (v0.53.0)
F: Abra um processo com Sicaf ou Consulta sem PDF antes da última Folha de Encaminhamento.
E: O aviso vermelho é o último botão da barra, depois de "Ordens Bancárias", com "Sem PDF: Consulta EMPRESA" (um documento) ou "Sem PDF: 2 documentos"; ao clicar, aparece como anexar o PDF.

### T554 – A árvore não anda para o lado ao abrir documento (v0.53.0)
F: Num processo com nome de documento comprido, inclua um documento pela extensão (por exemplo, o PDF no Anexo vazio) e veja a árvore à esquerda quando o documento abre.
E: A árvore fica onde estava (não rola para o lado e as pastas continuam à vista). Se rolar, ligue "Copiar diagnóstico" e mande as linhas "árvore: posição para o lado …".

### T555 – Dois Instrumentos de Cobrança do mesmo contrato, um de cada vez (v0.53.0) (Crítico)
F: Num processo com duas notas do mesmo contrato sem Instrumento de Cobrança (23236.010366/2024-12: notas 798 e 965), selecione o CNPJ no ateste, marque o Instrumento de Cobrança e inclua. Confira o cadastro que abre, salve no site, volte ao SEI e depois confira o próximo. Repita fazendo o site recusar o salvamento (por exemplo, apagando um campo obrigatório).
E: Só abre o cadastro de uma nota; o título da janela diz "Instrumento de Cobrança – Nota 798" e os valores (Referência, Empenho, item) são os dessa nota. A nota 965 só abre depois de salvar a 798 e o PDF dela chegar ao SEI (na janela do SEI ela aparece "Abro o cadastro dela depois que você salvar o da nota 798", com "Abrir o cadastro agora"). Salvamento recusado: a janela diz "Não salvei a nota 798: …" e o cadastro da 965 não abre sozinho.

## Notas fiscais em imagem (v0.54.0)

### T556 – Nota só em imagem: o Instrumento de Cobrança vem com número e mês (v0.54.0)
F: Num processo com nota fiscal que é só imagem (PDF sem texto, com código de barras ou QR, por exemplo a nota 2195), clique no botão da extensão ("– Buscar"), marque o Instrumento de Cobrança e inclua; veja o cadastro que abre no Contratos.gov.br.
E: Número, série (DANFE) e mês de referência já vêm preenchidos e não aparece "A nota é uma imagem" nem aviso do mês; só a data de emissão fica em branco (aviso amarelo) e o valor vem do ateste.

### T557 – Nota em imagem: CNPJ e número conferidos com o ateste (v0.54.0)
F: Na janela das notas de um processo, olhe uma nota só em imagem cujo ateste tem o mesmo CNPJ e o mesmo número da nota, e outra cujo ateste tem número ou CNPJ diferente.
E: A primeira não tem aviso. A segunda mostra o aviso vermelho com os dois valores ("CNPJ diferente: nota …, ateste …" ou "Número da nota do ateste (…) não é o da nota (…)").

### T558 – Opção "Conferir a nota com o ateste" (v0.54.0)
F: Em Configurações > Notas fiscais, ponha "Conferir a nota com o ateste" em "Desligada" e abra de novo a janela das notas de um processo que tinha aviso de CNPJ ou valor diferente do ateste; depois volte para "Automática" (na CGOC).
E: Desligada: nenhum aviso dessa conferência. Automática na CGOC (ou "Sempre ligada"): os avisos voltam. As outras duas opções da seção ("Conferir a nota no site oficial" e "Ler nota em imagem") aparecem com as três escolhas.

### T559 – NF-e conferida no Portal da NF-e: nota igual (v0.54.0)
F: Em Configurações > Notas fiscais, clique em "Permitir acesso ao Portal da NF-e". Abra um processo com uma NF-e (DANFE, por exemplo a nota 9852) e clique no botão da extensão ("– Buscar"). Na aba do Portal que abrir, resolva o desafio e clique em "Continuar".
E: A aba do Portal abre com a chave já escrita e um aviso para resolver o desafio; depois do resultado ela fecha sozinha e volta ao SEI. A janela das notas não mostra aviso de diferença. No Instrumento de Cobrança, emissão, número e valor vêm do Portal.

### T560 – NF-e diferente da nota no Portal (v0.54.0)
F: Num processo com NF-e cujo PDF tenha valor, número ou CNPJ diferente do Portal (ou use uma nota de teste mexida), faça o mesmo que no T559.
E: Aviso vermelho: "A nota do processo é diferente da nota no Portal da NF-e: valor total (nota: R$ …; Portal: R$ …). Devolva o processo ao fiscal para corrigir." Valor ou CNPJ diferente pede duas confirmações para continuar; número, série e data pedem uma.

### T561 – NF-e cancelada: aviso vermelho (v0.54.0) (Crítico)
F: Faça o T559 com uma NF-e cancelada pelo emitente (por exemplo a nota 3510, chave 17260945778439000188550010000035101243789800, ou uma nota que o Portal mostre como CANCELADA).
E: Aviso vermelho "Nota fiscal cancelada pelo emitente em 25/09/2026." (data do evento do Portal); o Instrumento de Cobrança não segue sem as duas confirmações.

### T562 – Fechar a aba do Portal para o fluxo (v0.54.0)
F: Faça o T559, mas feche a aba do Portal (ou o aviso na aba) antes de resolver o desafio.
E: A aba fecha, a janela das notas não abre e não aparece mensagem de erro; a barra volta ao normal.

### T563 – Portal fora do ar ou sem resposta (v0.54.0)
F: Faça o T559 sem resolver o desafio e espere 2 minutos (ou com o Portal fora do ar).
E: A aba do Portal fecha sozinha e a janela das notas abre com o aviso vermelho "Não consegui consultar a Receita Federal." (texto da v0.64.0) (a pessoa decide se segue).

### T564 – Sem permissão para o Portal (v0.54.0)
F: Sem clicar em "Permitir acesso ao Portal da NF-e" nas Configurações (ou tirando o acesso da extensão no navegador), abra a janela das notas de um processo com NF-e.
E: Nenhuma aba abre; a janela das notas mostra o aviso amarelo "Não conferi a nota no Portal da NF-e: libere o site em Configurações, "Notas fiscais"." Com "Conferir a nota no site oficial" em "Desligada" não aparece nem esse aviso.

### T565 – NFS-e em imagem conferida no site da NFS-e (v0.54.1)
F: Num processo com nota de serviço (NFS-e Nacional) cujo PDF é só imagem, abra a janela das notas ou o Instrumento de Cobrança. Na aba que abre (nfse.gov.br), resolva o desafio e clique em "Consultar".
E: A aba fecha sozinha e volta ao SEI. Nota igual à do processo: sem aviso vermelho e o Instrumento de Cobrança vem com a data de emissão, o número e o valor do site. Nota diferente: aviso vermelho "diferente da nota no site da NFS-e", com os dois valores.

### T566 – Sem permissão para o site da NFS-e (v0.54.1)
F: Sem clicar em "Permitir acesso aos sites das notas" nas Configurações, abra a janela das notas de um processo com NFS-e em imagem.
E: Nenhuma aba abre; aparece o aviso amarelo "Não conferi a nota no site da NFS-e: libere o site em Configurações, "Notas fiscais"."

### T567 – Nota em imagem sem código de barras legível: a chave vem do OCR (v0.54.2)
F: No Firefox, com "Ler nota em imagem" ligada, abra o Instrumento de Cobrança de uma nota só em imagem cujo código de barras não é lido (ex.: NFS_402…). Depois confira o console (F12) com o filtro "Extensão IFTO".
E: A janela demora alguns segundos a mais; o console mostra "chave lida pelo OCR" (ou "o OCR não achou uma chave válida") e, achando, o Instrumento de Cobrança vem com número e mês. Com a opção "Desligada" não há OCR.

### T568 – Nota em imagem sem chave: data, número e valor lidos da imagem (v0.54.3)
F: No Firefox, com "Ler nota em imagem" ligada, abra o Instrumento de Cobrança de uma fatura ou nota só em imagem que não tem código de barras nem chave legível (ex.: fatura de água ou energia escaneada).
E: A janela demora alguns segundos; o cadastro vem com emissão, número, valor e mês lidos da imagem e o aviso amarelo "Lido da imagem: pode estar errado. Confira." Um valor que o OCR não leu com segurança fica em branco ("Não consegui ler o valor").

### T569 – Portal da NF-e sem resposta: a nota é conferida pelo meudanfe (v0.54.4)
F: Abra a janela das notas de um processo com NF-e. Na aba do Portal da NF-e não resolva o desafio e espere 2 minutos (ou o Portal estar fora do ar). Abre a aba do meudanfe: resolva o desafio e clique em BUSCAR.
E: A aba fecha sozinha e volta ao SEI. A janela das notas mostra o aviso vermelho "Não consegui consultar a Receita Federal." (texto da v0.64.0) (pede confirmação) e compara a nota com o XML: nota diferente ganha o aviso vermelho com os valores. Fechar a aba do meudanfe para o fluxo.

### T570 – NFS-e com texto no PDF conferida no site da NFS-e (v0.54.4)
F: Abra a janela das notas de um processo com NFS-e Nacional (chave de 50 números) com texto no PDF. Na aba da NFS-e, resolva o desafio e clique em "Consultar".
E: A aba fecha sozinha e a nota é comparada com o site (valor, CNPJ, número, data): igual, sem aviso; diferente, aviso vermelho "diferente da nota no site da NFS-e".

### T571 – Cadastro com o PDF do site oficial quando o PDF do SEI é só imagem (v0.54.5)
F: Abra o Instrumento de Cobrança de uma NFS-e Nacional só em imagem e confira a nota no site da NFS-e (resolva o desafio). No cadastro do contratos.gov.br, veja o arquivo anexado.
E: O arquivo anexado é o PDF da NFS-e (DANFSe) do site, com texto, e não a imagem do SEI. Se o PDF do SEI tem texto, continua o do SEI.

### T572 – Site oficial sem resposta: o OCR lê a nota que tem chave (v0.54.5)
F: No Firefox, com "Ler nota em imagem" ligada, abra o Instrumento de Cobrança de uma NF-e só em imagem com código de barras legível, mas deixe o Portal e o meudanfe sem resposta (feche as abas não; espere 2 minutos em cada, ou tire o acesso aos sites em Configurações).
E: O cadastro vem com os dados da chave e, do OCR, emissão e valor, com o aviso amarelo "Lido da imagem: pode estar errado. Confira.". Sem o OCR (opção desligada) emissão e valor ficam para você.

### T573 – OCR no Chrome (v0.54.5)
F: No Chrome (pasta de `npm run empacotar-chrome` carregada em chrome://extensions, modo desenvolvedor), com "Ler nota em imagem" ligada, abra o Instrumento de Cobrança de uma nota só em imagem sem código de barras legível.
E: Como no T567 e no T568: a chave ou os dados vêm do OCR, com o aviso amarelo. O Chrome não mostra aviso novo de permissão.

### T574 – Lista de contratos sem unidade lida: sempre há um caminho (v0.54.6)
F: (Mudou na v0.58.0.) Na lista de contratos do Contratos.gov.br, procure um empenho cuja unidade de origem a extensão não consiga ler (a coluna "Unidade Gestora Origem do Contrato" não aparece) ou que só exista em outras unidades. Confira a janela da extensão.
E: Com a unidade não lida, a extensão não abre as Minutas sozinha. Os contratos achados continuam como botões, com o aviso "Não consegui ver a unidade de origem…". A janela sempre tem "Abrir Minutas de empenho", "Trocar UG/UASG" e "Procurar novamente". Com um único contrato claramente da UG 158336, o cadastro abre sozinho, como antes.

### T575 – Cadastro do Instrumento de Cobrança aberto sem nota da extensão: o console diz por que não preencheu (v0.54.6)
F: No Contratos.gov.br, abra à mão a tela "Adicionar instrumento de cobrança" de um contrato (sem clicar no botão da extensão no SEI). Abra o console (F12) e procure "Extensão IFTO".
E: Não aparece janela da extensão e o console tem a linha "cadastro do contrato …: não preencho, esta tela não veio de uma nota da extensão", dizendo se há dados da nota guardados, quais contratos têm dados guardados e se a extensão anotou a abertura.

### T576 – Diagnóstico dos bugs de 07/12: IC não preenchido e janela da unidade que não aparece (v0.54.6, não é de passar ou falhar)
F: Em Configurações > Avançado, ligue "Mostrar botão Copiar diagnóstico". Repita o caso de 07/12: nota em imagem de material, empenho virado em contrato à mão no Compras.gov, "Abrir Contratos.gov.br" na nota e o clique que leva ao cadastro. Quando o cadastro abrir (preenchido ou não), clique no ícone da extensão > "Copiar diagnóstico" e cole o texto no chat.
E: O texto copiado mostra, em ordem: a lista de contratos (UASG e unidade conferida), o recado ao SEI, os dados da nota preparados (PDF, valor, avisos), a abertura do cadastro e, na tela do cadastro, se havia dados guardados. Com esse texto o spec planeja a etapa 3.

### T577 – Configurações abertas não desfazem o que o SEI gravou (v0.54.6)
F: Abra as Configurações da extensão e deixe a página aberta. No editor de um documento do SEI, desligue "Todos os estilos em todos os documentos" nas Configurações, e então, no editor, clique em "Ligar de novo os estilos com ★". Volte à página de Configurações (sem recarregar) e mude qualquer outra opção, por exemplo uma caixa de "Conferir o documento".
E: Recarregue as Configurações: "Todos os estilos em todos os documentos" continua ligada (a mudança de outra opção não a desligou).

## Consulta de habilitação da empresa (v0.55.0)
> Instale a versão nova e entre no SEI com a unidade CCL (Licitação). Em Configurações > Licitação, clique em "Permitir acesso para a consulta de habilitação". Entre no SICAF (Gov.br) quando a extensão pedir.

### T579 – Configurações: "Sempre ligada" do SICAF saiu e a consulta de habilitação aparece (v0.55.0)
F: Abra as Configurações. Em "SICAF e Simples" veja as opções. Em "Licitação", veja o cartão "Consultar habilitação" (opção, pasta, aviso do CPF e botão de permissão).
E: "SICAF e Simples" só tem "Automática" e "Desligada". O cartão "Consultar habilitação" tem "Automática", "Sempre ligada", "Desligada", o campo "Pasta dentro de Downloads" (padrão "Habilitação") e o aviso do CPF. Quem tinha "Sempre ligada" no SICAF ficou com "Automática" no SICAF e "Sempre ligada" na consulta de habilitação.

### T580 – Botão "Consultar habilitação" e a janela (v0.55.0)
F: No SEI, na unidade CCL, veja a barra de botões. Clique em "Consultar habilitação". Digite um CNPJ errado e clique em "Consultar". Depois apague tudo e clique em "Consultar" com o CNPJ certo e nenhuma caixa marcada.
E: O botão aparece. A janela tem o campo CNPJ e uma linha por consulta, tudo marcado, menos "Consulta do Simples Nacional". "Salvar no computador" vem marcado e "Incluir no processo" só aparece com processo aberto e vem desmarcado. CNPJ errado mostra "CNPJ inválido." e sem caixa marcada mostra "Marque ao menos uma consulta."

### T581 – SICAF: os 4 relatórios, Nível I e CPF do responsável legal (v0.55.0)
F: Abra a janela, digite o CNPJ de uma empresa cadastrada no SICAF, deixe tudo marcado e clique em "Consultar". Entre no Gov.br se a extensão pedir. Espere a aba do SICAF fechar.
E: As quatro linhas do SICAF e a linha "CGU (CPF…)" ficam "Pronto" ou "Salvo". Na pasta Downloads/Habilitação/<8 primeiros números do CNPJ> <nome da empresa> estão os 4 PDFs do SICAF e "SICAF - Nível I.pdf". Com mais de um responsável legal, a CGU é consultada uma vez por CPF (teste com uma empresa de dois sócios, se tiver).

### T582 – TCU e Simples Nacional na mesma janela (v0.55.0)
F: Consulte uma empresa com a caixa do Simples Nacional marcada.
E: "TCU (CNPJ)" e "Consulta do Simples Nacional" ficam "Pronto" ou "Salvo", com os arquivos "TCU - CNPJ.pdf" e "Simples Nacional.pdf" na pasta da empresa. Se o TCU disser que o CNJ está fora do ar, aparece o aviso amarelo com o link do CNJ.

### T583 – CGU por CNPJ e por CPF, com o desafio (captcha) (v0.55.0)
F: Consulte uma empresa. Quando a aba da CGU abrir, resolva o desafio (captcha). Repita para o CPF quando a próxima aba abrir.
E: A extensão marca "Ente Privado", digita o número e clica em "Consultar" sozinha. Depois do desafio, o PDF é pego sem abrir download extra. Ficam "CGU - CNPJ.pdf" e "CGU - CPF <número>.pdf". Se o desafio não for resolvido em 15 minutos, a linha mostra o motivo e a consulta segue para a próxima.

### T584 – Portal da Transparência quando a CGU mostra sanção (v0.55.0)
F: Consulte uma empresa que tenha sanção no CEIS ou no CNEP (a CGU mostra "Link para a sanção").
E: Aparece a linha "Portal da Transparência – sanções" e o arquivo "Portal - Sanções CNPJ.pdf" (ou "CPF …"), com o endereço e a hora da consulta no alto de cada folha, as sanções legíveis e o texto selecionável. Empresa sem sanção não abre o Portal.

### T585 – Receita: comprovante com o CNPJ já digitado (v0.55.0)
F: Consulte uma empresa. Na aba da Receita, confira o CNPJ no campo, resolva o desafio (captcha) e clique em "Consultar".
E: O CNPJ já vem digitado. Ao aparecer o comprovante, a aba fecha e fica "Receita - Comprovante de Inscrição.pdf" legível (nome, porte, situação cadastral, endereço), com o endereço e a hora no alto. O porte (ME/EPP) você confere no arquivo.

### T586 – Salvar, arquivo repetido e pasta da empresa (v0.55.0)
F: (Mudou na v0.66.4.) Consulte a mesma empresa duas vezes seguidas, com "Salvar no computador" marcado. Na segunda vez, escolha "Substituir"; numa terceira, "Manter os dois".
E: Todos os arquivos ficam na mesma pasta "Habilitação/<8 primeiros números> <nome>". Na segunda vez a janela lista os arquivos que já existem com "Cancelar", "Manter os dois" e "Substituir"; "Substituir" deixa um arquivo só, "Manter os dois" cria "(1)". Sem "Salvar no computador" nada vai para Downloads.

### T587 – Falhas, "Tentar de novo" e fechar no meio (v0.55.0)
F: (Mudou na v0.66.3.) Consulte uma empresa e feche a aba da CGU sem resolver o desafio. Quando a lista terminar, clique em "Tentar novamente". Numa outra consulta, feche a janela da extensão (×) no meio.
E: A linha da CGU mostra o motivo e as outras seguem. "Tentar novamente" refaz só a linha que falhou. Fechar a janela no meio para a consulta, fecha as abas que a extensão abriu e não salva nada.

### T588 – Incluir no processo (Crítico) (v0.55.0)
F: Abra um processo da sua unidade, abra a janela, marque "Incluir no processo" e consulte uma empresa. Na lista final, desmarque um arquivo e clique em "Incluir no processo".
E: Nada entra no SEI antes do clique. Depois do clique, os arquivos marcados entram no processo (SICAF como "Sicaf", os outros como "Consulta"), com o nome da empresa na árvore; o desmarcado não entra.

### T589 – Página do pregão no Compras.gov.br (v0.55.0)
F: Na página de um item de pregão em andamento no Compras.gov.br, selecione com o mouse o CNPJ de um fornecedor.
E: Aparece o botão "Consultar habilitação" ao lado da seleção; ao clicar, abre a janela com o CNPJ e o nome da empresa já preenchidos e sem a caixa "Incluir no processo". Com a opção "Desligada" o botão não aparece.

## Boleto no Instrumento de Cobrança (v0.55.5)

### T606 – IC de boleto: número completo e PDF levado ao SEI (v0.55.5)
F: Num processo de contrato com ateste e "Boleto nº 109/69057787-1 - Dez/2026" na árvore, selecione o CNPJ no ateste e inclua o Instrumento de Cobrança. Salve o cadastro no Contratos.gov.br.
E: A janela lista a nota "109/69057787-1" sem pedir o número SEI. O cadastro abre com tipo "Boleto Bancário", o número "109/69057787-1" e o valor do boleto. Depois de salvar, o PDF do Instrumento de Cobrança vai para o SEI.

## Ordem dos arquivos arrastados (v0.55.6)

### T607 – Mudar a ordem dos arquivos arrastados (v0.55.6)
F: Arraste 2 notas fiscais e 2 RANFS para a árvore de um processo. Na janela, use ▲ e ▼ para deixar nota, RANFS, nota, RANFS e clique em "Incluir".
E: Os documentos entram na árvore na mesma ordem da janela.

### T609 – Opção de debug (v0.55.6)
F: Abra um processo com o console aberto (F12). Depois marque "Ativar o debug" em Configurações › Avançado e recarregue o processo (F5).
E: Com a opção desligada (como vem) não aparece nenhuma linha "Extensão IFTO:". Ligada, as linhas aparecem.

### T608 – Arquivo com travessão no nome (v0.55.6)
F: Arraste para a árvore um PDF com travessão (–) no nome, como "RANFS 11.2026 - IFTO – Palmas 03.pdf", e clique em "Incluir".
E: O documento é salvo, com o travessão certo no Nome na Árvore. Se o SEI recusar, ligue o debug em Configurações › Avançado, repita com o console aberto (F12) e mande a linha "o SEI não salvou".

### T610 – Nota já enviada e campo do empenho na janela do CNPJ (v0.55.6)
F: Num processo com um ateste que cita também uma nota já enviada numa Folha de Encaminhamento, selecione o CNPJ no ateste.
E: A nota já enviada aparece desmarcada, com "já enviada na Folha de Encaminhamento". Sem o empenho no processo, há um só campo, "Nº SEI do Empenho da NF", com o número da nota nova.

### T611 – Nota de empenho de outro processo na Folha de Encaminhamento (Crítico) (v0.55.6)
F: Na janela da Folha de Encaminhamento, no campo do empenho, cole o link de uma nota de empenho de outro processo (no SEI, copie o número como link: "#{…|…}#"), clique em "Usar", em "Usar mesmo assim" e em "Criar Folha de Encaminhamento". Repita digitando só o número SEI.
E: A janela avisa "de outro processo, não conferido". Com o link colado, a coluna do empenho fica com o número SEI em link azul que abre o documento. Só com o número, fica em texto comum.

## Nomes das situações na apropriação (v0.56.0)

> antes de testar: abra uma apropriação de rascunho no Contratos.gov.br com a extensão carregada (`npm run rodar`).

### T615 – Nomes na aba Principal (v0.56.0)
F: Abra a apropriação e clique na lista "Situação:" da aba Principal. Escolha DSP102 e espere a página recarregar.
E: Cada opção aparece como "código - nome", por exemplo "DSP001 - AQUISICAO DE SERVICOS - PESSOAS JURIDICAS". Depois da escolha, a lista continua com os nomes e o "Nome da Situação:" da página é o mesmo da opção.

### T616 – Desligar os nomes (v0.56.0)
F: Em Configurações › Execução Financeira (CEF), desmarque "Mostrar o nome de cada situação" e recarregue a apropriação (F5).
E: As listas "Situação" mostram só o código, como no site.

### T617 – Nomes em Dedução, Despesa Anular e Outros Lançamentos (v0.56.0)
F: Abra cada uma dessas abas, clique na lista "Situação" e escolha um código. Na Dedução, olhe a lista aberta e o item escolhido.
E: As opções mostram "código - nome" nas três abas, na Dedução também no item escolhido e na lista aberta. Ao gravar, o site guarda só o código.

### T618 – Permitir o acesso ao Contratos.gov.br (v0.56.0)
F: Em Configurações › Execução Financeira (CEF), no cartão "Descrição das situações na apropriação", clique em "Permitir no Contratos.gov.br" e aceite no navegador.
E: O botão some e aparece "Acesso ao Contratos.gov.br permitido." Recarregando a página de Configurações, o aviso continua. Sem a permissão, a apropriação não mostra os nomes.

## Nomes das empresas na janela de apropriação (v0.56.1)

> antes de testar: a extensão precisa de acesso ao Contratos.gov.br (T618).

### T619 – Nome da empresa em cada apropriação (v0.56.1)
F: Em Configurações › Execução Financeira (CEF), em "Nomes das apropriações (NP e DD)", escreva uma linha como "2026NP001666 = Banco do Brasil S.A." (um código que exista na sua lista). Abra a lista de faturas do Contratos.gov.br, clique em "Apropriação de fatura" e olhe a lista "Selecione uma apropriação anterior".
E: O código com nome aparece como "2026NP001666 - Banco do Brasil S.A."; os outros ficam só com o código. Ao escolher uma opção, o item escolhido mostra o nome também. "Nova apropriação" e "Copiar de" funcionam como antes.

### T620 – Códigos com nome primeiro (v0.56.1)
F: Marque "Mostrar primeiro os códigos com nome" no mesmo cartão e abra de novo a janela "Como deseja apropriar?".
E: Os códigos com nome vêm no começo, em ordem alfabética do nome; os outros vêm depois, na ordem de antes. Desmarcando, a ordem do site volta.

### T621 – Botão "Nomear" (v0.56.1)
F: Na janela "Como deseja apropriar?", clique em "Nomear" sem escolher nada; depois escolha uma apropriação, clique em "Nomear", escreva o nome e aperte Enter.
E: Sem escolha, aparece "Escolha uma apropriação antes.". Com a escolha, o nome vira "código - nome" na lista na hora, a janela não fecha nem envia nada, e o nome aparece na caixa das Configurações. Esc cancela.

### T622 – Apagar um nome (v0.56.1)
F: Em Configurações, apague a linha de um código e abra a janela de novo.
E: O código volta a aparecer só com o número.

## Imprimir a página inteira do SEI (v0.56.2)
### T623 – Estatísticas da Unidade em PDF (v0.56.2)
F: No SEI, abra Estatísticas > Unidade, gere o relatório de um período e imprima (Ctrl+P) escolhendo "Salvar como PDF".
E: O PDF tem a página toda (filtros, tabelas e gráficos), não só a parte que aparecia na tela.

### T624 – Desligar a opção (v0.56.2)
F: Em Configurações, desmarque "Imprimir a página inteira do SEI", recarregue a tela de Estatísticas da Unidade e imprima de novo.
E: Volta a sair só a área visível, como antes.

## Ordens Bancárias ao arrastar (v0.56.2)
### T625 – Arrastar a OB com a opção desligada (v0.56.2)
F: Em Configurações > Execução Financeira, deixe "Reconhecer Ordens Bancárias ao arrastar arquivos" desmarcada. No SEI, arraste o PDF de uma Ordem Bancária para a árvore do processo.
E: A extensão não lê o PDF: o arquivo entra como um arquivo comum, sem tipo "Ordem Bancária" nem nome da empresa.

### T626 – Arrastar a OB com a opção ligada (v0.56.2)
F: Marque "Reconhecer Ordens Bancárias ao arrastar arquivos", salve e arraste o mesmo PDF para a árvore do processo.
E: A linha vem com o tipo "Ordem Bancária" e o nome da empresa e da nota, como antes da v0.56.2.

### T627 – PDF da OB gerado pelo CONDOC (v0.56.2)
F: No botão "Ordens Bancárias", escolha um PDF de Ordem Bancária impresso pelo CONDOC do SIAFI (número no formato 2026OB000000).
E: A extensão lê o PDF como Ordem Bancária (processo, OB, empresa e valor). Um PDF do CONDOC de outro tipo de documento continua não reconhecido.

## Saldo do empenho no Instrumento de Cobrança (v0.57.0)
### T634 – Saldo lido direto no cadastro (v0.57.0)
F: Abra o cadastro do Instrumento de Cobrança de uma nota (botão do SEI). Confira o empenho escolhido e o aviso de saldo no quadro.
E: O cadastro enche como antes, sem esperar o site escrever o saldo. Com saldo menor que a nota, aparece o aviso amarelo; com saldo 0,00 e outro empenho do campus que cobre a nota, a extensão troca e avisa.

### T635 – Lista "Empenhos do campus" (v0.57.0)
F: Depois de "Cadastro preenchido (não salvo)", olhe a lista "Empenhos do campus" no fim do quadro.
E: Aparece "Lendo os saldos…" e depois os empenhos do campus do ano atual e dos dois anteriores. Os com saldo vêm primeiro (mais antigo no alto), depois "saldo não lido", depois os 0,00 em cinza. O empenho usado fica marcado "em uso". Fechar o quadro durante a leitura não impede o PDF de ir ao SEI depois de salvar.

### T636 – Trocar o empenho clicando (v0.57.0)
F: Num cadastro com uma linha de empenho, clique em outro empenho da lista.
E: O campo do empenho no site muda, o subelemento e o saldo se atualizam e a lista marca o novo "em uso". Nada é salvo. Valor já digitado no campo do empenho não muda. Se o site não escolher o subelemento, aparece "Escolha o subelemento.". Com duas linhas de empenho, a lista só mostra, sem clique.

### T637 – Saldo igual ao SIAFI (Crítico) (v0.57.0)
F: Escolha um empenho que teve reforço, anulação ou apropriação no mesmo dia. Compare o saldo da lista da janela com o do SIAFI. Se a primeira leitura vier diferente, o console (F12 > Console) mostra "li de novo" e "saldo velho do empenho …" com a hora: anote o empenho, a hora e os valores no cartão.
E: Os dois valores são iguais. Se não forem, anote o empenho e os dois valores no cartão.

## Desfazer e Refazer nos avisos do editor (v0.57.1)
### T638 – Desfazer e Refazer o espaço entre seções (v0.57.1)
F: No editor de um documento com espaço automático, clique em "Desfazer", depois em "Refazer", depois em "Desfazer" de novo.
E: O espaço some e volta a cada clique. O botão alterna entre cinza "Desfazer" e verde "Refazer" e a frase do aviso muda junto. Nada é salvo sem clicar em Salvar.

### T639 – Refazer o espaço depois de digitar (v0.57.1)
F: Desfaça o espaço, digite uma palavra no texto e clique em "Refazer". Depois desfaça de novo, aperte Ctrl+Z no editor e clique em "Refazer".
E: A palavra digitada continua no texto. Depois do Ctrl+Z, o aviso diz "Nada a corrigir." e o botão some.

### T640 – Falha ao desfazer o espaço (v0.57.1)
F: Faça o "Desfazer" do espaço falhar (ex.: feche o texto do documento por outro meio) e clique nele.
E: O aviso mostra "Não consegui desfazer." com o motivo e mantém o botão para tentar de novo.

### T641 – Desfazer logo depois de mudar o estilo (v0.57.1)
F: Mude o estilo de um parágrafo e, na hora, clique em "Desfazer" no aviso do espaço.
E: O espaço não volta sozinho depois do Desfazer.

### T642 – Minuta: desfazer e refazer, espaço primeiro (v0.57.1)
F: Numa minuta com os avisos de espaço e de cabeçalho, desfaça o espaço e depois o cabeçalho, e refaça os dois.
E: O texto confere a cada passo; um aviso não atrapalha o outro.

### T643 – Minuta: desfazer e refazer, cabeçalho primeiro (v0.57.1)
F: No mesmo documento, desfaça o cabeçalho e depois o espaço, e refaça os dois.
E: O texto confere a cada passo; um aviso não atrapalha o outro.

### T644 – Desfazer com o cabeçalho mexido (v0.57.1)
F: Depois da correção do cabeçalho, edite o cabeçalho e clique em "Desfazer".
E: O aviso explica que o cabeçalho foi mexido e mantém o botão.

### T645 – Restaurar: Desfazer e Refazer (v0.57.1)
F: Restaure uma versão salva, clique em "Desfazer" e depois em "Refazer". Repita escrevendo algo no texto antes do clique.
E: A versão mais nova volta com "Desfazer" e vai de novo com "Refazer". Se você escreveu depois, a extensão pergunta antes de trocar o texto.

### T646 – Restaurar: versão que o editor muda ao carregar (v0.57.1)
F: Restaure uma versão que o editor não deixa igual. Clique em "Desfazer" e em "Refazer".
E: O aviso vermelho some no Desfazer e volta no Refazer.

### T647 – Refazer a restauração com o documento salvo depois (v0.57.1)
F: Restaure, desfaça, salve o documento no SEI e clique em "Refazer".
E: A extensão pergunta de novo, uma vez. Se você também escreveu, a pergunta traz as duas frases.

### T648 – Colar conteúdo: Desfazer e Refazer (v0.57.1)
F: Copie o conteúdo de um documento, cole no mesmo, clique em "Desfazer" e em "Refazer". Repita escrevendo algo antes do clique.
E: O texto colado sai e entra de novo igual. O que foi escrito depois pede confirmação.

### T649 – Restaurar: falha ao desfazer (v0.57.1)
F: Faça o "Desfazer" da restauração falhar (ex.: editor fechado) e clique nele.
E: O aviso mostra o motivo, mantém o botão e o salvamento automático continua.

### T650 – Corrigir cargo da diretora-geral com Desfazer e Refazer (v0.57.1)
F: Num documento com o cargo errado, clique em "Corrigir", depois em "Desfazer" e em "Refazer".
E: O cargo muda, volta como estava e muda de novo.

### T651 – Tirar caixas escondidas com Desfazer e Refazer (v0.57.1)
F: Num documento com texto em caixa escondida, clique em "Tirar o texto", "Desfazer" e "Refazer".
E: O texto sai, volta e sai de novo.

### T652 – Corrigir capa de processo com Desfazer e Refazer (v0.57.1)
F: Numa capa de processo com dados errados, clique em "Corrigir", "Desfazer" e "Refazer".
E: A capa é corrigida, volta como estava e é corrigida de novo.

### T653 – Corrigir data com Desfazer e Refazer (v0.57.1)
F: Num documento com a data antiga, clique em "Corrigir data", "Desfazer" e "Refazer".
E: A data muda, volta como estava e muda de novo.

### T654 – Itálico de "Campus" com Desfazer e Refazer (v0.57.1)
F: Num documento com "Campus" sem itálico, clique em "Colocar", "Desfazer" e "Refazer".
E: O itálico entra, sai e entra de novo.

### T655 – Corrigir espaço dos números do edital com Desfazer e Refazer (v0.57.1)
F: Num edital com numeração "10.10.", clique em "Corrigir", "Desfazer" e "Refazer".
E: O espaço dos números é corrigido, volta como estava e é corrigido de novo.

### T656 – Corrigir cabeçalho com Desfazer e Refazer (v0.57.1)
F: Num ofício com o cabeçalho a corrigir, clique em "Corrigir", "Desfazer" e "Refazer".
E: O cabeçalho é corrigido, volta como estava e é corrigido de novo.

### T657 – Linha em branco perto de quem assina com Desfazer e Refazer (v0.57.1)
F: Num documento sem linha em branco perto de quem assina, clique em "Adicionar linha em branco…", depois em "Desfazer" e em "Refazer".
E: A linha entra, sai e entra de novo. O aviso diz "✓ Linha em branco adicionada." e os botões são os mesmos dos outros avisos.

### T658 – Desfazer do cabeçalho e da linha em branco juntos (v0.57.1)
F: Num ofício com o cabeçalho a corrigir e sem linha em branco perto de quem assina, clique em "Corrigir cabeçalho" e em "Adicionar linha em branco…". Depois clique em "Desfazer" em cada um, em "Refazer" em cada um e em "Desfazer" de novo, em qualquer ordem.
E: Nenhum Desfazer mostra "Não consegui desfazer". Cada um desfaz só a sua mudança e o outro aviso continua como estava.

### T659 – Aviso de saldo baixo confere de novo antes de aparecer (v0.57.1)
F: Cadastre um Instrumento de Cobrança com um empenho cujo saldo no site é maior que a nota. Olhe o quadro e o console (F12 > Console).
E: Não aparece o aviso amarelo "saldo do empenho no sistema … menor que o valor da nota" quando o saldo real cobre a nota. Se a primeira leitura vier baixa, o console mostra "li de novo". Com saldo realmente menor que a nota, o aviso amarelo continua.

### T660 – Um dia normal de trabalho com a extensão (v0.57.2)
F: Use a extensão como sempre por um dia, no SEI e nos outros sites: editor, Sicaf, arrastar arquivos, Ordens Bancárias, Instrumento de Cobrança, lista e bloco de assinatura.
E: Tudo funciona como na versão 0.57.1. Qualquer texto, botão ou janela diferente é uma falha: escreva no comentário onde foi.

## Minutas de empenho antes de trocar a UG/UASG
> Ligue a opção "debug" nas configurações e deixe o Console aberto (F12 > Console).

### T661 – Empenho fora da lista e da janela: as Minutas de empenho abrem sozinhas (v0.58.0)
F: Num processo de nota de material, peça o Instrumento de Cobrança de um empenho que não está na lista de contratos nem na janela "Minutas de Empenho Substitutivas de Contrato". Repita e clique no × enquanto o quadro diz "Abrindo Minutas de empenho…".
E: A mesma aba vai sozinha para "Minutas de empenho" e procura o empenho. Voltando por "Voltar à lista de contratos", a lista mostra os botões e não abre as minutas outra vez. Com o ×, nada abre.

### T662 – Janela do site com o mesmo nome e outro CNPJ (v0.58.0)
F: Se houver um empenho na janela "Minutas de Empenho Substitutivas de Contrato" com o CNPJ diferente do da nota e o mesmo nome de empresa, peça o Instrumento de Cobrança dele. (Sem um caso real, marque como não testado.)
E: O empenho vem marcado e o quadro mostra o aviso amarelo "O CNPJ da janela … é diferente do CNPJ da nota … Confira antes de criar."

### T663 – "Trocar UG/UASG" na página Minutas de empenho (v0.58.0)
F: Peça o Instrumento de Cobrança de um empenho que não seja da UG 158336 nas "Minutas de empenho" (por exemplo, um empenho feito na UASG 158131), com o site na UASG que não o tem. Na página das minutas, clique em "Trocar UG/UASG".
E: O quadro diz "Empenho não encontrado" com os botões "Trocar UG/UASG" e "Procurar novamente". Depois da troca, a página volta à lista de contratos, o quadro diz "UASG trocada para …" e a procura recomeça.

### T664 – O site não cria o contrato: a extensão remove, define e cria de novo (v0.58.0) (Crítico)
F: Com um empenho real que já é substitutivo de contrato e não aparece na janela do site (opção "debug" ligada, Console aberto), clique em "Criar contrato do tipo Empenho" nas "Minutas de empenho". Só faça isso com um empenho que deve mesmo virar contrato. Depois, nas configurações, use "Copiar diagnóstico" e cole no comentário.
E: Se o site criar, o contrato aparece na lista e o cadastro segue. Se não criar, o quadro diz "Tentando criar o contrato novamente…", remove e define o substitutivo sozinho e cria outra vez. Se falhar de novo, para e diz o que fazer no menu "Ações"; não tenta uma terceira vez. Sem um caso real, marque como não testado. Se você apertar F5 enquanto o site cria, o quadro diz "Confira se o contrato foi criado" e não envia nada.

## Instrumento de Cobrança: empenho com outra lista aberta

### T665 – Clicar em outra lista durante o preenchimento: o empenho é escolhido mesmo assim (v0.58.0)
F: Abra o cadastro de um Instrumento de Cobrança pelo SEI e, enquanto a extensão preenche, clique na lista "País de fabricação" (ou em outra lista da tela).
E: A extensão escolhe o empenho normalmente, sem o aviso "não está na lista do site".

### T666 – Nota de material em contrato do tipo Empenho: o Tipo Lista vem preenchido (v0.58.0)
F: Pelo SEI, abra o cadastro do Instrumento de Cobrança de uma nota de material cujo contrato é do tipo Empenho.
E: O campo "Tipo Lista" vem com "Fornecimento de bens" e não aparece "Tipo Lista: escolha na tela".

## Folha de Encaminhamento com várias notas

### T667 – Folha criada a partir de uma Folha com várias notas (v0.58.1)
F: Na CGOC, abra um processo em que a última Folha de Encaminhamento tem duas ou mais notas e a célula da empresa vale para mais de uma linha. Com uma nota nova depois dessa Folha, clique em "Folha de Encaminhamento" e em "Criar Folha de Encaminhamento". Confira a tabela no editor antes de salvar.
E: A tabela tem só as notas novas, uma por linha, e a linha da assinatura. Nenhuma nota da Folha anterior aparece. A competência é o mês seguinte ao da última nota da mesma empresa.

## Ordens Bancárias: notas atestadas sem Ordem Bancária

### T668 – PDF de Ordem Bancária continua indo para o documento vazio da mesma nota (v0.59.0)
F: Na CEF, abra a janela "Ordens Bancárias", escolha o PDF de uma OB cujo processo tem um documento "Ordem Bancária" vazio da mesma nota e siga até "Incluir".
E: A janela diz que vai pôr o PDF no documento vazio e o PDF entra nele, como antes.
### T669 – Ver notas sem Ordem Bancária no processo todo (v0.59.0)
F: Na CEF, abra um processo de pagamento grande (ex.: 23236.001586/2022-85), clique em "Ordens Bancárias", "Ver notas sem Ordem Bancária", deixe "Processo todo" e clique em "Procurar". Anote quanto tempo levou e não crie nada.
E: Aparece "Lendo a pasta…" e "Lendo o ateste…"; a lista traz só notas atestadas que não têm Ordem Bancária na árvore, da mais recente para a mais antiga. Diga o tempo no comentário.
### T670 – Últimas pastas e "Parar" (v0.59.0)
F: No mesmo processo, escolha "Últimas pastas" com 3 e clique em "Procurar". Depois repita com "Processo todo" e clique em "Parar" no meio.
E: Com 3 pastas a lista é menor e só tem notas atestadas nessas pastas. Ao parar, aparece "Leitura parada. Nada foi listado.".
### T671 – Notas pelas Folhas de Encaminhamento (v0.59.0)
F: Num processo com várias Folhas, escolha "Folhas de Encaminhamento", clique em "Mostrar mais antigas", marque duas Folhas e clique em "Procurar".
E: A lista mostra só notas dessas Folhas que não têm Ordem Bancária. Se alguma nota da Folha não for achada, aparece um aviso amarelo.
### T672 – Criar um documento vazio e pôr o PDF nele (v0.59.0) (Crítico)
F: Num processo com uma nota atestada sem OB, abra a lista, marque só essa nota, confira o nome e clique em "Criar 1 documento vazio". Depois, pela janela "Ordens Bancárias", inclua o PDF da OB dessa nota.
E: Aparece na árvore um documento "Ordem Bancária" vazio, com o nome mostrado, data de hoje, Nato-digital e Público. O PDF entra nesse mesmo documento.
### T673 – Nota que já tem Ordem Bancária vazia não aparece (v0.59.0)
F: Depois do T672 (ou com um documento "Ordem Bancária" vazio de outra nota), procure de novo no mesmo processo.
E: A nota que ganhou o documento não está mais na lista.

## Instrumento de Cobrança: empenho mais antigo com saldo

### T674 – Configurações: contratos sem a regra do empenho mais antigo (v0.59.1)
F: Abra as configurações, em "Instrumento de Cobrança", e olhe a caixa "Contratos sem a regra do empenho mais antigo". Acrescente uma linha "abc" e uma "12/2025" e clique fora.
E: A caixa começa com 63/2024. Aparece o aviso de que a linha "abc" foi ignorada; ao reabrir a página, ficam 63/2024 e 12/2025. Depois apague a linha 12/2025.
### T675 – Nota sem empenho usa o mais antigo do campus com saldo (v0.59.1)
F: Num contrato contínuo com empenho do ano passado ainda com saldo, abra o cadastro pela extensão com uma nota que não cita empenho; depois com uma nota cujo ateste cita o empenho deste ano.
E: Na primeira, vem o empenho mais antigo com saldo. Na segunda, fica o do ateste, com o aviso amarelo "O 2025NE45 é mais antigo e tem saldo (R$ …)."
### T676 – Nenhum empenho do campus com saldo (v0.59.1)
F: Abra o cadastro de um contrato em que todos os empenhos do campus estão com saldo 0,00 e a nota não cita empenho.
E: O campo do empenho fica vazio, com o aviso vermelho "Nenhum empenho do campus tem saldo: escolha."
### T677 – Contrato 63/2024: vale o empenho do ateste (v0.59.1)
F: Abra o cadastro de uma nota do contrato 63/2024 com o empenho no ateste e depois de uma nota sem empenho.
E: Na primeira, fica o do ateste, sem aviso de empenho mais antigo. Na segunda, o campo fica vazio com "Escolha o empenho na lista."
### T678 – Cadastro recusado pelo site continua conferindo os valores (v0.59.1)
F: Se o site recusar um cadastro, mude o valor do empenho para um diferente da nota e clique no botão de criar.
E: Antes de criar, a extensão pergunta e mostra "Valor do Empenho" diferente da nota. Clique em "Cancelar".
### T679 – Nota dividida entre dois empenhos (v0.59.1) (Crítico)
F: Num contrato em que o empenho mais antigo tem saldo menor que a nota, abra o cadastro, confira as linhas do empenho, salve no site e compare com o SIAFI.
E: Uma linha por empenho, do mais antigo para o mais novo, somando exatamente a nota, com o aviso "Nota dividida: …". Os saldos usados conferem com o SIAFI.
### T680 – Saldo que não cobre a nota (v0.59.1)
F: Abra o cadastro de uma nota maior que a soma dos saldos de dois empenhos do campus.
E: O que falta fica no empenho mais novo, com o aviso vermelho "Faltam R$ … de saldo: deixei no …".
### T681 – Uma linha por subelemento (v0.59.1)
F: Abra o cadastro de uma nota de valor igual à soma dos saldos dos subelementos de um empenho com vários.
E: Aparece uma linha por subelemento, cada uma com o seu saldo, e o aviso "… dividido em N subelementos: confira."
### T682 – Vários subelementos: a pessoa escolhe e vê o aviso (v0.59.1)
F: Abra o cadastro com uma nota de valor diferente da soma dos subelementos; escolha um subelemento com saldo menor que o valor e depois corrija o valor.
E: A extensão não divide; o subelemento fica para você. Aparece "Saldo do subelemento (R$ …) menor que o valor (R$ …): confira." e some quando o valor é corrigido.
### T683 – Trocar o empenho clicando refaz os subelementos (v0.59.1)
F: Num cadastro, clique em outro empenho da lista que tenha vários subelementos somando a nota; repita depois de digitar um valor no campo do empenho.
E: Sem valor digitado, vem uma linha por subelemento. Com valor digitado, ele não muda e não aparece linha nova.

## SICAF com certidão vencida (v0.60.0)
### T684 – Certidão vencida aparece na janela de inclusão (v0.60.0)
F: Num processo de pagamento de uma empresa com certidão vencida no SICAF, faça a busca do SICAF como sempre.
E: Na janela "Incluir no processo", em vermelho, o nome e a data de cada certidão vencida, conferindo com o PDF. Sem segundo clique a mais.
### T685 – Empresa em dia: nenhum aviso (v0.60.0)
F: Faça a busca do SICAF de uma empresa sem certidão vencida.
E: Nenhum aviso de certidão e a janela se fecha depois de incluir, como antes.
### T686 – Avisar a empresa junta os e-mails (v0.60.0)
F: Depois de incluir um Sicaf com certidão vencida, clique em "Avisar a empresa" e entre com o Gov.br se pedirem.
E: A aba do SICAF abre e se fecha sozinha. A lista traz o e-mail do SICAF e os dos documentos, cada um com a origem; os de outra empresa vêm desmarcados com o motivo.
### T687 – Fechar a janela durante a busca (v0.60.0)
F: Clique em "Avisar a empresa" e, com a aba do SICAF ainda aberta, feche a janela no SEI.
E: A aba do SICAF se fecha e nenhuma outra janela aparece.
### T688 – E-mail preenchido no SEI, enviado primeiro para você (v0.60.0) (Crítico)
F: Na janela "Avisar a empresa", desmarque todos os e-mails, clique em "Abrir tela de e-mail do SEI", digite o seu em "Destinatários", confira e envie.
E: A tela do SEI abre com o assunto, o texto, o Sicaf anexado e o aviso para digitar o e-mail da empresa. O e-mail que chega traz tudo, com o anexo.
### T689 – Janela de e-mail aberta à mão fica vazia (v0.60.0)
F: No mesmo Sicaf, abra a janela de e-mail pelo ícone do próprio SEI.
E: Destinatário, assunto e mensagem vazios.
### T690 – Modelo do e-mail nas configurações (v0.60.0)
F: Nas configurações, em "SICAF com certidão vencida", mude o modelo, o e-mail para resposta e a assinatura; acrescente "{prazo}" no modelo; depois clique em "Voltar ao modelo original".
E: Aparece "Campo desconhecido no modelo: {prazo}."; o e-mail seguinte usa o modelo, o e-mail e a assinatura escolhidos; o botão traz o texto original.

## Saldo do empenho pela soma dos subelementos (v0.60.1)
### T691 – Lista de empenhos com o saldo igual ao SIAFI (Crítico) (v0.60.1)
F: Abra o cadastro do Instrumento de Cobrança de um contrato com empenho do campus, de preferência com mais de um subelemento. Compare o saldo de "Empenhos do campus" com o saldo a liquidar do SIAFI no mesmo momento.
E: Os valores são iguais. Nada é salvo no Contratos.
### T692 – Abrir o cadastro duas vezes seguidas (v0.60.1)
F: Com um empenho de vários subelementos, abra o cadastro, espere a lista de empenhos, feche a aba sem salvar e abra novamente.
E: O saldo do empenho é o mesmo nas duas vezes e não aparece "saldo não lido".
### T693 – Folha pedida logo depois da inclusão (v0.60.1)
F: Inclua o Sicaf e a Consulta de um processo de pagamento e, assim que aparecer "Pronto.", clique em "Criar Folha de Encaminhamento".
E: A janela mostra "Lendo os documentos do processo…" e depois os dados da Folha, sem o aviso "Não consegui ler a árvore do processo".

## Consultar Saldo Empenho no Contratos.gov.br (v0.60.1)
> antes de testar: ligue "Consultar Saldo Empenho" em Configurações > Execução Financeira e entre no contratos.comprasnet.gov.br, na UG 158131.
### T695 – Saldo de um empenho com um só resultado (v0.60.1)
F: Na janela, digite um número que só tenha um empenho e clique em "Procurar".
E: O saldo aparece sem precisar clicar, com a UG e o fornecedor.
### T696 – Número não encontrado e troca de UG (v0.60.1)
F: Digite um número que não exista, clique em "Procurar" e depois em "Trocar UG/UASG", escolhendo outra UG.
E: Aparece "Não encontrei o ... na UG ...". Depois da troca, a janela reabre e procura o mesmo número.
### T697 – Menu do saldo sem ter entrado no contratos.sistema.gov.br (v0.60.1)
F: Feche o navegador, abra novamente, entre só no contratos.comprasnet.gov.br e consulte um saldo.
E: O saldo aparece, ou a janela mostra o link para abrir o contratos.sistema.gov.br e o botão "Ler novamente". Anote no cartão qual dos dois.
### T698 – Fechar a janela do saldo durante a leitura (v0.60.1)
F: Consulte um empenho com vários subelementos e, enquanto aparece "Lendo o saldo…", clique no ×. Depois abra novamente pelo menu.
E: A janela fecha e abre vazia, sem erro.

## Espera do cadastro do Instrumento de Cobrança (v0.60.2)
### T699 – Espera do cadastro de nota de material: passo e botão quando demora (v0.60.2)
F: Numa nota de material, clique em "Abrir Contratos.gov.br" e acompanhe a janela até o cadastro abrir.
E: A janela mostra "Lendo a nota no SEI…" e depois "Abrindo o cadastro…". Se o site demorar mais de 20 segundos, aparece "Abrir o cadastro novamente"; o cadastro aberto por ele vem preenchido.

## Janela "Consultar Saldo Empenho" (v0.60.3)
> antes de testar: ligue "Consultar Saldo Empenho" em Configurações > Execução Financeira e entre no contratos.comprasnet.gov.br, na UG 158131.
### T705 – Lista de empenhos some depois da escolha (v0.60.3)
F: Em "Consultar Saldo Empenho", procure 2026NE166 e escolha a linha da UG 158336. Depois clique em "▼ Mostrar a lista completa", em "▲ Esconder a lista completa", mostre novamente e escolha outro empenho.
E: Ao escolher, a lista some e fica só o saldo. O botão mostra a lista logo abaixo dele e a esconde. Na nova escolha ela some sozinha. Na lista de assinaturas do SEI o botão tem o mesmo texto.
### T706 – Limpar e menu lateral com a janela aberta (v0.60.3)
F: Com um saldo na tela, clique em "Limpar". Consulte novamente e, com a janela aberta, clique em "Consultar Saldo Empenho" no menu lateral.
E: Nos dois casos a janela fica vazia, só com o começo do número (o ano e "NE") e "Procurar". Não há mais o botão "Procurar novamente". "Trocar UG/UASG" e "Limpar" ficam lado a lado, do mesmo tamanho.
### T707 – Campo do número do empenho maior e já com o ano (v0.60.3)
F: Abra "Consultar Saldo Empenho", digite só 166 e aperte Enter. Depois clique em "Limpar" e cole um número inteiro, como 2026NE000166.
E: O campo ocupa a largura da janela e já vem com o ano atual e "NE". As duas procuras encontram o empenho.
### T708 – Janelinha "Consultar Saldo Empenho" para quem não tem o módulo Empenho (Crítico) (v0.60.3)
F: Ligue a opção em Configurações > Execução Financeira. Com um usuário que não veja "Gestão orçamentária" no menu do contratos.comprasnet.gov.br, clique na janelinha do alto à direita e consulte um empenho. Depois feche a janela, arraste a janelinha, recolha no "–" e mude de página.
E: A janelinha fica no alto à direita, na altura do link "Contratos.gov.br", sempre no mesmo lugar. O saldo aparece, igual ao do SIAFI. A janelinha some com a janela aberta e volta quando ela fecha. Na outra página, continua no mesmo lugar e recolhida.

## Salvar o Instrumento de Cobrança antes do fim do preenchimento (v0.60.4)
### T711 – Salvar antes de a extensão terminar de preencher o cadastro (Crítico) (v0.60.4)
F: No cadastro de um Instrumento de Cobrança aberto pelo SEI, enquanto a janela ainda diz "Preenchendo o cadastro…", complete os campos à mão, sem fechar a janela, e clique em criar no site.
E: A janela mostrava o passo atual. Depois de salvar, a extensão procura o Instrumento, monta o PDF, vai para o SEI e pergunta se põe o PDF no Anexo.

## Nota de material que já tem Instrumento de Cobrança (v0.60.5)
> antes de testar: use uma nota de material cujo empenho já tem contrato do tipo Empenho no Contratos.gov.br.
### T712 – Nota de material já cadastrada no contrato do tipo Empenho (Crítico) (v0.60.5)
F: No SEI, peça o Instrumento de Cobrança da nota 9750 (empenho 2026NE166), que já está cadastrado, e clique em "Abrir Contratos.gov.br". Depois repita com uma nota ainda sem Instrumento.
E: Na nota já cadastrada, o cadastro não abre; o SEI mostra o número do Instrumento e oferece o PDF para o Anexo. Na outra, a mesma aba procura a nota e depois abre o cadastro preenchido.

## Revogar o acesso a um site (v0.60.7)
> antes de testar: abra as Configurações da extensão.
### T714 – O botão que permite o acesso também revoga (Crítico) (v0.60.7)
F: Em Execução Financeira, com o Contratos.gov.br permitido, clique em "Revogar acesso" e recarregue o contratos.comprasnet.gov.br. Feche o navegador, abra novamente com `npm run rodar-sei` e entre no site outra vez. Depois clique em "Permitir no Contratos.gov.br" e recarregue o site.
E: Revogado, a janelinha some do site, também depois de abrir o navegador novamente, e o botão volta a pedir a permissão. Permitido, a janelinha volta.

## Nota digitalizada pelo celular (v0.60.9)
> antes de testar: feche e abra o navegador, para a extensão ler a nota novamente.
### T715 – Chave, série e data de emissão de nota digitalizada (v0.60.9)
F: No SEI, peça o Instrumento de Cobrança de uma nota de material digitalizada pelo celular e ainda sem Instrumento e deixe o cadastro abrir.
E: O cadastro vem com a chave de acesso, o número, a série, a data de emissão e o mês de referência da nota. A janela avisa que a data foi lida da imagem. Os itens continuam por sua conta.

## Dados da nota pelo site oficial (v0.60.10)
> antes de testar: em Configurações, "Notas fiscais", libere o Portal da NF-e.
### T716 – Nota em imagem: dados do site oficial, ateste e empenho (Crítico) (v0.60.10)
F: No SEI, peça o Instrumento de Cobrança de uma nota de material em imagem ainda sem Instrumento. Quando o Portal da NF-e abrir, resolva o desafio. Depois repita com outra nota e feche a aba do Portal.
E: O cadastro vem com chave, número, série, data de emissão e valor do Portal. Valor ou CNPJ diferente do ateste ou do empenho aparece em vermelho. Ao fechar o Portal, o cadastro não abre e o SEI mostra "Cadastrar no Contratos.gov.br".

## E-mail à empresa com resposta para o setor (v0.60.11)
> antes de testar: nas configurações, em "Minhas unidades", preencha o e-mail da CGOC.
### T717 – Avisar a empresa num processo com muitas pastas (Crítico) (v0.60.11)
F: No processo 23236.023830/2025-11 (ou outro com várias pastas na árvore), inclua o Sicaf com certidão vencida e outro documento e clique em "Avisar a empresa". Depois clique em "Abrir tela de e-mail do SEI", confira e feche sem enviar.
E: A janela mostra só a lista de e-mails, com o do setor marcado ("Cópia para o setor"), e se fecha ao abrir a tela do SEI. A tela do SEI abre com os destinatários, o assunto, o texto ("Favor responder para" o e-mail do setor) e o Sicaf em anexo.
### T718 – Uma janela da extensão por vez (v0.60.11)
F: (Mudou na v0.60.21.) No mesmo processo, veja a tela depois de incluir, com "Avisar a empresa" aberta e depois de fechar cada janela.
E: Só uma janela aparece por vez. Ao fechar "Avisar a empresa", volta a do resultado.
### T719 – Aviso à empresa sem o e-mail do setor (v0.60.11)
F: Apague o e-mail da unidade em "Minhas unidades" e o "E-mail para resposta e cópia", e abra "Avisar a empresa". Clique em "Cadastrar", preencha o e-mail da unidade e volte ao SEI.
E: A janela avisa "Falta o e-mail do setor para a resposta.". Depois do cadastro, a mesma janela já mostra a cópia para o setor, e o texto na tela do SEI pede a resposta para ele.
### T720 – Sicaf no lugar certo depois de incluir (v0.60.13) (Crítico)
F: (Mudou na v0.60.21.) No processo 23236.023830/2025-11, deixe aberta só a última pasta e inclua um Sicaf com certidão vencida num documento em branco de uma pasta anterior. Depois clique em "Avisar a empresa".
E: À direita abre o Sicaf incluído, nunca um documento antigo, sem janela de conferência. A tela de e-mail do SEI abre preenchida.
### T721 – Abre sempre o primeiro documento incluído (v0.60.13) (Crítico)
F: (Mudou na v0.60.21.) Inclua de uma vez o Sicaf, a Consulta e o Anexo: uma vez em documentos vazios que já estão na árvore e outra vez sem vazios (documentos novos). Depois inclua só um documento de cada jeito.
E: Nas duas formas abre à direita o primeiro dos três, sem janela de conferência. Com um só, abre esse documento.
### T722 – Peça do Compras IFTO no documento novo (v0.60.14) (Crítico)
F: Num processo de teste com várias pastas, deixe aberta só a última e inclua uma peça por "Peças do Compras IFTO".
E: O texto entra no documento criado agora, que abre à direita. Nenhum documento antigo é alterado.

## Instrumento de Cobrança com o SIAFI fora do ar (v0.60.15)
### T723 – Subelementos preenchidos quando o SIAFI não responde (v0.60.15) (Crítico)
F: Peça novamente o Instrumento de Cobrança da nota 9751 (um empenho, 2 subelementos) e espere o cadastro preencher. Não salve antes de conferir.
E: Se o SIAFI não responder, cada subelemento fica numa linha, com o valor dele na nota de empenho, e a janela avisa "O SIAFI não respondeu: dividi o 2026NE172 pela nota de empenho. Confira.". Se o valor da nota não for igual ao do empenho, ou o PDF do empenho não estiver no processo, a janela pede a escolha. O empenho não fica mais um minuto parado, e a carta de correção aparece uma vez só, sem os dados da SEFAZ.
### T724 – Portal da NF-e sem pressa (v0.60.16) (Crítico)
F: No Firefox, feche e abra o navegador de testes e peça o Instrumento de Cobrança da nota 9751 (imagem). Quando o Portal da NF-e abrir, espere 40 segundos antes de resolver o desafio e clicar em "Continuar".
E: O Portal abre uma vez só. Depois do desafio, a aba dele se fecha e o cadastro abre preenchido: número 9751, série 1, emissão 16/11/2026 e valor R$ 2.769,80.
### T725 – Arquivos da consulta de habilitação sem pressa (v0.60.16)
F: No Firefox, em "Consultar habilitação" marque só o TCU e "Incluir no processo". Quando a consulta terminar, espere 1 minuto com a janela aberta e clique em "Incluir no processo".
E: O PDF entra no processo. Não aparece "Esta consulta foi substituída por outra".

## Folha de Encaminhamento com nota em imagem (v0.60.18)
### T726 – Folha de Encaminhamento com nota em imagem (v0.60.18) (Crítico)
F: Num processo com nota em imagem e ainda sem o PDF do Instrumento de Cobrança, clique em "Folha de Encaminhamento". Quando o Portal da NF-e abrir, resolva o desafio. Depois cancele, atualize a página (F5) e clique novamente no botão.
E: As notas aparecem com a data de emissão, sem os avisos de data e de competência. Na segunda vez o Portal não abre.
### T727 – Folha de Encaminhamento só com os dados do processo (v0.60.19) (Crítico)
F: No processo 23236.023830/2025-11, com as pastas antigas fechadas, exclua a Folha de teste 3437315 e clique em "Folha de Encaminhamento". Confira a janela e crie a Folha.
E: O Portal da NF-e pode abrir sozinho, para ver se as notas foram canceladas. A janela não pede o nº SEI do empenho da NF 9750. A Folha traz as duas notas com emissão 16/11/2026, os empenhos 2026NE166 (3333075) e 2026NE172 (3339679) e "Consumo Imediato" com fundo amarelo em "Comprovante SUAP". Não aparece o aviso do Assunto.

## Blocos Internos com links (v0.60.21)
### T733 – Descrição e anotações dos Blocos Internos abrem o bloco e o processo (v0.60.21)
F: Abra Blocos > Internos e clique na descrição de um bloco. Dentro dele, clique nas anotações de um processo. Depois abra um Bloco de Assinatura.
E: A descrição abre o bloco e as anotações abrem o processo em outra aba. No Bloco de Assinatura nada muda.
### T734 – Links dos Blocos Internos desligados nas configurações (v0.60.21)
F: Em Configurações, desmarque "Links nos Blocos Internos" e atualize (F5) a lista de Blocos Internos.
E: A descrição e as anotações voltam a ser texto simples.

## Assunto na Capa de Processo (v0.60.21)
> Antes de abrir o editor, clique no número do processo na árvore (a extensão lê o cadastro).
### T735 – Assunto errado na Capa de Processo (v0.60.21)
F: Num processo de teste, escreva na Capa um assunto que não é o do cadastro (ex.: 023.03), salve e abra o editor novamente. Clique em "Corrigir a capa".
E: Aparece o aviso da "Classificação por Assunto(s)" com os dois códigos. Depois do botão, a linha fica com os assuntos do cadastro. Nada é salvo sozinho.
### T736 – Assunto certo ou conferência desligada (v0.60.21)
F: Abra o editor de uma Capa com o assunto certo (mesmo com a descrição encurtada). Depois desmarque "Assunto na Capa de Processo" e abra uma Capa com o assunto errado.
E: Nas duas vezes não aparece aviso sobre o assunto.

## Conferir as Ordens Bancárias pelo resumo (v0.60.21)
### T737 – Anterior e Próximo no resumo das Ordens Bancárias (v0.60.21)
F: Inclua Ordens Bancárias de 2 processos, deixando uma sem incluir ("Próximo"), e clique em "Ver o resumo". No resumo, use "Próximo ▶", "◀ Anterior" e o clique numa linha incluída.
E: Cada clique abre o processo e o documento da OB incluída, sem sair do resumo, com "1 de 2" e a linha marcada. Nada abre sozinho ao aparecer o resumo.
### T738 – Arrastar 2 arquivos sem janela de conferência (v0.60.21)
F: Num processo de teste, arraste 2 PDFs para a árvore e clique em "Incluir no processo".
E: Abre à direita o primeiro documento incluído e nenhuma janela de conferência aparece.

## Baixar em HTML (v0.61.0)
### T739 – Anexar em outro processo o documento baixado em HTML (v0.61.0) (Crítico)
F: Num documento feito no SEI, clique no ícone dele na árvore e em "Baixar em HTML". Num processo de teste, inclua um documento externo com esse arquivo.
E: O arquivo sai na pasta de downloads com o nome da árvore. O SEI aceita, o documento abre à direita com o texto e as assinaturas, e o link para documento do mesmo processo abre o documento certo.
### T740 – Baixar em HTML com a sessão do SEI terminada (v0.61.0)
F: Abra o processo, saia do SEI em outra aba e, sem atualizar a primeira, peça "Baixar em HTML".
E: A janela avisa que a sessão terminou e nenhum arquivo é baixado.
### T741 – Baixar em HTML desligado nas configurações (v0.61.0)
F: Em Configurações, desmarque "Baixar em HTML" e abra o menu do ícone de um documento.
E: A opção não aparece.
### T742 – Baixar em HTML um documento com comentários (v0.61.0)
F: Num documento com comentários, "Baixar em HTML" e "Levar". Repita com "Não levar". Anexe o primeiro arquivo num processo de teste.
E: Com "Levar", cada comentário aparece num quadro à direita, o trecho fica amarelo e o "[1]" vai e volta entre os dois. Com "Não levar", nenhum comentário nem marca.
### T743 – Desistir do download na pergunta dos comentários (v0.61.0)
F: Peça "Baixar em HTML" num documento com comentários e feche a janela no ×.
E: Nenhum arquivo é baixado.
### T744 – Escolher vários documentos abrindo pastas durante a escolha (v0.61.0)
F: Num processo com pastas, clique no ícone do processo e em "Adicionar vários à lista da direção". Abra outra pasta, clique na caixa da pasta, desmarque um documento e feche a pasta.
E: A pasta aberta depois ganha caixas. A caixa da pasta marca todos os que podem e fica "em parte" ao desmarcar um. Com a pasta fechada, os marcados continuam contados. Cancelar tira as caixas.
### T745 – Escolha na árvore depois de a árvore recarregar (v0.61.0)
F: Durante a escolha, marque documentos e recarregue só a árvore (clique no número do processo).
E: As caixas voltam com os mesmos documentos marcados.
### T746 – "Adicionar vários" com a lista desligada (v0.61.0)
F: Desligue a lista para a direção e abra o menu do ícone do processo e o de um documento.
E: Nenhum dos dois tem "Adicionar vários".
### T747 – Baixar vários documentos, do SEI e externos (v0.61.0)
F: No ícone do processo, "Baixar vários documentos". Marque um documento feito no SEI, um PDF e um externo que não seja PDF (planilha, imagem) e clique em "Baixar". Com o Firefox em "Sempre perguntar onde salvar arquivos", repita.
E: Os arquivos ficam numa pasta com o número do processo dentro da pasta de downloads, com os nomes da árvore: o do SEI em HTML, os outros no formato original. O navegador não pergunta uma vez por arquivo.
### T748 – Falha no meio de "Baixar vários" (v0.61.0)
F: Baixe vários documentos e clique em "Parar" no meio; depois repita com um documento que você não consegue abrir.
E: Os já baixados continuam na pasta; a janela diz quantos foram e o motivo de cada falha.
### T749 – "Baixar vários" sem a permissão de downloads (v0.61.0)
F: Sem ter permitido os downloads, peça "Baixar vários documentos".
E: A janela diz "Falta permitir os downloads." e o botão abre as Configurações, onde há "Permitir os downloads".
### T750 – "Baixar vários" desligado nas configurações (v0.61.0)
F: Desmarque "Baixar vários documentos" nas Configurações e abra o menu do ícone do processo.
E: A opção não aparece.
### T751 – Duplicar 3 documentos, feitos no SEI e externos (v0.61.0) (Crítico)
F: Com o Console aberto (F12 › Console), num processo de teste, clique no ícone do processo e em "Duplicar vários documentos". Marque 3 documentos (ao menos um feito no SEI e um externo) e clique em "Duplicar 3 documentos".
E: São criadas 3 cópias, na ordem da árvore, com o nível de acesso, a descrição e os interessados dos originais; nenhuma repetida. Só a primeira abre (feita no SEI: o editor numa janela). Se falhar, copie as linhas "Extensão IFTO:" do Console.
### T752 – Duplicar vários com um documento que não pode ser copiado (v0.61.0)
F: Marque também um documento de um tipo que pede "Número" no SEI e clique em duplicar.
E: Ele não é criado e aparece no fim com o motivo; os outros são criados.
### T753 – Parar no meio de "Duplicar vários" (v0.61.0)
F: Duplique vários documentos e clique em "Parar" depois da primeira cópia.
E: A janela diz quantas cópias foram criadas; elas ficam no processo e nenhuma outra é criada.
### T754 – "Duplicar vários" desligado nas configurações (v0.61.0)
F: Desmarque "Duplicar vários documentos" nas Configurações e abra o menu do ícone do processo.
E: A opção não aparece.

## Links para outros processos no Baixar em HTML (v0.61.0)
> Use um documento de teste que cite, pelo "Link SEI" do editor, um documento de outro processo que ainda não está recebido na sua unidade e o número de outro processo.
### T765 – Links para documento de outro processo e para número de processo no arquivo em HTML (v0.61.0) (Crítico)
F: Baixe o documento em HTML, inclua o arquivo num processo de teste e clique nos dois links. Antes e depois, olhe o outro processo no Controle de Processos.
E: Cada link abre o documento ou o processo certo. Baixar o arquivo não faz o outro processo aparecer como recebido na unidade.
### T766 – Documento citado que o SEI não encontra ou quer abrir fica como texto (v0.61.0)
F: Baixe em HTML um documento que cite um documento que você não pode ver (sigiloso ou excluído).
E: O arquivo é baixado, o número fica como texto e a mensagem diz quantos links ficaram só como texto.
### T767 – Fechar a janela enquanto procura os documentos citados não baixa nada (v0.61.0)
F: Num documento que cita vários documentos de outros processos, peça "Baixar em HTML" e, com "Procurando os documentos citados" na tela, aperte Esc.
E: A janela fecha e nenhum arquivo é baixado.
### T768 – Baixar vários: link para documento de outro processo, com uma pesquisa só por documento citado (v0.61.0)
F: Em "Baixar vários documentos", marque dois documentos feitos no SEI que citem o mesmo documento de outro processo. Abra os arquivos baixados e clique no link.
E: Os dois arquivos abrem o documento certo.

## Enviar empenhos aos fornecedores (v0.62.0)
> antes de testar: entre no SEI na unidade do almoxarifado (SAL/CMM/GISE/DAP/PAL/REI/IFTO) e abra um processo de "Finanças: Execução Financeira" com empenhos de material.
### T770 – Botão "Enviar empenhos" só no almoxarifado (v0.62.0)
F: Abra o processo na unidade do almoxarifado. Depois troque de unidade e abra o mesmo processo. Depois, em Configurações > Almoxarifado, escolha "Sempre ligada".
E: O botão "Enviar empenhos" aparece no almoxarifado, não aparece na outra unidade e passa a aparecer nela com "Sempre ligada".
### T771 – Leitura do processo com quatro empresas (v0.62.0) (Crítico)
F: No processo 23236.025580/2026-27, clique em "Enviar empenhos" e espere a leitura terminar.
E: Aparecem quatro empresas com os empenhos e os valores; a empresa dos empenhos 2026NE234 e 2026NE235 mostra as atas 12/2026 e 19/2026. Pregão 124/2026, prazo de 30 dias e a linha "Pesquisei as pastas … de …".
### T772 – Ata vencida com prorrogação no processo (v0.62.0)
F: Num processo com ata vencida e a ata prorrogada numa pasta mais nova, clique em "Enviar empenhos".
E: A janela usa a ata mais nova, sem dizer "vencida".
### T773 – Pesquisar em todo o processo (v0.62.0)
F: Num processo com muitas pastas, clique em "Enviar empenhos" e depois em "Pesquisar em todo o processo".
E: Primeiro a janela diz quais pastas pesquisou. Depois do botão, pesquisa todas, e o botão some.
### T774 – Parar a leitura (v0.62.0)
F: Num processo com muitas pastas, clique em "Enviar empenhos" e, durante a leitura, em "Parar".
E: A janela mostra o que já foi lido e o que não encontrou.
### T775 – Marcas, endereços e área requisitante (v0.62.0) (Crítico)
F: No processo 23236.025580/2026-27, clique em "Enviar empenhos". Confira cada empresa. Desmarque os endereços de uma empresa. Digite um e-mail no campo "E-mail de quem pediu", feche e abra a janela novamente.
E: Cada empresa mostra os empenhos, as atas, o e-mail do fornecedor com o documento de origem e as cópias. Sem endereço marcado aparece o campo para digitar. O e-mail de quem pediu volta preenchido.
### T776 – Empenho já enviado (v0.62.0)
F: (Mudou na v0.65.2.) Abra um processo em que um empenho já foi enviado ao fornecedor pelo SEI e clique em "Enviar empenhos".
E: A empresa aparece como "Enviado", com o empenho desmarcado e "Enviado em" com a data. E-mail enviado só para o IFTO não conta.
### T777 – E-mail de teste para o próprio endereço, com os anexos (v0.62.0) (Crítico)
F: No processo 23236.025580/2026-27, clique em "Enviar empenhos". Numa empresa, desmarque o endereço dela, digite o seu próprio e-mail e desmarque as cópias. Deixe marcada só essa empresa. Clique em "Abrir e-mail", confira a tela do SEI e clique em Enviar. Depois feche a tela.
E: A tela abre com destinatário, assunto, texto e os anexos. O e-mail recebido traz todos os anexos e eles abrem, o texto não tem linhas quebradas e o link do mapa funciona. Depois de fechar, a empresa aparece como "Enviado". Se falhar: copie do console as linhas "Extensão IFTO: enviar empenhos" e "Extensão IFTO: enviar e-mail".
### T778 – Fechar a tela do SEI sem enviar (v0.62.0) (Crítico)
F: Abra o e-mail de uma empresa e feche a tela do SEI sem enviar.
E: A empresa aparece como "Não enviado" e o botão volta para ela. Enquanto a tela está aberta, nenhum outro e-mail abre.
### T779 – Conferência dos preços com a ata (v0.62.0)
F: No processo 23236.025580/2026-27, clique em "Enviar empenhos" e olhe a empresa do empenho 2026NE232.
E: Um aviso vermelho diz que o valor do item 26 (R$ 1.469,69) não está na ata 14/2026 e mostra o do Pedido de Aquisição (R$ 1.461,61). Os outros empenhos não têm aviso, e o e-mail pode ser aberto mesmo assim.

## Enviar processo ao financeiro (v0.63.0)

### T780 – Grupo "Enviar processo" nas configurações (v0.63.0)
F: Abra as configurações da extensão, grupo "Enviar processo". Clique em "Adicionar envio", escreva um nome, o seu setor e uma unidade de destino. Depois clique em "Remover envio". Recarregue a página.
E: O envio "Enviar para o financeiro" já vem pronto, com o setor, o destino e os dois tipos marcados. O envio novo diz o que falta até ter nome, setor, tipo e destino. O removido não volta.

### T781 – Buscar os tipos de processo no SEI (v0.63.0)
F: Com o SEI aberto e conectado em outra aba, clique em "Buscar os tipos no SEI" e procure "execução financeira". Depois feche as abas do SEI e clique novamente.
E: Aparece "Lista de N tipos, lida em" com a data, os marcados primeiro, e a procura filtra a lista. Sem aba do SEI aparece "Abra o SEI em outra aba e tente novamente.". Se falhar: copie do console da aba do SEI as linhas "Extensão IFTO: Enviar processo".


### T782 – Botão "Enviar para o financeiro" preenche a tela do SEI (v0.63.0) (Crítico)
F: Na CGOC, abra um processo de pagamento real com Folha de Encaminhamento. Clique em "Enviar para o financeiro" na barra IFTO. Confira a tela e clique em "Enviar" do SEI só se o processo for mesmo para a CEF.
E: Abre "Enviar Processo" com a CEF já escolhida em "Unidades" e os outros campos como o SEI abre. A extensão não clica em "Enviar". Depois do envio, o processo aparece na CEF. Se falhar: copie do console as linhas "Extensão IFTO: Enviar processo".

### T783 – Unidade já escolhida ou clique repetido (v0.63.0)
F: No processo de T782, sem enviar, clique duas vezes seguidas em "Enviar para o financeiro".
E: A CEF aparece uma única vez em "Unidades", sem mensagem de erro.

### T784 – Quando o botão não aparece (v0.63.0)
F: Abra um processo de outro tipo, um de pagamento sem Folha de Encaminhamento e um concluído na sua unidade.
E: Nenhum deles mostra o botão "Enviar para o financeiro".

### T785 – Mudar o envio com o SEI aberto (v0.63.0)
F: Com o processo de T782 aberto, mude nas configurações o nome do envio e ponha um destino que não existe. Volte ao SEI e clique no botão. Depois desfaça.
E: O botão muda de nome sem recarregar. No clique aparece "Não encontrei a unidade X. Escolha no SEI." e "Unidades" fica como o SEI abriu.

### T786 – Trocar de processo enquanto a tela abre (v0.63.0)
F: Clique no botão e, antes de a tela aparecer, abra outro processo.
E: Nada é preenchido no outro processo.

### T787 – Aviso do que parece faltar no pagamento (v0.63.0) (Crítico)
F: Na CGOC, em um processo de pagamento em que há nota depois da última Folha ou uma Folha sem assinatura, clique em "Enviar para o financeiro". Clique em "Cancelar". Clique novamente e em "Enviar mesmo assim" (sem clicar em "Enviar" do SEI).
E: Aparece "Lendo os documentos…" e depois cada aviso com os documentos (nome e número SEI), conferindo com o processo. "Cancelar" fecha tudo sem abrir a tela. "Enviar mesmo assim" abre a tela com a CEF. Se um aviso estiver errado, diga qual documento e copie do console as linhas "Extensão IFTO: Enviar processo".

### T788 – Envio sem a opção da Folha não avisa (v0.63.0)
F: Nas configurações, desmarque "Só em processo com Folha de Encaminhamento, avisando o que parece faltar" e clique no botão. Depois marque novamente.
E: A tela do SEI abre direto, sem janela de leitura nem avisos.

### T789 – Processo longo, com pastas (v0.63.0)
F: Em um processo de pagamento com várias pastas, em que a Folha anterior está em uma pasta fechada, clique no botão.
E: Os avisos consideram os documentos das pastas fechadas desde a Folha anterior. Nenhum Sicaf ou Consulta que existe aparece como faltando.

### T790 – Pasta que não abre (v0.63.0)
F: Em um processo com pastas, abra o processo, desligue a internet e clique no botão.
E: Aparece uma mensagem (não consegui ler o processo, ou todas as pastas) e nada é enviado. Ligue a internet novamente.

### T791 – Cancelar a leitura e clicar novamente (v0.63.0)
F: Em um processo longo, clique no botão e, em "Lendo os documentos…", clique em "Cancelar" (ou × ou Esc). Depois clique duas vezes seguidas no botão.
E: Depois de cancelar, nenhuma tela abre. Com os dois cliques fica uma única janela.

## Dados da nota lidos uma vez (v0.64.0)
> antes de testar: ligue "debug" em Configurações e abra o console (F12) num processo com nota fiscal, ateste assinado e nota de empenho.
### T800 – Cada documento é lido uma vez, e "Ler novamente" lê outra vez (v0.64.0) (Crítico)
F: Clique em "Buscar" (janela das notas) e feche. Recarregue a página (F5) e clique em "Buscar" novamente. Depois clique em "Ler novamente".
E: Na primeira vez o console diz "lido agora" uma vez por documento. Depois do F5 diz "uso o que ficou guardado" e a janela mostra os mesmos avisos. "Ler novamente" lê outra vez. Se falhar: copie do console as linhas "Extensão IFTO: leituras guardadas".
### T801 – Ateste com o valor líquido avisa em amarelo (v0.64.0)
F: Abra um processo com uma nota de serviço atestada pelo valor líquido (depois das retenções) e clique em "Buscar".
E: Aviso amarelo "Atestada pelo valor líquido (R$ …). Avise o setor: o ateste deve ter o valor bruto (R$ …)." Com o valor bruto no ateste, nenhum aviso de valor.
### T802 – Frete ou desconto explicam a soma dos itens (v0.64.0)
F: Numa nota com frete, seguro, imposto ou desconto impresso em que os itens não somam o total, clique em "Buscar".
E: Aviso amarelo com a conta, como "Itens R$ 950,00 + frete R$ 50,00 = R$ 1.000,00.", no lugar do vermelho.
### T803 – Empenho anulado e nota acima do empenho (v0.64.0)
F: Num processo com o empenho anulado (valor 0,00), clique em "Buscar". Depois num processo com nota de material acima de um empenho Estimativo.
E: Vermelho "Empenho … anulado." No Estimativo, amarelo com "precisa de reforço".
### T804 – Instrumento de Cobrança com o site oficial fora do ar (Crítico) (v0.64.0)
F: Em "Configurações", "Notas fiscais", desligue a conferência no site oficial. Depois peça o Instrumento de Cobrança de uma NF-e ou NFS-e. Na janela da Receita, não resolva o desafio e espere 2 minutos (ou tire o acesso da extensão ao site).
E: O site é consultado mesmo desligado. Sem resposta, aparece em vermelho "Não consegui consultar a Receita Federal." (ou o aviso para liberar o site), com "Conferir novamente", e o cadastro pode ser aberto. Se falhar, copie do console as linhas "Extensão IFTO: Portal da NF-e".
### T805 – Saldo do empenho com o SIAFI fechado (v0.64.0)
F: Fora do horário do SIAFI, abra o cadastro de um Instrumento de Cobrança.
E: No quadro do cadastro, "Saldo do empenho: Não consegui ler o saldo: o SIAFI pode estar fechado." O cadastro continua.
### T806 – Conferências novas na janela das notas (Crítico) (v0.64.0)
F: Num processo com notas de material ainda sem SICAF, clique em "Buscar". Compare cada aviso com os documentos do processo.
E: Avisos como "falta o comprovante do SUAP", "não encontrei o PDF do empenho no processo" ou "já tem Ordem Bancária" só quando for verdade, cada um uma vez. Se um aviso estiver errado, copie do console as linhas "Extensão IFTO: conferências da nota" e "Extensão IFTO: valores do ateste/nota".
### T807 – Conferências novas na janela do CNPJ e do Instrumento de Cobrança (v0.64.0)
F: Selecione o CNPJ no ateste de uma nota de material. Depois clique em "Instrumento de Cobrança" para a mesma nota.
E: As duas janelas mostram os mesmos avisos da janela das notas, sem repetir. Com o material certo (empenho, ateste e SUAP no processo), nenhum aviso novo.

## Login do Gov.br com o SerproID (v0.64.1)

### T850 – Login do Gov.br aberto por você chega ao QR code sem clique (v0.64.1)
F: Em Configurações › SICAF, marque as duas caixas do SerproID (permita o acesso). Saia do Gov.br e abra você mesmo um sistema que pede o login (ex.: entre no Contratos.gov.br e clique em "Entrar com gov.br"). Não clique nem digite na página do Gov.br.
E: A página do QR code abre sozinha. Se não abrir: aperte F12, clique em "Console" e copie as linhas "Extensão IFTO: …" (ligue antes "debug" nas configurações).

### T851 – Entrar com CPF e senha continua sem nada no caminho (v0.64.1)
F: Com as duas caixas marcadas, saia do Gov.br, abra um login e, assim que a página aparecer, clique no campo do CPF e digite. Entre com CPF e senha.
E: A extensão não clica em nada; o login segue normalmente até o fim.

### T852 – Buscas da extensão continuam com um clique só no Gov.br (v0.64.1) (Crítico)
F: Saia do Gov.br. No SEI, busque o SICAF de uma nota sem estar logado. Repita com "Procurar contrato" no Contratos.gov.br e com a busca do Instrumento de Cobrança. Faça com a segunda caixa marcada e depois desmarcada.
E: Em cada busca, o SerproID é escolhido uma única vez e a página do QR code abre como antes; depois do login a busca continua. Se falhar, copie as linhas "Extensão IFTO: …" do console da aba do Gov.br.

### T853 – A segunda caixa depende da primeira (v0.64.1)
F: Em Configurações › SICAF, desmarque "Selecionar automaticamente o certificado SerproID". Depois marque-a e marque "Também quando eu mesmo abrir o login do Gov.br". Desmarque a primeira.
E: Com a primeira desmarcada, a segunda fica apagada. Ao desmarcar a primeira, as duas ficam desmarcadas. Desmarcar só a segunda não desmarca a primeira.

### T854 – De volta ao login do Gov.br aparece o aviso, sem clique (v0.64.1)
F: Com as duas caixas do SerproID marcadas, abra um login do Gov.br, espere a página do QR code e volte (seta "voltar" do navegador). Repita abrindo novamente o sistema na mesma aba.
E: Nada é clicado. Aparece o aviso "Login do Gov.br" com o botão "Usar SerproID", e o cursor continua no campo do CPF: digite e entre normalmente.

### T855 – Botão "Usar SerproID" e o × do aviso (v0.64.1)
F: No aviso do teste anterior, clique em "Usar SerproID". Volte novamente e, com uma busca de SICAF aberta em outra aba, feche o aviso no ×.
E: O botão leva à página do QR code. O × só fecha o aviso; a busca da outra aba continua.

### T856 – Entrando pelo QR code o aviso não aparece (v0.64.1)
F: Com as duas caixas marcadas, abra um login, leia o QR code, digite o código e entre. Observe o caminho até o sistema abrir.
E: O aviso "Login do Gov.br" não aparece em nenhum momento. Se aparecer, anote em qual tela e copie as linhas "Extensão IFTO: …" do console.

## Inserir várias linhas na tabela (v0.64.2)
> Atualize a extensão e feche e abra o editor. Use um documento de teste com tabela e não clique em "Salvar" (a não ser onde o teste pedir).

### T860 – Inserir várias linhas e desfazer (v0.64.2)
F: Clique em uma linha da tabela, abra o menu "Linha", escreva 5 ao lado de "Inserir linha abaixo" e clique na opção. Aperte Ctrl+Z. Faça o mesmo com 3 em "Inserir linha acima". Depois insira sem mexer no número.
E: Entram 5 linhas abaixo (ou 3 acima) e um único Ctrl+Z tira todas. Sem mexer no número, entra 1 linha.

### T861 – Linhas novas abaixo com a formatação da linha (v0.64.2)
F: Em uma linha com cor de fundo, borda ou estilo próprio, insira 3 linhas abaixo e escreva em uma delas.
E: As linhas novas têm a mesma cor, borda e estilo da linha em que você clicou.

### T862 – Campo de quantidade no Firefox (v0.64.2)
F: No Firefox, abra o menu "Linha" e clique no número ao lado de "Inserir linha abaixo". Use as setas, escreva 4 e aperte Enter.
E: O clique seleciona o número e o menu continua aberto, sem inserir nada. O Enter insere 4 linhas, fecha o menu e o cursor volta ao texto. Se falhar, diga o que fechou ou mudou e copie do console as linhas "Extensão IFTO: editor, tabelas" (ligue "debug" nas configurações).

### T863 – Quantidade inválida (v0.64.2)
F: No menu "Linha", escreva 60 e clique na opção. Depois tente escrever letras no campo.
E: Nada é inserido, o menu continua aberto e aparece "Use de 1 a 50." abaixo da opção. As letras não entram.

### T864 – Parte do documento que não pode ser editada (v0.64.2)
F: Em uma tabela de uma parte que o SEI não deixa editar, se houver, abra o menu "Linha".
E: Onde a opção está apagada, o número ao lado dela também está.

### T865 – Desligar a quantidade de linhas (v0.64.2)
F: Nas configurações, grupo "Editor do SEI", desmarque "Quantidade de linhas a inserir", feche e abra o editor e abra o menu "Linha". Depois marque novamente.
E: O menu fica como o do SEI, sem os campos.

### T866 – Linhas acima com a formatação da linha (v0.64.2)
F: Em uma linha com cor de fundo, borda ou estilo próprio, insira 3 linhas acima e escreva em uma delas. Depois selecione duas linhas e insira 2 acima e 2 abaixo.
E: As linhas novas têm a mesma cor, borda e estilo da linha. Com duas linhas selecionadas, as de cima copiam a primeira e as de baixo copiam a última.

### T867 – Linhas com células mescladas e documento salvo (v0.64.2) (Crítico)
F: Em um documento de teste, pinte as células de uma linha com cores diferentes e mescle algumas (na linha e entre duas linhas). Insira 3 linhas acima e 3 abaixo, clique em "Salvar" e abra o documento salvo.
E: Cada célula nova tem a cor, a borda e o estilo da coluna dela, inclusive à direita da célula mesclada. O documento salvo fica igual ao editor. Se falhar: diga a linha e a coluna e copie do console as linhas "Extensão IFTO: editor, tabelas".

### T868 – Desligada, "acima" fica como no SEI (v0.64.2)
F: Desmarque "Quantidade de linhas a inserir", feche e abra o editor e insira uma linha acima de uma linha colorida. Depois marque novamente.
E: A linha nova vem sem a cor, como o SEI faz sem a extensão.

## Folha de Encaminhamento de material (v0.65.0)
### T870 – Janela da Folha com nota de material sem o comprovante do SUAP (v0.65.0) (Crítico)
F: Em um processo com nota de material depois da última Folha e sem o relatório do SUAP (por exemplo, o 23236.023830/2025-11 sem o relatório da nota), clique em "Folha de Encaminhamento". Depois digite o número SEI do relatório no campo "Número SEI do comprovante" e aperte Enter. Não precisa criar a Folha.
E: A janela mostra "Nota N: falta o comprovante do SUAP." uma vez só. A nota com aviso grave vem desmarcada, o motivo continua na tela e dá para marcar. Depois do número SEI, o aviso e o campo somem e a linha da nota mostra o número do comprovante. Se falhar, copie do console as linhas "Extensão IFTO: Folha de Encaminhamento" (ligue "debug" nas configurações).

### T890 – Nota que ficou fora de uma Folha (v0.65.0)
F: Abra um processo que tenha uma nota antes da última Folha e que não esteja em nenhuma Folha, e clique em "Folha de Encaminhamento". Depois, se aparecer, clique em "Procurar notas mais antigas".
E: A nota aparece desmarcada, com "Nota N: ficou fora da Folha X.". Nota que já está numa Folha ou que tem Ordem Bancária não aparece. O botão abre as pastas do processo, mostra o andamento e tem "Parar". Se falhar, diga a nota e a Folha e copie do console as linhas "Extensão IFTO: Folha de Encaminhamento".

### T891 – SICAF vencido na Folha (v0.65.0)
F: Em um processo cujo SICAF tem certidão vencida e sem e-mail à empresa, clique em "Folha de Encaminhamento". Clique em "Avisar a empresa", envie o e-mail pelo SEI e clique em "Conferir novamente".
E: A nota vem desmarcada, com o aviso vermelho do SICAF. A janela "Avisar a empresa" abre e, ao fechar, a Folha volta. Depois do e-mail enviado, o aviso some e a nota vem marcada, se não houver outro motivo. Se falhar, copie do console as linhas "Extensão IFTO: Folha de Encaminhamento: pendências".

### T892 – Nota já enviada na janela do CNPJ (v0.65.0)
F: Em um processo com uma nota que ficou fora de uma Folha, selecione o CNPJ no ateste dela e clique com o botão direito em "Incluir SICAF".
E: A nota que ficou fora vem marcada, sem "já enviada". Uma nota que está numa Folha continua desmarcada, com "já enviada na ...".

### T893 – Folha com o comprovante do SUAP (Crítico) (v0.65.0)
F: Em um processo com uma nota de material com relatório de entrada do SUAP, clique em "Folha de Encaminhamento" e em "Criar Folha de Encaminhamento". Confira a Folha no editor antes de salvar. Se puder, repita em um processo só com nota de serviço.
E: A coluna "Comprovante SUAP" tem o número do relatório como link. Se a Folha copiada não tinha a coluna, ela aparece entre "Ateste / Liquidação" e "SICAF", com a assinatura embaixo na largura toda. Só com serviço, a Folha sai como antes. Nada é salvo sozinho. Se falhar, não salve e copie do console as linhas "Extensão IFTO: Folha de Encaminhamento".

### T871 – Folha consulta o site oficial antes de abrir (v0.65.0) (Crítico)
F: Nas configurações, desligue a conferência da nota no site. Em um processo com uma NF-e depois da última Folha, ainda não conferida hoje, clique em "Folha de Encaminhamento" e resolva o desafio do site. Não precisa criar a Folha.
E: O site oficial abre sozinho com a chave preenchida, uma nota de cada vez, e depois a janela da Folha abre. Nota cancelada ou site sem resposta: aviso vermelho e nota desmarcada; sem resposta, há o botão "Conferir novamente a NF N". Fatura e boleto não são consultados. Se falhar, copie do console as linhas "Extensão IFTO: site da nota" e "Extensão IFTO: nota em imagem" (ligue "debug" nas configurações).

### T872 – Fechar a consulta do site para a Folha (v0.65.0)
F: Clique em "Folha de Encaminhamento" em um processo com NF-e ainda não conferida e, na consulta do site, clique em "Cancelar" (ou feche a aba).
E: A janela da Folha fecha e nada é criado no SEI.

## CNJ na consulta de habilitação (v0.65.1)

> No computador de desenvolvimento, com o acesso da consulta de habilitação já permitido. Ligue "debug" nas configurações.

### T900 – CNJ fora do ar: a linha fica "Não feito" com o link, e "Tentar de novo" consulta só o CNJ (v0.65.1)
F: (Mudou na v0.66.3.) Quando o site do CNJ estiver fora do ar ou lento, consulte uma empresa com todas as linhas marcadas. Depois que o site voltar, clique em "Tentar novamente".
E: A consulta termina e salva os outros arquivos. A linha "CNJ (CPF do responsável legal)" fica "Não feito", com o motivo e "Abrir o site", em cerca de 1 minuto no máximo. "Tentar novamente" consulta só o CNJ, sem abrir o SICAF nem os outros sites. Se falhar: copie do console do fundo as linhas "Extensão IFTO: CNJ" e "Extensão IFTO: consulta de habilitação".

### T901 – CNJ pelo CPF do responsável legal no site de verdade (Crítico) (v0.65.1)
F: Consulte uma empresa com as linhas do CNJ marcadas e espere a lista final. Abra o PDF "CNJ - CPF <número>.pdf" e compare com a certidão que o site do CNJ dá para o mesmo CPF.
E: A lista final aparece com os botões "Fechar" e, se algo falhou, "Tentar novamente". A linha do CNJ fica "Salvo", sem abrir aba. Há um PDF "Certidão Negativa" por CPF, com o CPF certo. Se a linha ficar "Não feito" com o site no ar: copie do console do fundo as linhas "Extensão IFTO: CNJ".

### T902 – CNJ de quem tem registro de condenação: certidão positiva (Crítico) (v0.65.1)
F: Quando aparecer uma empresa ou um sócio com registro no CNJ, faça a consulta e abra o PDF do CNJ.
E: O PDF é a "Certidão Positiva" (nunca a negativa) e a janela mostra o aviso amarelo "CNJ: há registro de condenação…" com o link. Se vier a negativa, não use o arquivo e copie do console do fundo as linhas "Extensão IFTO: CNJ".

### T903 – CNJ pelo CNPJ quando o TCU não consegue consultar o CNJ (v0.65.1)
F: Quando o aviso do TCU disser que o CNJ está indisponível, veja a lista final e a pasta da empresa.
E: Com o site do CNJ no ar: há "CNJ - CNPJ.pdf" na pasta, e o aviso amarelo passa a ser "O TCU não conseguiu consultar o CNJ. A certidão foi tirada no site do CNJ." Com o CNJ fora do ar: a linha do TCU continua "Salvo" (ou "Pronto") com o aviso e o link de antes. Se falhar: copie do console do fundo as linhas "Extensão IFTO: CNJ".

## Enviar empenhos: entregas atrasadas (v0.66.0)

> No SEI, na unidade do almoxarifado. Ligue "debug" nas configurações. Nada é enviado nestes testes.

### T920 – Entrega atrasada: prazo, dias de atraso e "Cobrar atraso" (v0.66.0)
F: Abra um processo com um empenho de material enviado pelo SEI há mais de 30 dias e sem a nota fiscal. Clique em "Enviar empenhos" e, se aparecer, em "Pesquisar em todo o processo".
E: Embaixo do empenho: "Enviado em <data do primeiro envio>. Prazo até <data>. Atrasado há N dias." e a caixa "Cobrar atraso" marcada. A data é 30 dias depois do envio (sábado e domingo passam para segunda). Se falhar: copie do console as linhas "Extensão IFTO: enviar empenhos".

### T921 – Entrega feita ou parcial (v0.66.0)
F: Abra um processo em que a nota fiscal do empenho já chegou e clique em "Enviar empenhos". Se houver um com entrega parcial, teste também.
E: Com o material todo entregue: só "Enviado em… Prazo até…", sem atraso e sem "Cobrar atraso". Entrega parcial: a caixa vem desmarcada, com "Entrega parcial: notas de R$ X de R$ Y. Confira.". Se falhar: copie as linhas "Extensão IFTO: enviar empenhos".

### T922 – Resposta da empresa, cobrança e notificação desmarcam (v0.66.0)
F: Abra um processo atrasado que tenha a resposta da empresa (documento externo como "E-mail resposta"), uma cobrança enviada há menos de 15 dias ou uma notificação, e clique em "Enviar empenhos".
E: "Cobrar atraso" vem desmarcada, com o motivo: "Há resposta da empresa. Confira." (o nome do documento abre ao clicar), "Cobrada em <data>." ou "Já notificada (número).". Resposta que não é de nenhuma empresa aparece no alto, em "E-mails sem empresa identificada". Se falhar: copie as linhas "Extensão IFTO: enviar empenhos".

### T923 – Novo prazo digitado e pastas não pesquisadas (v0.66.0)
F: Em um empenho atrasado, digite uma data futura em "Novo prazo de entrega", feche a janela e abra novamente. Depois, em um processo longo, abra sem "Pesquisar em todo o processo".
E: A data volta preenchida, com "Novo prazo: <data>." e a caixa desmarcada. Com pastas fechadas: "Há pastas não pesquisadas: pode haver empenho mais antigo em atraso." e, se o atraso não puder ser conferido, "Pesquise em todo o processo para conferir a entrega.". Se falhar: copie as linhas "Extensão IFTO: enviar empenhos".

### T924 – Cobrança do atraso enviada ao fornecedor (Crítico) (v0.66.0)
F: Parte 1, já: em um processo com entrega atrasada de verdade, clique em "Enviar empenhos" e em "Abrir cobrança", confira a tela e feche **sem enviar**. Parte 2, 31 dias depois de preparar: em um processo de teste, envie um empenho por "Enviar empenhos" para um e-mail seu, de fora do ifto.edu.br; depois do prazo, abra a cobrança, confira que só há e-mails seus e cópias internas, clique em "Enviar" no SEI e feche a tela.
E: A tela vem com o assunto "Atraso na entrega - Nota de Empenho nº … - <empresa>", o texto com as datas certas, os destinatários e só o PDF do empenho anexado. Fechando sem enviar: "Cobrança: Não enviado". Enviando: "Cobrança: Enviado" e "Cobrar atraso" desmarcada. Se falhar: não envie e copie do console as linhas "Extensão IFTO: enviar empenhos".

### T925 – Primeiro o empenho novo, depois a cobrança (v0.66.0)
F: Em um processo em que a mesma empresa tem um empenho ainda não enviado e outro atrasado, clique em "Enviar empenhos". Não precisa enviar.
E: O botão é "Abrir e-mail: <empresa>" para o empenho novo. Depois de enviado, passa a ser "Abrir cobrança: <empresa>". Se falhar: copie as linhas "Extensão IFTO: enviar empenhos".

### T926 – Modelo do e-mail de atraso nas configurações (v0.66.0)
F: Abra as configurações, parte do almoxarifado, mude o modelo do e-mail de atraso, escreva um campo que não existe, como {resposta}, e depois clique em "Voltar ao modelo original".
E: Aparece "Campo desconhecido no modelo: {resposta}." e, ao voltar, o texto original. A cobrança aberta depois de uma mudança usa o texto novo.

## Sites que não respondem (v0.66.2)

> Os botões aparecem mesmo com o site funcionando. As mensagens de "não respondeu" só dão para ver com o site fora do ar.

### T930 – "Trocar UG/UASG" continua trocando e, com o site parado, deixa tentar novamente (v0.66.2)
F: No Contratos.gov.br, na janela da extensão da lista de contratos ou das minutas, clique em "Trocar UG/UASG" e escolha a UASG.
E: A UASG troca como antes. Se o site não responder em 2 minutos: "O Contratos.gov.br não respondeu." com o botão "Tentar novamente". Se falhar: copie do console as linhas "Extensão IFTO: contratos, trocar UASG".

### T931 – "Adicionar a UG 158336" não envia duas vezes (Crítico) (v0.66.2)
F: Em um contrato que ainda não tem a UG 158336, clique em "Adicionar a UG 158336 a este contrato". Se aparecer "Tentar novamente", clique. Depois abra "Ver as unidades descentralizadas do contrato".
E: A UG aparece uma vez só na lista do contrato e a extensão segue para o cadastro. Se falhar: não clique outra vez e copie as linhas "Extensão IFTO: unidade descentralizada".

### T932 – "Pular o TCU" e "Consultar o TCU novamente" (v0.66.2)
F: Em um processo com nota, marque "Consulta TCU", clique em "Buscar" e, na janela "Consultando o TCU", clique em "Pular o TCU". Depois clique em "Consultar o TCU novamente". Não precisa incluir.
E: Ao pular, a janela seguinte abre em poucos segundos com "TCU: Você pulou esta consulta.". Ao consultar novamente, aparece "PDF do TCU obtido agora". Se falhar: copie as linhas "Extensão IFTO: … TCU".

### T933 – "Seguir sem conferir" a nota no site oficial (v0.66.2)
F: Em um processo com nota ainda não conferida, comece a busca ou o Instrumento de Cobrança. Quando o site da nota abrir, clique em "Seguir sem conferir" (no aviso do site ou na janela que fica no SEI).
E: A aba do site fecha, o SEI volta para a frente e a nota fica desmarcada, com o aviso vermelho "Nota não conferida na Receita Federal." (ou "no site da NFS-e."). A próxima nota pergunta ao site normalmente. Se falhar: copie as linhas "Extensão IFTO: Portal da NF-e".

### T934 – O site da nota não fecha enquanto você resolve o desafio (v0.66.2)
F: Em um processo com nota ainda não conferida, comece a busca. Com o desafio do site da nota na tela, espere mais de 3 minutos e só então resolva e clique em "Continuar" (ou "Consultar").
E: O site continua aberto durante a espera e, depois do desafio resolvido, a nota é lida como antes. Se falhar: copie as linhas "Extensão IFTO: Portal da NF-e".

### T935 – "Avisar a empresa" espera o login do SICAF (v0.66.2)
F: Sem ter entrado no Compras.gov.br, clique em "Avisar a empresa" e demore mais de 2 minutos para fazer o login. Não precisa enviar o e-mail.
E: A aba continua aberta durante o login e o e-mail da empresa é lido no fim. O botão "Pular o SICAF" segue sem ele. Se falhar: copie as linhas "Extensão IFTO: e-mail no SICAF".

### T936 – "Consultar habilitação" espera 15 minutos pelo captcha (v0.66.2)
F: (Mudou na v0.66.5.) Em "Consultar habilitação", marque a Receita e o Simples Nacional. Em cada site, espere mais de 20 minutos antes de resolver o captcha.
E: As abas continuam abertas e os dois PDFs ficam prontos. Se falhar: copie as linhas "Extensão IFTO: consulta de habilitação".

## SICAF na consulta de habilitação (v0.66.3)

### T937 – "Consultar habilitação" traz os quatro relatórios do SICAF (v0.66.3) (Crítico)
F: Em "Consultar habilitação", deixe marcadas as quatro linhas do SICAF e a CGU (CPF do responsável legal). Entre no SICAF, espere aparecer a linha da empresa e vá para outra aba e fique lá.
E: As quatro linhas do SICAF ficam "Pronto" e o CPF é lido. Se falhar: copie as linhas "Extensão IFTO:" do console da aba do SICAF.

### T938 – "Consultar habilitação" abre a CGU e a Receita no Firefox (v0.66.3) (Crítico)
F: Em "Consultar habilitação", marque todas as linhas. Resolva os captchas da CGU e da Receita.
E: As abas da CGU e da Receita abrem e as linhas ficam "Pronto". Se falhar: copie as linhas "Extensão IFTO:" do console da extensão.

### T939 – "Marcar todas" e "Desmarcar todas" em "Consultar habilitação" (v0.66.3)
F: Abra "Consultar habilitação" e clique em "Desmarcar todas" e depois em "Marcar todas".
E: Todas as consultas são desmarcadas e depois marcadas. "Salvar no computador" não muda.

### T940 – A CGU é preenchida sozinha e salva uma cópia só (v0.66.3) (Crítico)
F: Em "Consultar habilitação", clique em "Desmarcar todas", marque a CGU (CNPJ) e clique em "Consultar". Só resolva o captcha. Depois clique em "Fechar" e faça de novo.
E: As duas vezes a extensão marca "Ente Privado" e digita o CNPJ. O PDF fica só na pasta da empresa. Se falhar: copie as linhas "Extensão IFTO:" do console da aba da CGU.

### T941 – O captcha da CGU aparece em português (v0.66.3)
F: Com o navegador em inglês, faça a consulta da CGU em "Consultar habilitação".
E: O captcha aparece em português sem você mexer. Se falhar: salve a página com o captcha e copie as linhas "Extensão IFTO:" do console da aba da CGU.

### T942 – A mesma empresa fica numa pasta só (v0.66.3)
F: Em "Consultar habilitação", consulte uma empresa que tem acento no nome marcando só o TCU. Depois consulte a mesma marcando só a Receita.
E: Os dois PDFs ficam na mesma pasta, com o nome em maiúsculas e sem acentos.

### T943 – "Consultar habilitação" mostra a pasta onde salvou (v0.66.3)
F: Faça uma consulta só do TCU, com "Salvar no computador" marcado.
E: A janela mostra o caminho real da pasta, o mesmo onde o PDF está.

### T944 – Arquivo apagado da pasta: salva sem perguntar (v0.66.4)
F: Em "Consultar habilitação", consulte só o TCU de uma empresa. Apague o PDF da pasta e consulte novamente.
E: O PDF é salvo e a janela não pergunta nada.

### T945 – Histórico de downloads apagado: a janela pergunta (v0.66.4) (Crítico)
F: Consulte só o TCU de uma empresa. Apague o histórico de downloads do navegador, sem mexer na pasta. Consulte novamente.
E: A janela mostra "TCU - CNPJ.pdf" e os botões "Cancelar", "Manter os dois" e "Substituir". Na pasta não há cópia com "(1)".

### T946 – "Cancelar" e × não deixam cópia (v0.66.4) (Crítico)
F: Com o PDF do TCU já na pasta, consulte o TCU e a Receita e clique em "Cancelar" na pergunta. Depois consulte só o TCU e feche a janela no × com a pergunta aberta.
E: Na primeira vez, o TCU fica "Não salvo" e a Receita "Salvo". Nas duas vezes o PDF antigo do TCU continua na pasta, sem cópia com "(1)".

### T947 – "Substituir" com o PDF antigo aberto (v0.66.4)
F: Abra o PDF do TCU que está na pasta e deixe-o aberto. Consulte o TCU da mesma empresa e clique em "Substituir". Repita com "Manter os dois".
E: "Substituir" deixa só o PDF novo; se o computador não permitir trocar o arquivo aberto, a janela diz "Não consegui salvar". "Manter os dois" deixa o antigo e o "(1)".

### T948 – SICAF fora do ar em "Consultar habilitação" (v0.66.4)
F: (Mudou na v0.66.5.) Com o SICAF fora do ar, consulte uma empresa com tudo marcado. Se ele nem chegar a pedir o login, clique em "Pular" numa linha dele. Este teste só dá para fazer quando o site cair.
E: As linhas do SICAF mostram "O SICAF não abriu a consulta.", "O SICAF não terminou a tempo." ou "Você pulou esta consulta.". A CGU (CPF) e o CNJ (CPF) mostram "Não consultado: o CPF vem do SICAF.". As outras consultas seguem e ficam "Salvo".

## Consultas ao mesmo tempo em "Consultar habilitação" (v0.66.5)

### T949 – "Pular" numa consulta que está rodando (v0.66.5)
F: Em "Consultar habilitação", marque tudo e consulte. Clique em "Pular" no TCU e depois na CGU. Em outra consulta, clique em "Pular" numa linha do SICAF.
E: A linha pulada mostra "Você pulou esta consulta.", a aba do site fecha e as outras seguem. Pular o SICAF pula as quatro linhas dele. No fim, "Tentar novamente" consulta só o que faltou.

### T950 – O TCU fica pronto enquanto você entra no SICAF (v0.66.5)
F: Marque tudo e consulte. Demore para entrar no Gov.br e olhe a janela do SEI.
E: O TCU aparece "Pronto" antes de você terminar o login.

### T951 – A aba da Receita abre atrás e aparece quando precisa de você (v0.66.5) (Crítico)
F: Marque só a CGU (CNPJ), a Receita e o Simples Nacional e consulte. Não troque de aba.
E: Cada site abre atrás do SEI e só vem para a frente quando pede o captcha ou o clique. Resolvido um, aparece o próximo que estiver pedindo; sem nenhum, a tela volta ao SEI. Os três PDFs ficam prontos. Se um site ficar parado atrás, copie as linhas "Extensão IFTO" do console.

### T952 – Os captchas aparecem logo depois do login do SICAF (v0.66.5) (Crítico)
F: No Firefox e no Chrome, marque tudo e consulte. Entre no SICAF e resolva os captchas conforme aparecem, sem voltar à aba do SICAF.
E: Depois do login a tela sai do SICAF e a CGU aparece sem esperar os relatórios. Os quatro relatórios do SICAF, a CGU (CPF) e o CNJ (CPF) também ficam prontos. Se o SICAF falhar atrás das outras abas, copie as linhas "Extensão IFTO" do console.

### T953 – O SICAF pede o login novamente no meio da consulta (v0.66.5) (Crítico)
F: Marque tudo e consulte. Entre no SICAF e, com o captcha da CGU na tela, saia do Compras.gov.br em outra aba (menu do usuário, "Sair"). Resolva o captcha da CGU.
E: Se o SICAF pedir o login, a aba dele aparece depois do captcha da CGU e antes do próximo. Você entra e os relatórios que faltavam ficam prontos. Se o SICAF terminar sem pedir o login, o teste não valeu: repita saindo mais cedo. Se falhar, copie as linhas "Extensão IFTO" do console.

### T954 – O TCU é consultado junto com o SICAF nas notas e no CNPJ (v0.66.5)
F: Na janela das notas ou do CNPJ, marque SICAF, Simples Nacional e Consulta TCU e busque. Em outra vez, clique em "Cancelar" enquanto aparece "TCU: consultando…".
E: A janela da busca mostra "TCU: consultando…" e depois "TCU: pronto". No fim, a lista do que incluir já traz o PDF do TCU, sem abrir "Consultando o TCU" (ela só abre se o TCU ainda não terminou). Ao cancelar, a aba do TCU também fecha.

## Testes do navegador (v0.66.5)

### T955 – Rodada completa dos testes do navegador (v0.66.5)
F: No VS Code, abra **Terminal > New Terminal**, digite `npm run testar-navegador` e espere sem usar o computador para outra coisa pesada.
E: Termina em cerca de 8 minutos com "0 falharam" na linha "Total".

## Parar com a aba do site ainda abrindo (v0.66.6)

### T956 – Parar a busca logo no começo, antes de a aba do site aparecer (v0.66.6)
F: No SEI, comece uma busca no SICAF e clique em "Cancelar" assim que a janela aparecer, antes de a aba do site abrir. Repita com "Instrumento de Cobrança" e "Pular o Contratos.gov.br", e com "Seguir sem conferir" na conferência da nota.
E: A aba do site abre e fecha sozinha, e a janela não fica parada. Se ficar, copie as linhas "Extensão IFTO" do console.

## Texto do Compras IFTO no documento do SEI (v0.66.7)

### T957 – O texto do Compras IFTO é escrito e salvo no documento do SEI (v0.66.7) (Crítico)
F: Em um processo de teste no SEI, crie um documento com o texto de uma peça do Compras IFTO. Repita e, assim que a janela do editor abrir, aperte F5 nela.
E: Nas duas vezes o documento fica com o texto da peça, uma única vez, e a janela do editor fecha sozinha. Se aparecer "Pronto" e o documento estiver sem o texto, copie as linhas "Extensão IFTO" do console.

## Janela "Consultar habilitação" mais clara (v0.66.7)

### T960 – A janela diz qual aba espera você e deixa salvar novamente (v0.66.7)
F: Em "Consultar habilitação", marque tudo e consulte. Sem entrar no SICAF, volte à aba do SEI. Depois entre, vá até a CGU pedir o captcha e volte ao SEI outra vez.
E: Acima das linhas aparece qual aba espera você e o que fazer: primeiro a do SICAF (entrar com o Gov.br), depois a da CGU (captcha). Nas linhas do SICAF o botão é "Pular o SICAF". No fim aparece "Salvo em" com a pasta, sem o nome de usuário do computador.

## Falhas do SEI ao incluir documento (v0.66.7)

### T958 – A sessão do SEI termina antes de incluir: nada aparece como incluído (v0.66.7) (Crítico)
F: Em um processo de teste, arraste um PDF para a árvore e deixe a janela de incluir aberta. Em outra aba do SEI, clique em "Sair". Volte e confirme a inclusão.
E: A janela mostra "A sessão do SEI terminou." e "Nenhum documento foi incluído.", sem "Pronto". Entre no SEI novamente e confira que o documento não está no processo.

## Falhas do SEI ao assinar (v0.66.7)

### T959 – "Assinar e próximo": a senha errada não marca o item, e a certa assina e avança (v0.66.7) (Crítico)
F: Na lista de assinaturas, clique em "Assinar e próximo" em um documento que você precisa assinar. Digite uma senha errada. Depois digite a certa na mesma janela.
E: Com a senha errada, o item continua sem ✓ e a extensão não tenta assinar sozinha. Com a certa, o SEI assina, o item ganha ✓ e o próximo documento abre.

## Copiar o nome de quem assinou em documento externo (v0.66.8)

### T961 – Nome de quem assinou pode ser selecionado no documento externo em HTML (v0.66.8)
F: No processo 23236.016496/2023-70, abra o documento externo Termo de Referência (HTML). No fim dele, selecione com o mouse o nome de quem assinou e copie (Ctrl+C).
E: O nome fica selecionado e é copiado, como nos documentos feitos no SEI.
