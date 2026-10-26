import type { LegalTranslation } from "./types.ts";

export const id:LegalTranslation={
notice:"Ini adalah terjemahan untuk informasi Anda. Hanya versi bahasa Ceko dan Inggris yang mengikat; jika berbeda, versi bahasa Ceko yang berlaku.",
termsNotice:"Ini adalah terjemahan untuk informasi Anda. Hanya versi bahasa Inggris yang mengikat, dan versi itulah yang diterima saat mengirim pengajuan.",
original:"Baca versi yang mengikat",
privacy:String.raw`
# Kebijakan Privasi

Berlaku sejak 26 Oktober 2026. Ini adalah terjemahan; versi bahasa Ceko yang berlaku.

## 1. Pengendali data

1.1. Pengendali data adalah **Petr Košťál**, pengusaha perorangan yang terdaftar menurut Undang-Undang Usaha Ceko, nomor identifikasi (IČO) **09724184**, tempat usaha **Kněžská 28, 580 01 Šlapanov, Republik Ceko** („kami”). Kontak untuk urusan data pribadi: **office@origintrophy.com**.

1.2. Kami tidak menunjuk petugas pelindungan data karena kami tidak diwajibkan.

1.3. Kebijakan ini menjelaskan data apa tentang Anda yang kami proses, mengapa, atas dasar hukum apa, kepada siapa kami mengungkapkannya, dan hak apa yang Anda miliki. Kami mengikuti Regulasi (UE) 2016/679 (GDPR) dan Undang-Undang Ceko No. 110/2019 tentang pemrosesan data pribadi.

## 2. Data apa yang kami proses dan mengapa

| Tujuan | Data | Dasar hukum | Masa simpan |
|---|---|---|---|
| Akun dan masuk, verifikasi email, keamanan | email, hash kata sandi, data verifikasi, log keamanan (misalnya upaya masuk yang gagal) | pelaksanaan kontrak; kepentingan sah (keamanan) | selama akun ada dan 30 hari setelah ditutup; log keamanan maksimal 12 bulan |
| Pengajuan perusahaan dan tinjauan | nama dan data perusahaan, negara, sektor, situs web resmi, nama dan jabatan perwakilan, verifikasi domain atau email kerja, logo yang disetujui, versi ketentuan yang diterima | pelaksanaan kontrak (langkah prakontrak); kepentingan sah (memverifikasi keaslian, mencegah penyalahgunaan) | selama tercantum dan 3 tahun setelah berakhir |
| Pembayaran | jumlah, tanggal, status pembayaran, pengenal Stripe, tingkat harga, pengembalian dana dan sengketa, data penagihan; **kami tidak menyimpan nomor kartu, Stripe yang memprosesnya** | pelaksanaan kontrak; kewajiban hukum (akuntansi, pajak) | catatan pajak dan akuntansi 10 tahun |
| Peringkat dan jejak audit | dukungan, perhitungan ulang peringkat, keputusan operator | kepentingan sah (transparansi, pencegahan penipuan); kewajiban hukum | 10 tahun setelah pembayaran yang terkait |
| Dukungan dan pengembalian dana | isi pesan, email, rincian permintaan | pelaksanaan kontrak; kepentingan sah | 3 tahun setelah selesai |
| Email layanan (verifikasi, pembayaran, keamanan, status pengajuan) | email, isi pesan, status pengiriman | pelaksanaan kontrak; kepentingan sah | bersama akun; catatan pengiriman maksimal 12 bulan |
| Pemberitahuan peringkat untuk anggota perusahaan (terlampaui, tiga besar, peringkat pertama) | email, nama perusahaan, posisi, status pengiriman | pelaksanaan kontrak (informasi tentang layanan berbayar); dapat dimatikan di pengaturan akun | bersama akun; catatan pengiriman paling lama 12 bulan |
| Pemberitahuan ke domain perusahaan setelah persetujuan otomatis | nama perusahaan, domain, tanggal | kepentingan sah (mencegah peniruan) | bersama catatan pengajuan |
| Entri perorangan di peringkat | nama publik (sering nama samaran), negara, bidang, konfirmasi usia 18+ dan bertindak untuk diri sendiri, foto opsional dengan konfirmasi hak menggunakannya dan data teknisnya (jenis, ukuran, checksum), kiriman Anda dan keputusan peninjauan beserta alasannya | pelaksanaan kontrak; kepentingan sah (moderasi, mencegah peniruan identitas) | bersama akun; foto hingga diganti atau akun ditutup; kiriman dan keputusan peninjauan dalam jejak audit 10 tahun sejak keputusan |
| Daftar tunggu | email, apakah Anda perusahaan atau perorangan, nama perusahaan opsional, bahasa, waktu dan teks persetujuan | **persetujuan** | sampai persetujuan ditarik, maksimal 3 tahun sejak diberikan; catatan berhenti berlangganan selama diperlukan untuk membuktikannya |
| Email pemasaran (berita) | email, preferensi, waktu dan teks persetujuan, status pengiriman | **persetujuan terpisah** | sampai persetujuan ditarik |
| Negara pengunjung di beranda | Cloudflare menentukan negara dari alamat IP dan hanya dipakai untuk menyusun respons; **kami tidak menyimpannya** | kepentingan sah | tidak disimpan |
| Operasional dan keamanan situs | alamat IP, data perangkat dan peramban, log teknis | kepentingan sah | maksimal 30 hari |

2.2. Persetujuan pemasaran **terpisah** dari akun dan pesan layanan dan bukan syarat untuk menggunakan layanan. Pesan layanan, keamanan, dan pembayaran diperlukan untuk operasional dan tidak dimatikan dengan berhenti berlangganan pemasaran.

2.3. Data perusahaan, atau nama publik perorangan, ditampilkan secara publik sesuai aturan papan (nama, logo yang disetujui, negara, sektor, posisi bersponsor, dan dukungan). Data masuk dan pembayaran tidak pernah ditampilkan secara publik. Untuk perorangan, identitas asli tidak pernah ditampilkan, hanya nama publik yang dipilih. Untuk perorangan, foto yang disetujui juga ditampilkan bila ditambahkan; setiap nama dan foto diperiksa manusia sebelum ditampilkan.

2.4. Mohon jangan memasukkan kategori data khusus (misalnya tentang kesehatan) atau data yang tidak diperlukan ke dalam formulir.

## 3. Siapa yang menerima data

Kami hanya membagikan data kepada penyedia yang kami perlukan untuk beroperasi, berdasarkan perjanjian pemrosesan data.

| Penerima | Peran | Tujuan |
|---|---|---|
| **Cloudflare, Inc.** | prosesor | hosting aplikasi dan basis data (basis data dalam yurisdiksi UE), perlindungan dan pengiriman situs, DNS, penentuan negara dari alamat IP, penilaian pengajuan perusahaan dengan bantuan AI (Workers AI: data perusahaan dan teks situs webnya, bukan email pemohon) |
| **Resend, Inc.** | prosesor | pengiriman email layanan dan daftar tunggu |
| **Stripe** (Stripe Payments Europe, Ltd.) | prosesor, dan pengendali independen untuk kewajibannya sendiri (pencegahan penipuan, regulasi) | pemrosesan pembayaran, pengembalian dana, sengketa |
| **Google Ireland Ltd.** (Google Workspace) | prosesor | kotak surat operasional dan korespondensi dukungan |
| Akuntan dan konsultan pajak | prosesor atau pengendali independen | akuntansi dan pajak |
| Otoritas publik | penerima | jika diwajibkan oleh hukum |

Kami tidak menjual data pribadi.

3.2. **Transfer ke luar UE/EEA:** beberapa penyedia (Cloudflare, Resend, Stripe, Google) dapat memproses data di Amerika Serikat. Untuk penyedia bersertifikat kami mengandalkan keputusan kecukupan Komisi Eropa (EU-US Data Privacy Framework), dan selain itu pada klausul kontrak standar.

## 4. Penyimpanan

4.1. Kami menyimpan data hanya selama jangka waktu dalam tabel di atas. Setelah itu kami menghapus atau menganonimkannya.

4.2. **Menutup akun tidak menghapus catatan yang wajib kami simpan menurut hukum atau untuk membela klaim hukum**, misalnya catatan akuntansi dan pajak, catatan pembayaran, pengembalian dana dan sengketa, atau jejak audit peringkat. Data tersebut disimpan dalam bentuk terbatas, hanya untuk tujuan itu.

4.3. Kami menyimpan persetujuan dan penarikannya selama diperlukan untuk menunjukkan bahwa Anda memberikan atau menarik persetujuan.

## 5. Hak Anda

Anda berhak untuk **mengakses** data Anda, **memperbaiki**, **menghapus** (kecuali data yang wajib kami simpan), **membatasi** pemrosesan, **portabilitas** data yang diberikan berdasarkan kontrak atau persetujuan, **menolak** pemrosesan berdasarkan kepentingan sah dan pemasaran langsung, serta **menarik persetujuan** kapan saja (penarikan tidak memengaruhi pemrosesan sebelumnya). Kirim permintaan ke **office@origintrophy.com**. Kami biasanya menjawab dalam satu bulan dan dapat meminta Anda memverifikasi identitas.

5.2. Anda dapat berhenti berlangganan email pemasaran dan daftar tunggu melalui tautan di setiap pesan. Berhenti berlangganan gratis dan tidak memengaruhi pesan layanan.

5.3. Anda berhak **mengajukan pengaduan kepada otoritas pengawas**: di Republik Ceko, Kantor Pelindungan Data Pribadi (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Praha 7, www.uoou.gov.cz, atau otoritas di tempat tinggal Anda.

5.4. Kami tidak membuat keputusan yang semata-mata didasarkan pada pemrosesan otomatis dengan akibat hukum atau akibat signifikan serupa. Peringkat dihitung dengan aturan yang dipublikasikan dari pembayaran yang dikonfirmasi, bukan dari penilaian tentang Anda. Pengajuan dapat disetujui otomatis bila semua pemeriksaan lolos dengan jelas; penolakan selalu diputuskan oleh manusia, dan Anda dapat meminta di office@origintrophy.com agar manusia meninjau keputusan otomatis apa pun.

## 6. Keamanan

Kami melindungi data dengan langkah teknis dan organisasi: transmisi terenkripsi, hash kata sandi alih-alih kata sandi, akses operator yang terbatas, pesan terverifikasi dari penyedia pembayaran dan email, catatan audit, dan kunci rahasia yang disimpan terpisah dari kode. Kami akan memberi tahu Anda tentang pelanggaran keamanan yang membahayakan Anda sebagaimana diwajibkan hukum.

## 7. Cookie

Kami hanya menggunakan cookie esensial: masuk (ot_session), perlindungan formulir (ot_csrf), dan mengingat bahasa pilihan Anda (ot-language) serta apakah Anda perusahaan atau perorangan (ot-world). Peramban Anda juga menyimpan di penyimpanan lokal apakah Anda menyalakan suara antarmuka. Kami tidak menggunakan cookie analitik atau iklan. Jika suatu saat kami memperkenalkannya, kami akan meminta persetujuan Anda terlebih dahulu.

## 8. Usia

Layanan ini untuk perusahaan dan orang dewasa. Hanya orang berusia di atas 18 tahun yang dapat membuat akun perorangan, dan kami tidak dengan sengaja memproses data orang yang lebih muda.

## 9. Perubahan

Kami akan memberi tahu Anda tentang perubahan penting terlebih dahulu di situs web atau melalui email. Versi terkini selalu dipublikasikan di sini beserta tanggal berlakunya.
`,
policies:{
commercial:String.raw`
# Pengungkapan komersial

Berlaku sejak 26 Oktober 2026. Versi bahasa Ceko yang berlaku; ini adalah terjemahan.

## Apa itu papan bersponsor

Papan perusahaan di Origin Trophy adalah **visibilitas komersial berbayar**. Urutannya ditentukan oleh total dukungan promosi yang memenuhi syarat dan terkonfirmasi yang telah dibayar sebuah perusahaan. Dukungan lebih besar berarti posisi bersponsor lebih tinggi.

## Apa yang tidak berarti dari sebuah posisi

- Ini bukan penilaian atas kualitas, solvabilitas, keandalan, atau keberhasilan sebuah perusahaan.
- Ini bukan rekomendasi independen atau hasil kompetisi.
- Hasil Origin Games mendatang dan trofi tahunan tidak dapat dibeli. Hanya prestasi yang menentukannya.

## Cara urutan dihitung

- Hanya dukungan terkonfirmasi yang dihitung. Pembayaran yang masih menunggu konfirmasi tidak dihitung.
- Jika seri, perusahaan yang lebih dulu mencapai jumlah saat ini tetap di depan. Jika itu tidak menentukan, pengenal internal perusahaan yang menentukan.
- Pembayaran yang dikembalikan dan ditarik kembali dihapus dari dukungan.

## Iklan

Iklan terpisah dari dukungan papan. Membeli iklan tidak pernah memindahkan perusahaan di papan. Dukungan papan, iklan, dan Games mendatang dicatat secara terpisah.

## Operator

Origin Trophy dioperasikan oleh Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Republik Ceko. Kontak: office@origintrophy.com. Terdaftar di Daftar Usaha Ceko.
`,
preseason:String.raw`
# Aturan pramusim

Berlaku sejak 26 Oktober 2026. Versi bahasa Ceko yang berlaku; ini adalah terjemahan.

## Siapa yang dapat ikut

- Perusahaan dengan email kerja terverifikasi, data terverifikasi, dan orang yang berwenang mewakilinya.
- Setiap pengajuan diperiksa sebelum pembayaran: disetujui otomatis jika semua pemeriksaan otomatis lolos dengan jelas; jika tidak, seseorang yang memutuskan. Tanpa persetujuan, pembayaran tidak dapat dilakukan.
- Hanya orang yang berwenang mewakili perusahaan yang boleh mengajukan untuknya, dan ia bertanggung jawab atas data yang dikirim.

## Masuk dan jumlah minimum

| Urutan masuk | Masuk minimum | Juga |
|---|---|---|
| perusahaan ke-1 sampai ke-10 | €25 | lencana Founding Ten |
| perusahaan ke-11 sampai ke-100 | €50 | |
| sejak perusahaan ke-101 | €100 | |

- Minimum menjamin masuk ke papan, bukan posisi. Posisi ditentukan hanya oleh total dukungan terkonfirmasi.
- Urutan masuk mengikuti saat setiap pembayaran dikonfirmasi.
- Anda melihat jumlah pasti dan ketentuannya sebelum membayar. Daftar harga yang ditampilkan saat pembayaran yang berlaku.

## Menambah dukungan

Dukungan dapat ditambahkan kapan saja. Demi keamanan, paling banyak 3 penambahan dapat dimulai dalam 24 jam.

## Founding Ten

Sepuluh perusahaan pertama menurut urutan masuk terkonfirmasi menerima lencana Founding Ten. Lencana ini menghargai urutan masuk, bukan jumlah, dan bukan posisi di papan. Jika pembayaran masuk dikembalikan sepenuhnya atau sengketa kalah, tempat itu berakhir seolah perusahaan tidak pernah masuk: perusahaan setelahnya naik, dan perusahaan itu boleh masuk lagi.

## Apa yang ditampilkan

Papan menampilkan nama, negara, sektor, dan dukungan terkonfirmasi perusahaan. Logo hanya muncul setelah disetujui. Setiap perusahaan memiliki halaman sendiri dan kartu untuk dibagikan.

## Perubahan

Kami dapat mengubah aturan ini untuk pembayaran mendatang dan akan mengumumkan perubahan lebih dulu di situs. Aturan baru tidak pernah berlaku surut terhadap pembayaran yang sudah dikonfirmasi.
`,
refunds:String.raw`
# Pengembalian dana dan pembatalan

Berlaku sejak 26 Oktober 2026. Versi bahasa Ceko yang berlaku; ini adalah terjemahan.

## Kapan pembayaran dibuka

Pembayaran belum dibuka. Ketentuan ini berlaku sejak saat kami membukanya. Sebelum setiap pembayaran Anda melihat jumlah dan ketentuannya.

## Untuk apa pembayaran itu

Masuk dan dukungan membayar layanan visibilitas. Layanan dimulai ketika perusahaan muncul di papan, segera setelah pembayaran dikonfirmasi. Perusahaan membeli sebagai bagian dari kegiatan usahanya, sehingga masa pembatalan 14 hari yang diberikan hukum kepada konsumen tidak berlaku.

## Kapan kami mengembalikan dana

- **Pembayaran yang dilakukan karena kesalahan atau dua kali:** tulis ke office@origintrophy.com dalam 14 hari dan kami mengembalikannya sepenuhnya.
- **Kesalahan di pihak kami** (misalnya perusahaan tidak muncul di papan setelah membayar): kami mengembalikan pembayaran sepenuhnya.
- Setiap permintaan lain dipertimbangkan secara individual.

Pengembalian dana kembali melalui jalur yang sama dengan datangnya uang, melalui penyedia pembayaran Stripe.

## Apa dampak pengembalian dana pada papan

- Jumlah yang dikembalikan atau ditarik kembali dihapus dari dukungan, dan perusahaan dapat turun.
- Jika seluruh biaya masuk dikembalikan, perusahaan keluar dari papan dan kehilangan tempatnya di antara entri pertama (termasuk Founding Ten). Perusahaan boleh masuk lagi.
- Riwayat pembayaran dan pengembalian dana tetap ada di catatan kami, sebagaimana diwajibkan akuntansi. Riwayat itu tidak pernah ditampilkan secara publik.

## Sengketa bank

Jika sebuah perusahaan menyengketakan pembayaran di banknya, dukungan tetap dihitung sampai sengketa diputuskan. Jika perusahaan menang, dukungan dihapus. Mohon tulis kepada kami lebih dulu; sebagian besar hal dapat diselesaikan lebih cepat dengan cara itu.

## Kontak

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Republik Ceko, office@origintrophy.com. Terdaftar di Daftar Usaha Ceko.
`,
verification:String.raw`
# Verifikasi perusahaan

Berlaku sejak 19 Oktober 2026. Versi bahasa Ceko yang berlaku; ini adalah terjemahan.

## Apa yang kami verifikasi

- **Email akun:** dikonfirmasi melalui tautan yang kami kirim.
- **Email kerja:** alamat pada domain perusahaan, dikonfirmasi melalui tautan.
- **Data perusahaan:** nama, negara, sektor, dan data lain dalam pengajuan.
- **Hak untuk mewakili perusahaan:** dikonfirmasi oleh orang yang mengirim pengajuan.

## Cara pengajuan disetujui

Setiap pengajuan pertama-tama melalui pemeriksaan otomatis. Jika semuanya jelas lolos, perusahaan disetujui secara otomatis. Jika belum pasti, seorang manusia memutuskan: menyetujui pengajuan, mengembalikannya untuk diubah, atau menolaknya. Hasilnya dikirim melalui email.

Pemeriksaan otomatis terutama memastikan bahwa pemohon menguasai kotak surat pada domain perusahaan, bahwa domain itu tidak baru dan situs webnya berfungsi, serta bahwa nama perusahaan cocok dan tidak ada orang lain yang memakainya di sini. Untuk perusahaan Ceko kami membandingkan data dengan daftar ARES. Untuk perusahaan di tempat lain, situs web perusahaan harus menampilkan namanya, ditambah nomor registrasinya atau salinan halaman itu di arsip internet yang berusia lebih dari enam bulan. AI juga menilai situs web. AI hanya dapat meloloskan pengajuan atau meneruskannya ke manusia; AI tidak pernah menggantikan pemeriksaan lain. Untuk itu kami meneruskan data perusahaan dari pengajuan dan teks situs webnya, bukan email pemohon. AI berjalan di Cloudflare (Workers AI); jika kami pindah ke penyedia lain, kami akan menyebutkannya dalam kebijakan privasi. Jumlah persetujuan otomatis per hari dibatasi.

## Apa yang dilihat pengunjung

Halaman setiap perusahaan menyebutkan dasar verifikasinya:

- **Perusahaan terverifikasi:** seorang manusia menyetujui pengajuan.
- **Diperiksa di daftar Ceko (ARES):** daftar ARES mengonfirmasi data perusahaan Ceko; pemohon mengonfirmasi haknya untuk mewakilinya, dan kotak suratnya di domain perusahaan kami periksa secara otomatis.
- **Domain terverifikasi:** perusahaan disetujui secara otomatis berdasarkan domain dan situs web lamanya, tanpa konfirmasi di daftar nasional.

## Apa arti verifikasi dan apa yang bukan

- Perusahaan terverifikasi berarti platform telah menyelesaikan pemeriksaannya sejauh yang dijelaskan di atas.
- Ini bukan penilaian independen atas kualitas, solvabilitas, atau kinerja.
- Kotak surat terverifikasi saja tidak membuktikan hak untuk bertindak atas nama perusahaan. Karena itu pemohon selalu mengonfirmasinya secara tegas, dan dalam persetujuan manual seorang manusia juga menilainya.

## Logo

Logo tampil secara publik hanya setelah perusahaan mengonfirmasi logo boleh ditampilkan dan peninjau menyetujuinya. Sampai saat itu, hanya perusahaan yang melihatnya.

## Jika ada yang salah

Jika kami menemukan bahwa data tidak benar atau seseorang mengajukan tanpa hak, kami dapat menolak pengajuan atau menghapus perusahaan dari papan. Jika perusahaan Anda muncul tanpa sepengetahuan Anda, tulis ke office@origintrophy.com.
`,
prohibited:String.raw`
# Bidang usaha dan konten yang dilarang

Berlaku mulai 26 Oktober 2026. Versi Ceko yang berlaku; ini adalah terjemahan.

## Perusahaan yang tidak boleh bergabung di papan

- Barang atau jasa ilegal.
- Penjualan senjata atau bahan peledak.
- Narkoba.
- Layanan dewasa atau seksual.
- Perjudian tanpa izin.
- Skema piramida atau multi-level marketing dan skema cepat kaya.
- Layanan keuangan tidak terdaftar dan penjualan token kripto.
- Kebencian atau ekstremisme.
- Barang palsu.
- Segala hal yang melanggar sanksi.

## Konten yang tidak boleh muncul di nama, logo, teks, dan tautan

- Menyamar sebagai orang atau perusahaan lain.
- Merek dagang atau logo pihak lain tanpa hak.
- Konten kebencian.
- Konten eksplisit.
- Klaim yang menyesatkan.
- Tautan ke malware atau phishing.

## Yang kami lakukan

- Kami menolak pendaftaran, menyembunyikan profil perusahaan, atau menghapusnya dari papan.
- Jika perusahaan tidak melanggar aturan ini, kami mengembalikan dana sesuai kebijakan pengembalian dana.
- Jika kami menghapus perusahaan karena melanggar aturan ini, layanan berakhir dan pembayarannya tidak dikembalikan, kecuali bagian layanan yang belum diberikan jika hukum mewajibkan pengembalian.
- Jika perusahaan menyengketakan pembayaran ke banknya, aturan kebijakan pengembalian dana tetap berlaku: dukungan dihitung sampai sengketa diputuskan dan dihapus jika perusahaan menang.

## Cara melapor

Jika Anda melihat perusahaan atau konten yang melanggar aturan ini, tulis ke office@origintrophy.com, titik kontak tunggal kami menurut Undang-Undang Layanan Digital UE (dalam bahasa Ceko atau Inggris). Sertakan tautan halaman, apa yang salah dan mengapa, serta nama dan email Anda. Kami mengonfirmasi penerimaan dan memutuskan; jika kami menyembunyikan atau menghapus sesuatu, kami memberi tahu perusahaan alasannya dan perusahaan dapat meminta peninjauan ulang.
`,
},
terms:{
  title:"Ketentuan partisipasi untuk perusahaan",
  lead:"Ini adalah ketentuan untuk mengirim pengajuan perusahaan ke Origin Trophy. Ketentuan ini ditulis untuk dibaca, bukan untuk dilewati. Menerimanya diwajibkan setiap kali pengajuan dikirim atau dikirim kembali untuk ditinjau.",
  sections:[
    {heading:"1. Apa yang dicakup ketentuan ini",points:[
      "Ketentuan ini mencakup pengiriman pengajuan perusahaan ke Origin Trophy untuk ditinjau, dan pengiriman kembali pengajuan yang telah diperbaiki setelah peninjau meminta perubahan.",
      "Mengirim adalah permintaan tinjauan. Itu bukan persetujuan.",
      "Mengirim tidak membeli apa pun, dan tidak ada pembayaran yang diambil saat pengajuan dikirim.",
      "Mengirim tidak menjamin bahwa perusahaan akan dipublikasikan maupun posisi apa pun di peringkat Origin Trophy mana pun."]},
    {heading:"2. Apa tanggung jawab Anda",points:[
      "Informasi perusahaan dalam pengajuan harus akurat.",
      "Anda harus berwenang mengirimkannya atas nama perusahaan yang disebutkan.",
      "Anda mengonfirmasi keduanya secara terpisah, dalam pernyataan perwakilan pada formulir pengajuan. Ketentuan ini tidak menggantikan pernyataan itu, dan pernyataan itu tetap wajib."]},
    {heading:"3. Tinjauan dan publikasi",points:[
      "Peninjau dapat menyetujui pengajuan, meminta Anda melakukan perubahan, atau menolaknya.",
      "Setelah peninjau menyetujuinya, dan hanya selama status publikasi, verifikasi, dan moderasi perusahaan mengizinkan, Origin Trophy dapat menampilkan secara publik data profil yang disetujui dari pengajuan: nama publik, negara, sektor, deskripsi, dan situs web.",
      "Tidak ada apa pun dari pengajuan yang ditampilkan secara publik sebelum persetujuan itu.",
      "Logo perusahaan tidak tercakup di sini. Logo hanya dipublikasikan berdasarkan konfirmasi terpisah yang Anda berikan saat mengunggahnya, dan hanya setelah peninjau menyetujui berkas itu secara persis. Ketentuan ini tidak memberikan hak lebih lanjut untuk menggunakan logo, nama perusahaan, atau merek apa pun."]},
    {heading:"4. Peringkat Bersponsor",points:[
      "Origin Trophy menerbitkan Peringkat Bersponsor untuk perusahaan. Posisi diurutkan menurut total terkini dukungan promosi yang memenuhi syarat dan terkonfirmasi: total lebih tinggi berarti posisi lebih tinggi.",
      "Pengembalian dana, chargeback, pembatalan, dan hilangnya kelayakan menghapus dukungan terkait dari total itu bila diperlukan, dan posisi dihitung ulang dari sisanya.",
      "Posisi bergeser seiring berubahnya total perusahaan lain. Tidak ada posisi yang dijamin, dan tidak ada yang permanen.",
      "Posisi di Peringkat Bersponsor adalah visibilitas komersial berbayar. Itu bukan skor kualitas, bukan rekomendasi redaksi, bukan peringkat bakat atau ketenaran, dan bukan hasil kompetisi apa pun.",
      "Perusahaan dan orang adalah peringkat terpisah dan tidak pernah digabungkan.",
      "Dukungan berbayar tidak pernah dapat membeli hasil di Origin Games atau di Trofi kompetitif tahunan. Keduanya terpisah dari Peringkat Bersponsor dan tidak dapat dibeli."]},
    {heading:"5. Ini bukan ketentuan pembayaran",points:[
      "Mengirim pengajuan tidak mengambil pembayaran dan tidak mengumpulkan data pembayaran atau kartu.",
      "Sebelum Origin Trophy menagih apa pun kepada perusahaan, ia menampilkan harga yang berlaku serta ketentuan pembayaran, pengembalian dana, dan pembatalan yang terpisah, dan ketentuan itu harus diterima secara terpisah.",
      "Ketentuan pembayaran, pengembalian dana, dan pembatalan itu terpisah dari dokumen ini, dan menerima dokumen ini bukan berarti menerimanya."]},
    {heading:"6. Apa yang dicatat saat Anda menerima",points:[
      "Versi persis ketentuan ini, waktu Anda menerimanya, pengajuan yang menjadi dasar penerimaannya, dan akun yang Anda gunakan untuk masuk.",
      "Setiap pengiriman dan setiap pengiriman ulang mencatat penerimaannya sendiri atas versi yang berlaku saat itu. Penerimaan sebelumnya tidak pernah digunakan kembali untuk pengiriman berikutnya.",
      "Jika dokumen ini berubah, versi baru harus diterima sebelum pengajuan dapat dikirim lagi. Pengajuan yang dikirim berdasarkan versi sebelumnya tetap memakai versi yang benar-benar digunakan saat dikirim."]},
  ],
  outsideHeading:"Apa yang berada di luar dokumen ini",
  outsidePoints:[
    "Ketentuan pembayaran, pengembalian dana, dan pembatalan. Itu adalah ketentuan terpisah, dan harus ditampilkan serta diterima sebelum penagihan apa pun.",
    "Ketentuan privasi dan pelindungan data.",
    "Identitas operator, detail kontak, dan prosedur sengketa.",
    "Menerima dokumen ini bukan berarti menerima salah satu dari itu, dan dokumen ini tidak menetapkannya."],
},
};
