import { parseFlows } from "./parse.ts";
export const flowsKo=parseFlows("ko",`
signIn: 로그인
signUp: 계정 만들기
signOut: 로그아웃
account: 계정
register: 가입
email: 이메일
password: 비밀번호
signInTitle: Origin Trophy에 로그인
signInIntro: 가입할 때 사용한 이메일과 비밀번호를 입력하세요.
signUpTitle: Origin Trophy 계정 만들기
signUpIntro: 로그인용 이메일은 개인 주소여도 됩니다. 회사의 업무용 이메일은 따로, 나중에 기업 신청 과정에서 확인합니다.
passwordHint: 12자 이상. 기호보다 길이가 더 중요합니다.
submitting: 처리 중…
retry: 다시 시도
signInCta: 로그인
signUpCta: 계정 만들기
haveAccount: 이미 계정이 있나요?
noAccount: 아직 계정이 없나요?
signUpAccepted: 받은편지함을 확인하세요. 이 주소가 아직 등록되지 않았다면 확인 메일이 발송되고 있습니다.
signUpNeutral: 주소가 이미 등록되어 있든 아니든 똑같이 응답하므로, 이 페이지로는 누가 계정을 가지고 있는지 알아낼 수 없습니다.
signedOut: 로그아웃되었습니다.
invalidCredentials: 해당 이메일과 비밀번호 조합은 받아들여지지 않았습니다.
secondFactor: 인증 코드
secondFactorHint: 인증 앱에 표시되는 6자리 코드입니다.
secondFactorWanted: 인증 앱의 인증 코드를 입력하세요.
emailRequired: 계정의 이메일 주소를 입력하세요.
passwordRequired: 비밀번호를 입력하세요.
passwordTooShort: 비밀번호는 12자 이상이어야 합니다.
credentialsRejected: 해당 이메일 주소 또는 비밀번호는 받아들여지지 않았습니다. 유효한 이메일 주소와 12자 이상의 비밀번호를 사용하세요.
genericFailure: 문제가 발생했습니다. 아무것도 저장되지 않았습니다.
rateLimited: 시도 횟수가 너무 많습니다. 잠시 기다린 뒤 다시 시도하세요.
offline: 서버에 연결할 수 없습니다. 연결 상태를 확인하고 다시 시도하세요.
verifyEmailTitle: 이메일 확인
verifyEmailIntro: 보내 드린 확인 링크를 여세요. 해당 메일의 코드를 여기에 붙여 넣을 수도 있습니다.
verifyEmailCta: 이메일 확인
verifyEmailDone: 계정 이메일이 확인되었습니다.
verifyEmailFailed: 이 확인 링크는 유효하지 않거나, 만료되었거나, 이미 사용되었습니다.
verifyEmailResend: 새 확인 메일 보내기
verifyEmailPending: 계정 이메일이 아직 확인되지 않았습니다.
verifyEmailVerified: 계정 이메일 확인됨
tokenLabel: 확인 코드
forgotPassword: 비밀번호를 잊으셨나요?
forgotTitle: 비밀번호 재설정
forgotIntro: 가입할 때 사용한 이메일을 입력하세요. 계정에 연결된 주소라면 새 비밀번호를 정할 수 있는 링크를 보내 드립니다. 링크는 한 번만 사용할 수 있고 1시간 뒤 만료됩니다.
forgotCta: 재설정 링크 보내기
resetRequested: 해당 주소가 계정에 연결되어 있다면 재설정 링크가 발송되고 있습니다. 받은편지함을, 없으면 스팸 폴더를 확인하세요.
resetTitle: 새 비밀번호 선택
resetIntro: 계정의 새 비밀번호를 정하세요. 변경하면 로그인된 모든 세션이 로그아웃됩니다.
resetCodeLabel: 재설정 코드
newPassword: 새 비밀번호
resetCta: 새 비밀번호 저장
resetDone: 비밀번호가 변경되었고 모든 세션이 로그아웃되었습니다. 새 비밀번호로 로그인하세요.
resetInvalid: 이 링크는 더 이상 작동하지 않습니다. 이미 사용되었거나, 만료되었거나, 더 새로운 링크로 대체되었습니다. 새 링크를 요청하세요.
resetRequestAgain: 새 링크 요청
mailDeferred: 이메일 발송이 아직 켜지지 않아 지금은 메시지를 보낼 수 없습니다. 예정된 작업이며 사용자 쪽 오류가 아닙니다.
accountTitle: 내 계정
accountEmail: 계정 이메일
accountWorkEmail: 기업 업무용 이메일
accountNotVerified: 확인되지 않음
accountVerified: 확인됨
joinTitleNew: Origin Trophy 참여하기
joinIntroNew: 두 개의 참가자 세계가 따로 순위를 매기며 절대 섞이지 않습니다.
joinBusiness: 기업
joinBusinessDesc: 회사, 브랜드, 조직. 지금 열려 있는 경로입니다.
joinBusinessCta: 기업 신청 시작
joinBusinessResume: 기업 신청 이어서 하기
joinPeople: 개인
joinPeopleDesc: 개인, 크리에이터, 운동선수, 공인. 곧 제공됩니다. 개인 온보딩은 열리지 않았으며 여기서는 아직 시작할 수 있는 것이 없습니다.
joinPeopleBadge: 곧 제공
joinSignInFirst: 기업 신청을 시작하려면 로그인하세요.
joinVerifyFirst: 기업 신청을 시작하기 전에 계정 이메일을 확인하세요.
joinBusinessChanges: 심사팀이 요청한 변경 사항 마무리하기
joinBusinessView: 제출한 기업 신청 보기
joinChangesNote: 이 신청이 진행되려면 심사팀이 요청한 변경이 필요합니다.
joinSubmittedNote: 이 신청은 제출되었습니다. 열어서 현재 상태를 확인하세요.
applicationTitle: 기업 신청
applicationIntro: 입력하는 대로 저장됩니다. 이 페이지를 닫고 나중에 돌아와도 됩니다.
legalName: 회사 법적 명칭
legalNameHint: 등록된 그대로 입력하세요.
registrationNumber: 회사 등록번호
registrationNumberHint: 회사가 등록된 식별번호를 등기부에 적힌 그대로 입력하세요.
displayName: 공개 표시 이름
displayNameHint: 순위표에 표시되는 회사 이름입니다.
domain: 회사 공식 도메인
domainHint: 도메인만 입력하세요(예: example.com). 전체 주소를 붙여 넣으면 https://, www., 경로를 자동으로 제거합니다.
workEmail: 해당 도메인의 업무용 이메일
workEmailHint: 위 도메인의 메일함이어야 합니다. 로그인 이메일과는 별개입니다.
country: 주요 국가
countryHint: 두 글자 국가 코드(예: CZ).
sector: 업종
website: 웹사이트
websiteHint: 전체 주소(예: https://www.example.com). https://를 빼면 자동으로 추가합니다.
summary: 짧은 공개 설명
summaryHint: 선택 사항. 승인되면 공개 프로필에 표시됩니다.
attestation: 나는 이 회사를 대표할 권한이 있으며 위 내용은 정확합니다.
attestationRecorded: 대표자 진술이 기록되었습니다
attestationNeedsDetails: 이를 확인하기 전에 필수 회사 정보를 입력하세요.
attestationWithdrawn: 진술이 다루던 내용을 변경했으므로 진술이 철회되었습니다. 다시 확인하세요.
saveDraft: 임시 저장
saved: 임시 저장됨
savedAt: 마지막 저장
resumed: 저장된 신청을 이어서 진행합니다.
conflict: 이 신청이 다른 곳에서 변경되었습니다. 다시 저장하기 전에 새로고침하여 최신 버전을 받으세요.
reload: 새로고침
missing: 아직 필요한 항목:
fieldInvalid: 이 항목을 확인하세요.
claimTitle: 회사 업무용 이메일 확인
claimIntro: 기업 자격은 회사 도메인의 메일함을 읽을 수 있음을 증명하는 데서 나옵니다. 로그인 이메일로는 충분하지 않으며, 이를 확인한다고 회사가 확인되는 것은 아닙니다.
claimSend: 업무용 이메일로 확인 메일 보내기
claimSent: 업무용 이메일로 보낼 확인 메일이 대기열에 등록되었습니다.
claimPending: 확인 대기 중
claimVerified: 업무용 이메일 확인됨
claimUnverified: 아직 확인되지 않음
claimManual: 수동 심사 요청됨
claimNeedsEmail: 먼저 회사 도메인과 그 도메인의 업무용 이메일을 입력하세요.
claimVerifyTitle: 회사 업무용 이메일 확인
claimVerifyCta: 업무용 이메일 확인
claimVerifyDone: 회사 업무용 이메일이 확인되었습니다.
claimVerifyFailed: 이 확인 링크는 유효하지 않거나, 만료되었거나, 이미 사용되었습니다. 신청 화면에서 새 링크를 요청하세요.
manualTitle: 자동 방식을 사용할 수 없나요?
manualIntro: 일부 회사는 신고한 도메인에서 확인 메일을 받을 수 없습니다. 아무도 읽지 않는 공용 메일함, 외부 메일을 받지 않는 도메인, 다른 도메인을 쓰는 직원 등이 그 예입니다. 상황을 설명해 주시면 심사팀이 검토합니다. 이는 요청일 뿐 승인이 아니며 그 자체로는 아무것도 부여하지 않습니다.
manualReason: 자동 확인이 작동할 수 없는 이유
manualCta: 수동 심사 요청
manualDone: 수동 심사를 요청했습니다. 심사팀이 연락드립니다.
manualTooShort: 상황을 20자 이상으로 설명해 주세요.
submitTitle: 심사를 위해 제출
termsTitle: 기업 참여 약관
termsLead: 신청서를 제출하려면 현행 기업 참여 약관에 동의해야 합니다. 이 동의는 대표자 진술 및 로고 관련 확인과는 별개입니다.
termsReadLink: 기업 참여 약관 읽기(새 탭에서 열림)
termsVersionLabel: 버전
termsRequired: 제출하기 전에 기업 참여 약관을 읽고 동의하세요.
submitNeedsTerms: 제출하기 전에 기업 참여 약관에 동의하세요.
submitTermsStale: 이 페이지가 열려 있는 동안 기업 참여 약관이 변경되었습니다. 페이지를 새로고침하고 현행 버전을 읽은 뒤 동의하고 제출하세요.
submitIntro: 제출하면 이 신청이 심사팀에 전달됩니다. 회사 기록이 만들어지고, 사용자가 그 소유자가 되며, 확인된 업무용 이메일이 이 회사에 대한 사용자의 증빙으로 기록됩니다.
submitCta: 신청서 제출
submitDone: 신청서를 제출했습니다. 심사팀이 검토합니다.
submitBlocked: 제출하기 전에 신청서를 완성하고 업무용 이메일을 확인하세요.
submitIncomplete: 필수 정보가 아직 빠져 있습니다.
submitNeedsAttestation: 제출하기 전에 대표자 진술을 확인하세요.
submitNeedsWorkEmail: 제출하기 전에 회사 업무용 이메일을 확인하세요.
submitDomainTaken: 이 도메인에는 이미 다른 회사가 등록되어 있습니다. 해당 회사가 귀사라면 지원팀에 문의하세요.
submitNameTaken: 해당 공개 표시 이름은 이미 사용 중입니다. 다른 이름을 선택하세요.
changesTitle: 심사팀이 변경을 요청했습니다
changesLead: 심사팀이 이 신청을 검토하고 진행 전에 변경을 요청했습니다.
changesNotesLabel: 심사팀이 요청한 내용
changesWhatNow: 아래 정보를 수정하고 신청서를 다시 심사로 보내세요. 신청이 열려 있는 동안에는 아무것도 공개되지 않습니다.
changesLockedFields: 회사 기록이 만들어진 뒤에는 회사 도메인과 확인된 업무용 이메일이 고정되므로 아래에 표시되지만 편집할 수 없습니다. 나머지를 모두 수정한 뒤 다시 보내세요.
fieldLocked: 제출 후 고정되어 편집할 수 없습니다.
claimLocked: 신청서를 제출한 뒤에는 회사 도메인과 업무용 이메일을 변경할 수 없습니다.
resubmitCta: 심사로 다시 보내기
resubmitDone: 심사로 다시 보냈습니다.
submittedTitle: 심사를 위해 제출됨
submittedLead: 이 신청은 제출되었으며 심사를 기다리고 있습니다.
submittedIntro: 이 신청은 제출되었으며 여기서는 더 이상 편집할 수 없습니다. 다음 단계는 심사팀이 결정합니다. 변경을 요청하면 이 페이지가 요청 내용과 함께 다시 열리고, 수정해서 다시 보낼 수 있습니다.
submittedCompany: 회사 기록
alreadySubmitted: 이 신청은 이미 제출되어 여기서는 더 이상 변경할 수 없습니다.
brandTitle: 회사 로고
brandIntro: 순위표에 표시할 로고를 업로드하세요. 심사팀이 공개 위치에 나타나기 전에 확인하며, 승인되기 전에는 공개적으로 아무것도 표시되지 않습니다.
brandNotYetTitle: 회사 로고
brandNotYet: 로고는 회사 기록에 속하므로 이 항목은 신청서를 제출한 뒤에 열립니다.
brandNone: 아직 제출된 로고가 없습니다.
brandStatePending: 심사 대기 중
brandStateApproved: 승인됨
brandStateRejected: 승인되지 않음
brandStateSuperseded: 대체됨
brandPendingNote: 이 로고는 심사팀을 기다리고 있습니다. 대기 중에는 공개적으로 표시되지 않습니다.
brandApprovedNote: 이 로고는 승인되었으며 Origin Trophy의 공개 화면에 표시될 수 있습니다.
brandRejectedNote: 심사팀이 이 로고를 승인하지 않았습니다. 남긴 의견을 읽고 대체 로고를 업로드하세요.
brandRejectedLabel: 심사팀의 의견
brandLivePrefix: 현재 게시됨:
brandReplacingNote: 이 대체 로고를 심사하는 동안에도 게시된 로고는 계속 표시됩니다.
brandChoose: 이미지 파일 선택
brandLimits: PNG, JPEG 또는 WebP. 최대 256 KB, 각 변 64~4096픽셀.
brandSelected: 선택됨:
brandPermissionLabel: 사용자의 확인
brandPermissionRequired: 업로드하기 전에 진술을 확인하세요.
brandSubmitCta: 로고를 심사로 제출
brandReplaceCta: 교체하고 심사로 보내기
brandSubmitted: 로고를 제출했습니다. 심사팀이 검토합니다.
brandPreviewAlt: 이 회사에 제출된 로고
brandNoFile: 먼저 이미지 파일을 선택하세요.
brandTooLarge: 파일이 256 KB보다 큽니다. 더 작은 버전으로 내보낸 뒤 다시 시도하세요.
brandUnsupported: 이 파일은 PNG, JPEG 또는 WebP 이미지가 아닙니다. SVG 파일은 받지 않습니다.
brandMalformed: 이 파일을 이미지로 읽을 수 없었습니다.
brandTooSmall: 이 이미지는 한 변이 64픽셀보다 작습니다.
brandTooManyPixels: 이 이미지는 한 변이 4096픽셀보다 큽니다.
brandStale: 이 페이지가 오래되었습니다. 새로고침하고 업로드하기 전에 진술을 다시 읽으세요.
brandConflict: 이 회사의 로고가 다른 곳에서 변경되었습니다. 다시 업로드하기 전에 새로고침하세요.
brandStorageDown: 로고 저장소를 지금은 사용할 수 없습니다. 아무것도 저장되지 않았습니다. 잠시 후 다시 시도하세요.
paymentTitle: 결제 단계
paymentJoinNote: 승인된 회사는 자사 신청 페이지에서 결제합니다. 최종 결제 약관이 공개될 때까지 결제는 테스트 모드로 진행됩니다. 아직 실제 돈은 청구되지 않습니다.
paymentNotYet: 결제 단계는 회사 기록에 속하므로 신청서를 제출하고 심사팀이 승인한 뒤에 열립니다.
paymentStateUnavailable: 사용할 수 없음
paymentUnavailable: 이 회사의 결제 단계를 지금은 읽을 수 없었습니다. 그래서 이 페이지는 열려 있는지, 무엇이 더 필요한지, 사용자의 역할로 무엇을 할 수 있는지 알려 드릴 수 없습니다. 아무것도 변경, 주문, 청구되지 않았습니다. 페이지를 새로고침하세요. 계속 실패하면 지원팀에 문의하세요.
paymentStateLocked: 잠김
paymentStateUnlocked: 잠금 해제됨
paymentLockedIntro: 심사팀이 신청을 승인하면 여기서 기업 참가비 결제가 이루어집니다. 아직 열려 있지 않습니다.
paymentUnlockedIntro: 심사팀이 이 기업을 승인했으므로 이 회사의 결제 단계가 잠금 해제되었습니다.
paymentLockedWhy: 아직 필요한 것
paymentBlockerApplicationMissing: 이 회사에는 신청 기록이 없습니다. 지원팀에 문의하세요.
paymentBlockerNotAccepted: 심사팀이 아직 이 신청을 승인하지 않았습니다.
paymentBlockerCompanyNotVerified: 이 회사는 확인된 상태가 아닙니다.
paymentBlockerParticipantMissing: 이 회사에는 참가자 기록이 없습니다. 지원팀에 문의하세요.
paymentBlockerNotBusiness: 이 회사의 참가자 기록은 기업 참가자가 아닙니다.
paymentBlockerParticipantNotActive: 이 회사의 참가자 기록은 활성 상태이거나 확인된 상태가 아닙니다.
paymentBlockerUnknown: 서버가 이 회사의 결제 단계를 잠금 해제하지 않았습니다.
paymentGapsTitle: 우리 쪽에서 아직 제한되어 있는 부분
paymentNoAmount: 이 회사의 단계가 열리면 참가 가격이 여기에 표시됩니다.
paymentRoleReadOnly: 이 회사에서 사용자의 역할은 열람자이며 읽기 전용입니다. 이 회사를 위해 결제할 수 있는 사람은 소유자 또는 관리자뿐입니다.
paymentRoleMayPayLocked: 이 회사에서 사용자의 역할은 소유자 또는 관리자로, 결제에 필요한 역할입니다. 하지만 그것만으로는 아무것도 열리지 않습니다. 검토 담당자가 승인할 때까지 이 회사의 단계는 닫혀 있습니다.
paymentRoleMayPayUnlocked: 이 회사에서 사용자의 역할은 소유자 또는 관리자이므로, 이 회사를 위해 결제할 수 있습니다.
paymentNothingCreated: 결제 제공업체의 페이지에서 결제를 확정하기 전에는 아무것도 청구되지 않으며, 사용자의 자리는 제공업체가 확인한 뒤에야 나타납니다.
unauthorized: 이 작업을 하려면 로그인해야 합니다.
emailUnverifiedGate: 먼저 계정 이메일을 확인하세요.
stateDraft: 제출 전
stateSubmitted: 심사 대기 중
stateUnderReview: 심사 중
stateChangesRequested: 변경 요청됨
stateAccepted: 승인됨
stateRejected: 승인되지 않음
fieldInvalidDomain: 회사 도메인만 입력하세요(예: example.com).
fieldInvalidWebsite: 전체 웹 주소를 입력하세요(예: https://www.example.com).
claimAlreadyVerified: 이 도메인의 업무용 이메일은 이미 확인되었습니다. 다시 확인할 필요가 없습니다.
claimVerifiedField: 확인되었습니다. 변경하면 업무용 이메일을 다시 확인해야 합니다.
claimEditedReverify: 확인 후에 회사 도메인 또는 업무용 이메일이 변경되었습니다. 임시 저장한 뒤 제출하기 전에 업무용 이메일을 다시 확인하세요.
claimEditedSaveFirst: 먼저 임시 저장하세요. 확인 메일은 저장된 업무용 이메일로 발송됩니다.
submitNeedsReverify: 확인 후에 회사 도메인 또는 업무용 이메일이 변경되었습니다. 제출하기 전에 업무용 이메일을 다시 확인하세요.
paymentGapLive: 결제는 테스트 모드입니다. 아직 실제 돈은 청구되지 않습니다. 최종 결제 약관이 공개되고 활성화되면 실제 결제가 열립니다.
paymentGapProvider: 결제 제공업체가 아직 이 사이트에 연결되어 있지 않아 결제를 열 수 없습니다.
paymentGapTermsDraft: 결제 약관은 법률 검토를 위한 초안입니다. 회사는 테스트 결제에 한해 이를 수락하며, 실제 결제 전에는 최종 약관이 다시 표시되고 다시 수락해야 합니다.
checkoutQuoteUnavailable: 지금은 가격을 읽을 수 없어 결제를 열 수 없습니다. 잠시 후 페이지를 새로 고치세요.
checkoutSettling: 이 회사의 결제가 확인된 결제 없이 종료되었습니다. 결제가 완료된 경우 제공업체의 확인이 아직 오는 중이며, 도착하면 참가가 여기에 표시됩니다. 그렇지 않으면 다음 시각 이후에 새 결제를 시작할 수 있습니다:
checkoutTitle: 내 참가
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: 스탠더드
checkoutMinimum: 내 등급의 최소 금액
checkoutFoundingOpen: 확인된 결제로 아직 채워지지 않은 Founding Ten 자리
checkoutAmountLabel: 유로 금액
checkoutAmountHint: 최소 금액 이상이어야 합니다. 전체 금액이 후원으로 계산됩니다. 확인된 총액이 높을수록 스폰서 순위가 높아집니다. 이는 상이나 품질 평가가 아닙니다.
checkoutTermsTitle: 결제 약관 (법률 검토용 초안)
checkoutMethods: Stripe의 보안 페이지에서 카드, Apple Pay 또는 Google Pay로 결제합니다. 테스트 모드: 실제 돈은 청구되지 않습니다.
checkoutPay: 보안 결제로 계속
checkoutResume: 이 회사의 결제가 이미 열려 있으며, 다음 시각까지 가격이 유지됩니다:
checkoutResumeCta: 해당 결제 계속하기
checkoutWorking: 보안 결제 페이지를 여는 중…
checkoutProcessing: 감사합니다. 결제 제공업체가 아직 결제를 확인하지 않았습니다. 이 페이지로 돌아온 것은 확인이 아닙니다. 이것은 테스트 결제입니다. 확인되면 테스트용으로만 기록되며 공개 보드에는 절대 나타나지 않습니다.
checkoutCancelled: 결제하지 않고 결제 창이 닫혀 아무것도 청구되지 않았습니다. 이 회사의 자리는 아래 시각까지 유지됩니다. 사용하려면 결제를 계속하세요.
checkoutEntered: 이 회사의 참가 결제가 확인되었습니다.
checkoutClosed: 캠페인이 종료되어 지금은 참가 결제를 할 수 없습니다.
checkoutPricingMissing: 아직 가격이 설정되지 않아 지금은 참가 결제를 할 수 없습니다.
checkoutErrorAmount: 유로 금액을 입력하세요. 예: 25 또는 25.50.
checkoutErrorBelowMinimum: 금액이 내 등급의 최소 금액보다 적습니다.
checkoutErrorTooLarge: 금액이 한 번의 결제로 처리할 수 있는 한도를 넘습니다.
checkoutErrorTerms: 계속하려면 결제 약관을 수락하세요.
checkoutErrorStale: 결제 약관이 변경되었습니다. 페이지를 새로 고치고 다시 읽은 뒤 현재 버전을 수락하세요.
checkoutErrorQuoteChanged: 고민하는 사이 이전 가격의 마지막 자리가 채워져 최소 금액이 바뀌었습니다. 새 최소 금액을 확인하고 계속하세요.
checkoutErrorProvider: 결제 제공업체가 응답하지 않았습니다. 아무것도 청구되지 않았습니다. 잠시 후 다시 시도하세요.
checkoutErrorUnavailable: 지금은 이 사이트에서 결제를 열 수 없습니다. 아무것도 청구되지 않았습니다.
checkoutErrorForbidden: 승인된 이 회사를 위해 결제할 수 있는 사람은 소유자 또는 관리자뿐입니다.
checkoutErrorEntered: 이 회사의 참가 결제는 이미 확인되었습니다.
checkoutErrorGeneric: 문제가 발생했습니다. 아무것도 청구되지 않았습니다.
checkoutErrorRateLimited: 짧은 시간에 시도가 너무 많습니다. 아무것도 청구되지 않았습니다. 몇 분 기다린 뒤 다시 시도하세요.
checkoutErrorTooMany: 이 회사는 오늘 확인된 결제로 이어지지 않은 결제를 세 번 시작했습니다. 아무것도 청구되지 않았습니다. 새 결제는 내일 시작할 수 있습니다. 성공한 결제는 이 한도에 포함되지 않습니다.
checkoutReentry: 이 회사의 결제가 회사에 불리하게 결정된 은행 분쟁으로 인해 취소되었으므로, 새 결제에는 먼저 당사의 승인이 필요합니다. 운영자가 직접 승인하며, 아무것도 청구되지 않았고 이 회사를 위해 유지되는 것도 없습니다.
checkoutErrorReentry: 은행 분쟁 이후 이 회사의 복귀를 당사가 승인하기 전에는 새 결제를 시작할 수 없습니다. 아무것도 청구되지 않았습니다.
checkoutErrorSettling: 이 회사의 결제가 아직 확인 중일 수 있습니다. 새로 시작된 것은 없습니다. 잠시 후 페이지를 새로 고치세요.
topupTitle: 후원 추가
topupIntro: 회사는 이미 참가 중입니다. 추가 결제는 프로모션 후원을 더합니다. 확인된 총액이 높을수록 스폰서 순위가 높아집니다. 이는 상업적 노출이며 품질 평가나 상, Games 또는 Trophy의 공식 결과가 아닙니다. 그런 것들은 구매할 수 없습니다.
topupCurrent: 현재 확인된 후원
topupCurrentRank: 테스트 보드에서의 현재 순위
topupMinimum: 최소 추가 금액
topupAmountLabel: 유로 단위 직접 입력 금액
topupAmountHint: 최소 금액 이상이어야 합니다. 확인된 결제만 계산되며, 환불이나 분쟁에서 패소하면 해당 결제의 후원만 회수됩니다.
topupPresetsLabel: 금액 선택
topupSuggested: 추천
topupDisputeOpen: 이 회사의 결제 중 하나에 분쟁이 진행 중이므로 결정될 때까지 추가 결제를 시작할 수 없습니다. 아무것도 청구되지 않았습니다.
topupPreviewTitle: 이번 추가 결제의 잠정 효과
topupProvisional: 잠정: 다른 회사의 확인된 후원을 기준으로 지금 계산한 값입니다. 순위는 결제가 확인된 뒤에야 정해지며, 그 전에 다른 회사의 후원이 바뀔 수 있습니다.
topupProposed: 추가 예정 금액
topupAfter: 확인될 경우의 후원
topupRankNow: 현재 순위
topupRankAfter: 확인될 경우의 순위
topupNotListed: 보드에 표시되지 않음: 이 회사는 현재 순위 대상이 아니므로 순위가 표시되지 않습니다.
topupNoPosition: 아직 없음
topupPreviewWorking: 잠정 효과를 계산하는 중…
topupPreviewUnavailable: 지금은 잠정 효과를 계산할 수 없습니다. 그래도 결제는 할 수 있으며, 여기 내용은 금액을 바꾸지 않습니다.
topupNoEntry: 추가 결제는 이 회사의 참가 결제가 확인된 뒤에 이용할 수 있습니다. 아직 후원을 더할 참가가 없습니다.
topupDisabled: 이 캠페인에서는 추가 결제가 꺼져 있습니다.
topupClosed: 캠페인이 종료되어 지금은 추가 결제를 할 수 없습니다.
topupPricingMissing: 사용할 수 있는 가격 설정이 없어 지금은 추가 결제를 할 수 없습니다.
topupUnavailable: 지금은 추가 결제 약관을 읽을 수 없습니다. 잠시 후 페이지를 새로 고치세요.
topupSettling: 이 회사의 추가 결제가 확인된 결제 없이 종료되었습니다. 결제가 완료된 경우 제공업체의 확인이 아직 오는 중이며, 도착하면 후원이 여기에 표시됩니다. 그렇지 않으면 다음 시각 이후에 새 추가 결제를 시작할 수 있습니다:
topupResume: 이 회사의 추가 결제가 이미 열려 있으며, 다음 시각까지 약관이 유지됩니다:
topupResumeCta: 해당 추가 결제 계속하기
topupPay: 보안 추가 결제로 계속
topupProcessing: 감사합니다. 결제 제공업체가 아직 추가 결제를 확인하지 않았습니다. 이 페이지로 돌아온 것은 확인이 아니며, 확인되기 전에는 어떤 순위도 바뀌지 않습니다. 이것은 테스트 결제입니다. 테스트용으로만 기록되며 공개 보드에는 절대 나타나지 않습니다.
topupCancelled: 결제하지 않고 추가 결제 창이 닫혀 아무것도 청구되지 않았습니다. 아래 시각까지 열려 있습니다. 사용하려면 계속하세요.
topupViewerOnly: 이 회사에서 사용자의 역할은 열람자이며 읽기 전용입니다. 후원을 추가할 수 있는 사람은 소유자 또는 관리자뿐입니다.
topupErrorBelowMinimum: 금액이 최소 추가 금액보다 적습니다.
topupErrorNoEntry: 이 회사에는 후원을 더할 수 있는 확인된 참가가 없습니다.
topupErrorDisabled: 이 캠페인에서는 추가 결제가 꺼져 있습니다. 아무것도 청구되지 않았습니다.
topupErrorQuoteChanged: 고민하는 사이 추가 결제 약관이 바뀌었습니다. 확인하고 계속하세요.
topupErrorPendingDiffers: 이 회사에는 다른 금액의 추가 결제가 이미 열려 있어 새로 시작된 것이 없고 아무것도 청구되지 않았습니다. 아래 금액은 그 열려 있는 추가 결제의 금액입니다. 계속하거나, 만료될 때까지 기다린 뒤 다른 금액으로 시작하세요.
topupErrorTooMany: 이 회사는 오늘 확인된 결제로 이어지지 않은 결제(참가와 추가 결제 합산)를 세 번 시작했습니다. 아무것도 청구되지 않았습니다. 새 결제는 내일 시작할 수 있습니다. 성공한 결제는 이 한도에 포함되지 않습니다.
topupErrorDisputeOpen: 이 회사의 결제 중 하나에 분쟁이 진행 중이므로 결정될 때까지 추가 결제를 시작할 수 없습니다. 아무것도 청구되지 않았습니다.
topupDailyCap: 이 회사는 하루 추가 결제 한도에 도달했습니다. 24시간 이내에 결제되었거나 아직 열려 있거나 확인 중인 추가 결제가 한도에 포함됩니다. 이 한도는 카드 테스트 도용을 막기 위한 것입니다. 아무것도 청구되지 않았습니다. 이전 추가 결제가 24시간을 넘으면 새 추가 결제를 시작할 수 있으며, 임시 예외가 필요하면 지원팀에 요청하세요.
topupErrorDailyCap: 이 회사는 하루 추가 결제 한도에 도달했습니다(최근 24시간 이내에 결제되었거나 열려 있거나 확인 중인 추가 결제). 이 한도는 카드 테스트 도용을 막기 위한 것입니다. 아무것도 청구되지 않았습니다. 이전 추가 결제가 24시간을 넘으면 새 추가 결제를 시작할 수 있으며, 임시 예외가 필요하면 지원팀에 요청하세요.
topupLeftOne: 오늘 추가 결제 1회 남음
topupLeftMany: 오늘 추가 결제 {n}회 남음
topupLeftNone: 오늘 남은 추가 결제 없음
signUpUnavailable: 가입을 일시적으로 이용할 수 없습니다. 나중에 다시 시도해 주세요.
verificationMailDeferred: 계정은 만들어졌지만 지금은 확인 이메일을 보낼 수 없었습니다. 로그인한 뒤 계정에서 확인 메일을 다시 요청해 주세요.
`);
