# Extensão IFTO Palmas

Extensão de navegador que facilita o trabalho no SEI do IFTO para os servidores do Campus Palmas. Ela acrescenta botões e atalhos às páginas do SEI, para reduzir tarefas repetitivas, como assinar uma lista de documentos ou incluir documentos externos em processos de pagamento. Também confere os documentos antes da assinatura (número do processo, cabeçalho, rodapé e data) e melhora o editor de textos do SEI (tabelas, estilos e salvamento automático).

A extensão funciona sempre no SEI do IFTO (`sei.ifto.edu.br`). Nos sites abaixo ela só entra **se você der a permissão** nas configurações (cada permissão é pedida à parte e pode ser retirada):

- **Compras.gov.br (SICAF) e Simples Nacional (Receita Federal):** para buscar e salvar os PDFs do fornecedor da nota fiscal.
- **Gov.br (página de entrada):** apenas para selecionar sozinho o certificado SerproID, em qualquer login (opcional).
- **Compras IFTO** (`compras-ifto-teste-v1-mbro.onrender.com`): para receber as peças da licitação enviadas ao SEI.

Nos demais sites ela não faz nada.

## Sumário

- [O que a extensão faz](#o-que-a-extensão-faz)
- [Navegadores compatíveis](#navegadores-compatíveis)
- [Onde baixar](#onde-baixar)
- [Como instalar no Firefox](#como-instalar-no-firefox)
- [Como instalar no Chrome ou no Edge](#como-instalar-no-chrome-ou-no-edge)
- [Como atualizar](#como-atualizar)
- [Configurações](#configurações)
- [Quais dados a extensão lê e guarda](#quais-dados-a-extensão-lê-e-guarda)
- [Cuidados no uso](#cuidados-no-uso)
- [Erros e sugestões de melhoria](#erros-e-sugestões-de-melhoria)
- [Licença e créditos](#licença-e-créditos)

## O que a extensão faz

Os botões da extensão ficam no alto, à direita, nas páginas do SEI. Toda janela da extensão pode ser arrastada pelo título, e fechar a janela (×, Esc, "Fechar" ou "Cancelar") para o que a extensão estava fazendo. A extensão nunca grava no SEI, na planilha ou em outro sistema oficial sem você ver e confirmar (as exceções, "Assinar e próximo" e a atribuição na lista da direção, são avisadas nas próprias telas).

**Para todas as unidades** ([detalhes](docs/manual/funcionalidades-gerais.md)):

- Documento externo já preenchido
- Dados do processo
- Arrastar arquivos para o processo
- Anterior e Próximo no resumo das Ordens Bancárias
- Senha reconhecida pelo navegador
- Conferir o documento antes de assinar
- Nome inteiro na árvore
- Digitação no editor do SEI (todas as unidades)
- Copiar com mais facilidade
- Links na descrição e nas anotações dos Blocos Internos
- Duplicar documento
- Baixar em HTML, para anexar o documento em outro processo
- Baixar vários documentos de um processo
- Duplicar vários documentos de uma vez
- Aviso de versão nova do SEI
- Imprimir em paisagem (fora do SEI)

**Para unidades específicas** (detalhes: [direção, pagamento e execução financeira](docs/manual/funcionalidades-direcao-e-pagamento.md); [licitação e editor do SEI](docs/manual/funcionalidades-licitacao-e-editor.md)):

- Lista de assinaturas (Direção-geral)
- Lista para a direção (Direção-geral)
- SICAF e Simples Nacional da nota fiscal (CGOC)
- Aviso de certidão vencida no SICAF, com o e-mail à empresa pronto no SEI
- Instrumento de Cobrança (CGOC, opcional)
- CNPJ selecionado (qualquer unidade)
- Folha de Encaminhamento (CGOC)
- Enviar os empenhos de material aos fornecedores pelo e-mail do SEI (Almoxarifado): [detalhes](docs/manual/enviar-empenhos.md)
- Enviar o processo ao financeiro com a unidade já escolhida, avisando o que parece faltar: [detalhes](docs/manual/enviar-processo.md)
- Nota de empenho como referência no pagamento (CGOC): [detalhes](docs/manual/nota-de-empenho.md)
- Ordens Bancárias (Execução Financeira, CEF)
- Peças do Compras IFTO (CCL)
- Tabelas no editor do SEI (todas as unidades)
- Todos os estilos em todos os documentos (todas as unidades)
- Salvamento automático (neste computador; desligado de início)
- Números longos nos itens de edital (todas as unidades)
- Numeração que sai errada em documentos de modelo antigo (todas as unidades)
- Remover Formatação da AGU (Licitação, CCL)
- Marca MINUTA nos editais (Direção-geral)
- Equipe de licitação ("Sempre ligada")

## Navegadores compatíveis

| Navegador | Situação | Atualização |
|---|---|---|
| Mozilla Firefox (versão 128 ou mais recente) | Recomendado | Automática |
| Google Chrome | Compatível | Manual (é preciso baixar cada nova versão) |
| Microsoft Edge | Compatível | Manual (é preciso baixar cada nova versão) |

No Chrome e no Edge a extensão é instalada fora da loja oficial desses navegadores, por isso a instalação tem mais passos e as atualizações não são automáticas. Sempre que possível, use o Firefox.

## Onde baixar

Todas as versões ficam na página de versões da extensão:

**https://github.com/gvtenberg/extensao-ifto/releases/latest**

Essa página fica no GitHub, um site onde o código da extensão é guardado. Não é preciso criar conta para baixar. Ao abrir o link, procure a parte "Assets" (arquivos), no fim da versão mais recente. Há três arquivos:

- `extensao-ifto-firefox-X.Y.Z.xpi`: arquivo para o **Firefox** (X.Y.Z é o número da versão, por exemplo 0.9.3).
- `extensao-ifto-chrome-edge-X.Y.Z.zip`: arquivo para o **Chrome** e o **Edge**.
- `updates.json`: arquivo usado pelo Firefox para a atualização automática. Não é preciso baixá-lo.

Baixe a extensão somente por esse endereço. Arquivos recebidos por e-mail, aplicativos de mensagem ou outros sites podem ter sido alterados.

## Como instalar no Firefox

1. Abra o Firefox e acesse o endereço da seção [Onde baixar](#onde-baixar).
2. Clique no arquivo `extensao-ifto-firefox-X.Y.Z.xpi`.
3. Se aparecer o aviso "O Firefox impediu que este site pedisse para instalar software", clique em **Permitir**.
4. Na janela seguinte, clique em **Adicionar**.
5. Para deixar o ícone da extensão sempre visível: clique no ícone de peça de quebra-cabeça, ao lado da barra de endereços, depois na engrenagem ao lado de "Extensão IFTO Palmas" e em **Fixar na barra de ferramentas**.
6. Clique no ícone da extensão. Se aparecer o botão **Permitir no SEI**, clique nele e confirme. Sem isso, a extensão só funciona na página do SEI em que você clicou no ícone e some ao abrir outra página.

A instalação é feita uma única vez. Depois disso, o Firefox atualiza a extensão sozinho.

## Como instalar no Chrome ou no Edge

1. Na página da seção [Onde baixar](#onde-baixar), clique no arquivo `extensao-ifto-chrome-edge-X.Y.Z.zip` para baixá-lo.
2. Descompacte o arquivo em uma pasta que não será apagada nem movida, por exemplo `Documentos\extensao-ifto-chrome`. No Windows: clique com o botão direito no arquivo baixado, escolha **Extrair tudo** e indique a pasta.
3. No Chrome, digite `chrome://extensions` na barra de endereços e pressione Enter. No Edge, digite `edge://extensions`.
4. Ative o **Modo do desenvolvedor** (no Chrome, no canto superior direito; no Edge, no menu à esquerda).
5. Clique em **Carregar sem compactação** e escolha a pasta descompactada (a que contém o arquivo `manifest.json`).
6. Para deixar o ícone sempre visível: clique no ícone de peça de quebra-cabeça, ao lado da barra de endereços, e no alfinete ao lado de "Extensão IFTO Palmas".

Ao abrir o navegador, o Chrome pode exibir o aviso "Desativar extensões no modo do desenvolvedor". Nesse caso, feche o aviso ou clique na opção para manter as extensões; não clique em "Desativar".

Não apague a pasta descompactada: o navegador usa os arquivos dela enquanto a extensão estiver instalada.

## Como atualizar

**Firefox:** clique no ícone da extensão e em **Procurar atualização**. Se houver versão nova, clique em **Abrir a página da versão …**; na página, clique no arquivo que termina em `.xpi`, depois em **Permitir** e em **Adicionar**.

**Chrome e Edge:** baixe o novo arquivo `.zip`, descompacte-o **na mesma pasta** usada na instalação (substituindo os arquivos), abra `chrome://extensions` (ou `edge://extensions`) e clique na seta circular do cartão "Extensão IFTO Palmas".

Nos dois casos, as configurações e a lista de assinaturas são mantidas.

## Configurações

Para abrir: clique no ícone da extensão e em **Configurações**. Cada escolha é gravada na hora. As opções (Geral, Documentos do SEI, Minhas unidades, Por unidade e Dicas) estão explicadas em [docs/manual/configuracoes.md](docs/manual/configuracoes.md).

## Quais dados a extensão lê e guarda

A extensão só lê e guarda o que precisa para cada função. A lista completa (o que é lido em cada site, o que fica guardado e como apagar) está em [docs/manual/dados-lidos-e-guardados.md](docs/manual/dados-lidos-e-guardados.md).

## Cuidados no uso

- **Confira o SICAF antes de incluir.** A janela "Incluir no processo" mostra os PDFs de cada fornecedor e os avisos; avisos em vermelho pedem um segundo clique. O login no Compras.gov.br é sempre feito pela própria pessoa.
- **Confira a peça do Compras IFTO antes de assinar.** A extensão cria e salva o documento, mas não assina: abra-o na árvore, revise o texto e assine. Se aparecer um aviso amarelo, a peça continua na lista e o documento pode ter ficado sem texto: confira-o na árvore.
- **Confira antes de assinar.** O botão "Assinar e próximo" assina o documento aberto com a senha guardada no navegador. O clique nesse botão vale como confirmação, por isso leia o documento antes de clicar.
- **Computador compartilhado:** não guarde a senha do SEI no navegador de um computador usado por outras pessoas. Em computador pessoal de trabalho, recomenda-se proteger as senhas guardadas com uma senha principal (no Firefox: menu > **Configurações** > **Privacidade e Segurança** > **Usar uma senha principal**).
- **Senhas de outros sistemas:** o Firefox pode sugerir no SEI senhas guardadas para outros endereços do IFTO (SUAP, Moodle e outros). Confira se a senha sugerida é a do SEI.
- **Baixe somente pelo endereço oficial** indicado em [Onde baixar](#onde-baixar).
- **Se algo parecer errado no SEI:** desligue a função correspondente nas configurações (ou desative a extensão em "Extensões e temas") e verifique se o problema continua. Isso ajuda a saber se a causa é a extensão ou o próprio SEI antes de acionar o suporte.
- **Mudanças no SEI:** quando o SEI do IFTO é atualizado, alguma função pode deixar de funcionar até a extensão ser ajustada. A extensão avisa no próprio SEI e deixa escolher entre continuar usando ou desativá-la no SEI (para ligar de novo: ícone da extensão > **Ativar de novo**, ou Configurações > Geral). Nesse caso, comunique pelos meios abaixo.

## Erros e sugestões de melhoria

Para informar um erro ou sugerir uma melhoria:

- **Pessoalmente:** procure o responsável pela extensão na CGOC (Coordenação de Gestão Orçamentária e de Contratos) do Campus Palmas.
- **Pela internet (quem tem conta no GitHub):** registre um pedido em **https://github.com/gvtenberg/extensao-ifto/issues/new**.

Para agilizar a análise de um erro, informe:

- a versão da extensão (aparece na janela aberta pelo ícone da extensão);
- o navegador utilizado (Firefox, Chrome ou Edge);
- a página do SEI em que o erro ocorreu e o que estava sendo feito;
- se puder, o diagnóstico: em Configurações › Avançado, ligue "Mostrar botão Copiar diagnóstico", repita o que deu erro, clique no ícone da extensão e em "Copiar diagnóstico", e cole na mensagem;
- a mensagem exibida, se houver.

Não envie senhas nem informações sigilosas de processos.

## Licença e créditos

Licença GPL-3.0 (arquivo `LICENSE`). A leitura de PDF usa o **pdf.js** da Mozilla (https://github.com/mozilla/pdf.js, Apache-2.0, pasta `bibliotecas/pdfjs`). Partes do código vêm do **SEI++** (Jonatas Evaristo, https://github.com/jonatasrs/sei, GPL-3.0); o **SEI Pro** (https://github.com/SEI-Pro/sei-pro, AGPL-3.0) é usado como referência, e trechos aproveitados dele mantêm a licença de origem, indicada no próprio arquivo.

Para quem for trabalhar no código da extensão: as orientações estão em `AGENTS.md` e na pasta `docs/`.
