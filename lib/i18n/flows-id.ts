import { parseFlows } from "./parse.ts";
export const flowsId=parseFlows("id",`
signIn: Masuk
signUp: Buat akun
signOut: Keluar
account: Akun
register: Daftar
email: Email
password: Kata sandi
signInTitle: Masuk ke Origin Trophy
signInIntro: Gunakan email dan kata sandi yang Anda pakai saat mendaftar.
signUpTitle: Buat akun Origin Trophy Anda
signUpIntro: Email login Anda boleh berupa alamat pribadi. Email kerja perusahaan yang terpisah akan Anda konfirmasi nanti, saat pengajuan Bisnis.
passwordHint: Minimal 12 karakter. Panjang lebih penting daripada simbol.
submitting: Memproses…
retry: Coba lagi
signInCta: Masuk
signUpCta: Buat akun
haveAccount: Sudah punya akun?
noAccount: Belum punya akun?
signUpAccepted: Periksa kotak masuk Anda. Jika alamat itu belum terdaftar, konfirmasi sedang dalam perjalanan.
signUpNeutral: Kami menjawab dengan cara yang sama baik alamat sudah terdaftar maupun belum, sehingga halaman ini tidak bisa dipakai untuk mengetahui siapa yang punya akun.
signedOut: Anda telah keluar.
invalidCredentials: Kombinasi email dan kata sandi itu tidak diterima.
secondFactor: Kode verifikasi
secondFactorHint: Kode enam digit dari aplikasi autentikator Anda.
secondFactorWanted: Masukkan kode verifikasi dari aplikasi autentikator Anda.
emailRequired: Masukkan alamat email akun Anda.
passwordRequired: Masukkan kata sandi Anda.
passwordTooShort: Kata sandi Anda minimal 12 karakter.
credentialsRejected: Email atau kata sandi itu tidak diterima. Gunakan alamat email yang valid dan kata sandi minimal 12 karakter.
genericFailure: Terjadi kesalahan. Tidak ada yang disimpan.
rateLimited: Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.
offline: Server tidak dapat dijangkau. Periksa koneksi Anda lalu coba lagi.
verifyEmailTitle: Konfirmasi email Anda
verifyEmailIntro: Buka tautan konfirmasi yang kami kirim. Anda juga bisa menempelkan kode dari pesan itu di sini.
verifyEmailCta: Konfirmasi email
verifyEmailDone: Email akun Anda sudah dikonfirmasi.
verifyEmailFailed: Tautan konfirmasi itu tidak valid, kedaluwarsa, atau sudah digunakan.
verifyEmailResend: Kirim konfirmasi baru
verifyEmailPending: Email akun Anda belum dikonfirmasi.
verifyEmailVerified: Email akun dikonfirmasi
tokenLabel: Kode konfirmasi
forgotPassword: Lupa kata sandi?
forgotTitle: Atur ulang kata sandi Anda
forgotIntro: Masukkan email yang Anda pakai saat mendaftar. Jika email itu milik sebuah akun, kami kirim tautan untuk memilih kata sandi baru. Tautan hanya berlaku sekali dan kedaluwarsa dalam satu jam.
forgotCta: Kirim tautan pengaturan ulang
resetRequested: Jika alamat itu milik sebuah akun, tautan pengaturan ulang sedang dalam perjalanan. Periksa kotak masuk Anda dan, jika tidak ada, folder spam.
resetTitle: Pilih kata sandi baru
resetIntro: Pilih kata sandi baru untuk akun Anda. Saat kata sandi berubah, semua sesi yang sedang masuk akan dikeluarkan.
resetCodeLabel: Kode pengaturan ulang
newPassword: Kata sandi baru
resetCta: Simpan kata sandi baru
resetDone: Kata sandi Anda telah diubah dan semua sesi dikeluarkan. Masuk dengan kata sandi baru.
resetInvalid: Tautan ini tidak lagi berfungsi: sudah digunakan, kedaluwarsa, atau digantikan tautan yang lebih baru. Minta yang baru.
resetRequestAgain: Minta tautan baru
mailDeferred: Pengiriman email belum diaktifkan, sehingga saat ini tidak ada pesan yang dapat dikirim. Ini pekerjaan yang dijadwalkan, bukan kesalahan di pihak Anda.
accountTitle: Akun Anda
accountEmail: Email akun
accountWorkEmail: Email kerja perusahaan
accountNotVerified: Belum dikonfirmasi
accountVerified: Dikonfirmasi
joinTitleNew: Ikut serta di Origin Trophy
joinIntroNew: Dua dunia peserta, diberi peringkat terpisah dan tidak pernah dicampur.
joinBusiness: Bisnis
joinBusinessDesc: Perusahaan, merek, dan organisasi. Jalur ini yang terbuka sekarang.
joinBusinessCta: Mulai pengajuan Bisnis
joinBusinessResume: Lanjutkan pengajuan Bisnis Anda
joinPeople: Individu
joinPeopleDesc: Perorangan, kreator, atlet, dan tokoh publik. Segera hadir: pendaftaran Individu belum dibuka dan belum ada yang bisa dimulai di sini.
joinPeopleBadge: Segera hadir
joinSignInFirst: Masuk untuk memulai pengajuan Bisnis.
joinVerifyFirst: Konfirmasi email akun Anda sebelum memulai pengajuan Bisnis.
joinBusinessChanges: Selesaikan perubahan yang diminta tim peninjau
joinBusinessView: Lihat pengajuan Bisnis Anda yang telah dikirim
joinChangesNote: Tim peninjau meminta perubahan sebelum pengajuan ini dapat dilanjutkan.
joinSubmittedNote: Pengajuan ini telah dikirim. Buka untuk melihat statusnya saat ini.
applicationTitle: Pengajuan Bisnis
applicationIntro: Disimpan seiring Anda mengisi. Anda bisa menutup halaman ini dan kembali nanti.
legalName: Nama hukum perusahaan
legalNameHint: Persis seperti yang terdaftar.
registrationNumber: Nomor registrasi perusahaan
registrationNumberHint: Pengenal yang digunakan perusahaan untuk terdaftar, persis seperti yang tertulis di register.
displayName: Nama tampilan publik
displayNameHint: Cara perusahaan muncul di papan peringkat.
domain: Domain resmi perusahaan
domainHint: Hanya domain, misalnya example.com. Jika Anda menempelkan alamat lengkap, kami hapus https://, www., dan path-nya untuk Anda.
workEmail: Email kerja di domain tersebut
workEmailHint: Harus berupa kotak surat di domain di atas. Terpisah dari email login Anda.
country: Negara utama
countryHint: Kode negara dua huruf, misalnya CZ.
sector: Sektor
website: Situs web
websiteHint: Alamat lengkap, misalnya https://www.example.com. Jika Anda tidak menulis https://, kami menambahkannya.
summary: Deskripsi publik singkat
summaryHint: Opsional. Ditampilkan di profil publik setelah disetujui.
attestation: Saya berwenang mewakili perusahaan ini dan rincian di atas akurat.
attestationRecorded: Pernyataan perwakilan tercatat
attestationNeedsDetails: Isi rincian perusahaan yang wajib sebelum mengonfirmasi ini.
attestationWithdrawn: Anda mengubah rincian yang dicakup pernyataan, sehingga pernyataan ditarik. Konfirmasi lagi.
saveDraft: Simpan draf
saved: Draf disimpan
savedAt: Terakhir disimpan
resumed: Pengajuan tersimpan Anda dilanjutkan.
conflict: Pengajuan ini diubah di tempat lain. Muat ulang untuk mendapatkan versi terbaru sebelum menyimpan lagi.
reload: Muat ulang
missing: Masih diperlukan:
fieldInvalid: Periksa kolom ini.
claimTitle: Konfirmasi email kerja perusahaan
claimIntro: Status Bisnis berasal dari bukti bahwa Anda dapat membaca kotak surat di domain perusahaan. Email login Anda tidak cukup, dan mengonfirmasinya tidak mengonfirmasi perusahaan.
claimSend: Kirim konfirmasi ke email kerja
claimSent: Konfirmasi untuk email kerja masuk antrean.
claimPending: Konfirmasi tertunda
claimVerified: Email kerja dikonfirmasi
claimUnverified: Belum dikonfirmasi
claimManual: Peninjauan manual diminta
claimNeedsEmail: Masukkan dulu domain perusahaan dan email kerja di domain itu.
claimVerifyTitle: Konfirmasi email kerja perusahaan
claimVerifyCta: Konfirmasi email kerja
claimVerifyDone: Email kerja perusahaan sudah dikonfirmasi.
claimVerifyFailed: Tautan konfirmasi itu tidak valid, kedaluwarsa, atau sudah digunakan. Minta yang baru dari pengajuan.
manualTitle: Tidak bisa memakai jalur otomatis?
manualIntro: Beberapa perusahaan tidak dapat menerima konfirmasi di domain yang diklaim: kotak surat bersama yang tidak dibaca siapa pun, domain yang tidak menerima email eksternal, staf di domain lain. Jelaskan situasinya dan tim peninjau akan memeriksanya. Ini permintaan, bukan persetujuan, dan dengan sendirinya tidak memberikan apa pun.
manualReason: Mengapa konfirmasi otomatis tidak bisa berjalan
manualCta: Minta peninjauan manual
manualDone: Peninjauan manual diminta. Tim peninjau akan menghubungi Anda.
manualTooShort: Jelaskan situasinya minimal dalam 20 karakter.
submitTitle: Kirim untuk ditinjau
termsTitle: Ketentuan partisipasi Bisnis
termsLead: Mengirim pengajuan mensyaratkan persetujuan atas ketentuan partisipasi Bisnis yang berlaku. Persetujuan ini terpisah dari pernyataan perwakilan dan konfirmasi logo apa pun.
termsReadLink: Baca ketentuan partisipasi Bisnis (dibuka di tab baru)
termsVersionLabel: Versi
termsRequired: Baca dan setujui ketentuan partisipasi Bisnis sebelum mengirim.
submitNeedsTerms: Setujui ketentuan partisipasi Bisnis sebelum mengirim.
submitTermsStale: Ketentuan partisipasi Bisnis berubah saat halaman ini terbuka. Muat ulang halaman, baca versi terbaru, dan setujui sebelum mengirim.
submitIntro: Mengirim akan meneruskan pengajuan ini ke tim peninjau. Ini membuat catatan perusahaan, menjadikan Anda pemiliknya, dan mencatat email kerja yang telah dikonfirmasi sebagai bukti Anda untuk perusahaan ini.
submitCta: Kirim pengajuan
submitDone: Pengajuan terkirim. Tim peninjau akan memeriksanya.
submitBlocked: Selesaikan pengajuan dan konfirmasi email kerja sebelum mengirim.
submitIncomplete: Beberapa rincian wajib masih kurang.
submitNeedsAttestation: Konfirmasi pernyataan perwakilan sebelum mengirim.
submitNeedsWorkEmail: Konfirmasi email kerja perusahaan sebelum mengirim.
submitDomainTaken: Perusahaan lain sudah terdaftar di domain ini. Hubungi dukungan jika itu perusahaan Anda.
submitNameTaken: Nama tampilan publik itu sudah dipakai. Pilih yang lain.
changesTitle: Tim peninjau meminta perubahan
changesLead: Tim peninjau telah memeriksa pengajuan ini dan meminta perubahan sebelum dapat dilanjutkan.
changesNotesLabel: Apa yang diminta tim peninjau
changesWhatNow: Perbaiki rincian di bawah dan kirim kembali pengajuan untuk ditinjau. Tidak ada yang dipublikasikan selama pengajuan ini terbuka.
changesLockedFields: Domain perusahaan dan email kerja yang dikonfirmasi bersifat tetap setelah catatan perusahaan dibuat, sehingga ditampilkan di bawah tetapi tidak bisa diubah. Perbaiki semua yang lain lalu kirim kembali.
fieldLocked: Tetap setelah pengiriman, tidak bisa diubah.
claimLocked: Domain perusahaan dan email kerja tidak bisa diubah setelah pengajuan dikirim.
resubmitCta: Kirim kembali untuk ditinjau
resubmitDone: Dikirim kembali untuk ditinjau.
submittedTitle: Dikirim untuk ditinjau
submittedLead: Pengajuan ini telah dikirim dan menunggu peninjauan.
submittedIntro: Pengajuan ini telah dikirim dan tidak bisa lagi diubah di sini. Tim peninjau yang menentukan langkah berikutnya. Jika meminta perubahan, halaman ini dibuka kembali dengan persis apa yang diminta, dan Anda dapat memperbaiki lalu mengirim kembali.
submittedCompany: Catatan perusahaan
alreadySubmitted: Pengajuan ini sudah dikirim, sehingga tidak bisa lagi diubah di sini.
brandTitle: Logo perusahaan
brandIntro: Unggah logo yang akan ditampilkan papan peringkat. Tim peninjau memeriksanya sebelum muncul di mana pun secara publik, dan tidak ada yang ditampilkan publik sampai mereka menyetujuinya.
brandNotYetTitle: Logo perusahaan
brandNotYet: Logo terkait dengan catatan perusahaan, sehingga bagian ini terbuka setelah pengajuan dikirim.
brandNone: Belum ada logo yang dikirim.
brandStatePending: Menunggu peninjauan
brandStateApproved: Disetujui
brandStateRejected: Tidak diterima
brandStateSuperseded: Digantikan
brandPendingNote: Logo ini menunggu tim peninjau. Selama menunggu, logo tidak ditampilkan secara publik.
brandApprovedNote: Logo ini disetujui dan boleh ditampilkan di area publik Origin Trophy.
brandRejectedNote: Tim peninjau tidak menerima logo ini. Baca catatan mereka, lalu unggah penggantinya.
brandRejectedLabel: Catatan tim peninjau
brandLivePrefix: Saat ini dipublikasikan:
brandReplacingNote: Logo Anda yang dipublikasikan tetap tayang selama pengganti ini ditinjau.
brandChoose: Pilih berkas gambar
brandLimits: PNG, JPEG, atau WebP. Hingga 256 KB, 64 sampai 4096 piksel di setiap sisi.
brandSelected: Dipilih:
brandPermissionLabel: Konfirmasi Anda
brandPermissionRequired: Konfirmasi pernyataan sebelum mengunggah.
brandSubmitCta: Kirim logo untuk ditinjau
brandReplaceCta: Ganti dan kirim untuk ditinjau
brandSubmitted: Logo terkirim. Tim peninjau akan memeriksanya.
brandPreviewAlt: Logo yang dikirim untuk perusahaan ini
brandNoFile: Pilih berkas gambar terlebih dahulu.
brandTooLarge: Berkas itu lebih besar dari 256 KB. Ekspor versi yang lebih kecil lalu coba lagi.
brandUnsupported: Berkas itu bukan gambar PNG, JPEG, atau WebP. Berkas SVG tidak diterima.
brandMalformed: Berkas itu tidak dapat dibaca sebagai gambar.
brandTooSmall: Gambar itu lebih kecil dari 64 piksel pada salah satu sisinya.
brandTooManyPixels: Gambar itu lebih besar dari 4096 piksel pada salah satu sisinya.
brandStale: Halaman ini sudah usang. Muat ulang dan baca pernyataan lagi sebelum mengunggah.
brandConflict: Logo perusahaan ini berubah di tempat lain. Muat ulang sebelum mengunggah lagi.
brandStorageDown: Penyimpanan logo tidak tersedia saat ini. Tidak ada yang disimpan; coba lagi sebentar lagi.
paymentTitle: Langkah pembayaran
paymentJoinNote: Perusahaan yang disetujui membayar di halaman pengajuannya. Pembayaran berjalan dalam mode uji sampai ketentuan pembayaran final dipublikasikan: belum ada uang sungguhan yang ditarik.
paymentNotYet: Langkah pembayaran terkait dengan catatan perusahaan, sehingga terbuka setelah pengajuan dikirim dan disetujui tim peninjau.
paymentStateUnavailable: Tidak tersedia
paymentUnavailable: Langkah pembayaran perusahaan ini tidak dapat dibaca saat ini. Karena itu halaman ini tidak dapat mengatakan apakah langkah itu terbuka, apa lagi yang diperlukan, atau apa yang dapat dilakukan peran Anda dengannya. Tidak ada yang diubah, dipesan, atau ditagih. Muat ulang halaman; jika terus gagal, hubungi dukungan.
paymentStateLocked: Terkunci
paymentStateUnlocked: Terbuka
paymentLockedIntro: Di sinilah pembayaran masuk Bisnis akan dilakukan setelah tim peninjau menyetujui pengajuan. Belum dibuka.
paymentUnlockedIntro: Tim peninjau menyetujui Bisnis ini, sehingga langkah pembayaran terbuka untuk perusahaan ini.
paymentLockedWhy: Apa yang masih diperlukan
paymentBlockerApplicationMissing: Perusahaan ini tidak memiliki catatan pengajuan. Hubungi dukungan.
paymentBlockerNotAccepted: Tim peninjau belum menyetujui pengajuan ini.
paymentBlockerCompanyNotVerified: Perusahaan ini tidak berstatus terverifikasi.
paymentBlockerParticipantMissing: Perusahaan ini tidak memiliki catatan peserta. Hubungi dukungan.
paymentBlockerNotBusiness: Catatan peserta perusahaan ini bukan peserta Bisnis.
paymentBlockerParticipantNotActive: Catatan peserta perusahaan ini tidak aktif dan terverifikasi.
paymentBlockerUnknown: Server belum membuka langkah pembayaran untuk perusahaan ini.
paymentGapsTitle: Apa yang masih terbatas di pihak kami
paymentNoAmount: Harga masuk ditampilkan di sini setelah langkah ini dibuka untuk perusahaan ini.
paymentRoleReadOnly: Peran Anda di perusahaan ini adalah Penampil, yang hanya-baca: hanya Pemilik atau Admin yang dapat membayar untuk perusahaan ini.
paymentRoleMayPayLocked: Peran Anda di perusahaan ini adalah Pemilik atau Admin, yaitu peran yang dibutuhkan untuk pembayaran. Peran itu tidak membuka apa pun dengan sendirinya: langkah ini tetap tertutup untuk perusahaan ini sampai tim peninjau menyetujuinya.
paymentRoleMayPayUnlocked: Peran Anda di perusahaan ini adalah Pemilik atau Admin, sehingga Anda dapat membayar untuk perusahaan ini.
paymentNothingCreated: Tidak ada yang ditarik sampai Anda mengonfirmasi pembayaran di halaman penyedia pembayaran, dan tempat Anda baru muncul setelah penyedia mengonfirmasinya.
unauthorized: Anda harus masuk untuk melakukan itu.
emailUnverifiedGate: Konfirmasi dulu email akun Anda.
stateDraft: Belum dikirim
stateSubmitted: Menunggu peninjauan
stateUnderReview: Sedang ditinjau
stateChangesRequested: Perubahan diminta
stateAccepted: Diterima
stateRejected: Tidak diterima
fieldInvalidDomain: Masukkan hanya domain perusahaan, misalnya example.com.
fieldInvalidWebsite: Masukkan alamat web lengkap, misalnya https://www.example.com.
claimAlreadyVerified: Email kerja di domain ini sudah dikonfirmasi. Anda tidak perlu mengonfirmasinya lagi.
claimVerifiedField: Dikonfirmasi. Jika Anda mengubahnya, email kerja harus dikonfirmasi lagi.
claimEditedReverify: Domain perusahaan atau email kerja berubah setelah dikonfirmasi. Simpan draf, lalu konfirmasi email kerja lagi sebelum mengirim.
claimEditedSaveFirst: Simpan draf dulu. Konfirmasi dikirim ke email kerja yang tersimpan.
submitNeedsReverify: Domain perusahaan atau email kerja berubah setelah dikonfirmasi. Konfirmasi email kerja lagi sebelum mengirim.
paymentGapLive: Pembayaran berjalan dalam mode uji: belum ada uang sungguhan yang ditarik. Pembayaran nyata dibuka setelah ketentuan pembayaran final dipublikasikan dan diaktifkan.
paymentGapProvider: Penyedia pembayaran belum terhubung ke situs ini, sehingga pembayaran tidak dapat dibuka.
paymentGapTermsDraft: Ketentuan pembayaran masih berupa draf untuk tinjauan hukum. Perusahaan menyetujuinya untuk pembayaran uji; ketentuan final akan ditampilkan dan disetujui lagi sebelum pembayaran nyata apa pun.
checkoutQuoteUnavailable: Harga tidak dapat dibaca saat ini, sehingga pembayaran tidak dapat dibuka. Muat ulang halaman sebentar lagi.
checkoutSettling: Pembayaran untuk perusahaan ini berakhir tanpa pembayaran yang dikonfirmasi. Jika sudah dibayar, konfirmasi dari penyedia masih dalam perjalanan dan entri akan muncul di sini begitu tiba; jika belum, pembayaran baru dapat dimulai setelah
checkoutTitle: Entri Anda
checkoutTierFoundingTen: Founding Ten
checkoutTierEarlyFounders: Early Founders
checkoutTierStandard: Standar
checkoutMinimum: Minimum untuk tingkat Anda
checkoutFoundingOpen: Tempat Founding Ten yang belum diambil oleh pembayaran yang dikonfirmasi
checkoutAmountLabel: Jumlah dalam euro
checkoutAmountHint: Minimal sebesar minimum. Seluruh jumlah dihitung sebagai dukungan: total terkonfirmasi yang lebih tinggi memberi posisi bersponsor yang lebih tinggi. Ini bukan penghargaan atau penilaian kualitas.
checkoutTermsTitle: Ketentuan pembayaran (draf untuk tinjauan hukum)
checkoutMethods: Kartu, Apple Pay, atau Google Pay, di halaman aman Stripe. Mode uji: tidak ada uang sungguhan yang ditarik.
checkoutPay: Lanjut ke pembayaran aman
checkoutResume: Pembayaran untuk perusahaan ini sudah terbuka dan mempertahankan harganya hingga
checkoutResumeCta: Lanjutkan pembayaran itu
checkoutWorking: Membuka halaman pembayaran aman…
checkoutProcessing: Terima kasih. Penyedia pembayaran belum mengonfirmasi pembayaran – kembali ke halaman ini bukan konfirmasi. Ini adalah pembayaran uji: setelah dikonfirmasi, pembayaran dicatat hanya untuk pengujian dan tidak pernah muncul di papan peringkat publik.
checkoutCancelled: Pembayaran ditutup tanpa dibayar, sehingga tidak ada yang ditarik. Tempat perusahaan ini tetap ditahan hingga waktu di bawah; lanjutkan pembayaran untuk menggunakannya.
checkoutEntered: Pembayaran masuk perusahaan ini sudah dikonfirmasi.
checkoutClosed: Kampanye ditutup, sehingga saat ini tidak ada entri yang dapat dibayar.
checkoutPricingMissing: Belum ada harga yang dikonfigurasi, sehingga saat ini tidak ada entri yang dapat dibayar.
checkoutErrorAmount: Masukkan jumlah dalam euro, misalnya 25 atau 25.50.
checkoutErrorBelowMinimum: Jumlah di bawah minimum untuk tingkat Anda.
checkoutErrorTooLarge: Jumlah melebihi batas yang dapat ditampung satu pembayaran.
checkoutErrorTerms: Setujui ketentuan pembayaran untuk melanjutkan.
checkoutErrorStale: Ketentuan pembayaran berubah. Muat ulang halaman, baca lagi, dan setujui versi terbaru.
checkoutErrorQuoteChanged: Tempat terakhir dengan harga sebelumnya diambil saat Anda mempertimbangkan, sehingga minimum berubah. Periksa minimum baru dan lanjutkan.
checkoutErrorProvider: Penyedia pembayaran tidak menjawab. Tidak ada yang ditarik; coba lagi sebentar lagi.
checkoutErrorUnavailable: Pembayaran tidak dapat dibuka di situs ini saat ini. Tidak ada yang ditarik.
checkoutErrorForbidden: Hanya Pemilik atau Admin perusahaan yang disetujui ini yang dapat membayar untuknya.
checkoutErrorEntered: Pembayaran masuk perusahaan ini sudah dikonfirmasi.
checkoutErrorGeneric: Terjadi kesalahan. Tidak ada yang ditarik.
checkoutErrorRateLimited: Terlalu banyak percobaan dalam waktu singkat. Tidak ada yang ditarik; tunggu beberapa menit lalu coba lagi.
checkoutErrorTooMany: Perusahaan ini hari ini telah memulai tiga percobaan pembayaran yang tidak berakhir dengan pembayaran terkonfirmasi. Tidak ada yang ditarik; yang baru dapat dimulai besok. Pembayaran yang berhasil tidak dihitung dalam batas ini.
checkoutReentry: Pembayaran perusahaan ini ditarik kembali oleh sengketa bank yang diputuskan merugikannya, sehingga pembayaran baru memerlukan persetujuan kami terlebih dahulu. Operator memberikannya secara manual; tidak ada yang ditarik dan tidak ada yang ditahan untuk perusahaan ini.
checkoutErrorReentry: Pembayaran baru tidak dapat dimulai sampai kami menyetujui kembalinya perusahaan ini setelah sengketa bank. Tidak ada yang ditarik.
checkoutErrorSettling: Pembayaran untuk perusahaan ini mungkin masih dikonfirmasi. Tidak ada yang baru dimulai; muat ulang halaman beberapa saat lagi.
topupTitle: Tambah dukungan
topupIntro: Perusahaan Anda sudah memiliki entrinya. Penambahan dana menambah dukungan promosi: total terkonfirmasi yang lebih tinggi memberi posisi bersponsor yang lebih tinggi. Ini adalah visibilitas komersial – bukan penilaian kualitas, penghargaan, atau hasil resmi Games atau Trophy, dan semua itu tidak dapat dibeli.
topupCurrent: Dukungan terkonfirmasi saat ini
topupCurrentRank: Posisi saat ini di papan peringkat uji
topupMinimum: Penambahan minimum
topupAmountLabel: Jumlah kustom dalam euro
topupAmountHint: Minimal sebesar minimum. Hanya pembayaran terkonfirmasi yang dihitung, dan pengembalian dana atau sengketa yang kalah hanya menarik kembali dukungan dari pembayaran itu.
topupPresetsLabel: Pilih jumlah
topupSuggested: Disarankan
topupDisputeOpen: Ada sengketa terbuka pada salah satu pembayaran perusahaan ini, sehingga penambahan dana tidak dapat dimulai sampai sengketa diputuskan. Tidak ada yang ditarik.
topupPreviewTitle: Dampak sementara penambahan dana ini
topupProvisional: Sementara: dihitung sekarang dari dukungan terkonfirmasi perusahaan lain. Posisi Anda baru ditetapkan setelah pembayaran dikonfirmasi, dan dukungan perusahaan lain dapat berubah sebelum itu.
topupProposed: Penambahan yang diusulkan
topupAfter: Dukungan jika dikonfirmasi
topupRankNow: Posisi sekarang
topupRankAfter: Posisi jika dikonfirmasi
topupNotListed: Tidak tercantum di papan peringkat: perusahaan ini saat ini tidak memenuhi syarat untuk mendapat posisi, sehingga tidak ada posisi yang ditampilkan.
topupNoPosition: belum ada
topupPreviewWorking: Menghitung dampak sementara…
topupPreviewUnavailable: Dampak sementara tidak dapat dihitung saat ini. Anda tetap dapat membayar; tidak ada di sini yang mengubah jumlahnya.
topupNoEntry: Penambahan dana tersedia setelah pembayaran masuk perusahaan ini dikonfirmasi. Belum ada entri yang dapat ditambahi dukungan.
topupDisabled: Penambahan dana dinonaktifkan untuk kampanye ini.
topupClosed: Kampanye ditutup, sehingga saat ini tidak ada penambahan dana yang dapat dibayar.
topupPricingMissing: Tidak ada konfigurasi harga yang tersedia, sehingga saat ini tidak ada penambahan dana yang dapat dibayar.
topupUnavailable: Ketentuan penambahan dana tidak dapat dibaca saat ini. Muat ulang halaman sebentar lagi.
topupSettling: Pembayaran penambahan dana untuk perusahaan ini berakhir tanpa pembayaran yang dikonfirmasi. Jika sudah dibayar, konfirmasi dari penyedia masih dalam perjalanan dan dukungan akan muncul di sini begitu tiba; jika belum, penambahan dana baru dapat dimulai setelah
topupResume: Penambahan dana untuk perusahaan ini sudah terbuka dan mempertahankan ketentuannya hingga
topupResumeCta: Lanjutkan penambahan dana itu
topupPay: Lanjut ke pembayaran penambahan dana yang aman
topupProcessing: Terima kasih. Penyedia pembayaran belum mengonfirmasi penambahan dana – kembali ke halaman ini bukan konfirmasi, dan tidak ada posisi yang berubah sampai dikonfirmasi. Ini adalah pembayaran uji: dicatat hanya untuk pengujian dan tidak pernah muncul di papan peringkat publik.
topupCancelled: Pembayaran penambahan dana ditutup tanpa dibayar, sehingga tidak ada yang ditarik. Pembayaran tetap terbuka hingga waktu di bawah; lanjutkan untuk menggunakannya.
topupViewerOnly: Peran Anda di perusahaan ini adalah Penampil, yang hanya-baca: hanya Pemilik atau Admin yang dapat menambah dukungan.
topupErrorBelowMinimum: Jumlah di bawah penambahan minimum.
topupErrorNoEntry: Perusahaan ini tidak memiliki entri terkonfirmasi yang dapat ditambahi dukungan.
topupErrorDisabled: Penambahan dana dinonaktifkan untuk kampanye ini. Tidak ada yang ditarik.
topupErrorQuoteChanged: Ketentuan penambahan dana berubah saat Anda mempertimbangkan. Periksa ketentuannya dan lanjutkan.
topupErrorPendingDiffers: Penambahan dana dengan jumlah lain sudah terbuka untuk perusahaan ini, sehingga tidak ada yang baru dimulai dan tidak ada yang ditarik. Jumlah di bawah adalah milik penambahan dana yang terbuka itu; lanjutkan, atau tunggu sampai kedaluwarsa untuk memulai jumlah lain.
topupErrorTooMany: Perusahaan ini hari ini telah memulai tiga percobaan pembayaran (entri dan penambahan dana digabung) yang tidak berakhir dengan pembayaran terkonfirmasi. Tidak ada yang ditarik; yang baru dapat dimulai besok. Pembayaran yang berhasil tidak dihitung dalam batas ini.
topupErrorDisputeOpen: Ada sengketa terbuka pada salah satu pembayaran perusahaan ini, sehingga penambahan dana tidak dapat dimulai sampai sengketa diputuskan. Tidak ada yang ditarik.
topupDailyCap: Perusahaan ini telah mencapai batas harian penambahan dana: dalam 24 jam mana pun, penambahan dana yang sudah dibayar, atau masih terbuka atau sedang dikonfirmasi, ikut dihitung. Batas ini melindungi dari uji coba kartu. Tidak ada yang ditarik. Penambahan dana baru dapat dimulai setelah yang sebelumnya berusia lebih dari 24 jam, atau minta dukungan untuk pengecualian sementara.
topupErrorDailyCap: Perusahaan ini telah mencapai batas harian penambahan dana (penambahan yang sudah dibayar, terbuka, atau sedang dikonfirmasi dalam 24 jam terakhir), yang melindungi dari uji coba kartu. Tidak ada yang ditarik. Penambahan dana baru dapat dimulai setelah yang sebelumnya berusia lebih dari 24 jam, atau minta dukungan untuk pengecualian sementara.
topupLeftOne: Sisa 1 penambahan dana hari ini
topupLeftMany: Sisa {n} penambahan dana hari ini
topupLeftNone: Tidak ada sisa penambahan dana hari ini
signUpUnavailable: Pendaftaran sementara tidak tersedia. Silakan coba lagi nanti.
verificationMailDeferred: Akun Anda sudah dibuat, tetapi email konfirmasi belum dapat dikirim saat ini. Masuk dan minta konfirmasi baru dari akun Anda.
`);
