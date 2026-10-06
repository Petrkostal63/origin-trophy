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
paymentJoinNote: Pembayaran belum dibuka. Bisnis yang disetujui akan melihat langkah pembayarannya terbuka di halaman pengajuan, tetapi checkout belum dibangun dan ketentuan pembayaran, pengembalian dana, dan pembatalan belum final, sehingga tidak ada pembayaran yang dapat dimulai dan tidak ada apa pun di situs ini yang mengumpulkan data kartu.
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
paymentGapsTitle: Mengapa pembayaran belum bisa diselesaikan
paymentGapCheckout: Checkout belum dibangun. Tidak ada pembayaran yang dapat dimulai, tidak ada data kartu yang dikumpulkan di mana pun, dan tidak ada apa pun di halaman ini yang menerima uang.
paymentGapTerms: Ketentuan pembayaran, pengembalian dana, dan pembatalan belum difinalkan. Origin Trophy tidak akan menagih perusahaan sebelum ketentuan itu ada dan Anda menyetujuinya.
paymentNoAmount: Harga sengaja tidak ditampilkan di sini: tingkat masuk dihitung oleh server saat checkout dibangun, dan menyebut jumlah sebelum itu tidak akan mengikat.
paymentRoleReadOnly: Peran Anda di perusahaan ini adalah Penampil, yang hanya-baca. Memulai pembayaran akan dibatasi untuk Pemilik atau Admin, dan itu pun tidak cukup dengan sendirinya: langkah perusahaan ini harus dibuka oleh persetujuan tim peninjau, dan pembayaran harus dibuka di pihak kami.
paymentRoleMayPayLocked: Peran Anda di perusahaan ini adalah Pemilik atau Admin, yaitu peran yang akan dibutuhkan pembayaran. Peran itu tidak membuka apa pun dengan sendirinya: langkah ini tertutup untuk perusahaan ini sampai tim peninjau menyetujuinya, dan tertutup untuk semua peran sampai saat itu. Pembayaran juga harus dibuka di pihak kami, dan belum.
paymentRoleMayPayUnlocked: Peran Anda di perusahaan ini adalah Pemilik atau Admin, yaitu peran yang akan dibutuhkan pembayaran. Itu tetap tidak berarti pembayaran dapat dilakukan: persetujuan perusahaan hanyalah salah satu syarat, dan yang tercantum di atas ada di pihak kami dan belum terpenuhi.
paymentNothingCreated: Tidak ada yang dipesan, ditagih, atau dicadangkan, dan halaman ini tidak membuat atau menjanjikan posisi peringkat apa pun.
unauthorized: Anda harus masuk untuk melakukan itu.
emailUnverifiedGate: Konfirmasi dulu email akun Anda.
languageSaveFailed: Anda sudah masuk, tetapi bahasa email Anda tidak dapat disimpan. Coba lagi, atau
languageSaveContinue: lanjutkan ke akun Anda
languageSaveRetryCta: Coba simpan bahasa lagi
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
`);
