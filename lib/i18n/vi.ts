import { parseCatalog } from "./parse.ts";
export const vi=parseCatalog("vi",`
language: Ngôn ngữ
rankings: Xếp hạng
countries: Quốc gia
sectors: Ngành
entry: Doanh nghiệp sáng lập
chapter: CHƯƠNG KHỞI ĐẦU
titleA: Doanh nghiệp của bạn trên
titleB: sân khấu thế giới.
hero: Thế giới sẽ chú ý đến doanh nghiệp của bạn. Câu hỏi là: trước hay sau đối thủ của bạn? Trước hết là bảng xếp hạng theo hỗ trợ trả phí, sau đó là những cuộc thi nơi kỹ năng quyết định.
discover: Tôi muốn được nhìn thấy
preparing: Sắp ra mắt. Chưa nhận thanh toán, bạn sẽ thấy quy tắc trước.
ambition: MỘT THẾ GIỚI. MỘT BỤC VINH QUANG.
storyNav: Câu chuyện
storyTitle: Một thế giới. Một bục vinh quang.
storyLede: Origin Trophy là một sân khấu thế giới với hai bảng xếp hạng: một cho doanh nghiệp, một cho cá nhân. Mọi thứ bắt đầu bằng mùa tiền giải, nơi sự hỗ trợ quyết định thứ tự, rồi tiếp tục với các trận đấu, nơi chỉ kết quả mới được tính.
storyPreseasonTitle: Mùa tiền giải
storyPreseason: Trước hết là giai đoạn tiền mùa giải với bảng xếp hạng tài trợ. Khi bảng mở, một vị trí trên đó có thể được hỗ trợ, và chúng tôi nói rõ: đó là sự hiện diện, không phải đánh giá chất lượng. Chỉ hỗ trợ đã xác nhận mới được tính, và khoản hoàn tiền sẽ trừ lại.
storyGamesTitle: Origin Games
storyGames: Sau đó sẽ là các trận đấu. Ở đó, kết quả không thể mua được: chỉ thành tích quyết định. Bảng xếp hạng tài trợ và kết quả thi đấu không bao giờ trộn lẫn.
storyFoundingTitle: Chương sáng lập
storyFounding: Mười doanh nghiệp đầu tiên giữ huy hiệu Founding Ten mãi mãi. Huy hiệu ghi nhận thứ tự họ đến, không phải vị trí trên bảng xếp hạng.
storyRulesTitle: Những quy tắc không có ngoại lệ
storyRule1: Thứ tự theo hỗ trợ đã xác nhận; nếu bằng nhau, bên đạt mức đó trước sẽ xếp trên.
storyRule2: Không có doanh nghiệp, con số hay hoạt động bịa đặt.
storyRule3: Chỉ hiển thị logo đã được duyệt.
storyRule4: Kết quả thi đấu không thể mua được.
explore: Xem bục vinh quang
board: Bảng xếp hạng tài trợ của doanh nghiệp sáng lập
boardDesc: Hiển thị toàn cầu theo hỗ trợ quảng bá hợp lệ đã xác nhận.
all: Tất cả doanh nghiệp
empty: Bục vinh quang còn trống. Vị trí thứ nhất đang để ngỏ.
emptyDesc: Khi những doanh nghiệp đầu tiên được duyệt và đã thanh toán, bạn sẽ thấy họ ở đây. Chúng tôi không bịa ra ai, cũng không bịa thứ hạng.
unavailable: Hiện không khả dụng
retry: Vui lòng thử lại sau ít phút.
sponsored: ĐƯỢC TÀI TRỢ / THƯƠNG MẠI
adLabel: Quảng cáo
skipToContent: Chuyển đến nội dung
disclosure: Vị trí phản ánh tổng hỗ trợ quảng bá trả phí hợp lệ đã xác nhận, không phải chất lượng doanh nghiệp. Hỗ trợ nhiều hơn có vị trí cao hơn. Nếu bằng nhau, ưu tiên thời điểm xác nhận tổng hiện tại sớm hơn, rồi ID doanh nghiệp. Hoàn tiền và bồi hoàn loại bỏ hỗ trợ không hợp lệ. Thanh toán không mua được kết quả Games hay cúp thường niên.
next: CHƯƠNG TIẾP THEO · ĐANG PHÁT TRIỂN
gamesTitle: Trí tuệ. Chiến lược. Kỹ năng.
gamesDesc: Origin Games sẽ kết nối doanh nghiệp đã xác minh trong các thử thách cạnh tranh. Trò chơi đang phát triển; chưa có trận đấu hay kết quả đang hoạt động. Chơi và thách đấu sẽ cần đăng ký và tư cách thành viên doanh nghiệp đã xác minh.
gamesRule: Ở đây tiền không còn giúp được gì. Hỗ trợ tiền mùa giải mua sự hiện diện, không mua kết quả Games hay cúp thường niên.
joinTitle: Sẽ có người đầu tiên. Sao không phải là bạn?
joinDesc: Các doanh nghiệp sáng lập khởi động Origin Trophy và là những người đầu tiên có chỗ trên bảng xếp hạng tài trợ. Bạn đến sớm. Điều đó hiếm khi xảy ra.
step1: Xác minh doanh nghiệp
step1Desc: Xác minh email công việc, thông tin doanh nghiệp và quyền đại diện.
step2: Chọn mức hỗ trợ
step2Desc: Xem mức tham gia tối thiểu, điều khoản và tác động của hỗ trợ bổ sung trước khi trả tiền.
step3: Vào bảng xếp hạng tài trợ
step3Desc: Doanh nghiệp được duyệt xuất hiện khi thanh toán hợp lệ được xác nhận.
closed: Chưa mở đăng ký
closedDesc: Đang chuẩn bị đăng ký an toàn và xử lý thanh toán. Trang web này chưa thu tiền.
prices: Mức tối thiểu dự kiến: 25 EUR cho 10 doanh nghiệp thanh toán đầu tiên, 50 EUR cho doanh nghiệp 11–100, sau đó 100 EUR. Founding Ten ghi nhận thứ tự tham gia, không phải thứ hạng, không cộng điểm xếp hạng hay lợi thế Games. Hỗ trợ hợp lệ bổ sung có thể cải thiện vị trí. Điều khoản cuối cùng và phiên bản giá sẽ hiển thị trước khi thanh toán.
terms: Điều khoản tham gia
privacy: Quyền riêng tư
commercial: Công bố thương mại
preseason: Quy tắc tiền mùa giải
refunds: Hoàn tiền
verification: Xác minh doanh nghiệp
prohibited: Ngành nghề và nội dung bị cấm
draft: BẢN NHÁP TRƯỚC RA MẮT · CHỜ RÀ SOÁT
draftDesc: Trang này mô tả sản phẩm dự kiến. Điều khoản cuối cùng đã rà soát sẽ công bố trước khi mở đăng ký và thanh toán.
termsText: Danh tính đơn vị vận hành, liên hệ, hợp đồng và giải quyết tranh chấp sẽ công bố trước khi tham gia trả phí. Tiền mùa giải cung cấp hiển thị quảng bá được ghi rõ; Games và cúp tranh tài thường niên độc lập.
privacyText: Đang lập tài liệu về bên kiểm soát dữ liệu, nhà cung cấp, mục đích, thời gian lưu và liên hệ quyền riêng tư. Bản này không nhận đơn hay thanh toán. Hosting có thể xử lý dữ liệu kỹ thuật yêu cầu. Ngôn ngữ đã chọn được lưu bằng cookie tùy chọn; chính sách cuối cùng sẽ mô tả các quy trình này.
adsText: Quảng cáo tách biệt với hỗ trợ xếp hạng. Mua quảng cáo không cộng hỗ trợ trừ khi đề nghị ghi rõ một phần hỗ trợ hợp lệ riêng.
eligibilityText: Tham gia trả phí cần email công việc đã xác minh, rà soát doanh nghiệp và xác nhận quyền đại diện. Nhóm đủ điều kiện và ngày chiến dịch sẽ công bố trước khi mở thanh toán.
refundsText: Bản này chưa thu tiền. Điều kiện hoàn tiền, hủy, hóa đơn và thuế sẽ công bố trước khi thanh toán. Hoàn tiền và bồi hoàn đã xác nhận loại bỏ phần hỗ trợ không hợp lệ tương ứng; lịch sử kiểm toán được giữ lại.
verificationText: Kiểm soát hộp thư, liên hệ tên miền, thông tin pháp nhân và quyền đại diện là các kiểm tra riêng. Chỉ xác minh hộp thư không chứng minh quyền đại diện. Hồ sơ đã xác minh nghĩa là hoàn tất kiểm tra nền tảng, không phải đánh giá độc lập về chất lượng, khả năng thanh toán hay thành tích.
position: Vị trí được tài trợ
bestPosition: Vị trí tốt nhất từng đạt
latestMoves: Biến động mới nhất
company: Doanh nghiệp
support: Hỗ trợ hợp lệ
companyCount: Doanh nghiệp
clear: Xóa bộ lọc
filtered: Chế độ lọc · Vị trí giữ nguyên thứ hạng thế giới
back: Quay lại
download: Tải thẻ hiển thị tài trợ
verified: Doanh nghiệp đã xác minh
countriesDesc: Khám phá hiển thị tài trợ đã xác nhận theo quốc gia.
sectorsDesc: Khám phá hiển thị tài trợ đã xác nhận theo ngành.
leads: Dẫn đầu
yourCountry: Quốc gia của bạn
countryEmpty: {country} chưa có doanh nghiệp nào trên bảng xếp hạng. Doanh nghiệp đầu tiên từ đó có mặt trên bảng sẽ dẫn đầu quốc gia của mình.
noCountries: Chưa có quốc gia nào trên bảng xếp hạng.
noSectors: Chưa có ngành nào trên bảng xếp hạng. Doanh nghiệp đầu tiên có mặt trên bảng sẽ dẫn đầu ngành của mình.
countryPosition: Trong quốc gia
sectorPosition: Trong ngành
placeAbove: Hơn một bậc
placeBelow: Kém một bậc
supportGap: Chênh lệch hỗ trợ
share: Chia sẻ
copyLink: Sao chép liên kết
linkCopied: Đã sao chép liên kết
badgeTitle: Huy hiệu cho trang web doanh nghiệp
badgeHelp: Doanh nghiệp có thể hiển thị vị trí tài trợ trên trang web của mình. Huy hiệu liên kết về đây và tự cập nhật.
badgeCopy: Sao chép mã
badgeCopied: Đã sao chép mã
newTab: mở trong thẻ mới
supportTie: Cùng mức hỗ trợ: doanh nghiệp đạt mức đó trước sẽ đứng trên.
install: Thêm vào màn hình chính
installDesc: Mang Origin Trophy vào điện thoại.
ios: Trong Safari, mở Chia sẻ rồi chọn Thêm vào Màn hình chính.
installed: Đang thêm Origin Trophy vào thiết bị.
installLater: Bạn có thể thêm Origin Trophy từ menu trình duyệt.
skip: Bỏ qua mở đầu
replay: Phát lại mở đầu
chooseTitle: Bạn thuộc về đâu?
chooseBusiness: Doanh nghiệp
chooseBusinessDesc: Nhận một chỗ trên bảng xếp hạng doanh nghiệp. Từ {first} EUR.
choosePerson: Cá nhân
choosePersonDesc: Bảng xếp hạng riêng, tách khỏi doanh nghiệp.
chooseLater: Chỉ ghé xem
peopleNav: Cá nhân
peopleTitleA: Vị trí của bạn trên
peopleTitleB: sân khấu thế giới.
businessNav: Doanh nghiệp
siteDescription: Bảng xếp hạng thế giới được tài trợ dành cho doanh nghiệp và cá nhân. Một thế giới. Một bục vinh quang.
arrivalDesc: Thứ tự theo mức hỗ trợ trả phí đã xác nhận. Doanh nghiệp và cá nhân có bảng xếp hạng riêng.
iAmCompany: Tôi đến với tư cách doanh nghiệp
peopleHero: Hầu hết mọi người chỉ đứng xem. Bạn thì không. Bảng xếp hạng cá nhân theo mức hỗ trợ trả phí, tách biệt với doanh nghiệp.
peopleBoard: Bảng xếp hạng tài trợ cá nhân
peopleEmpty: Vị trí số một vẫn còn trống. Thật bất ngờ.
peopleEmptyDesc: Cá nhân có bảng xếp hạng riêng, không bao giờ trộn lẫn với doanh nghiệp. Hiện chưa có ai và chúng tôi không hiển thị hồ sơ mẫu.
peopleOpening: Hồ sơ cá nhân sẽ sớm mở. Bạn đã có thể tạo tài khoản ngay bây giờ. Rồi bạn sẽ thấy.
peopleCta: Tạo tài khoản
peopleDisclosure: Vị trí phản ánh tổng hỗ trợ quảng bá trả phí hợp lệ đã xác nhận, không phải giá trị, tài năng hay mức độ nổi tiếng của một người. Hỗ trợ nhiều hơn có vị trí cao hơn. Nếu bằng nhau, ưu tiên thời điểm xác nhận tổng hiện tại sớm hơn, rồi ID hồ sơ. Hoàn tiền và bồi hoàn loại bỏ hỗ trợ không hợp lệ. Thanh toán không mua được kết quả Games hay cúp thường niên.
peopleReport: Có ai đang dùng tên của bạn hoặc mạo danh người khác? Hãy viết tới office@origintrophy.com; chúng tôi sẽ kiểm tra và gỡ tên nếu cần.
disclosureLead: Đúng vậy, ở đây bạn có thể mua một vị trí. Tài năng thì không.
visionImagine: Hãy hình dung.
visionFree: Vị trí số một thế giới vẫn còn trống.
visionTaken: Vị trí số một thế giới đã có chủ. Được bao lâu?
visionWin: Số một. Giờ hãy giữ lấy.
visionYou: BẠN
visionContinue: Tiếp tục vào trang
visionPeople: Người trên Trái Đất
visionOne: Chỉ một người sẽ là số một.
previewPrompt: Thử xem: nhập tên công ty của bạn.
previewPlaceholder: Tên công ty
previewNote: Chỉ là bản xem trước trên màn hình của bạn. Không có gì được lưu hay công bố.
previewTag: XEM TRƯỚC
previewYourCompany: Công ty của bạn
previewClear: Xóa tên
previewTryIt: Thử với tên công ty của bạn
previewShownHere: Hiển thị với tên công ty của bạn, chỉ trên màn hình của bạn.
foundingOpen: Suất Founding Ten còn trống
heroEyebrow: MÙA SÁNG LẬP
homeTitleA: Để bạn được thấy
homeTitleB: trước đối thủ.
homeLede: Bảng xếp hạng doanh nghiệp có tài trợ: hỗ trợ nhiều hơn, vị trí cao hơn. Vị trí mua được, chất lượng thì không.
claim: Nhận chỗ của bạn
seeBoard: Xem bảng xếp hạng
foundingTitle: {limit} doanh nghiệp đầu tiên từ {first} EUR. Sau đó {next}, rồi {later}.
foundingBody: Giá dự kiến: 25 EUR cho 10 doanh nghiệp đầu, 50 EUR cho doanh nghiệp thứ 11 đến 100, sau đó 100 EUR. Huy hiệu Founding Ten vẫn thuộc về bạn và không cộng thêm thứ hạng. Mức vào tối thiểu không phải vị trí được đảm bảo. Bạn sẽ thấy điều kiện cuối cùng trước khi thanh toán.
foundingLeft: Còn {open} trên {limit} chỗ với giá {price} EUR.
foundingThen: Sau đó {next} EUR.
foundingFull: Founding Ten đã đủ chỗ.
foundingNow: Nay là {next} EUR.
foundingRule: Một chỗ được tính sau khi thanh toán được xác nhận.
chooseBusinessDescSoon: Nhận một chỗ trên bảng xếp hạng doanh nghiệp. Dự kiến tham gia từ {first} EUR.
chooseBusinessDescBare: Nhận một chỗ trên bảng xếp hạng doanh nghiệp.
foundingTitleShort: {limit} doanh nghiệp đầu tiên từ {first} EUR. Sau đó giá tăng.
foundingTitleSoon: {limit} doanh nghiệp đầu tiên với giá dự kiến {first} EUR. Sau đó giá tăng.
foundingTitleBare: {limit} doanh nghiệp đầu tiên. Sau đó giá tăng.
foundingSoon: Founding Ten: hiện đã có {taken} trên {limit} chỗ. Sắp mở.
emptyNote: Chúng tôi chỉ đăng bạn sau khi được duyệt và thanh toán.
emptyClaim: Nhận vị trí thứ nhất từ {price} EUR
waitlistTitle: Một email khi Founding Ten mở.
waitlistDesc: Thanh toán mở như một sự kiện ra mắt, sau thông báo. Hãy để lại email và chúng tôi sẽ viết khi điều đó xảy ra. Tham gia danh sách không mất phí và không giữ chỗ gì.
waitlistEmail: Email
waitlistKind: Tôi là
waitlistKindCompany: Một doanh nghiệp
waitlistKindPerson: Một cá nhân
waitlistCompany: Tên doanh nghiệp (không bắt buộc)
waitlistConsent: Hãy gửi email cho tôi khi Founding Ten mở.
waitlistSubmit: Tham gia danh sách chờ
waitlistSending: Đang gửi…
waitlistThanks: Cảm ơn bạn. Chúng tôi sẽ gửi liên kết xác nhận đến địa chỉ này. Bạn có tên trong danh sách sau khi xác nhận.
waitlistInvalidEmail: Hãy nhập địa chỉ email hợp lệ.
waitlistConsentNeeded: Hãy chọn ô nếu bạn muốn chúng tôi gửi email.
waitlistFailed: Đã xảy ra lỗi và chưa lưu gì. Vui lòng thử lại.
waitlistBusy: Quá nhiều lần thử. Hãy đợi một lát rồi thử lại.
waitlistNote: Chúng tôi chỉ dùng địa chỉ của bạn để viết về việc Founding Ten mở, và mỗi thư đều có liên kết hủy đăng ký.
waitlistConfirmTitle: Xác nhận email của bạn
waitlistConfirmCta: Xác nhận email của tôi
waitlistConfirmed: Đã xác nhận. Chúng tôi sẽ viết khi Founding Ten mở.
waitlistConfirmFailed: Liên kết này không hợp lệ, đã hết hạn hoặc đã được dùng.
waitlistUnsubscribeTitle: Hủy đăng ký
waitlistUnsubscribeCta: Hủy đăng ký
waitlistUnsubscribed: Bạn đã hủy đăng ký. Chúng tôi sẽ không viết về Founding Ten nữa.
waitlistUnsubscribeFailed: Liên kết hủy đăng ký này không hợp lệ.
waitlistUnsubscribeLink: Đổi ý? Hủy đăng ký
waitlistPolicy: Danh sách chờ: nếu bạn yêu cầu nhận email khi Founding Ten mở, chúng tôi lưu địa chỉ email, việc bạn là doanh nghiệp hay cá nhân, tên doanh nghiệp (nếu có), ngôn ngữ, cùng thời điểm và nội dung bạn đã đồng ý. Chúng tôi gửi một email xác nhận và sau khi bạn xác nhận sẽ viết về việc mở. Mỗi thư đều có liên kết hủy đăng ký. Hủy đăng ký sẽ dừng các thư tiếp theo và chúng tôi giữ ghi nhận rằng bạn đã hủy. Chính sách cuối cùng sẽ nêu thời hạn lưu trữ.
rankHero: Nơi thế giới nhìn thấy bạn.
foundingHall: Mười suất cho những người đến đầu tiên. Mỗi suất giữ huy hiệu Founding Ten mãi mãi: huy hiệu ghi nhận thứ tự gia nhập, không phải vị trí trên bảng xếp hạng.
perksTitle: Một vị trí trên bảng xếp hạng mang lại gì cho bạn
perk1: Trên bảng xếp hạng thế giới
perk1Desc: Tên doanh nghiệp của bạn trên bảng xếp hạng công khai, ai cũng có thể mở, ở bất cứ đâu. Ba vị trí đầu đứng trên bục.
perk2: Trang riêng của doanh nghiệp
perk2Desc: Logo, mô tả, quốc gia và lĩnh vực trên trang riêng của bạn, kèm dấu doanh nghiệp đã được nền tảng xác minh.
perk3: Doanh nghiệp đầu tiên ở quê nhà
perk3Desc: Bảng xếp hạng có thể xem theo quốc gia và lĩnh vực. Trở thành doanh nghiệp đầu tiên của quốc gia hay lĩnh vực của bạn bắt đầu từ đây.
perk4: Thẻ để chia sẻ
perk4Desc: Hình ảnh sẵn có về vị trí của bạn cho LinkedIn, website hoặc thông cáo báo chí. Chỉ một cú nhấp.
perk5: Huy hiệu Founding Ten
perk5Desc: Mười doanh nghiệp thanh toán đầu tiên giữ nó mãi mãi. Nó thuộc về người đến trước, không phải người trả nhiều nhất.
perk6: Bằng 20 ngôn ngữ
perk6Desc: Origin Trophy nói 20 ngôn ngữ, để mọi người khắp thế giới có thể tìm thấy doanh nghiệp của bạn.
tiersTitle: Càng sớm càng tốt
tierRange: Doanh nghiệp thứ {from} đến {through}
tierOpen: Từ doanh nghiệp thứ {from}
tierFrom: từ {price}
tierBadge: + huy hiệu Founding Ten mãi mãi
tierNote: Mức tham gia tối thiểu dự kiến. Mức tối thiểu cho bạn quyền tham gia, không phải vị trí: thứ tự theo tổng mức hỗ trợ hợp lệ đã xác nhận. Bạn sẽ thấy điều khoản cuối cùng và bảng giá hiện hành trước khi thanh toán.
flowAuthSignIn: Đăng nhập
flowAuthSignUp: Tạo tài khoản
flowAuthRegister: Đăng ký
flowAuthEmail: Email
flowAuthPassword: Mật khẩu
flowAuthSignInTitle: Đăng nhập Origin Trophy
flowAuthSignInIntro: Dùng email và mật khẩu bạn đã đăng ký.
flowAuthSignUpTitle: Tạo tài khoản Origin Trophy của bạn
flowAuthSignUpIntro: Email đăng nhập có thể là địa chỉ cá nhân. Bạn sẽ xác nhận một email công việc riêng của công ty sau, khi nộp hồ sơ doanh nghiệp.
flowAuthPasswordHint: Ít nhất 12 ký tự. Độ dài quan trọng hơn ký hiệu.
flowAuthSubmitting: Đang xử lý…
flowAuthSignInCta: Đăng nhập
flowAuthSignUpCta: Tạo tài khoản
flowAuthHaveAccount: Đã có tài khoản?
flowAuthNoAccount: Chưa có tài khoản?
flowAuthSignUpAccepted: Kiểm tra hộp thư đến. Nếu địa chỉ này chưa đăng ký, thư xác nhận đang được gửi đến.
flowAuthSignUpNeutral: Chúng tôi trả lời giống nhau dù địa chỉ đã đăng ký hay chưa, nên không thể dùng trang này để biết ai có tài khoản.
flowAuthInvalidCredentials: Tổ hợp email và mật khẩu này không được chấp nhận.
flowAuthSecondFactor: Mã xác minh
flowAuthSecondFactorHint: Mã sáu chữ số từ ứng dụng xác thực của bạn.
flowAuthSecondFactorWanted: Nhập mã xác minh từ ứng dụng xác thực của bạn.
flowAuthEmailRequired: Nhập địa chỉ email của tài khoản.
flowAuthPasswordRequired: Nhập mật khẩu.
flowAuthPasswordTooShort: Mật khẩu phải có ít nhất 12 ký tự.
flowAuthCredentialsRejected: Email hoặc mật khẩu này không được chấp nhận. Hãy dùng email hợp lệ và mật khẩu ít nhất 12 ký tự.
flowAuthGenericFailure: Đã xảy ra lỗi. Không có gì được lưu.
flowAuthRateLimited: Quá nhiều lần thử. Chờ một chút rồi thử lại.
flowAuthOffline: Không thể kết nối đến máy chủ. Kiểm tra kết nối rồi thử lại.
flowAuthForgotPassword: Quên mật khẩu?
flowAuthMailDeferred: Gửi email chưa được bật, nên hiện không thể gửi tin nhắn. Đây là công việc đã lên kế hoạch, không phải lỗi của bạn.
flowAuthLocaleSaveFailed: Bạn đã đăng nhập nhưng không thể lưu ngôn ngữ email.
flowAuthContinueAccount: tiếp tục đến tài khoản
flowAuthRetryLocaleSave: Thử lưu ngôn ngữ lại
flowAuthServiceUnavailable: Đăng nhập và đăng ký tạm thời không khả dụng. Vui lòng thử lại sau.
flowAuthSignUpUnavailable: Đăng ký tạm thời không khả dụng. Vui lòng thử lại sau.
flowAuthVerificationMailDeferred: Tài khoản của bạn đã được tạo nhưng hiện chưa gửi được email xác nhận. Hãy đăng nhập và yêu cầu gửi lại xác nhận trong tài khoản của bạn.
flowResetAccount: Tài khoản
flowResetForgotTitle: Đặt lại mật khẩu
flowResetForgotIntro: Nhập email bạn đã dùng để đăng ký. Nếu email thuộc một tài khoản, chúng tôi sẽ gửi liên kết để chọn mật khẩu mới. Liên kết chỉ dùng được một lần và hết hạn sau một giờ.
flowResetForgotCta: Gửi liên kết đặt lại
flowResetResetRequested: Nếu địa chỉ này thuộc một tài khoản, liên kết đặt lại đang được gửi. Hãy kiểm tra hộp thư đến và thư rác nếu không thấy.
flowResetResetTitle: Chọn mật khẩu mới
flowResetResetIntro: Chọn mật khẩu mới cho tài khoản của bạn. Khi thay đổi, tất cả phiên đang đăng nhập sẽ bị đăng xuất.
flowResetResetCodeLabel: Mã đặt lại
flowResetNewPassword: Mật khẩu mới
flowResetResetCta: Lưu mật khẩu mới
flowResetResetDone: Mật khẩu đã được thay đổi và tất cả phiên đã đăng xuất. Hãy đăng nhập bằng mật khẩu mới.
flowResetResetInvalid: Liên kết này không còn dùng được: đã được sử dụng, đã hết hạn hoặc bị thay thế bằng liên kết mới hơn. Hãy yêu cầu liên kết mới.
flowResetResetRequestAgain: Yêu cầu liên kết mới
flowResetEmail: Email
flowResetEmailRequired: Nhập địa chỉ email của tài khoản.
flowResetPasswordTooShort: Mật khẩu phải có ít nhất 12 ký tự.
flowResetPasswordHint: Ít nhất 12 ký tự. Độ dài quan trọng hơn ký hiệu.
flowResetSubmitting: Đang xử lý…
flowResetSignInCta: Đăng nhập
flowResetMailDeferred: Gửi email chưa được bật, nên hiện không thể gửi tin nhắn. Đây là công việc đã lên kế hoạch, không phải lỗi của bạn.
flowResetRateLimited: Quá nhiều lần thử. Chờ một chút rồi thử lại.
flowResetOffline: Không thể kết nối đến máy chủ. Kiểm tra kết nối rồi thử lại.
flowResetGenericFailure: Đã xảy ra lỗi. Không có gì được lưu.
`);
