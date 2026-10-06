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
paymentJoinNote: O pagamento não está aberto. Uma empresa aprovada vê a etapa de pagamento ser liberada na página da candidatura, mas o checkout não foi construído e as condições de pagamento, reembolso e cancelamento não são definitivas, então nenhum pagamento pode ser iniciado e nada neste site coleta dados de cartão.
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
paymentGapsTitle: Por que o pagamento ainda não pode ser concluído
paymentGapCheckout: O checkout ainda não foi construído. Nenhum pagamento pode ser iniciado, nenhum dado de cartão é coletado em lugar algum e nada nesta página cobra dinheiro.
paymentGapTerms: As condições de pagamento, reembolso e cancelamento ainda não foram finalizadas. O Origin Trophy não cobrará nenhuma empresa antes de elas existirem e você as aceitar.
paymentNoAmount: Nenhum preço é mostrado aqui de propósito: o nível de entrada é calculado pelo servidor quando o checkout for construído, e informar um valor antes disso não seria vinculante.
paymentRoleReadOnly: Seu papel nesta empresa é Leitor, somente leitura. Iniciar um pagamento ficará restrito a um Proprietário ou Administrador, e nem isso bastará: a etapa desta empresa precisa ser liberada pela aprovação da equipe de revisão, e o pagamento precisa estar aberto do nosso lado.
paymentRoleMayPayLocked: Seu papel nesta empresa é Proprietário ou Administrador, o papel que um pagamento exigirá. Ele não libera nada por si só: a etapa fica fechada para esta empresa até a equipe de revisão aprovar, e fechada para todos os papéis até lá. O pagamento também precisa estar aberto do nosso lado, e não está.
paymentRoleMayPayUnlocked: Seu papel nesta empresa é Proprietário ou Administrador, o papel que um pagamento exigirá. Isso ainda não significa que um pagamento possa ser feito: a aprovação da empresa é apenas uma das condições, e as listadas acima são nossas e ainda não foram cumpridas.
paymentNothingCreated: Nada foi pedido, cobrado ou reservado, e esta página não criou nem prometeu nenhuma posição no ranking.
unauthorized: Você precisa estar conectado para fazer isso.
emailUnverifiedGate: Confirme primeiro o e-mail da sua conta.
languageSaveFailed: Você entrou na conta, mas não foi possível salvar o idioma dos seus e-mails. Tente novamente ou
languageSaveContinue: continue para sua conta
languageSaveRetryCta: Tentar salvar o idioma novamente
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
`);
