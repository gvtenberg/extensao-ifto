# Configurações da extensão

Manual de uso. Voltar ao [README](../../README.md).

Para abrir: clique no ícone da extensão e em **Configurações**. Cada escolha é gravada na hora, sem botão de salvar. O menu à esquerda mostra um grupo de cada vez: Geral, Documentos do SEI, Minhas unidades, Direção-geral, SICAF e Simples, Execução Financeira, Licitação, Dicas e Ajuda.

**Geral (todas as unidades)**

- **Preencher documento novo** (ligada de início): data de hoje, formato e nível de acesso ao incluir um documento externo (os valores ficam em Documentos do SEI).
- **Título vertical no editor do Compras** (ligado de início): mostra o botão "Título vertical" no editor de documentos do Compras.gov.br. Funciona depois de permitir o acesso ao Compras.gov.br (grupo SICAF e Simples). Recarregue a página depois de mudar.
- **Imprimir em paisagem** (ligada de início): libera Retrato/Paisagem ao imprimir nos sites do sistema.gov.br (contratos, atas e compras). O botão **Liberar em todos os sites** pede ao navegador a permissão para fazer o mesmo em qualquer site (a extensão só muda o tamanho do papel da impressão; não lê nem guarda nada das páginas).
- **Revogar acesso:** depois de permitido, o botão que pediu o acesso a um site passa a se chamar "Revogar acesso". Se a extensão disser que tem acesso, mas não funcionar no site, clique em "Revogar acesso", permita novamente e recarregue a página do site (F5). O SICAF e a consulta de habilitação usam os mesmos sites: revogar um tira também o outro. O acesso ao Gov.br sai ao desmarcar a entrada com SerproID.
- **Navegador reconhece o campo de senha** (ligada de início): faz o navegador voltar a oferecer a senha guardada no SEI.
- **Desativar a extensão no SEI** / **Ativar de novo:** desliga (ou liga de novo) todas as funções da extensão no SEI, por exemplo depois do aviso de versão nova do SEI.
- **Cópia das configurações** (logo acima de "Dados da extensão"):
  - **Baixar cópia das configurações:** guarda todas as escolhas da página (inclusive "Minhas unidades" e as regras do tipo de documento) num arquivo na pasta Downloads, para guardar ou passar para outro computador ou colega.
  - **Carregar cópia:** escolha o arquivo baixado; depois de confirmar, as configurações deste navegador são trocadas pelas do arquivo. As permissões (Compras.gov.br, Simples Nacional, Compras IFTO e Gov.br) não vão no arquivo: permita novamente, se precisar.

- **Dados da extensão:** **Voltar às configurações padrão** (todas as escolhas voltam a ser as do início; as permissões já dadas continuam) e **Apagar todos os dados da extensão** (botão com contorno vermelho; configurações, versões salvas automaticamente, conteúdo copiado, lista de assinaturas e o restante; não é possível desfazer).
**Documentos do SEI (todas as unidades)**

- **Conferir o documento** (sete opções, ligadas de início): número do processo, cabeçalho e rodapé (unidades do Campus Palmas), data do documento, espaço entre as partes do documento, *Campus* e *Campi* em itálico e cargo abaixo do nome de quem assina. Número do processo: quando a linha "Processo nº:" (ou o título do Edital) não é a do processo em que o documento está, aparece um aviso na página do documento (só antes de assinar) e, no editor, o botão "Corrigir o número do processo". Na Capa de Processo, a extensão também confere a data de autuação, o tipo, a especificação e os interessados com os dados do processo, com o botão "Corrigir a capa". Ao assinar (pela árvore ou no editor) um documento ainda não assinado com possíveis divergências (número do processo, data ou cargo), a extensão mostra quais são e pergunta antes "Assinar mesmo assim?"; na lista de assinaturas, um intervalo de documentos é conferido de uma vez, numa janela só; no Bloco de assinatura, os documentos do bloco são conferidos antes de assinar. Cabeçalho e rodapé (unidades do Campus Palmas): a extensão compara com os dados de "Minhas unidades" (sem cadastro, com o telefone e o e-mail gerais do campus) e avisa o que está errado (também palavra que deveria começar com letra maiúscula, como "Gestão Orçamentária", e linhas em branco a mais), com os botões "Corrigir cabeçalho" e "Corrigir rodapé" no editor; "Usar este cabeçalho como padrão da unidade" guarda as linhas do setor do documento aberto. Espaço entre as partes: ao abrir o editor de um documento ainda não assinado, a extensão põe uma linha de espaço onde as partes estão grudadas (cabeçalho, número, data, processo, nome de quem assina; depois do cabeçalho, uma linha e meia) e mostra onde, com o botão "Desfazer" (depois, "Refazer"). Data do documento: em documentos ainda não assinados, avisa a data com mês ou ano errado, de um dia que ainda não chegou ou que já passou, ou fora do padrão ("Palmas, 1º de dezembro de 2026."), com o botão "Corrigir para …" no editor, e pergunta antes de assinar com a data divergente; você pode desligar em "Data do documento". Campus e Campi: avisa quando estão sem itálico (texto em maiúsculas não conta), com o botão "Colocar em itálico" no editor. Cargo abaixo do nome: em "Pessoas e cargos", escreva uma pessoa por linha, no formato "unidade = nome = cargo" (por exemplo, "PAL/REI/IFTO = Nome da Pessoa = Diretora-Geral do Campus Palmas"; "*Campus*" e "*Campi*" ficam em itálico sozinhos). Na unidade de cada linha, a extensão avisa quando abaixo do nome da pessoa não está o cargo certo, com o botão para corrigir no editor. Nada é salvo sem você clicar em Salvar. A lista "Pessoas e cargos" começa vazia: escreva a unidade, o nome e o cargo.
- **Copiar o nome de quem assinou** (ligada de início): na página do documento, os nomes da caixa "Documento assinado eletronicamente por…" podem ser selecionados e copiados.
- **Menu de cópia mais rápido** (ligada de início): no menu do ícone de um documento na árvore do processo, se clicar na opção errada é só clicar na certa; o menu fecha logo depois, e Esc ou um clique fora também fecham.
- **Imprimir a página inteira do SEI** (ligada de início): ao imprimir ou salvar em PDF uma página do SEI com rolagem própria (como Estatísticas da Unidade), sai a página toda e não só a parte que aparece na tela.
- **Consultar Saldo Empenho** (ligada de início, grupo Execução Financeira): mostra no Contratos.gov.br uma janelinha para consultar o saldo de um empenho. Se ela não aparecer, clique em "Permitir no Contratos.gov.br", no cartão logo abaixo.
- **Reconhecer Ordens Bancárias ao arrastar arquivos** (desligada de início): ligada, o PDF de Ordem Bancária arrastado para a árvore do processo ou para um documento em branco é lido e ganha o tipo, o nome e o documento em branco da mesma nota fiscal. Desligada, só o botão "Ordens Bancárias" lê o PDF.
- **Duplicar documento** (ligada de início): opção no menu do ícone de um documento (feito no SEI ou externo), na árvore do processo.
- **Abrir a cópia de documento externo para alteração** (ligada de início): depois de duplicar um documento externo, abre a página "Alterar Registro de Documento Externo" da cópia. Desligada, a cópia só aparece na árvore.
- **Editor do SEI:** tabelas inteiras ao recortar e colar, margens da tabela, números longos nos itens de edital, **Todos os estilos em todos os documentos** (ligada de início), **Salvamento automático** e os botões **Copiar conteúdo** / **Colar conteúdo** (desligados de início).
- **Documento externo novo:** nível de acesso (Público, ou Restrito com a hipótese legal), formato (Nato-digital, ou Digitalizado com o tipo de conferência).
- **Ao escolher o arquivo:** regras próprias para o tipo (uma por linha, como "SICAF = Sicaf"), tipo padrão, Nome na Árvore com o nome do arquivo e troca do "#" por "_" (as duas últimas ligadas de início). O tipo só é escolhido se você ainda não escolheu um.
- **Conferir os documentos incluídos** (ligada de início): depois de incluir dois ou mais documentos de uma vez, abre uma janela com "Anterior" e "Próximo" para ver cada um. Desligada, só o primeiro é aberto.
- **Arrastar arquivos para o processo** (ligada de início) e **Usar a data do arquivo** (desligada de início: o documento fica com a data de hoje).
- **E-mail do SEI** (todas ligadas de início): na janela de enviar documento ou processo por e-mail, marca o nível Público, avisa quando a unidade não tem e-mail cadastrado, separa em um e-mail por endereço a lista colada no campo "Para" (também a linha "Para" de um e-mail enviado), mostra o botão "Copiar e-mails" (Ctrl+C também copia só os endereços) e esconde o ícone de enviar e-mail nas unidades sem e-mail. Desligando a opção, o ícone volta na hora.

**Minhas unidades**

Cadastre as unidades em que você trabalha no SEI (sigla, telefone, e-mail e as linhas do setor que ficam abaixo de "Campus Palmas" no cabeçalho). A extensão usa esses dados para conferir o cabeçalho e o rodapé. Quando a unidade aberta (do Campus Palmas) ainda não tem esses dados, o editor do SEI oferece guardar os do documento, só para aquela unidade. Ficam guardados só no navegador.

**Por unidade**

Cada função abaixo tem três opções: **Automática** (liga só na unidade indicada), **Sempre ligada** (em qualquer unidade) e **Desligada**. A extensão confere a unidade aberta no SEI a cada página, então a função aparece ou some quando a unidade é trocada.

- **Lista de assinaturas:** automática na Direção-geral (PAL/REI/IFTO).
- **Marca MINUTA nos editais:** automática na Direção-geral (PAL/REI/IFTO).
- **Documentos do pagamento:** automática na CGOC (CGOC/GAC/DAP/PAL/REI/IFTO).
- **SICAF e Simples Nacional:** "Automática" para o pagamento de notas fiscais na CGOC; "Sempre ligada" (equipe de licitação) mostra o botão "Incluir SICAF", em qualquer unidade (na CGOC, também o aviso das notas sem SICAF ou Simples); "Desligada" tira tudo. Na primeira vez, clique em **Permitir acesso ao Compras.gov.br e ao Simples Nacional**: o navegador pede permissão para a extensão abrir esses dois sites e salvar os PDFs na pasta Downloads (só quem usa o SICAF precisa permitir).
- **Ao selecionar um CNPJ no SEI, mostrar:** os documentos oferecidos ao selecionar um CNPJ (SICAF, Consulta do Simples Nacional, Consulta Consolidada do TCU, Instrumento de Cobrança), em qualquer unidade. Nenhum marcado: o botão não aparece. Marcar o Instrumento de Cobrança liga também a opção abaixo.
- **Instrumento de Cobrança (Contratos.gov.br)** (opcional, desligado no início): mostra o botão "Instrumento de Cobrança" no SEI. Ao ligar, o navegador pede acesso ao Contratos.gov.br; a extensão lê o número do contrato, a empresa, o CNPJ e a unidade no alto da tela de cadastro e, na busca, a lista e a página "Visualizar" dos Instrumentos de Cobrança do contrato; não preenche nem salva nada no site. Os contratos salvos aparecem logo abaixo, um por linha (processo = número do contrato no site = Tipo Lista); para apagar um, apague a linha. O campo **UASGs do Contratos.gov.br** guarda as UASGs que você usa (6 números, separados por vírgula ou espaço); o botão "Trocar UG/UASG" mostra essas primeiro. Vazio: usa as UASGs que o site oferece.
- **SICAF com certidão vencida:** liga ou desliga o aviso e o botão "Avisar a empresa"; marca em quais documentos do processo procurar o e-mail da empresa; e guarda o modelo do e-mail (a 1ª linha é o assunto; "Voltar ao modelo original" desfaz), o e-mail para resposta e a assinatura (os dois começam vazios).
- **Acesso ao Gov.br com o certificado SerproID** (opcional, desligado no início): quando a consulta ao SICAF exige login, a extensão seleciona automaticamente o certificado SerproID na página do Gov.br. Ao ligar, o navegador solicita acesso apenas a essa página (sso.acesso.gov.br); a extensão não lê nem armazena CPF, senha, QR code ou código. Desligada, a consulta funciona normalmente: na página do Gov.br, selecione "Seu certificado digital em nuvem" e depois "SerproID".
- **Licitação (CCL): peças do Compras IFTO e Remover Formatação da AGU:** automática na CCL (CCL/GAC/DAP/PAL/REI/IFTO). Na primeira vez, clique em **Permitir no Compras IFTO** e, depois, recarregue a página do Compras IFTO (F5): só então aparece o botão "Enviar ao SEI" lá (só quem usa o Compras IFTO precisa permitir).

**Dicas**

- **PDF no Firefox como no Chrome:** quatro ajustes no Firefox para o PDF anexado no SEI aparecer na página sem ser salvo e o link de baixar perguntar o nome e a pasta, sem abrir outra aba.
- **Só a senha do SEI na assinatura (Firefox):** o Firefox passa a oferecer no SEI só a senha do SEI, e não as do SUAP, Moodle etc.
- **PDF grande demais para o SEI** (limite de 10 MB): dois sites para diminuir o PDF: ilovepdf.com (mais rápido) e pdf24.org (diminui mais).

**Avançado**

- **Mostrar botão Copiar diagnóstico** (desligada de início): a janela do ícone da extensão ganha "Copiar diagnóstico" (copia o que a extensão fez por último, com a versão e o navegador, para enviar a quem cuida dela) e "Apagar diagnóstico".

- **Avançado › Ativar o debug** (desligado de início): a extensão escreve no console do navegador (F12) o que está fazendo, para achar a causa de um problema.
