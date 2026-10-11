import { parseFlows } from "./parse.ts";
export const flowsPt=parseFlows("pt",`
signIn: Entrar
signUp: Criar conta
signOut: Sair
account: Conta
register: Cadastro
email: E-mail
password: Senha
signInTitle: Entre no Origin Trophy
signInIntro: Use o e-mail e a senha com que você se cadastrou.
signUpTitle: Crie sua conta no Origin Trophy
signUpIntro: Seu e-mail de login pode ser um endereço pessoal. O e-mail profissional da empresa, que é outro, você confirma depois, durante a candidatura de empresa.
passwordHint: Pelo menos 12 caracteres. O tamanho importa mais que os símbolos.
submitting: Processando…
retry: Tentar novamente
signInCta: Entrar
signUpCta: Criar conta
haveAccount: Já tem uma conta?
noAccount: Ainda não tem conta?
signUpAccepted: Confira sua caixa de entrada. Se esse endereço ainda não estiver cadastrado, uma confirmação está a caminho.
signUpNeutral: Respondemos da mesma forma, quer o endereço já esteja cadastrado ou não, para que esta página não sirva para descobrir quem tem conta.
signedOut: Você saiu da conta.
invalidCredentials: Essa combinação de e-mail e senha não foi aceita.
secondFactor: Código de verificação
secondFactorHint: O código de seis dígitos do seu aplicativo autenticador.
secondFactorWanted: Digite o código de verificação do seu aplicativo autenticador.
emailRequired: Digite o e-mail da sua conta.
passwordRequired: Digite sua senha.
passwordTooShort: Sua senha deve ter pelo menos 12 caracteres.
credentialsRejected: Esse e-mail ou senha não foi aceito. Use um e-mail válido e uma senha com pelo menos 12 caracteres.
genericFailure: Algo deu errado. Nada foi salvo.
rateLimited: Muitas tentativas. Aguarde um momento e tente novamente.
offline: Não foi possível alcançar o servidor. Verifique sua conexão e tente novamente.
verifyEmailTitle: Confirme seu e-mail
verifyEmailIntro: Abra o link de confirmação que enviamos. Você também pode colar aqui o código dessa mensagem.
verifyEmailCta: Confirmar e-mail
verifyEmailDone: O e-mail da sua conta está confirmado.
verifyEmailFailed: Esse link de confirmação é inválido, expirou ou já foi usado.
verifyEmailResend: Enviar nova confirmação
verifyEmailPending: O e-mail da sua conta ainda não está confirmado.
verifyEmailVerified: E-mail da conta confirmado
tokenLabel: Código de confirmação
forgotPassword: Esqueceu a senha?
forgotTitle: Redefina sua senha
forgotIntro: Digite o e-mail com que você se cadastrou. Se ele pertencer a uma conta, enviamos um link para escolher uma nova senha. O link funciona uma vez e expira em uma hora.
forgotCta: Enviar link de redefinição
resetRequested: Se esse endereço pertencer a uma conta, um link de redefinição está a caminho. Confira sua caixa de entrada e, se ele não estiver lá, a pasta de spam.
resetTitle: Escolha uma nova senha
resetIntro: Escolha uma nova senha para sua conta. Quando ela mudar, todas as sessões abertas serão encerradas.
resetCodeLabel: Código de redefinição
newPassword: Nova senha
resetCta: Salvar nova senha
resetDone: Sua senha foi alterada e todas as sessões foram encerradas. Entre com a nova senha.
resetInvalid: Este link não funciona mais: ele já foi usado, expirou ou foi substituído por um mais novo. Peça um novo.
resetRequestAgain: Pedir um novo link
mailDeferred: O envio de e-mails ainda não foi ativado, então nenhuma mensagem pode ser enviada neste momento. Isso é trabalho planejado, não um erro do seu lado.
accountTitle: Sua conta
accountEmail: E-mail da conta
accountWorkEmail: E-mail profissional da empresa
accountNotVerified: Não confirmado
accountVerified: Confirmado
joinTitleNew: Participe do Origin Trophy
joinIntroNew: Dois mundos de participantes, classificados separadamente e nunca misturados.
joinBusiness: Empresas
joinBusinessDesc: Companhias, marcas e organizações. Este é o caminho aberto agora.
joinBusinessCta: Iniciar uma candidatura de empresa
joinBusinessResume: Retomar sua candidatura de empresa
joinPeople: Pessoas
joinPeopleDesc: Indivíduos, criadores, atletas e figuras públicas. Em breve: a entrada de pessoas não está aberta e nada aqui pode ser iniciado ainda.
joinPeopleBadge: Em breve
joinSignInFirst: Entre na sua conta para iniciar uma candidatura de empresa.
joinVerifyFirst: Confirme o e-mail da sua conta antes de iniciar uma candidatura de empresa.
joinBusinessChanges: Concluir as alterações pedidas pela equipe de revisão
joinBusinessView: Ver sua candidatura de empresa enviada
joinChangesNote: A equipe de revisão pediu alterações antes de esta candidatura poder avançar.
joinSubmittedNote: Esta candidatura foi enviada. Abra-a para ver o estado atual.
applicationTitle: Candidatura de empresa
applicationIntro: Salva conforme você avança. Você pode fechar esta página e voltar depois.
legalName: Razão social da empresa
legalNameHint: Exatamente como registrada.
registrationNumber: Número de registro da empresa
registrationNumberHint: O identificador sob o qual a empresa está registrada, exatamente como consta no registro.
displayName: Nome público de exibição
displayNameHint: Como a empresa aparece no ranking.
domain: Domínio oficial da empresa
domainHint: Só o domínio, por exemplo example.com. Se você colar um endereço completo, removemos https://, www. e o caminho para você.
workEmail: E-mail profissional nesse domínio
workEmailHint: Deve ser uma caixa do domínio acima. É separado do seu e-mail de login.
country: País principal
countryHint: Código de país de duas letras, por exemplo CZ.
sector: Setor
website: Site
websiteHint: O endereço completo, por exemplo https://www.example.com. Se você omitir https://, nós o adicionamos.
summary: Descrição pública curta
summaryHint: Opcional. Exibida no perfil público depois de aprovada.
attestation: Tenho autorização para representar esta empresa e os dados acima são exatos.
attestationRecorded: Declaração do representante registrada
attestationNeedsDetails: Preencha os dados obrigatórios da empresa antes de confirmar isto.
attestationWithdrawn: Os dados cobertos pela declaração foram alterados, por isso ela foi retirada. Confirme-a novamente.
saveDraft: Salvar rascunho
saved: Rascunho salvo
savedAt: Último salvamento
resumed: Sua candidatura salva foi retomada.
conflict: Esta candidatura foi alterada em outro lugar. Recarregue para obter a versão mais recente antes de salvar de novo.
reload: Recarregar
missing: Ainda falta:
fieldInvalid: Verifique este campo.
claimTitle: Confirme o e-mail profissional da empresa
claimIntro: O status de empresa vem de provar que você consegue ler uma caixa de e-mail no domínio da empresa. Seu e-mail de login não basta, e confirmá-lo não confirma a empresa.
claimSend: Enviar confirmação para o e-mail profissional
claimSent: Confirmação na fila para o e-mail profissional.
claimPending: Confirmação pendente
claimVerified: E-mail profissional confirmado
claimUnverified: Ainda não confirmado
claimManual: Revisão manual solicitada
claimNeedsEmail: Digite primeiro o domínio da empresa e um e-mail profissional nele.
claimVerifyTitle: Confirme o e-mail profissional da empresa
claimVerifyCta: Confirmar e-mail profissional
claimVerifyDone: O e-mail profissional da empresa está confirmado.
claimVerifyFailed: Esse link de confirmação é inválido, expirou ou já foi usado. Peça um novo na candidatura.
manualTitle: Não dá para usar o caminho automático?
manualIntro: Algumas empresas não conseguem receber uma confirmação no domínio informado: uma caixa compartilhada que ninguém lê, um domínio que não recebe e-mails externos, equipe em outro domínio. Descreva a situação e a equipe de revisão a analisará. É um pedido, não uma aprovação, e por si só não concede nada.
manualReason: Por que a confirmação automática não pode funcionar
manualCta: Solicitar revisão manual
manualDone: Revisão manual solicitada. A equipe de revisão entrará em contato.
manualTooShort: Descreva a situação em pelo menos 20 caracteres.
submitTitle: Enviar para revisão
termsTitle: Condições de participação de empresas
termsLead: Enviar uma candidatura exige aceitar as condições de participação de empresas vigentes. Esse aceite é separado da declaração do representante e de qualquer confirmação sobre o logotipo.
termsReadLink: Ler as condições de participação de empresas (abre em uma nova aba)
termsVersionLabel: Versão
termsRequired: Leia e aceite as condições de participação de empresas antes de enviar.
submitNeedsTerms: Aceite as condições de participação de empresas antes de enviar.
submitTermsStale: As condições de participação de empresas mudaram enquanto esta página estava aberta. Recarregue a página, leia a versão atual e aceite-a antes de enviar.
submitIntro: Ao enviar, esta candidatura vai para a equipe de revisão. É criado o registro da empresa, você passa a ser o proprietário e o e-mail profissional confirmado é registrado como sua prova para esta empresa.
submitCta: Enviar candidatura
submitDone: Candidatura enviada. A equipe de revisão vai analisá-la.
submitBlocked: Conclua a candidatura e confirme o e-mail profissional antes de enviar.
submitIncomplete: Ainda faltam alguns dados obrigatórios.
submitNeedsAttestation: Confirme a declaração do representante antes de enviar.
submitNeedsWorkEmail: Confirme o e-mail profissional da empresa antes de enviar.
submitDomainTaken: Outra empresa já está registrada neste domínio. Fale com o suporte se for a sua.
submitNameTaken: Esse nome público já está em uso. Escolha outro.
changesTitle: A equipe de revisão pediu alterações
changesLead: A equipe de revisão analisou esta candidatura e pediu alterações antes de ela poder avançar.
changesNotesLabel: O que a equipe de revisão pediu
changesWhatNow: Corrija os dados abaixo e envie a candidatura de volta para revisão. Nada é publicado enquanto ela estiver aberta.
changesLockedFields: O domínio da empresa e o e-mail profissional confirmado ficam fixos depois que o registro da empresa existe, por isso aparecem abaixo mas não podem ser editados. Corrija todo o resto e envie de volta.
fieldLocked: Fixo após o envio: não pode ser editado.
claimLocked: O domínio da empresa e o e-mail profissional não podem ser alterados depois que a candidatura foi enviada.
resubmitCta: Enviar de volta para revisão
resubmitDone: Enviada de volta para revisão.
submittedTitle: Enviada para revisão
submittedLead: Esta candidatura foi enviada e aguarda revisão.
submittedIntro: Esta candidatura foi enviada e não pode mais ser editada aqui. A equipe de revisão decide o que acontece em seguida. Se ela pedir alterações, esta página será reaberta com exatamente o que foi pedido, e você poderá corrigir e enviar de volta.
submittedCompany: Registro da empresa
alreadySubmitted: Esta candidatura já foi enviada, então não pode mais ser alterada aqui.
brandTitle: Logotipo da empresa
brandIntro: Envie o logotipo que o ranking deve mostrar. A equipe de revisão o confere antes de ele aparecer em qualquer lugar público, e nada é exibido publicamente até que ela o aprove.
brandNotYetTitle: Logotipo da empresa
brandNotYet: O logotipo pertence ao registro da empresa, então esta seção abre depois que a candidatura for enviada.
brandNone: Nenhum logotipo enviado ainda.
brandStatePending: Aguardando revisão
brandStateApproved: Aprovado
brandStateRejected: Não aceito
brandStateSuperseded: Substituído
brandPendingNote: Este logotipo aguarda a equipe de revisão. Enquanto aguarda, ele não é exibido publicamente.
brandApprovedNote: Este logotipo está aprovado e pode ser exibido nos espaços públicos do Origin Trophy.
brandRejectedNote: A equipe de revisão não aceitou este logotipo. Leia o que ela disse e envie um substituto.
brandRejectedLabel: O que a equipe de revisão disse
brandLivePrefix: Publicado atualmente:
brandReplacingNote: Seu logotipo publicado continua no ar enquanto este substituto é revisado.
brandChoose: Escolher um arquivo de imagem
brandLimits: PNG, JPEG ou WebP. Até 256 KB, entre 64 e 4096 pixels em cada lado.
brandSelected: Selecionado:
brandPermissionLabel: Sua confirmação
brandPermissionRequired: Confirme a declaração antes de enviar.
brandSubmitCta: Enviar logotipo para revisão
brandReplaceCta: Substituir e enviar para revisão
brandSubmitted: Logotipo enviado. A equipe de revisão vai analisá-lo.
brandPreviewAlt: O logotipo enviado para esta empresa
brandNoFile: Escolha primeiro um arquivo de imagem.
brandTooLarge: Esse arquivo tem mais de 256 KB. Exporte uma versão menor e tente novamente.
brandUnsupported: Esse arquivo não é uma imagem PNG, JPEG ou WebP. Arquivos SVG não são aceitos.
brandMalformed: Não foi possível ler esse arquivo como imagem.
brandTooSmall: Essa imagem tem menos de 64 pixels em um dos lados.
brandTooManyPixels: Essa imagem tem mais de 4096 pixels em um dos lados.
brandStale: Esta página está desatualizada. Recarregue-a e leia a declaração de novo antes de enviar.
brandConflict: O logotipo desta empresa mudou em outro lugar. Recarregue antes de enviar de novo.
brandStorageDown: O armazenamento de logotipos não está disponível neste momento. Nada foi salvo; tente novamente em instantes.
paymentTitle: Etapa de pagamento
paymentJoinNote: Uma empresa aprovada paga na página da sua candidatura. Os pagamentos estão em modo de teste até que os termos de pagamento finais sejam publicados: nenhum dinheiro real é cobrado ainda.
paymentNotYet: A etapa de pagamento pertence ao registro da empresa, então ela abre depois que a candidatura for enviada e aprovada pela equipe de revisão.
paymentStateUnavailable: Indisponível
paymentUnavailable: Não foi possível ler agora a etapa de pagamento desta empresa. Por isso esta página não consegue dizer se ela está aberta, o que ainda seria necessário ou o que o seu papel poderia fazer com ela. Nada foi alterado, pedido ou cobrado. Recarregue a página; se continuar falhando, fale com o suporte.
paymentStateLocked: Bloqueada
paymentStateUnlocked: Liberada
paymentLockedIntro: É aqui que o pagamento de entrada da empresa será feito depois que a equipe de revisão aprovar a candidatura. Ainda não está aberto.
paymentUnlockedIntro: A equipe de revisão aprovou esta empresa, então a etapa de pagamento está liberada para ela.
paymentLockedWhy: O que ainda falta
paymentBlockerApplicationMissing: Esta empresa não tem registro de candidatura. Fale com o suporte.
paymentBlockerNotAccepted: A equipe de revisão ainda não aprovou esta candidatura.
paymentBlockerCompanyNotVerified: Esta empresa não está em estado verificado.
paymentBlockerParticipantMissing: Esta empresa não tem registro de participante. Fale com o suporte.
paymentBlockerNotBusiness: O registro de participante desta empresa não é de um participante empresa.
paymentBlockerParticipantNotActive: O registro de participante desta empresa não está ativo e verificado.
paymentBlockerUnknown: O servidor não liberou a etapa de pagamento desta empresa.
paymentGapsTitle: O que ainda está limitado do nosso lado
paymentNoAmount: O preço de entrada é mostrado aqui quando a etapa estiver aberta para esta empresa.
paymentRoleReadOnly: Seu papel nesta empresa é Leitor, somente leitura: apenas um Proprietário ou um Administrador pode pagar por esta empresa.
paymentRoleMayPayLocked: Seu papel nesta empresa é Proprietário ou Administrador, o papel que um pagamento exige. Ele não desbloqueia nada por si só: a etapa continua fechada para esta empresa até que a equipe de revisão a aprove.
paymentRoleMayPayUnlocked: Seu papel nesta empresa é Proprietário ou Administrador, então você pode pagar por esta empresa.
paymentNothingCreated: Nada é cobrado até que você confirme o pagamento na página do provedor de pagamento, e a sua vaga só aparece depois que o provedor o confirmar.
unauthorized: Você precisa estar conectado para fazer isso.
emailUnverifiedGate: Confirme primeiro o e-mail da sua conta.
stateDraft: Não enviada
stateSubmitted: Aguardando revisão
stateUnderReview: Em revisão
stateChangesRequested: Alterações solicitadas
stateAccepted: Aceita
stateRejected: Não aceita
fieldInvalidDomain: Digite apenas o domínio da empresa, por exemplo example.com.
fieldInvalidWebsite: Digite um endereço web completo, por exemplo https://www.example.com.
claimAlreadyVerified: O e-mail profissional neste domínio já está confirmado. Você não precisa confirmá-lo de novo.
claimVerifiedField: Confirmado. Se você alterar, o e-mail profissional terá de ser confirmado de novo.
claimEditedReverify: O domínio da empresa ou o e-mail profissional mudou depois de confirmado. Salve o rascunho e confirme o e-mail profissional de novo antes de enviar.
claimEditedSaveFirst: Salve primeiro o rascunho. A confirmação é enviada para o e-mail profissional salvo.
submitNeedsReverify: O domínio da empresa ou o e-mail profissional mudou depois de confirmado. Confirme o e-mail profissional de novo antes de enviar.
paymentGapLive: Os pagamentos estão em modo de teste: nenhum dinheiro real é cobrado ainda. Os pagamentos reais serão abertos quando os termos de pagamento finais forem publicados e ativados.
paymentGapProvider: O provedor de pagamento ainda não está conectado a este site, então um checkout não pode ser aberto.
paymentGapTermsDraft: Os termos de pagamento são um rascunho para revisão jurídica. Uma empresa os aceita para um pagamento de teste; os termos finais serão exibidos e aceitos novamente antes de qualquer pagamento real.
checkoutQuoteUnavailable: Não foi possível ler o preço agora, então o pagamento não pode ser aberto. Recarregue a página em instantes.
checkoutSettling: Um checkout desta empresa terminou sem pagamento confirmado. Se foi pago, a confirmação do provedor ainda está a caminho e a entrada aparecerá aqui quando chegar; caso contrário, um novo pagamento poderá ser iniciado depois das
checkoutTitle: Sua entrada
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: Padrão
checkoutMinimum: Mínimo para o seu nível
checkoutFoundingOpen: Vagas Founding Ten ainda não ocupadas por um pagamento confirmado
checkoutAmountLabel: Valor em euros
checkoutAmountHint: No mínimo o valor mínimo. O valor inteiro conta como apoio: um total confirmado mais alto dá uma posição patrocinada mais alta. Não é um prêmio nem uma avaliação de qualidade.
checkoutTermsTitle: Termos de pagamento (rascunho para revisão jurídica)
checkoutMethods: Cartão, Apple Pay ou Google Pay, na página segura da Stripe. Modo de teste: nenhum dinheiro real é cobrado.
checkoutPay: Continuar para o pagamento seguro
checkoutResume: Já existe um pagamento aberto para esta empresa, que mantém o preço até as
checkoutResumeCta: Continuar esse pagamento
checkoutWorking: Abrindo a página de pagamento segura…
checkoutProcessing: Obrigado. O provedor de pagamento ainda não confirmou o pagamento – voltar a esta página não é uma confirmação. Este é um pagamento de teste: depois de confirmado, ele é registrado só para teste e nunca aparece no ranking público.
checkoutCancelled: O checkout foi fechado sem pagamento, então nada foi cobrado. A vaga desta empresa continua reservada até o horário abaixo; continue o pagamento para usá-la.
checkoutEntered: O pagamento de entrada desta empresa está confirmado.
checkoutClosed: A campanha está encerrada, então nenhuma entrada pode ser paga agora.
checkoutPricingMissing: Ainda não há preço configurado, então nenhuma entrada pode ser paga agora.
checkoutErrorAmount: Digite um valor em euros, por exemplo 25 ou 25.50.
checkoutErrorBelowMinimum: O valor está abaixo do mínimo para o seu nível.
checkoutErrorTooLarge: O valor está acima do que um único pagamento comporta.
checkoutErrorTerms: Aceite os termos de pagamento para continuar.
checkoutErrorStale: Os termos de pagamento mudaram. Recarregue a página, leia-os novamente e aceite a versão atual.
checkoutErrorQuoteChanged: A última vaga ao preço anterior foi ocupada enquanto você decidia, então o mínimo mudou. Confira o novo mínimo e continue.
checkoutErrorProvider: O provedor de pagamento não respondeu. Nada foi cobrado; tente novamente em instantes.
checkoutErrorUnavailable: Os pagamentos não podem ser abertos neste site agora. Nada foi cobrado.
checkoutErrorForbidden: Somente um Proprietário ou um Administrador desta empresa aprovada pode pagar por ela.
checkoutErrorEntered: O pagamento de entrada desta empresa já está confirmado.
checkoutErrorGeneric: Algo deu errado. Nada foi cobrado.
checkoutErrorRateLimited: Muitas tentativas em pouco tempo. Nada foi cobrado; aguarde alguns minutos e tente novamente.
checkoutErrorTooMany: Esta empresa iniciou hoje três tentativas de checkout que não terminaram em pagamento confirmado. Nada foi cobrado; uma nova poderá ser iniciada amanhã. Pagamentos bem-sucedidos não contam para este limite.
checkoutReentry: Um pagamento desta empresa foi revertido por uma contestação bancária decidida contra ela, então um novo checkout precisa antes da nossa aprovação. Um operador a concede manualmente; nada foi cobrado e nada está reservado para esta empresa.
checkoutErrorReentry: Um novo checkout não pode começar até aprovarmos o retorno desta empresa após a contestação bancária. Nada foi cobrado.
checkoutErrorSettling: Um checkout desta empresa ainda pode estar sendo confirmado. Nada de novo foi iniciado; recarregue a página daqui a pouco.
topupTitle: Adicionar apoio
topupIntro: Sua empresa já tem a sua entrada. Um reforço adiciona mais apoio promocional: um total confirmado mais alto dá uma posição patrocinada mais alta. Isso é visibilidade comercial – não é uma avaliação de qualidade, um prêmio nem um resultado oficial dos Games ou do Trophy, e nada disso pode ser comprado.
topupCurrent: Apoio confirmado atual
topupCurrentRank: Posição atual no ranking de teste
topupMinimum: Reforço mínimo
topupAmountLabel: Valor personalizado em euros
topupAmountHint: No mínimo o valor mínimo. Só contam pagamentos confirmados, e um reembolso ou uma contestação perdida retira apenas o apoio daquele pagamento.
topupPresetsLabel: Escolha um valor
topupSuggested: Sugerido
topupDisputeOpen: Há uma contestação aberta em um dos pagamentos desta empresa, então nenhum reforço pode começar até que seja decidida. Nada foi cobrado.
topupPreviewTitle: Efeito provisório deste reforço
topupProvisional: Provisório: calculado agora a partir do apoio confirmado de outras empresas. Sua posição só é definida quando o pagamento é confirmado, e o apoio de outras empresas pode mudar até lá.
topupProposed: Reforço proposto
topupAfter: Apoio se confirmado
topupRankNow: Posição agora
topupRankAfter: Posição se confirmado
topupNotListed: Fora do ranking: esta empresa não está elegível a uma posição no momento, então nenhuma posição é mostrada.
topupNoPosition: ainda nenhuma
topupPreviewWorking: Calculando o efeito provisório…
topupPreviewUnavailable: Não foi possível calcular o efeito provisório agora. Você ainda pode pagar; nada disso altera o valor.
topupNoEntry: Os reforços ficam disponíveis quando o pagamento de entrada desta empresa for confirmado. Ainda não há entrada à qual adicionar apoio.
topupDisabled: Os reforços estão desativados para esta campanha.
topupClosed: A campanha está encerrada, então nenhum reforço pode ser pago agora.
topupPricingMissing: Não há configuração de preço disponível, então nenhum reforço pode ser pago agora.
topupUnavailable: Não foi possível ler os termos do reforço agora. Recarregue a página em instantes.
topupSettling: Um checkout de reforço desta empresa terminou sem pagamento confirmado. Se foi pago, a confirmação do provedor ainda está a caminho e o apoio aparecerá aqui quando chegar; caso contrário, um novo reforço poderá ser iniciado depois das
topupResume: Já existe um reforço aberto para esta empresa, que mantém seus termos até as
topupResumeCta: Continuar esse reforço
topupPay: Continuar para o pagamento seguro do reforço
topupProcessing: Obrigado. O provedor de pagamento ainda não confirmou o reforço – voltar a esta página não é uma confirmação, e nenhuma posição muda até que seja confirmado. Este é um pagamento de teste: é registrado só para teste e nunca aparece no ranking público.
topupCancelled: O checkout do reforço foi fechado sem pagamento, então nada foi cobrado. Ele continua aberto até o horário abaixo; continue-o para usá-lo.
topupViewerOnly: Seu papel nesta empresa é Leitor, somente leitura: apenas um Proprietário ou um Administrador pode adicionar apoio.
topupErrorBelowMinimum: O valor está abaixo do reforço mínimo.
topupErrorNoEntry: Esta empresa não tem entrada confirmada à qual adicionar apoio.
topupErrorDisabled: Os reforços estão desativados para esta campanha. Nada foi cobrado.
topupErrorQuoteChanged: Os termos do reforço mudaram enquanto você decidia. Confira-os e continue.
topupErrorPendingDiffers: Já existe um reforço de outro valor aberto para esta empresa, então nada de novo foi iniciado e nada foi cobrado. O valor abaixo é o desse reforço aberto; continue-o ou espere até que expire para iniciar outro valor.
topupErrorTooMany: Esta empresa iniciou hoje três tentativas de checkout (entrada e reforços juntos) que não terminaram em pagamento confirmado. Nada foi cobrado; uma nova poderá ser iniciada amanhã. Pagamentos bem-sucedidos não contam para este limite.
topupErrorDisputeOpen: Há uma contestação aberta em um dos pagamentos desta empresa, então nenhum reforço pode começar até que seja decidida. Nada foi cobrado.
topupDailyCap: Esta empresa atingiu o limite diário de reforços: em qualquer período de 24 horas, contam os reforços pagos, ainda abertos ou em confirmação. O limite protege contra testes de cartão. Nada foi cobrado. Um novo reforço poderá ser iniciado quando um anterior tiver mais de 24 horas, ou peça ao suporte uma exceção temporária.
topupErrorDailyCap: Esta empresa atingiu o limite diário de reforços (pagos, abertos ou em confirmação nas últimas 24 horas), que protege contra testes de cartão. Nada foi cobrado. Um novo reforço poderá ser iniciado quando um anterior tiver mais de 24 horas, ou peça ao suporte uma exceção temporária.
topupLeftOne: Resta 1 reforço hoje
topupLeftMany: Restam {n} reforços hoje
topupLeftNone: Não restam reforços hoje
signUpUnavailable: O registo está temporariamente indisponível. Tenta novamente mais tarde.
verificationMailDeferred: A tua conta foi criada, mas não foi possível enviar o email de confirmação neste momento. Inicia sessão e pede uma nova confirmação na tua conta.
`);
