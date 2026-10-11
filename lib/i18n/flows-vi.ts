import { parseFlows } from "./parse.ts";
export const flowsVi=parseFlows("vi",`
signIn: Đăng nhập
signUp: Tạo tài khoản
signOut: Đăng xuất
account: Tài khoản
register: Đăng ký
email: Email
password: Mật khẩu
signInTitle: Đăng nhập vào Origin Trophy
signInIntro: Dùng email và mật khẩu bạn đã đăng ký.
signUpTitle: Tạo tài khoản Origin Trophy của bạn
signUpIntro: Email đăng nhập có thể là địa chỉ cá nhân. Email công việc riêng của công ty sẽ được bạn xác nhận sau, trong bước đăng ký doanh nghiệp.
passwordHint: Ít nhất 12 ký tự. Độ dài quan trọng hơn ký hiệu.
submitting: Đang xử lý…
retry: Thử lại
signInCta: Đăng nhập
signUpCta: Tạo tài khoản
haveAccount: Đã có tài khoản?
noAccount: Chưa có tài khoản?
signUpAccepted: Hãy kiểm tra hộp thư đến. Nếu địa chỉ đó chưa được đăng ký, một email xác nhận đang được gửi.
signUpNeutral: Chúng tôi trả lời giống nhau dù địa chỉ đã đăng ký hay chưa, nên trang này không thể dùng để dò xem ai có tài khoản.
signedOut: Bạn đã đăng xuất.
invalidCredentials: Tổ hợp email và mật khẩu đó không được chấp nhận.
secondFactor: Mã xác minh
secondFactorHint: Mã sáu chữ số từ ứng dụng xác thực của bạn.
secondFactorWanted: Nhập mã xác minh từ ứng dụng xác thực của bạn.
emailRequired: Nhập địa chỉ email của tài khoản.
passwordRequired: Nhập mật khẩu của bạn.
passwordTooShort: Mật khẩu phải có ít nhất 12 ký tự.
credentialsRejected: Email hoặc mật khẩu đó không được chấp nhận. Hãy dùng địa chỉ email hợp lệ và mật khẩu có ít nhất 12 ký tự.
genericFailure: Đã xảy ra lỗi. Không có gì được lưu.
rateLimited: Quá nhiều lần thử. Hãy đợi một lát rồi thử lại.
offline: Không thể kết nối tới máy chủ. Hãy kiểm tra kết nối rồi thử lại.
verifyEmailTitle: Xác nhận email của bạn
verifyEmailIntro: Mở liên kết xác nhận chúng tôi đã gửi. Bạn cũng có thể dán mã trong thư đó vào đây.
verifyEmailCta: Xác nhận email
verifyEmailDone: Email tài khoản của bạn đã được xác nhận.
verifyEmailFailed: Liên kết xác nhận đó không hợp lệ, đã hết hạn hoặc đã được dùng.
verifyEmailResend: Gửi lại xác nhận mới
verifyEmailPending: Email tài khoản của bạn chưa được xác nhận.
verifyEmailVerified: Email tài khoản đã được xác nhận
tokenLabel: Mã xác nhận
forgotPassword: Quên mật khẩu?
forgotTitle: Đặt lại mật khẩu
forgotIntro: Nhập email bạn đã dùng để đăng ký. Nếu email thuộc về một tài khoản, chúng tôi sẽ gửi liên kết để chọn mật khẩu mới. Liên kết chỉ dùng được một lần và hết hạn sau một giờ.
forgotCta: Gửi liên kết đặt lại
resetRequested: Nếu địa chỉ đó thuộc về một tài khoản, một liên kết đặt lại đang được gửi. Hãy kiểm tra hộp thư đến và, nếu không thấy, kiểm tra thư mục spam.
resetTitle: Chọn mật khẩu mới
resetIntro: Chọn mật khẩu mới cho tài khoản của bạn. Khi mật khẩu đổi, mọi phiên đang đăng nhập sẽ bị đăng xuất.
resetCodeLabel: Mã đặt lại
newPassword: Mật khẩu mới
resetCta: Lưu mật khẩu mới
resetDone: Mật khẩu của bạn đã được đổi và mọi phiên đã bị đăng xuất. Hãy đăng nhập bằng mật khẩu mới.
resetInvalid: Liên kết này không còn dùng được: nó đã được dùng, đã hết hạn hoặc đã bị liên kết mới hơn thay thế. Hãy yêu cầu liên kết mới.
resetRequestAgain: Yêu cầu liên kết mới
mailDeferred: Việc gửi email chưa được bật, nên lúc này không thể gửi thư nào. Đây là công việc đã lên kế hoạch, không phải lỗi từ phía bạn.
accountTitle: Tài khoản của bạn
accountEmail: Email tài khoản
accountWorkEmail: Email công việc của công ty
accountNotVerified: Chưa xác nhận
accountVerified: Đã xác nhận
joinTitleNew: Tham gia Origin Trophy
joinIntroNew: Hai thế giới người tham gia, xếp hạng riêng và không bao giờ trộn lẫn.
joinBusiness: Doanh nghiệp
joinBusinessDesc: Công ty, thương hiệu và tổ chức. Đây là lối đang mở.
joinBusinessCta: Bắt đầu đăng ký doanh nghiệp
joinBusinessResume: Tiếp tục đăng ký doanh nghiệp của bạn
joinPeople: Cá nhân
joinPeopleDesc: Cá nhân, nhà sáng tạo, vận động viên và nhân vật của công chúng. Sắp ra mắt: tiếp nhận cá nhân chưa mở và ở đây chưa thể bắt đầu gì.
joinPeopleBadge: Sắp ra mắt
joinSignInFirst: Đăng nhập để bắt đầu đăng ký doanh nghiệp.
joinVerifyFirst: Xác nhận email tài khoản trước khi bắt đầu đăng ký doanh nghiệp.
joinBusinessChanges: Hoàn tất các thay đổi mà nhóm xem xét đã yêu cầu
joinBusinessView: Xem đăng ký doanh nghiệp đã gửi của bạn
joinChangesNote: Nhóm xem xét đã yêu cầu thay đổi trước khi đăng ký này có thể đi tiếp.
joinSubmittedNote: Đăng ký này đã được gửi. Hãy mở để xem trạng thái hiện tại.
applicationTitle: Đăng ký doanh nghiệp
applicationIntro: Được lưu dần khi bạn nhập. Bạn có thể đóng trang này và quay lại sau.
legalName: Tên pháp lý của công ty
legalNameHint: Chính xác như đã đăng ký.
registrationNumber: Số đăng ký của công ty
registrationNumberHint: Mã định danh mà công ty đã đăng ký, chính xác như ghi trên sổ đăng ký.
displayName: Tên hiển thị công khai
displayNameHint: Cách công ty xuất hiện trên bảng xếp hạng.
domain: Tên miền chính thức của công ty
domainHint: Chỉ nhập tên miền, ví dụ example.com. Nếu bạn dán địa chỉ đầy đủ, chúng tôi sẽ bỏ https://, www. và đường dẫn giúp bạn.
workEmail: Email công việc trên tên miền đó
workEmailHint: Phải là hộp thư trên tên miền ở trên. Tách biệt với email đăng nhập của bạn.
country: Quốc gia chính
countryHint: Mã quốc gia hai chữ cái, ví dụ CZ.
sector: Lĩnh vực
website: Trang web
websiteHint: Địa chỉ đầy đủ, ví dụ https://www.example.com. Nếu bạn bỏ https://, chúng tôi sẽ thêm vào.
summary: Mô tả công khai ngắn
summaryHint: Tùy chọn. Hiển thị trên hồ sơ công khai sau khi được duyệt.
attestation: Tôi có thẩm quyền đại diện cho công ty này và các thông tin trên là chính xác.
attestationRecorded: Đã ghi nhận tuyên bố của người đại diện
attestationNeedsDetails: Hãy điền các thông tin bắt buộc của công ty trước khi xác nhận mục này.
attestationWithdrawn: Bạn đã thay đổi thông tin mà tuyên bố bao quát, nên tuyên bố đã bị rút lại. Hãy xác nhận lại.
saveDraft: Lưu bản nháp
saved: Đã lưu bản nháp
savedAt: Lưu lần cuối
resumed: Đã tiếp tục đăng ký đã lưu của bạn.
conflict: Đăng ký này đã được thay đổi ở nơi khác. Hãy tải lại để lấy phiên bản mới nhất trước khi lưu lần nữa.
reload: Tải lại
missing: Còn thiếu:
fieldInvalid: Hãy kiểm tra ô này.
claimTitle: Xác nhận email công việc của công ty
claimIntro: Tư cách doanh nghiệp đến từ việc chứng minh bạn đọc được một hộp thư trên tên miền của công ty. Email đăng nhập là chưa đủ, và xác nhận nó không xác nhận công ty.
claimSend: Gửi xác nhận tới email công việc
claimSent: Đã xếp hàng gửi xác nhận tới email công việc.
claimPending: Xác nhận đang chờ
claimVerified: Đã xác nhận email công việc
claimUnverified: Chưa xác nhận
claimManual: Đã yêu cầu xem xét thủ công
claimNeedsEmail: Hãy nhập tên miền công ty và một email công việc trên tên miền đó trước.
claimVerifyTitle: Xác nhận email công việc của công ty
claimVerifyCta: Xác nhận email công việc
claimVerifyDone: Email công việc của công ty đã được xác nhận.
claimVerifyFailed: Liên kết xác nhận đó không hợp lệ, đã hết hạn hoặc đã được dùng. Hãy yêu cầu liên kết mới từ bản đăng ký.
manualTitle: Không dùng được cách tự động?
manualIntro: Một số công ty không thể nhận xác nhận trên tên miền đã khai: hộp thư dùng chung không ai đọc, tên miền không nhận thư bên ngoài, nhân viên dùng tên miền khác. Hãy mô tả tình huống và nhóm xem xét sẽ xem. Đây là một yêu cầu, không phải sự chấp thuận, và tự nó không cấp gì cả.
manualReason: Vì sao xác nhận tự động không thể hoạt động
manualCta: Yêu cầu xem xét thủ công
manualDone: Đã yêu cầu xem xét thủ công. Nhóm xem xét sẽ liên hệ lại.
manualTooShort: Hãy mô tả tình huống trong ít nhất 20 ký tự.
submitTitle: Gửi để xem xét
termsTitle: Điều khoản tham gia dành cho doanh nghiệp
termsLead: Gửi đăng ký đòi hỏi chấp nhận điều khoản tham gia hiện hành dành cho doanh nghiệp. Việc chấp nhận này tách biệt với tuyên bố của người đại diện và mọi xác nhận về logo.
termsReadLink: Đọc điều khoản tham gia dành cho doanh nghiệp (mở trong tab mới)
termsVersionLabel: Phiên bản
termsRequired: Hãy đọc và chấp nhận điều khoản tham gia dành cho doanh nghiệp trước khi gửi.
submitNeedsTerms: Hãy chấp nhận điều khoản tham gia dành cho doanh nghiệp trước khi gửi.
submitTermsStale: Điều khoản tham gia dành cho doanh nghiệp đã thay đổi khi trang này đang mở. Hãy tải lại trang, đọc phiên bản hiện hành và chấp nhận trước khi gửi.
submitIntro: Gửi sẽ chuyển đăng ký này cho nhóm xem xét. Nó tạo hồ sơ công ty, biến bạn thành chủ sở hữu và ghi nhận email công việc đã xác nhận làm bằng chứng của bạn cho công ty này.
submitCta: Gửi đăng ký
submitDone: Đã gửi đăng ký. Nhóm xem xét sẽ xem.
submitBlocked: Hãy hoàn tất đăng ký và xác nhận email công việc trước khi gửi.
submitIncomplete: Vẫn còn thiếu một số thông tin bắt buộc.
submitNeedsAttestation: Hãy xác nhận tuyên bố của người đại diện trước khi gửi.
submitNeedsWorkEmail: Hãy xác nhận email công việc của công ty trước khi gửi.
submitDomainTaken: Một công ty khác đã được đăng ký trên tên miền này. Hãy liên hệ bộ phận hỗ trợ nếu đó là công ty của bạn.
submitNameTaken: Tên hiển thị công khai đó đã được dùng. Hãy chọn tên khác.
changesTitle: Nhóm xem xét đã yêu cầu thay đổi
changesLead: Nhóm xem xét đã xem đăng ký này và yêu cầu thay đổi trước khi nó có thể đi tiếp.
changesNotesLabel: Nhóm xem xét đã yêu cầu gì
changesWhatNow: Hãy sửa các thông tin bên dưới và gửi lại đăng ký để xem xét. Không có gì được công bố khi đăng ký còn mở.
changesLockedFields: Tên miền công ty và email công việc đã xác nhận được cố định sau khi hồ sơ công ty đã có, nên hiển thị bên dưới nhưng không thể sửa. Hãy sửa mọi thứ khác rồi gửi lại.
fieldLocked: Cố định sau khi gửi, không thể sửa.
claimLocked: Không thể đổi tên miền công ty và email công việc sau khi đăng ký đã được gửi.
resubmitCta: Gửi lại để xem xét
resubmitDone: Đã gửi lại để xem xét.
submittedTitle: Đã gửi để xem xét
submittedLead: Đăng ký này đã được gửi và đang chờ xem xét.
submittedIntro: Đăng ký này đã được gửi và không thể sửa tại đây nữa. Nhóm xem xét quyết định bước tiếp theo. Nếu họ yêu cầu thay đổi, trang này sẽ mở lại với đúng những gì được yêu cầu, và bạn có thể sửa rồi gửi lại.
submittedCompany: Hồ sơ công ty
alreadySubmitted: Đăng ký này đã được gửi, nên không thể thay đổi tại đây nữa.
brandTitle: Logo công ty
brandIntro: Tải lên logo mà bảng xếp hạng sẽ hiển thị. Nhóm xem xét kiểm tra logo trước khi nó xuất hiện ở bất kỳ nơi công khai nào, và không có gì được hiển thị công khai cho đến khi họ duyệt.
brandNotYetTitle: Logo công ty
brandNotYet: Logo thuộc về hồ sơ công ty, nên phần này mở sau khi đăng ký đã được gửi.
brandNone: Chưa gửi logo nào.
brandStatePending: Đang chờ xem xét
brandStateApproved: Đã duyệt
brandStateRejected: Không được chấp nhận
brandStateSuperseded: Đã được thay thế
brandPendingNote: Logo này đang chờ nhóm xem xét. Trong lúc chờ, nó không hiển thị công khai.
brandApprovedNote: Logo này đã được duyệt và có thể hiển thị trên các bề mặt công khai của Origin Trophy.
brandRejectedNote: Nhóm xem xét không chấp nhận logo này. Hãy đọc những gì họ viết, rồi tải lên logo thay thế.
brandRejectedLabel: Nhóm xem xét đã viết gì
brandLivePrefix: Đang được công bố:
brandReplacingNote: Logo đã công bố của bạn vẫn hiển thị trong lúc logo thay thế này được xem xét.
brandChoose: Chọn tệp hình ảnh
brandLimits: PNG, JPEG hoặc WebP. Tối đa 256 KB, mỗi cạnh từ 64 đến 4096 pixel.
brandSelected: Đã chọn:
brandPermissionLabel: Xác nhận của bạn
brandPermissionRequired: Hãy xác nhận tuyên bố trước khi tải lên.
brandSubmitCta: Gửi logo để xem xét
brandReplaceCta: Thay thế và gửi để xem xét
brandSubmitted: Đã gửi logo. Nhóm xem xét sẽ xem.
brandPreviewAlt: Logo đã gửi cho công ty này
brandNoFile: Hãy chọn một tệp hình ảnh trước.
brandTooLarge: Tệp đó lớn hơn 256 KB. Hãy xuất phiên bản nhỏ hơn rồi thử lại.
brandUnsupported: Tệp đó không phải ảnh PNG, JPEG hoặc WebP. Không chấp nhận tệp SVG.
brandMalformed: Không thể đọc tệp đó như một hình ảnh.
brandTooSmall: Ảnh đó nhỏ hơn 64 pixel ở một cạnh.
brandTooManyPixels: Ảnh đó lớn hơn 4096 pixel ở một cạnh.
brandStale: Trang này đã cũ. Hãy tải lại và đọc lại tuyên bố trước khi tải lên.
brandConflict: Logo của công ty này đã thay đổi ở nơi khác. Hãy tải lại trước khi tải lên lần nữa.
brandStorageDown: Kho lưu logo hiện không khả dụng. Không có gì được lưu; hãy thử lại sau ít phút.
paymentTitle: Bước thanh toán
paymentJoinNote: Công ty đã được duyệt thanh toán trên trang đăng ký của mình. Thanh toán đang ở chế độ thử nghiệm cho đến khi điều khoản thanh toán cuối cùng được công bố: chưa có tiền thật nào bị trừ.
paymentNotYet: Bước thanh toán thuộc về hồ sơ công ty, nên nó mở sau khi đăng ký được gửi và nhóm xem xét duyệt.
paymentStateUnavailable: Không khả dụng
paymentUnavailable: Lúc này không đọc được bước thanh toán của công ty này. Vì vậy trang này không thể nói nó đã mở chưa, còn cần gì, hay vai trò của bạn có thể làm gì với nó. Không có gì bị thay đổi, đặt hàng hay tính phí. Hãy tải lại trang; nếu vẫn lỗi, hãy liên hệ bộ phận hỗ trợ.
paymentStateLocked: Đã khóa
paymentStateUnlocked: Đã mở khóa
paymentLockedIntro: Đây là nơi diễn ra khoản thanh toán tham gia của doanh nghiệp sau khi nhóm xem xét duyệt đăng ký. Hiện chưa mở.
paymentUnlockedIntro: Nhóm xem xét đã duyệt doanh nghiệp này, nên bước thanh toán đã được mở khóa cho công ty này.
paymentLockedWhy: Còn cần gì
paymentBlockerApplicationMissing: Công ty này không có hồ sơ đăng ký. Hãy liên hệ bộ phận hỗ trợ.
paymentBlockerNotAccepted: Nhóm xem xét chưa duyệt đăng ký này.
paymentBlockerCompanyNotVerified: Công ty này chưa ở trạng thái đã xác minh.
paymentBlockerParticipantMissing: Công ty này không có hồ sơ người tham gia. Hãy liên hệ bộ phận hỗ trợ.
paymentBlockerNotBusiness: Hồ sơ người tham gia của công ty này không phải người tham gia doanh nghiệp.
paymentBlockerParticipantNotActive: Hồ sơ người tham gia của công ty này chưa hoạt động và chưa được xác minh.
paymentBlockerUnknown: Máy chủ chưa mở khóa bước thanh toán cho công ty này.
paymentGapsTitle: Những gì còn bị giới hạn ở phía chúng tôi
paymentNoAmount: Giá vào sẽ hiển thị tại đây khi bước này được mở cho công ty này.
paymentRoleReadOnly: Vai trò của bạn ở công ty này là Người xem, chỉ đọc: chỉ Chủ sở hữu hoặc Quản trị viên mới có thể thanh toán cho công ty này.
paymentRoleMayPayLocked: Vai trò của bạn ở công ty này là Chủ sở hữu hoặc Quản trị viên, là vai trò mà thanh toán yêu cầu. Tự nó không mở khóa gì: bước này vẫn đóng với công ty này cho đến khi nhóm xem xét duyệt.
paymentRoleMayPayUnlocked: Vai trò của bạn ở công ty này là Chủ sở hữu hoặc Quản trị viên, nên bạn có thể thanh toán cho công ty này.
paymentNothingCreated: Không có khoản nào bị trừ cho đến khi bạn xác nhận thanh toán trên trang của nhà cung cấp thanh toán, và vị trí của bạn chỉ xuất hiện sau khi nhà cung cấp xác nhận.
unauthorized: Bạn cần đăng nhập để làm việc đó.
emailUnverifiedGate: Hãy xác nhận email tài khoản của bạn trước.
stateDraft: Chưa gửi
stateSubmitted: Đang chờ xem xét
stateUnderReview: Đang xem xét
stateChangesRequested: Đã yêu cầu thay đổi
stateAccepted: Đã chấp nhận
stateRejected: Không được chấp nhận
fieldInvalidDomain: Chỉ nhập tên miền công ty, ví dụ example.com.
fieldInvalidWebsite: Nhập địa chỉ web đầy đủ, ví dụ https://www.example.com.
claimAlreadyVerified: Email công việc trên tên miền này đã được xác nhận. Bạn không cần xác nhận lại.
claimVerifiedField: Đã xác nhận. Nếu bạn đổi mục này, email công việc phải được xác nhận lại.
claimEditedReverify: Tên miền công ty hoặc email công việc đã thay đổi sau khi được xác nhận. Hãy lưu bản nháp, rồi xác nhận lại email công việc trước khi gửi.
claimEditedSaveFirst: Hãy lưu bản nháp trước. Xác nhận được gửi tới email công việc đã lưu.
submitNeedsReverify: Tên miền công ty hoặc email công việc đã thay đổi sau khi được xác nhận. Hãy xác nhận lại email công việc trước khi gửi.
paymentGapLive: Thanh toán đang ở chế độ thử nghiệm: chưa có tiền thật nào bị trừ. Thanh toán thật sẽ mở khi điều khoản thanh toán cuối cùng được công bố và bật.
paymentGapProvider: Nhà cung cấp thanh toán chưa được kết nối với trang này, nên không thể mở thanh toán.
paymentGapTermsDraft: Điều khoản thanh toán là bản nháp đang chờ rà soát pháp lý. Công ty chấp nhận chúng cho một khoản thanh toán thử nghiệm; điều khoản cuối cùng sẽ được hiển thị và chấp nhận lại trước mọi thanh toán thật.
checkoutQuoteUnavailable: Hiện không đọc được giá, nên không thể mở thanh toán. Hãy tải lại trang sau giây lát.
checkoutSettling: Một phiên thanh toán của công ty này đã kết thúc mà không có khoản thanh toán được xác nhận. Nếu đã trả tiền, xác nhận từ nhà cung cấp vẫn đang trên đường và mục tham gia sẽ xuất hiện ở đây khi nó đến; nếu không, có thể bắt đầu thanh toán mới sau
checkoutTitle: Mục tham gia của bạn
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: Tiêu chuẩn
checkoutMinimum: Mức tối thiểu cho hạng của bạn
checkoutFoundingOpen: Chỗ Founding Ten chưa bị chiếm bởi một khoản thanh toán đã xác nhận
checkoutAmountLabel: Số tiền bằng euro
checkoutAmountHint: Ít nhất bằng mức tối thiểu. Toàn bộ số tiền được tính là hỗ trợ: tổng được xác nhận cao hơn cho vị trí tài trợ cao hơn. Đây không phải giải thưởng hay đánh giá chất lượng.
checkoutTermsTitle: Điều khoản thanh toán (bản nháp chờ rà soát pháp lý)
checkoutMethods: Thẻ, Apple Pay hoặc Google Pay, trên trang bảo mật của Stripe. Chế độ thử nghiệm: không có tiền thật nào bị trừ.
checkoutPay: Tiếp tục đến thanh toán an toàn
checkoutResume: Một khoản thanh toán cho công ty này đã được mở và giữ nguyên giá cho đến
checkoutResumeCta: Tiếp tục khoản thanh toán đó
checkoutWorking: Đang mở trang thanh toán an toàn…
checkoutProcessing: Cảm ơn bạn. Nhà cung cấp thanh toán chưa xác nhận khoản thanh toán – quay lại trang này không phải là xác nhận. Đây là thanh toán thử nghiệm: khi được xác nhận, nó chỉ được ghi lại để thử nghiệm và không bao giờ xuất hiện trên bảng xếp hạng công khai.
checkoutCancelled: Phiên thanh toán đã đóng mà chưa trả tiền, nên không có gì bị trừ. Chỗ của công ty này vẫn được giữ đến thời điểm bên dưới; hãy tiếp tục thanh toán để dùng chỗ đó.
checkoutEntered: Khoản thanh toán vào của công ty này đã được xác nhận.
checkoutClosed: Chiến dịch đã đóng, nên hiện không thể thanh toán cho mục tham gia nào.
checkoutPricingMissing: Chưa cấu hình giá nào, nên hiện không thể thanh toán cho mục tham gia nào.
checkoutErrorAmount: Nhập số tiền bằng euro, ví dụ 25 hoặc 25.50.
checkoutErrorBelowMinimum: Số tiền thấp hơn mức tối thiểu cho hạng của bạn.
checkoutErrorTooLarge: Số tiền vượt quá mức một khoản thanh toán có thể chứa.
checkoutErrorTerms: Hãy chấp nhận điều khoản thanh toán để tiếp tục.
checkoutErrorStale: Điều khoản thanh toán đã thay đổi. Hãy tải lại trang, đọc lại và chấp nhận phiên bản hiện hành.
checkoutErrorQuoteChanged: Chỗ cuối cùng với giá cũ đã bị lấy trong lúc bạn cân nhắc, nên mức tối thiểu đã thay đổi. Hãy kiểm tra mức tối thiểu mới và tiếp tục.
checkoutErrorProvider: Nhà cung cấp thanh toán không phản hồi. Không có gì bị trừ; hãy thử lại sau giây lát.
checkoutErrorUnavailable: Hiện không thể mở thanh toán trên trang này. Không có gì bị trừ.
checkoutErrorForbidden: Chỉ Chủ sở hữu hoặc Quản trị viên của công ty đã được duyệt này mới có thể thanh toán cho công ty.
checkoutErrorEntered: Khoản thanh toán vào của công ty này đã được xác nhận.
checkoutErrorGeneric: Đã xảy ra lỗi. Không có gì bị trừ.
checkoutErrorRateLimited: Quá nhiều lần thử trong thời gian ngắn. Không có gì bị trừ; hãy đợi vài phút rồi thử lại.
checkoutErrorTooMany: Hôm nay công ty này đã bắt đầu ba lần thanh toán không kết thúc bằng khoản thanh toán được xác nhận. Không có gì bị trừ; ngày mai có thể bắt đầu lần mới. Các khoản thanh toán thành công không tính vào giới hạn này.
checkoutReentry: Một khoản thanh toán của công ty này đã bị thu hồi do tranh chấp ngân hàng được phân xử bất lợi cho công ty, nên một thanh toán mới cần được chúng tôi duyệt trước. Một nhân viên vận hành duyệt thủ công; không có gì bị trừ và không có gì được giữ cho công ty này.
checkoutErrorReentry: Không thể bắt đầu thanh toán mới cho đến khi chúng tôi duyệt việc công ty này quay lại sau tranh chấp ngân hàng. Không có gì bị trừ.
checkoutErrorSettling: Một khoản thanh toán của công ty này có thể vẫn đang được xác nhận. Chưa có gì mới được bắt đầu; hãy tải lại trang sau một lúc.
topupTitle: Thêm hỗ trợ
topupIntro: Công ty của bạn đã có mục tham gia. Nạp thêm sẽ bổ sung hỗ trợ quảng bá: tổng được xác nhận cao hơn cho vị trí tài trợ cao hơn. Đây là khả năng hiển thị thương mại – không phải đánh giá chất lượng, giải thưởng hay kết quả chính thức của Games hoặc Trophy, và không thứ nào trong số đó có thể mua được.
topupCurrent: Hỗ trợ đã xác nhận hiện tại
topupCurrentRank: Vị trí hiện tại trên bảng xếp hạng thử nghiệm
topupMinimum: Mức nạp thêm tối thiểu
topupAmountLabel: Số tiền tùy chọn bằng euro
topupAmountHint: Ít nhất bằng mức tối thiểu. Chỉ các khoản thanh toán đã xác nhận được tính, và hoàn tiền hoặc thua tranh chấp chỉ thu hồi phần hỗ trợ của khoản thanh toán đó.
topupPresetsLabel: Chọn một số tiền
topupSuggested: Đề xuất
topupDisputeOpen: Có một tranh chấp đang mở trên một khoản thanh toán của công ty này, nên không thể bắt đầu nạp thêm cho đến khi tranh chấp được giải quyết. Không có gì bị trừ.
topupPreviewTitle: Tác động tạm tính của lần nạp thêm này
topupProvisional: Tạm tính: được tính ngay bây giờ từ hỗ trợ đã xác nhận của các công ty khác. Vị trí của bạn chỉ được ấn định khi khoản thanh toán được xác nhận, và hỗ trợ của các công ty khác có thể thay đổi trước đó.
topupProposed: Mức nạp thêm đề xuất
topupAfter: Hỗ trợ nếu được xác nhận
topupRankNow: Vị trí hiện tại
topupRankAfter: Vị trí nếu được xác nhận
topupNotListed: Không có trong bảng xếp hạng: công ty này hiện không đủ điều kiện có vị trí, nên không hiển thị vị trí nào.
topupNoPosition: chưa có
topupPreviewWorking: Đang tính tác động tạm tính…
topupPreviewUnavailable: Hiện không tính được tác động tạm tính. Bạn vẫn có thể thanh toán; không có gì ở đây làm thay đổi số tiền.
topupNoEntry: Có thể nạp thêm sau khi khoản thanh toán vào của công ty này được xác nhận. Hiện chưa có mục tham gia nào để thêm hỗ trợ.
topupDisabled: Nạp thêm đã bị tắt cho chiến dịch này.
topupClosed: Chiến dịch đã đóng, nên hiện không thể thanh toán lần nạp thêm nào.
topupPricingMissing: Không có cấu hình giá nào, nên hiện không thể thanh toán lần nạp thêm nào.
topupUnavailable: Hiện không đọc được điều khoản nạp thêm. Hãy tải lại trang sau giây lát.
topupSettling: Một phiên nạp thêm của công ty này đã kết thúc mà không có khoản thanh toán được xác nhận. Nếu đã trả tiền, xác nhận từ nhà cung cấp vẫn đang trên đường và hỗ trợ sẽ xuất hiện ở đây khi nó đến; nếu không, có thể bắt đầu lần nạp thêm mới sau
topupResume: Một lần nạp thêm cho công ty này đã được mở và giữ nguyên điều khoản cho đến
topupResumeCta: Tiếp tục lần nạp thêm đó
topupPay: Tiếp tục đến thanh toán nạp thêm an toàn
topupProcessing: Cảm ơn bạn. Nhà cung cấp thanh toán chưa xác nhận lần nạp thêm – quay lại trang này không phải là xác nhận, và không vị trí nào thay đổi cho đến khi được xác nhận. Đây là thanh toán thử nghiệm: nó chỉ được ghi lại để thử nghiệm và không bao giờ xuất hiện trên bảng xếp hạng công khai.
topupCancelled: Phiên nạp thêm đã đóng mà chưa trả tiền, nên không có gì bị trừ. Nó vẫn mở đến thời điểm bên dưới; hãy tiếp tục để dùng nó.
topupViewerOnly: Vai trò của bạn ở công ty này là Người xem, chỉ đọc: chỉ Chủ sở hữu hoặc Quản trị viên mới có thể thêm hỗ trợ.
topupErrorBelowMinimum: Số tiền thấp hơn mức nạp thêm tối thiểu.
topupErrorNoEntry: Công ty này không có mục tham gia đã xác nhận để thêm hỗ trợ.
topupErrorDisabled: Nạp thêm đã bị tắt cho chiến dịch này. Không có gì bị trừ.
topupErrorQuoteChanged: Điều khoản nạp thêm đã thay đổi trong lúc bạn cân nhắc. Hãy kiểm tra và tiếp tục.
topupErrorPendingDiffers: Công ty này đã có một lần nạp thêm với số tiền khác đang mở, nên không có gì mới được bắt đầu và không có gì bị trừ. Số tiền bên dưới là của lần nạp thêm đang mở đó; hãy tiếp tục nó, hoặc đợi đến khi nó hết hạn để bắt đầu số tiền khác.
topupErrorTooMany: Hôm nay công ty này đã bắt đầu ba lần thanh toán (mục tham gia và nạp thêm cộng lại) không kết thúc bằng khoản thanh toán được xác nhận. Không có gì bị trừ; ngày mai có thể bắt đầu lần mới. Các khoản thanh toán thành công không tính vào giới hạn này.
topupErrorDisputeOpen: Có một tranh chấp đang mở trên một khoản thanh toán của công ty này, nên không thể bắt đầu nạp thêm cho đến khi tranh chấp được giải quyết. Không có gì bị trừ.
topupDailyCap: Công ty này đã đạt giới hạn nạp thêm hằng ngày: trong bất kỳ 24 giờ nào, các lần nạp thêm đã thanh toán, hoặc còn đang mở hay đang xác nhận, đều được tính. Giới hạn này bảo vệ khỏi việc thử thẻ. Không có gì bị trừ. Có thể bắt đầu lần nạp thêm mới khi lần trước đã quá 24 giờ, hoặc hãy nhờ bộ phận hỗ trợ cho một ngoại lệ tạm thời.
topupErrorDailyCap: Công ty này đã đạt giới hạn nạp thêm hằng ngày (các lần nạp thêm đã thanh toán, đang mở hoặc đang xác nhận trong 24 giờ qua), giới hạn bảo vệ khỏi việc thử thẻ. Không có gì bị trừ. Có thể bắt đầu lần nạp thêm mới khi lần trước đã quá 24 giờ, hoặc hãy nhờ bộ phận hỗ trợ cho một ngoại lệ tạm thời.
topupLeftOne: Hôm nay còn 1 lần nạp thêm
topupLeftMany: Hôm nay còn {n} lần nạp thêm
topupLeftNone: Hôm nay không còn lần nạp thêm nào
signUpUnavailable: Đăng ký tạm thời không khả dụng. Vui lòng thử lại sau.
verificationMailDeferred: Tài khoản của bạn đã được tạo nhưng hiện chưa gửi được email xác nhận. Hãy đăng nhập và yêu cầu gửi lại xác nhận trong tài khoản của bạn.
`);
