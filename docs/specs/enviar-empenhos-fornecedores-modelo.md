# Send material empenhos to the suppliers: e-mail model

**Sections**: Text · Fields · Rules · Settings

Continuation of `enviar-empenhos-fornecedores.md`. Text of the user, last changed on 24/12/2026.

## Text

The first line is the subject.

> IFTO - Campus Palmas - {empenhos} - {empresa}
>
> Prezado fornecedor,
>
> Encaminhamos em anexo {osEmpenhos} para o fornecimento do {material} {contratacao}. Processo SEI nº {processo}.
>
> ATENÇÃO À DESCRIÇÃO DO MATERIAL
> - Desconsidere a descrição dos itens {naNota}.
> - Forneça o material conforme a descrição, a marca e o modelo {descricaoValida}.
>
> Pedimos que confirme o recebimento respondendo para {resposta}.
>
> PRAZO
> - Entrega em {prazo}.
> - O atraso sem justificativa sujeita a empresa às sanções do Termo de Referência e da Lei nº 14.133/2021.
>
> ENTREGA
> - Local: Instituto Federal do Tocantins (IFTO), Campus Palmas - Almoxarifado
> - Endereço: Quadra 310 Sul, Av. LO 05, s/n, esquina com a Av. NS 10, Plano Diretor Sul, Palmas/TO, CEP 77.021-090
> - Portão de carga e descarga: Av. LO 07, https://maps.app.goo.gl/jNR1FB4KTUyYkeAt6
> - Horário: dias úteis, das 8h às 12h, ou à tarde com agendamento prévio
> - Contato do almoxarifado: {contato}
>
> NOTA FISCAL
> - Emitir para: IFTO - Campus Palmas, CNPJ 10.742.006/0003-50
> - Se possível, informe na nota fiscal: {empenhos}, processo SEI nº {processo}
>
> DÚVIDAS SOBRE O MATERIAL
> {areas}
>
> As demais condições de fornecimento estão {condicoes}.
>
> Anexos: {anexos}.
>
> Atenciosamente,
> {assinatura}

## Fields

| Field | Filled with | When empty |
| --- | --- | --- |
| `{empenhos}` | "Nota de Empenho nº X" or "Notas de Empenho nº X e Y" | the e-mail does not open |
| `{osEmpenhos}` | the same with the article: "a Nota de Empenho nº X", "as Notas de Empenho nº X e Y" | the e-mail does not open |
| `{naNota}` | "na Nota de Empenho" or "nas Notas de Empenho" | never empty |
| `{empresa}`, `{processo}` | company of the empenho PDF; number of the open process | never empty |
| `{material}` | "material registrado na Ata de Registro de Preços nº X", "… nas Atas de Registro de Preços nº X e Y" | ata known but not attached: still named. No ata known: "material" |
| `{contratacao}` | "do Pregão Eletrônico SRP nº X"; in a dispensa, "da Dispensa Eletrônica nº X" | never empty |
| `{descricaoValida}` | "da Ata de Registro de Preços e a proposta aceita na fase de julgamento"; in a dispensa, "do Termo de Referência e da proposta aceita" | never empty |
| `{pregao}` | the number: Edital or empenho description (dispensa: empenho description or Aviso); can be typed | the e-mail does not open |
| `{prazo}` | "30 (trinta) dias, contados do recebimento deste e-mail, em remessa única, conforme o item 5.1 do Termo de Referência" | the e-mail does not open |
| `{resposta}` | e-mail of the almoxarifado and of the unit that is sending, "a@… e b@…"; the same address only once | the sentence is removed |
| `{contato}` | settings, already filled in with the landline and the e-mail of the sector | the line is removed |
| `{areas}` | "- Gerência de Infraestrutura e Serviços: a@…", one line per area, each with its hyphen; area not read: "- Área requisitante: a@…" | no e-mail: the block is removed |
| `{condicoes}` | "no Edital e no Termo de Referência, em anexo", with only what is ticked; dispensa: "no Aviso de Dispensa e no Termo de Referência, em anexo", with only what is ticked | none ticked: "no Edital e no Termo de Referência da licitação"; dispensa: "no Aviso de Dispensa e no Termo de Referência" |
| `{anexos}` | everything ticked, with the SEI number: "Nota de Empenho nº X (SEI 3437132)" | never empty |
| `{assinatura}` | settings | the name of the unit |

## Rules

- In a dispensa, a model the person changed has the words "do Pregão Eletrônico SRP nº {pregao}" and "da Ata de Registro de Preços e a proposta aceita na fase de julgamento" replaced by `{contratacao}` and `{descricaoValida}` before the fields are filled. "pregão" still written in it: notice "O texto cita pregão. Confira." `{anexos}` also has "Proposta (SEI X)" and "Aviso de Dispensa (SEI X)".
- **`{prazo}`:** days as written in the Termo de Referência ("dias úteis" included), then "contados do recebimento deste e-mail", then "em remessa única" only if the Termo says so, then the item number. Deadline counted from something else (signature of the contract, order of supply only): the words of the Termo are kept, with the yellow notice "Confira o prazo de entrega." Typed by the person: the text is used as typed.
- Each sentence is one line, with no line break inside it. Blank lines only between blocks. A block without lines loses its title too.
- "Campus Palmas" always with a capital letter; "campus" alone in lower case. No italics: the SEI sends plain text only.
- Contact that comes filled in: only the landline and the e-mail of the sector, which are public. Names and mobile numbers are typed by the person in the settings: they never go into the code, tests or docs. The signature starts empty.
- Not to be put back (user, 24/12/2026): the paragraph on asking for more time, assembly at the company's cost, the invoice going with the goods, "the empenho replaces the contract", and any explanation of why the empenho description differs.

## Settings

Section "Enviar empenhos aos fornecedores": Automática / Sempre / Desligada, model, e-mail of the almoxarifado (comes with "almoxarifado.palmas@ifto.edu.br"), contact (comes with "(63) 3236-4011, almoxarifado.palmas@ifto.edu.br"), signature, e-mails kept per requesting area (with a way to erase each one). Option names: `enviarEmpenhos` (automatica, sempre, desligada), `empenhoEmailModelo`, `empenhoEmailAlmoxarifado`, `empenhoContato`, `empenhoAssinatura`, `empenhoAreas` (area → e-mails).
