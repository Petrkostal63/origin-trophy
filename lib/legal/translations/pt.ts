import type { LegalTranslation } from "./types.ts";

export const pt:LegalTranslation={
notice:"Esta é uma tradução para sua informação. Apenas as versões checa e inglesa são vinculativas; se divergirem, prevalece a checa.",
termsNotice:"Esta é uma tradução para sua informação. Apenas a versão inglesa é vinculativa, e é ela que se aceita ao enviar uma candidatura.",
original:"Ler a versão vinculativa",
privacy:String.raw`
# Política de privacidade

Em vigor a partir de 26 de outubro de 2026. Esta é uma tradução; prevalece a versão checa.

## 1. Responsável pelo tratamento

1.1. O responsável é **Petr Košťál**, empresário em nome individual registado ao abrigo da lei checa das atividades comerciais, número de identificação (IČO) **09724184**, estabelecimento em **Kněžská 28, 580 01 Šlapanov, República Checa** («nós»). Contacto para questões de dados pessoais: **office@origintrophy.com**.

1.2. Não nomeámos um encarregado da proteção de dados, pois não somos obrigados a fazê-lo.

1.3. Esta política explica que dados tratamos sobre si, porquê, com que fundamento jurídico, a quem os comunicamos e que direitos tem. Seguimos o Regulamento (UE) 2016/679 (RGPD) e a lei checa n.º 110/2019 sobre o tratamento de dados pessoais.

## 2. Que dados tratamos e porquê

| Finalidade | Dados | Fundamento jurídico | Conservação |
|---|---|---|---|
| Conta e início de sessão, verificação do e-mail, segurança | e-mail, hash da palavra-passe, dados de verificação, registos de segurança (por exemplo inícios de sessão falhados) | execução do contrato; interesse legítimo (segurança) | durante a vida da conta e 30 dias após o seu encerramento; registos de segurança no máximo 12 meses |
| Candidatura da empresa e revisão | nome e dados da empresa, país, setor, site oficial, nome e cargo do representante, verificação do domínio ou do e-mail profissional, logótipo aprovado, versão das condições aceites | execução do contrato (diligências pré-contratuais); interesse legítimo (verificar a autenticidade, prevenir abusos) | durante a listagem e 3 anos após o seu fim |
| Pagamentos | montante, data, estado do pagamento, identificadores Stripe, escalão de preço, reembolsos e litígios, dados de faturação; **não guardamos números de cartão, é a Stripe que os trata** | execução do contrato; obrigação legal (contabilidade, fiscalidade) | registos fiscais e contabilísticos 10 anos |
| Classificação e registo de auditoria | apoio, recálculos da classificação, decisões do operador | interesse legítimo (transparência, prevenção de fraude); obrigação legal | 10 anos após o pagamento a que o registo se refere |
| Apoio e reembolsos | conteúdo da mensagem, e-mail, detalhes do pedido | execução do contrato; interesse legítimo | 3 anos após a resolução |
| E-mails de serviço (verificação, pagamentos, segurança, estado da candidatura) | e-mail, conteúdo da mensagem, estado de entrega | execução do contrato; interesse legítimo | com a conta; registos de entrega no máximo 12 meses |
| Avisos de classificação a membros da empresa (ultrapassada, top três, primeiro lugar) | e-mail, nome da empresa, posição, estado de entrega | execução do contrato (informação sobre o serviço pago); pode ser desativado na conta | com a conta; registos de entrega no máximo 12 meses |
| Aviso ao domínio da empresa após aprovação automática | nome da empresa, domínio, data | interesse legítimo (evitar usurpação de identidade) | com o registo da candidatura |
| Inscrições de pessoas na classificação | nome público (muitas vezes um pseudónimo), país, área, confirmação de ter 18 anos e de agir por si, foto opcional com confirmação do direito de a usar e os seus dados técnicos (tipo, tamanho, soma de verificação), os teus envios e as decisões de revisão com os motivos | execução do contrato; interesse legítimo (moderação, prevenção de usurpação de identidade) | com a conta; a foto até ser substituída ou a conta ser encerrada; envios e decisões de revisão no registo de auditoria 10 anos a partir da decisão |
| Lista de espera | e-mail, se é empresa ou particular, nome da empresa opcional, idioma, data e texto do consentimento | **consentimento** | até à retirada do consentimento, no máximo 3 anos desde que foi dado; registo do cancelamento o tempo necessário para o comprovar |
| E-mails de marketing (novidades) | e-mail, preferências, data e texto do consentimento, estado de entrega | **consentimento separado** | até à retirada do consentimento |
| País do visitante mostrado na página inicial | a Cloudflare deduz o país a partir do endereço IP e é usado apenas para construir a resposta; **não o guardamos** | interesse legítimo | não conservado |
| Funcionamento e segurança do site | endereço IP, dados do dispositivo e do navegador, registos técnicos | interesse legítimo | no máximo 30 dias |

2.2. O consentimento de marketing é **separado** da conta e das mensagens de serviço e não é condição para usar o serviço. As mensagens de serviço, segurança e pagamento são necessárias ao funcionamento e não são desligadas ao cancelar o marketing.

2.3. Os dados da empresa, ou o nome público de um particular, são mostrados publicamente segundo as regras do quadro (nome, logótipo aprovado, país, setor, posição patrocinada e apoio). Os dados de início de sessão e de pagamento nunca são mostrados publicamente. Nos particulares, a identidade real nunca é mostrada, apenas o nome público escolhido. De uma pessoa é também mostrada a foto aprovada, se a adicionou; uma pessoa verifica cada nome e foto antes de serem mostrados.

2.4. Por favor, não introduza nos formulários categorias especiais de dados (por exemplo de saúde) nem dados desnecessários.

## 3. Quem recebe os dados

Partilhamos dados apenas com os prestadores de que precisamos para funcionar, ao abrigo de acordos de tratamento de dados.

| Destinatário | Função | Finalidade |
|---|---|---|
| **Cloudflare, Inc.** | subcontratante | alojamento da aplicação e da base de dados (base de dados na jurisdição da UE), proteção e entrega do site, DNS, dedução do país a partir do IP, avaliação assistida por IA das candidaturas de empresas (Workers AI: dados da empresa e texto do site, não o e-mail do requerente) |
| **Resend, Inc.** | subcontratante | envio de e-mails de serviço e da lista de espera |
| **Stripe** (Stripe Payments Europe, Ltd.) | subcontratante, e responsável independente pelas suas próprias obrigações (prevenção de fraude, regulação) | processamento de pagamentos, reembolsos, litígios |
| **Google Ireland Ltd.** (Google Workspace) | subcontratante | caixa de correio operacional e correspondência de apoio |
| Contabilista e consultor fiscal | subcontratante ou responsável independente | contabilidade e fiscalidade |
| Autoridades públicas | destinatário | quando a lei o exija |

Não vendemos dados pessoais.

3.2. **Transferências para fora da UE/EEE:** alguns prestadores (Cloudflare, Resend, Stripe, Google) podem tratar dados nos Estados Unidos. Baseamo-nos na decisão de adequação da Comissão Europeia (EU-US Data Privacy Framework) para prestadores certificados e, nos restantes casos, em cláusulas contratuais-tipo.

## 4. Conservação

4.1. Conservamos os dados apenas pelos prazos da tabela acima. Depois apagamo-los ou anonimizamo-los.

4.2. **Encerrar uma conta não apaga os registos que temos de manter por lei ou para defesa de direitos**, por exemplo registos contabilísticos e fiscais, registos de pagamentos, reembolsos e litígios, ou o registo de auditoria da classificação. Esses dados são mantidos de forma restrita, apenas para esse fim.

4.3. Conservamos os consentimentos e a sua retirada pelo tempo necessário para demonstrar que deu ou retirou o consentimento.

## 5. Os seus direitos

Tem direito de **acesso** aos seus dados, de **retificação**, de **apagamento** (exceto dados que temos de conservar), de **limitação** do tratamento, de **portabilidade** dos dados fornecidos com base num contrato ou consentimento, de **oposição** ao tratamento baseado no interesse legítimo e ao marketing direto, e de **retirar o consentimento** a qualquer momento (a retirada não afeta o tratamento anterior). Envie os pedidos para **office@origintrophy.com**. Normalmente respondemos no prazo de um mês e podemos pedir-lhe que confirme a sua identidade.

5.2. Pode cancelar os e-mails de marketing e a lista de espera através da ligação em cada mensagem. O cancelamento é gratuito e não afeta as mensagens de serviço.

5.3. Tem o direito de **apresentar reclamação a uma autoridade de controlo**: na República Checa, o Gabinete de Proteção de Dados Pessoais (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Praga 7, www.uoou.gov.cz, ou a autoridade do seu local de residência.

5.4. Não tomamos decisões baseadas exclusivamente em tratamento automatizado com efeitos jurídicos ou igualmente significativos. A classificação é calculada pela regra publicada a partir de pagamentos confirmados, não de uma avaliação sobre si. As candidaturas podem ser aprovadas automaticamente quando todas as verificações passam claramente; uma recusa é sempre decidida por uma pessoa, e pode pedir em office@origintrophy.com que uma pessoa reveja qualquer decisão automática.

## 6. Segurança

Protegemos os dados com medidas técnicas e organizativas: transporte cifrado, hashes de palavras-passe em vez de palavras-passe, acesso restrito do operador, mensagens verificadas dos prestadores de pagamento e e-mail, registos de auditoria e chaves secretas guardadas à parte do código. Informá-lo-emos de uma violação de segurança que o coloque em risco, como a lei exige.

## 7. Cookies

Usamos apenas cookies essenciais: início de sessão (ot_session), proteção de formulários (ot_csrf) e memorização do idioma escolhido (ot-language) e de se é empresa ou particular (ot-world). O seu navegador também guarda, no armazenamento local, se ligou os sons da interface. Não usamos cookies de análise nem de publicidade. Se alguma vez os introduzirmos, pediremos primeiro o seu consentimento.

## 8. Idade

O serviço destina-se a empresas e adultos. Só uma pessoa com mais de 18 anos pode criar uma conta individual, e não tratamos conscientemente dados de pessoas mais novas.

## 9. Alterações

Informá-lo-emos antecipadamente de uma alteração importante no site ou por e-mail. A versão em vigor é sempre publicada aqui com a sua data de entrada em vigor.
`,
policies:{
commercial:String.raw`
# Aviso comercial

Em vigor a partir de 26 de outubro de 2026. Prevalece a versão checa; esta é uma tradução.

## O que é o quadro patrocinado

O quadro de empresas do Origin Trophy é **visibilidade comercial paga**. A ordem é definida pelo apoio promocional elegível confirmado total que uma empresa pagou. Mais apoio significa uma posição patrocinada mais alta.

## O que uma posição não significa

- Não é uma avaliação da qualidade, solvência, fiabilidade ou sucesso de uma empresa.
- Não é uma recomendação independente nem um resultado competitivo.
- Os futuros resultados dos Origin Games e o troféu anual não se compram. Só o desempenho os decide.

## Como a ordem é calculada

- Só conta o apoio confirmado. Um pagamento ainda à espera de confirmação não conta.
- Em caso de empate, fica à frente a empresa que atingiu primeiro o seu montante atual. Se isso não decidir, decide o identificador interno da empresa.
- Os pagamentos reembolsados e estornados são retirados do apoio.

## Publicidade

A publicidade é separada do apoio ao quadro. Comprar publicidade nunca move uma empresa no quadro. O apoio ao quadro, a publicidade e os futuros Games são mantidos em registos separados.

## Operador

O Origin Trophy é operado por Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, República Checa. Contacto: office@origintrophy.com. Registado no Registo Comercial checo.
`,
preseason:String.raw`
# Regras da pré-temporada

Em vigor a partir de 26 de outubro de 2026. Prevalece a versão checa; esta é uma tradução.

## Quem pode participar

- Uma empresa com e-mail profissional verificado, dados verificados e uma pessoa com poderes para a representar.
- Cada candidatura é verificada antes do pagamento: é aprovada automaticamente quando todas as verificações automáticas passam claramente; caso contrário, decide uma pessoa. Sem aprovação, não é possível pagar.
- Só quem tem poderes para representar uma empresa pode candidatá-la, e é responsável pelos dados que envia.

## Entrada e montantes mínimos

| Ordem de entrada | Entrada mínima | Também |
|---|---|---|
| 1.ª a 10.ª empresa | 25 € | distintivo Founding Ten |
| 11.ª a 100.ª empresa | 50 € | |
| a partir da 101.ª empresa | 100 € | |

- O mínimo garante a entrada no quadro, não uma posição. A posição é decidida apenas pelo apoio confirmado total.
- A ordem de entrada segue o momento em que cada pagamento é confirmado.
- Vê o montante exato e as condições antes de pagar. Aplica-se a tabela de preços mostrada no momento do pagamento.

## Acrescentar apoio

Pode acrescentar apoio a qualquer momento. Por segurança, podem ser iniciados no máximo 3 reforços em 24 horas.

## Founding Ten

As dez primeiras empresas por ordem de entrada confirmada recebem o distintivo Founding Ten. Recompensa a ordem de entrada, nunca o montante, e não é uma posição no quadro. Se o pagamento de entrada for totalmente reembolsado ou se um litígio for perdido, o lugar termina como se a empresa nunca tivesse entrado: as empresas seguintes sobem, e a empresa pode voltar a entrar.

## O que é mostrado

O quadro mostra o nome, o país, o setor e o apoio confirmado da empresa. O logótipo só aparece depois de aprovado. Cada empresa tem a sua própria página e um cartão para partilhar.

## Alterações

Podemos alterar estas regras para pagamentos futuros e anunciaremos uma alteração antecipadamente no site. As novas regras nunca se aplicam retroativamente a pagamentos confirmados.
`,
refunds:String.raw`
# Reembolsos e cancelamento

Em vigor a partir de 26 de outubro de 2026. Prevalece a versão checa; esta é uma tradução.

## Quando abrem os pagamentos

Os pagamentos ainda não estão abertos. Estas condições aplicam-se a partir do momento em que os abrirmos. Antes de cada pagamento vê o montante e as condições.

## Para que serve um pagamento

A entrada e o apoio pagam um serviço de visibilidade. O serviço começa quando a empresa aparece no quadro, imediatamente após a confirmação do pagamento. As empresas compram no âmbito da sua atividade, pelo que não se aplica o prazo de livre resolução de 14 dias que a lei dá aos consumidores.

## Quando reembolsamos

- **Um pagamento feito por engano ou em duplicado:** escreva para office@origintrophy.com no prazo de 14 dias e reembolsamos na totalidade.
- **Um erro da nossa parte** (por exemplo, a empresa não apareceu no quadro depois de pagar): reembolsamos o pagamento na totalidade.
- Qualquer outro pedido é analisado individualmente.

Os reembolsos regressam pelo mesmo caminho por onde o dinheiro veio, através do prestador de pagamentos Stripe.

## O que um reembolso faz no quadro

- Um montante reembolsado ou estornado é retirado do apoio, e a empresa pode descer.
- Se toda a entrada for reembolsada, a empresa sai do quadro e perde o seu lugar entre as primeiras entradas (incluindo as Founding Ten). Pode voltar a entrar.
- O histórico de pagamentos e reembolsos fica nos nossos registos, como a contabilidade exige. Nunca é mostrado publicamente.

## Litígios bancários

Se uma empresa contestar um pagamento junto do seu banco, o apoio continua a contar até o litígio ser decidido. Se a empresa ganhar, o apoio é retirado. Escreva-nos primeiro; a maior parte das coisas resolve-se mais depressa assim.

## Contacto

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, República Checa, office@origintrophy.com. Registado no Registo Comercial checo.
`,
verification:String.raw`
# Verificação de empresas

Em vigor a partir de 19 de outubro de 2026. Prevalece a versão checa; esta é uma tradução.

## O que verificamos

- **O e-mail da conta:** confirmado através de uma ligação que enviamos.
- **Um e-mail profissional:** um endereço no domínio da empresa, confirmado através de uma ligação.
- **Os dados da empresa:** o nome, o país, o setor e outros dados da candidatura.
- **O direito de representar a empresa:** confirmado pela pessoa que envia a candidatura.

## Como as candidaturas são aprovadas

Cada candidatura passa primeiro por verificações automáticas. Quando todas passam claramente, a empresa é aprovada automaticamente. Quando não são conclusivas, decide uma pessoa: aprova a candidatura, devolve-a para alterações ou rejeita-a. O resultado é enviado por e-mail.

As verificações automáticas confirmam sobretudo que o requerente controla uma caixa de correio no domínio da empresa, que o domínio não é novo e o site funciona, e que o nome da empresa corresponde e mais ninguém o detém aqui. Para empresas checas comparamos os dados com o registo ARES. Para empresas noutros locais, o site da empresa tem de mostrar o seu nome e ainda o número de registo ou uma cópia dessa página no arquivo da internet com mais de seis meses. Uma IA também avalia o site. Só pode deixar passar uma candidatura ou enviá-la a uma pessoa; nunca substitui as outras verificações. Para isso transmitimos os dados da empresa da candidatura e o texto do seu site, não o e-mail do requerente. A IA funciona na Cloudflare (Workers AI); se mudarmos de prestador, diremos na política de privacidade. O número de aprovações automáticas por dia é limitado.

## O que os visitantes veem

A página de cada empresa indica em que se baseia a sua verificação:

- **Empresa verificada:** uma pessoa aprovou a candidatura.
- **Verificada no registo checo (ARES):** o registo ARES confirmou os dados da empresa checa; o requerente confirmou o seu direito de a representar, e verificámos automaticamente a sua caixa de correio no domínio da empresa.
- **Domínio verificado:** a empresa foi aprovada automaticamente com base no seu domínio e site de longa data, sem confirmação num registo nacional.

## O que a verificação significa e não significa

- Uma empresa verificada significa que a plataforma concluiu as suas verificações na medida descrita acima.
- Não é uma avaliação independente da qualidade, solvência ou desempenho.
- Uma caixa de correio verificada, por si só, não prova o direito de agir em nome de uma empresa. Por isso o requerente confirma-o sempre expressamente e, numa aprovação manual, uma pessoa também o avalia.

## Logótipos

Um logótipo só aparece publicamente depois de a empresa confirmar que pode ser mostrado e um revisor o aprovar. Até lá, só a empresa o vê.

## Quando algo está errado

Se verificarmos que os dados são falsos ou que alguém se candidatou sem ter direito, podemos rejeitar a candidatura ou retirar a empresa do quadro. Se a sua empresa apareceu sem o seu conhecimento, escreva para office@origintrophy.com.
`,
prohibited:String.raw`
# Setores e conteúdos proibidos

Em vigor desde 26 de outubro de 2026. Prevalece a versão checa; esta é uma tradução.

## Empresas que não podem entrar no quadro

- Bens ou serviços ilegais.
- A venda de armas ou explosivos.
- Drogas.
- Serviços para adultos ou sexuais.
- Jogos de azar sem licença.
- Esquemas de pirâmide ou marketing multinível e promessas de enriquecimento rápido.
- Serviços financeiros não registrados e venda de tokens cripto.
- Ódio ou extremismo.
- Produtos falsificados.
- Tudo o que viole sanções.

## Conteúdos que não podem aparecer em nomes, logotipos, textos e links

- Fazer-se passar por outra pessoa ou empresa.
- Marcas ou logotipos de terceiros sem direito.
- Conteúdo de ódio.
- Conteúdo explícito.
- Alegações enganosas.
- Links para malware ou phishing.

## O que fazemos

- Recusamos o pedido, ocultamos o perfil da empresa ou a retiramos do quadro.
- Se a empresa não violou estas regras, reembolsamos conforme a política de reembolso.
- Se removermos uma empresa por ter violado estas regras, o serviço termina e os seus pagamentos não são reembolsados, exceto a parte do serviço ainda não prestada quando a lei exigir reembolso.
- Se uma empresa contestar um pagamento junto ao banco, a regra da política de reembolso continua: o apoio conta até a disputa ser decidida e é retirado se a empresa ganhar.

## Como denunciar

Se vir uma empresa ou conteúdo que viole estas regras, escreva para office@origintrophy.com, o nosso ponto de contacto único nos termos do Regulamento dos Serviços Digitais da UE (em checo ou inglês). Indique a ligação da página, o que está errado e porquê, e o seu nome e e-mail. Confirmamos a receção e decidimos; se ocultarmos ou removermos algo, informamos a empresa do motivo e ela pode pedir uma reapreciação.
`,
},
terms:{
  title:"Condições de participação para empresas",
  lead:"Estas são as condições para enviar uma candidatura de empresa ao Origin Trophy. Estão escritas para serem lidas, não para serem saltadas. Aceitá-las é obrigatório sempre que uma candidatura é enviada ou reenviada para revisão.",
  sections:[
    {heading:"1. O que estas condições abrangem",points:[
      "Abrangem o envio de uma candidatura de empresa ao Origin Trophy para revisão e o reenvio de uma candidatura corrigida depois de um revisor ter pedido alterações.",
      "Enviar é um pedido de revisão. Não é uma aprovação.",
      "Enviar não compra nada, e não é cobrado qualquer pagamento ao enviar uma candidatura.",
      "Enviar não garante nem que a empresa será publicada nem qualquer posição em qualquer classificação do Origin Trophy."]},
    {heading:"2. Pelo que é responsável",points:[
      "A informação sobre a empresa na candidatura tem de ser exata.",
      "Tem de estar autorizado a enviá-la em nome da empresa que nela é indicada.",
      "Confirma ambas as coisas separadamente, na declaração do representante no formulário de candidatura. Estas condições não substituem essa declaração, que continua a ser obrigatória."]},
    {heading:"3. Revisão e publicação",points:[
      "Um revisor pode aprovar a candidatura, pedir-lhe alterações ou rejeitá-la.",
      "Depois de um revisor a aprovar, e apenas enquanto o estado de publicação, verificação e moderação da empresa o permitir, o Origin Trophy pode mostrar publicamente os dados de perfil aprovados da candidatura: o nome público, o país, o setor, a descrição e o site.",
      "Nada da candidatura é mostrado publicamente antes dessa aprovação.",
      "O logótipo da empresa não está abrangido aqui. Só é publicado ao abrigo da confirmação separada que dá ao carregá-lo, e só depois de um revisor aprovar esse ficheiro exato. Estas condições não acrescentam qualquer outro direito de usar o logótipo, o nome da empresa ou qualquer marca."]},
    {heading:"4. Classificação patrocinada",points:[
      "O Origin Trophy publica uma classificação patrocinada de empresas. A posição é ordenada pelo total atual de apoio promocional elegível confirmado: um total mais alto significa uma posição mais alta.",
      "Reembolsos, estornos, anulações e perda de elegibilidade retiram o apoio afetado desse total quando necessário, e a posição é recalculada a partir do que resta.",
      "As posições mudam à medida que mudam os totais das outras empresas. Nenhuma posição é garantida e nenhuma é permanente.",
      "Uma posição na classificação patrocinada é visibilidade comercial paga. Não é uma nota de qualidade, nem uma recomendação editorial, nem uma classificação de talento ou fama, nem o resultado de qualquer competição.",
      "Empresas e pessoas são classificações separadas e nunca são combinadas.",
      "O apoio pago nunca pode comprar um resultado nos Origin Games nem no troféu competitivo anual. Esses são separados da classificação patrocinada e não se compram."]},
    {heading:"5. Estas não são condições de pagamento",points:[
      "Enviar uma candidatura não cobra qualquer pagamento nem recolhe dados de pagamento ou de cartão.",
      "Antes de o Origin Trophy cobrar algo a uma empresa, mostra o preço aplicável e as condições separadas de pagamento, reembolso e cancelamento, que têm de ser aceites separadamente.",
      "Essas condições de pagamento, reembolso e cancelamento são separadas deste documento, e aceitar este documento não é aceitá-las."]},
    {heading:"6. O que fica registado quando aceita",points:[
      "A versão exata destas condições, o momento em que as aceitou, a candidatura para a qual foram aceites e a conta com que tinha sessão iniciada.",
      "Cada envio e cada reenvio regista a sua própria aceitação da versão em vigor nesse momento. Uma aceitação anterior nunca é reutilizada para um envio posterior.",
      "Se este documento mudar, a nova versão tem de ser aceite antes de uma candidatura poder ser enviada de novo. As candidaturas enviadas ao abrigo de uma versão anterior mantêm a versão com que foram efetivamente enviadas."]},
  ],
  outsideHeading:"O que fica fora deste documento",
  outsidePoints:[
    "As condições de pagamento, reembolso e cancelamento. São condições separadas e têm de ser mostradas e aceites antes de qualquer cobrança.",
    "As condições de privacidade e proteção de dados.",
    "A identidade do operador, os contactos e os procedimentos de resolução de litígios.",
    "Aceitar este documento não é aceitar nenhuma delas, e este documento não as define."],
},
};
