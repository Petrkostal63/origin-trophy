import { parseCatalog } from "./parse.ts";
export const id=parseCatalog("id",`
language: Bahasa
rankings: Peringkat
countries: Negara
sectors: Sektor
entry: Perusahaan pendiri
chapter: BAB PENDIRIAN
titleA: Tempat Anda di
titleB: panggung dunia.
hero: Dunia akan memperhatikan Anda. Pertanyaannya, apakah lebih dulu daripada pesaing Anda. Pertama peringkat berdasarkan dukungan berbayar, kemudian kompetisi yang ditentukan oleh keterampilan.
discover: Saya ingin terlihat
preparing: Segera diluncurkan. Hal besar butuh waktu.
ambition: SEGELINTIR NAMA. SATU PODIUM.
explore: Lihat podium
board: Peringkat Pendiri Bersponsor
boardDesc: Visibilitas global berdasarkan dukungan promosi yang memenuhi syarat dan telah dikonfirmasi.
all: Semua perusahaan
empty: Podium masih kosong. Untuk saat ini.
emptyDesc: Begitu perusahaan pertama disetujui dan membayar, Anda akan melihatnya di sini. Kami tidak mengarang siapa pun, begitu pula urutannya.
unavailable: Saat ini tidak tersedia
retry: Silakan coba lagi sebentar.
sponsored: BERSPONSOR / KOMERSIAL
disclosure: Posisi mencerminkan total dukungan promosi berbayar yang memenuhi syarat dan terkonfirmasi, bukan kualitas perusahaan. Dukungan lebih besar memberi posisi lebih tinggi. Jika sama, waktu konfirmasi total saat ini yang lebih awal diutamakan, lalu ID perusahaan. Pengembalian dana dan sanggahan pembayaran menghapus dukungan yang tidak memenuhi syarat. Pembayaran tidak membeli hasil Games atau trofi tahunan.
next: BAB BERIKUTNYA · DALAM PENGEMBANGAN
gamesTitle: Kecerdasan. Strategi. Keterampilan.
gamesDesc: Origin Games akan mempertemukan perusahaan terverifikasi dalam tantangan kompetitif. Gim sedang dikembangkan; belum ada pertandingan atau hasil aktif. Bermain dan menantang perusahaan lain akan memerlukan pendaftaran dan keanggotaan perusahaan terverifikasi.
gamesRule: Di sini uang tak lagi membantu. Dukungan pra-musim membeli visibilitas, bukan hasil Games atau trofi tahunan.
joinTitle: Seseorang akan menjadi yang pertama. Mengapa bukan Anda?
joinDesc: Perusahaan pendiri menggerakkan Origin Trophy dan menjadi yang pertama menempati peringkat bersponsor. Anda datang lebih awal. Itu jarang terjadi.
step1: Verifikasi perusahaan Anda
step1Desc: Verifikasi email kerja, data perusahaan, dan wewenang perwakilan Anda.
step2: Pilih dukungan Anda
step2Desc: Tinjau minimum masuk, ketentuan, dan pengaruh tambahan dukungan terhadap peringkat sebelum membayar.
step3: Masuk ke peringkat bersponsor
step3Desc: Perusahaan yang disetujui tampil setelah pembayaran yang memenuhi syarat dikonfirmasi.
closed: Pendaftaran belum dibuka
closedDesc: Pendaftaran aman dan pemrosesan pembayaran sedang disiapkan. Situs ini tidak menerima pembayaran.
prices: Minimum rencana: 25 EUR untuk 10 perusahaan pembayar pertama, 50 EUR untuk perusahaan 11–50, lalu 100 EUR. Founding Ten mengakui urutan masuk, bukan peringkat, tanpa kredit peringkat atau keuntungan Games. Dukungan tambahan yang memenuhi syarat dapat meningkatkan posisi. Ketentuan akhir dan versi harga akan ditampilkan sebelum pembayaran.
terms: Ketentuan partisipasi
privacy: Privasi
commercial: Pengungkapan komersial
preseason: Aturan pramusim
refunds: Pengembalian dana
verification: Verifikasi perusahaan
draft: DRAF PRAPELUNCURAN · DALAM PENINJAUAN
draftDesc: Halaman ini menjelaskan produk yang direncanakan. Ketentuan akhir yang ditinjau akan terbit sebelum pendaftaran dan pembayaran dibuka.
termsText: Identitas operator, kontak, ketentuan kontrak, dan penyelesaian sengketa akan diterbitkan sebelum partisipasi berbayar. Pramusim menawarkan visibilitas promosi yang diungkapkan; Games dan trofi kompetitif tahunan terpisah.
privacyText: Pengendali data, penyedia, tujuan, masa penyimpanan, dan kontak privasi sedang didokumentasikan. Versi ini tidak menerima permohonan atau pembayaran. Hosting dapat memproses data teknis permintaan. Bahasa pilihan disimpan dalam cookie preferensi; kebijakan akhir akan menjelaskan proses ini.
adsText: Iklan terpisah dari dukungan peringkat. Pembelian iklan tidak menambah kredit kecuali penawarannya secara jelas menyebut komponen dukungan terpisah yang memenuhi syarat.
eligibilityText: Partisipasi berbayar memerlukan email kerja terverifikasi, peninjauan perusahaan, dan konfirmasi wewenang perwakilan. Kategori kelayakan dan tanggal kampanye akan terbit sebelum pembayaran dibuka.
refundsText: Versi ini tidak menerima pembayaran. Ketentuan pengembalian, pembatalan, faktur, dan pajak akan terbit sebelum pembayaran. Pengembalian dan sanggahan yang dikonfirmasi menghapus dukungan terkait yang tidak memenuhi syarat; riwayat audit tetap disimpan.
verificationText: Kontrol email, hubungan domain, data badan hukum, dan wewenang perwakilan merupakan pemeriksaan terpisah. Email terverifikasi saja tidak membuktikan kewenangan perusahaan. Profil terverifikasi menandakan peninjauan platform selesai, bukan penilaian independen kualitas, solvabilitas, atau kinerja kompetitif.
position: Posisi bersponsor
company: Perusahaan
support: Dukungan yang memenuhi syarat
companyCount: Perusahaan
clear: Hapus filter
filtered: Tampilan terfilter · Posisi mempertahankan peringkat dunia
back: Kembali
download: Unduh kartu visibilitas bersponsor
verified: Perusahaan terverifikasi
countriesDesc: Jelajahi visibilitas bersponsor terkonfirmasi menurut negara.
sectorsDesc: Jelajahi visibilitas bersponsor terkonfirmasi menurut sektor.
leads: Memimpin
yourCountry: Negara Anda
countryEmpty: {country} belum memiliki perusahaan di peringkat. Perusahaan pertama dari sana yang masuk peringkat akan memimpin negaranya.
noCountries: Belum ada negara di peringkat.
noSectors: Belum ada sektor di peringkat. Perusahaan pertama yang masuk peringkat akan memimpin sektornya.
countryPosition: Di negaranya
sectorPosition: Di sektornya
placeAbove: Satu peringkat di atas
placeBelow: Satu peringkat di bawah
supportGap: Selisih dukungan
share: Bagikan
copyLink: Salin tautan
linkCopied: Tautan disalin
badgeTitle: Lencana untuk situs perusahaan
badgeHelp: Perusahaan dapat menampilkan posisi bersponsornya di situsnya sendiri. Lencana menautkan kembali ke sini dan diperbarui sendiri.
badgeCopy: Salin kode
badgeCopied: Kode disalin
newTab: terbuka di tab baru
supportTie: Dukungan sama: perusahaan yang lebih dulu mencapainya berada di atas.
install: Tambahkan ke layar utama
installDesc: Simpan Origin Trophy di ponsel Anda.
ios: Di Safari, buka Bagikan, lalu pilih Tambahkan ke Layar Utama.
installed: Origin Trophy sedang ditambahkan ke perangkat Anda.
installLater: Anda dapat menambahkan Origin Trophy melalui menu browser.
skip: Lewati pembuka
replay: Putar ulang pembuka
chooseTitle: Di mana tempat Anda?
chooseBusiness: Perusahaan
chooseBusinessDesc: Merek yang ingin terlihat
choosePerson: Individu
choosePersonDesc: Seseorang yang ingin terlihat
chooseLater: Hanya mengintip
peopleNav: Individu
peopleHero: Kebanyakan orang hanya menonton. Anda tidak. Peringkat individu berdasarkan dukungan berbayar, terpisah dari perusahaan.
peopleBoard: Peringkat bersponsor individu
peopleEmpty: Tempat nomor satu masih kosong. Mengejutkan.
peopleEmptyDesc: Individu memiliki peringkat sendiri, tidak pernah dicampur dengan perusahaan. Belum ada yang terdaftar, dan kami tidak menampilkan profil contoh.
peopleOpening: Profil individu segera dibuka. Anda sudah bisa membuat akun sekarang. Lihat saja nanti.
peopleCta: Buat akun
peopleDisclosure: Posisi mencerminkan total dukungan promosi berbayar yang memenuhi syarat dan terkonfirmasi, bukan nilai, bakat, atau popularitas seseorang. Dukungan lebih besar memberi posisi lebih tinggi. Jika sama, waktu konfirmasi total saat ini yang lebih awal diutamakan, lalu ID profil. Pengembalian dana dan sanggahan pembayaran menghapus dukungan yang tidak memenuhi syarat. Pembayaran tidak membeli hasil Games atau trofi tahunan.
disclosureLead: Ya, Anda bisa membeli posisi di sini. Bakat, tidak.
visionImagine: Bayangkan.
visionFree: Posisi pertama dunia masih kosong.
visionTaken: Posisi pertama dunia sudah terisi. Sampai kapan?
visionWin: Nomor satu. Sekarang pertahankan.
visionYou: ANDA
visionContinue: Lanjut ke situs
visionPeople: Manusia di Bumi
visionOne: Hanya satu yang akan menjadi yang pertama.
previewPrompt: Coba: ketik nama perusahaan Anda.
previewPlaceholder: Nama perusahaan
previewNote: Hanya pratinjau di layar Anda. Tidak ada yang disimpan atau dipublikasikan.
previewTag: PRATINJAU
foundingOpen: Tempat Founding Ten yang tersisa
`);
