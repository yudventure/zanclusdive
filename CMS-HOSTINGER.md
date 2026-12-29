# CMS Zanclus — setup di Hostinger

Panduan ini untuk **mode MySQL produksi** (`CMS_MODE=mysql`). Mode deployment default saat ini adalah demo tanpa database; lihat [DEMO-HOSTINGER.md](DEMO-HOSTINGER.md). Akun demo hanya berlaku di mode demo.

CMS tersedia pada **https://zanclusdive.com/admin** setelah deploy branch `main`. Tampilannya mengikuti referensi admin: header putih, sidebar, kalender reservasi per pengalaman, serta editor website. Tidak ada password bawaan.

## 1. Buat database MySQL

Di hPanel, buka pengelolaan database MySQL pada layanan hosting yang mendukung database. Buat database baru dan user khusus untuk Zanclus, lalu berikan user tersebut akses ke database. Catat nama database, user, password, hostname, dan port yang ditampilkan Hostinger. Jangan kirim password melalui chat atau menyimpannya di GitHub.

Gunakan hostname MySQL yang diberikan layanan hosting; jangan mengasumsikan `localhost`. Jika database berada pada layanan berbeda, pastikan koneksi dari Node.js Web App diizinkan melalui pengaturan akses database. Detail akses/hostname bergantung pada layanan Hostinger pengguna.

Untuk akun `u509575013`, dukungan Hostinger sebelumnya menyarankan koneksi lokal pada port `3306`. Uji produksi melalui `::1` dan `127.0.0.1` tetap mendapat penolakan autentikasi. Kode memetakan `localhost` ke IPv4 `127.0.0.1` untuk TCP, tanpa mengubah alamat remote atau IPv6 eksplisit. Kode membaca `MYSQL_HOST`, bukan `DB_HOST`. Jika dukungan menyediakan path Unix socket yang tersedia bagi proses aplikasi, `MYSQL_SOCKET` dapat diisi; tanpa variabel tersebut koneksi tetap TCP. Jangan menebak path socket.

**Hasil pemeriksaan Hostinger berikutnya:** pemetaan database dikonfirmasi sebagai `srv1152.hstgr.io` / `153.92.15.57`, sementara pemetaan `localhost` dari proses Node.js belum dapat dibuktikan. Kedua uji lokal (`::1` dan `127.0.0.1`) tetap ditolak. Langkah diagnosis berikutnya adalah mengisi `MYSQL_HOST=srv1152.hstgr.io`, mempertahankan kredensial, lalu menjalankan **Periksa koneksi database** setelah redeploy. Jika penolakan remote menampilkan host asal berbentuk IP publik, izinkan IP asal tersebut pada Remote MySQL untuk database Zanclus. Alamat server database tidak membuktikan alamat asal aplikasi. Kueri identitas setelah login tidak dapat mendiagnosis autentikasi yang masih ditolak; laporan mengambil host asal dari respons penolakan MySQL yang aman. Jangan mengaktifkan semua host atau menebak IP keluar.

**Struktur database sudah disiapkan.** Kamu hanya perlu membuat database kosong dan user di hPanel, lalu mengisi kredensial pada langkah 2. Aplikasi otomatis membuat tiga tabel beserta konten awal saat pertama terhubung; tidak perlu impor SQL. Pembuatan database dan user di akun Hostinger tetap harus dilakukan melalui hPanel.

Jika ingin menyiapkan tabel lebih dulu melalui phpMyAdmin, gunakan [file SQL siap impor](database/zanclus-cms.sql):

1. Buka file tersebut di GitHub, lalu unduh menggunakan tombol **Download raw file**.
2. Di hPanel, buka phpMyAdmin untuk database Zanclus yang baru dibuat.
3. Pilih database tersebut, buka tab **Import**, pilih `zanclus-cms.sql`, lalu jalankan impor.
4. Lanjutkan pengisian environment variable pada langkah 2 dan deploy ulang.

SQL membuat `zanclus_records`, `zanclus_media`, dan `zanclus_login_attempts`, serta mengisi konten awal website. Tidak berisi password atau reservasi contoh. Impor ulang tidak menghapus tabel, tidak menimpa konten yang sudah ada, dan tidak mengubah reservasi. File tidak memakai `CREATE DATABASE` atau `CREATE USER`, sehingga mengikuti nama database/user berprefix yang dibuat Hostinger. Akun admin berasal dari environment variable, bukan dari tabel database.

## 2. Isi environment variable aplikasi Node.js

| Nama | Isi |
| --- | --- |
| `MYSQL_HOST` | Hostname database yang diberikan Hostinger |
| `MYSQL_PORT` | Port database; umumnya 3306 |
| `MYSQL_DATABASE` | Nama lengkap database, termasuk prefix jika ada |
| `MYSQL_USER` | Nama user database, termasuk prefix jika ada |
| `MYSQL_PASSWORD` | Password user database |
| `ADMIN_EMAIL` | Email untuk login pemilik |
| `ADMIN_PASSWORD` | Password admin unik, minimal 12 karakter; disarankan 16+ |
| `SESSION_SECRET` | String acak kriptografis, minimal 32 karakter |

Buat `SESSION_SECRET` menggunakan password manager, atau jalankan perintah berikut di terminal pribadi lalu simpan hasilnya secara aman ke hPanel:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Tidak perlu memasukkan nilai tersebut ke file repository. Jangan menggunakan contoh pendek atau password umum. Variabel CMS bersifat server-only: **jangan menambahkan prefix NEXT_PUBLIC_**.

Jika penyedia database mensyaratkan TLS, atur `MYSQL_SSL=true`. Sertifikat tetap diverifikasi; aplikasi tidak menonaktifkan verifikasi TLS.

Sejak mysql2 3.26, user MySQL 8 dengan `caching_sha2_password` yang login tanpa TLS ditolak (`PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`) kecuali pengambilan kunci RSA server diizinkan. Aplikasi mengizinkannya hanya untuk database di server yang sama (`localhost`, `127.x.x.x`, `::1`), karena tidak ada jaringan di antaranya. Database di server lain memakai `MYSQL_SSL=true`. MariaDB, yang umum di hosting Hostinger, tidak memakai cara login ini. Diuji dengan MySQL 8.0 dan MariaDB 10.11 lewat `scripts/verify-database-check.mjs` dan `scripts/verify-checkout-methods.mjs`.

`NEXT_PUBLIC_WHATSAPP_NUMBER` tetap menjadi default awal website. Setelah CMS aktif, nomor dan konten dapat diganti melalui menu CMS tanpa rebuild. `NEXT_PUBLIC_SITE_URL=https://zanclusdivecenter.com` dipakai untuk link kanonik, sitemap, dan gambar share; tanpa variabel ini situs memakai alamat itu juga.

## 3. Deploy dan masuk

1. Deploy commit terbaru branch `main` menggunakan Next.js, Node 22/24, build `npm run build`, dan start `npm start`.
2. Pastikan domain menggunakan HTTPS. Cookie login otomatis memakai flag Secure pada produksi.
3. Buka `/admin`, lalu login menggunakan email/password yang diisi di hPanel.
4. Tabel database dibuat otomatis ketika koneksi pertama berhasil. User database harus memiliki izin CREATE, SELECT, INSERT, UPDATE, DELETE pada database khusus tersebut.
5. Uji mengganti satu teks, simpan, lalu buka website publik pada tab baru. Perubahan akan tampil pada kunjungan berikutnya.

Jika halaman menunjukkan **CMS perlu dikonfigurasi**, lengkapi variabel yang diwajibkan. Jika login menampilkan database tidak dapat diakses, periksa hostname, user, password, izin, dan akses jaringan MySQL di hPanel. Menambah nilai environment biasanya membutuhkan restart/redeploy aplikasi mengikuti alur hPanel.

Halaman admin kini menampilkan nama variabel yang belum terbaca dan syarat panjang yang belum terpenuhi, tanpa menampilkan nilai kredensial. Jika masih muncul **Konfigurasi CMS belum lengkap** setelah redeploy, periksa hanya nama yang tercantum: gunakan nama variabel persis seperti tabel di atas, isi nilai tanpa tanda kutip pembungkus, pastikan variabel dipasang pada aplikasi `zanclusdive.com` yang sedang dijalankan, lalu simpan dan deploy ulang. File `.env` lokal atau `.env.example` di GitHub tidak otomatis mengisi variabel runtime Hostinger. Pesan konfigurasi tersebut belum merupakan hasil pengecekan koneksi database; error koneksi baru diperiksa ketika konfigurasi lengkap dan aplikasi mengakses MySQL.

## Jika build gagal dengan "OS can't spawn worker thread"

Server build Hostinger melaporkan banyak CPU tetapi membatasi jumlah thread per akun. Tanpa batas, Next.js menyalakan satu worker per CPU untuk mengumpulkan data halaman ("Collecting page data using 63 workers"), lalu build berhenti dengan `Resource temporarily unavailable (os error 11)` dan `SIGABRT`. `next.config.mjs` membatasinya ke satu worker (`experimental.cpus: 1`, `workerThreads: false`), jadi log build menulis "using 1 worker". Bila error yang sama masih muncul, deploy ulang sekali, karena batas thread di server build bersama bisa sedang penuh.

## Jika hPanel menampilkan Vulnerabilities

Halaman **Keamanan, Vulnerabilities** di hPanel mendaftar paket website yang punya celah keamanan yang sudah diumumkan, beserta versi perbaikannya. Setiap ZIP dan setiap push ke GitHub sekarang diperiksa dengan daftar yang sama. ZIP tidak dibuat selama masih ada celah, dan GitHub memeriksa ulang setiap pagi, karena celah baru bisa diumumkan untuk versi yang kemarin masih bersih. Bila daftar di hPanel tidak kosong, berarti versi yang sedang berjalan sudah lama. Pasang ZIP terbaru, atau minta pembaruan bila ZIP terbaru pun sudah tertinggal. Setelah deploy, daftar di hPanel kosong lagi saat pemindaian berikutnya.

## Jika login menampilkan error database

Isi email/password admin pada `/admin`, lalu tekan **Periksa koneksi database**. Pemeriksaan dijalankan pada proses aplikasi yang sedang berjalan di Hostinger, memakai konfigurasi yang sama dengan CMS, tanpa membuat/menghapus tabel atau mengubah data. Kredensial admin diverifikasi sebelum informasi koneksi ditampilkan; pemeriksaan tetap dapat digunakan saat MySQL menolak koneksi. Tidak ada sesi login yang diterbitkan melalui pemeriksaan ini.

Laporan menampilkan hostname, port, nama database, user, transport, dan kode error; password tidak disertakan. Pada penolakan login MySQL, laporan juga menampilkan host asal koneksi jika tersedia pada respons driver. Setelah koneksi berhasil, laporan menampilkan akun/klien MySQL, server yang dijangkau, dan jumlah tabel CMS. Salin laporan untuk diagnosis atau dukungan Hostinger. Pemeriksaan dibatasi 8 kali per 15 menit pada masing-masing proses aplikasi dan memerlukan origin yang sama. Batas ini terpisah dari batas login yang disimpan di MySQL.

Jika phpMyAdmin berhasil masuk tetapi aplikasi mendapat error 1045, buka **Uji dengan password MySQL langsung** pada halaman login. Isi password user database secara pribadi di form (bukan password admin), lalu tekan **Periksa koneksi database**. Password ini hanya dipakai untuk koneksi uji, field segera dikosongkan, dan tidak disimpan ke environment/database maupun dikembalikan pada laporan. Laporan menyebut apakah password uji sama dengan `MYSQL_PASSWORD` runtime tanpa menampilkan nilainya. Jika uji berhasil dengan password berbeda, perbarui `MYSQL_PASSWORD` di hPanel dan deploy ulang. Jika tetap ditolak, bandingkan target/server dengan hasil phpMyAdmin melalui dukungan Hostinger; `127.0.0.1` pada dua server berbeda tidak selalu menunjuk instance MySQL yang sama.

Pada pemeriksaan akun ini melalui phpMyAdmin, hasil SQL menunjukkan akun `u509575013_zanclusadmin@127.0.0.1`, server `id-dci-web1152.main-hosting.eu`, port `3306`, dan socket `/var/lib/mysql/mysql.sock`. Hasil ini membuktikan akun tersebut dapat login pada server database phpMyAdmin, tetapi tidak membuktikan bahwa proses Node.js menjangkau instance yang sama atau membaca password yang sama. Path socket berasal dari server database; gunakan pada Node.js hanya jika Hostinger memastikan socket tersebut tersedia untuk proses aplikasi.

Jika laporan masih menunjukkan hostname lama setelah perubahan ke `localhost`, deployment yang sedang berjalan belum memakai perubahan environment: simpan variabel pada aplikasi/domain yang benar dan pastikan deployment terbaru aktif. Jika host sudah `localhost` tetapi akses tetap ditolak, laporan host asal/akun merupakan bukti untuk pemeriksaan kredensial atau grant Hostinger. Jangan mengubah lagi hostname tanpa hasil pemeriksaan atau instruksi penyedia.

Kode memangkas spasi pada hostname/nama database/user, namun mempertahankan password persis. Laporan memberikan peringatan jika password mengandung spasi tepi atau tanda kutip pembungkus; peringatan tidak membuktikan password salah. Nilai `GANTI_DENGAN_...` pada kredensial dan port yang tidak valid ditolak sebelum koneksi.

Pesan login menyertakan kode diagnosis aman; nilai password, SQL, dan pesan driver mentah tidak ditampilkan. Kode yang sama dicatat di **Log runtime** hPanel.

- `ER_ACCESS_DENIED_ERROR`: periksa user/password database (bukan password admin) dan izin koneksi user dari aplikasi.
- `ER_HOST_NOT_PRIVILEGED`: server aplikasi belum diizinkan. Pada **Remote MySQL**, izinkan IP keluar aplikasi Node.js untuk database Zanclus. Jangan mengisi kolom IP dengan IP server database. Jika IP keluar tidak tersedia, minta Hostinger memberikannya beserta konfigurasi koneksi yang didukung.
- `ETIMEDOUT`, `ECONNREFUSED`, `EHOSTUNREACH`, `ENETUNREACH`: periksa hostname, port, dan jalur jaringan dengan Hostinger. Untuk koneksi remote yang dibatasi, aplikasi memerlukan izin IP keluar.
- `ENOTFOUND`: isi hostname saja pada `MYSQL_HOST`, tanpa `https://`, port, atau tanda kutip pembungkus.
- `ER_BAD_DB_ERROR`: gunakan nama database lengkap termasuk prefix.
- `ER_DBACCESS_DENIED_ERROR`, `ER_TABLEACCESS_DENIED_ERROR`, `ER_SPECIFIC_ACCESS_DENIED_ERROR`: user harus memiliki akses dan izin CREATE/SELECT/INSERT/UPDATE/DELETE pada database Zanclus.

Perubahan kredensial perlu disimpan dan aplikasi di-deploy ulang. Berhasil membuka phpMyAdmin menunjukkan akses panel; hal itu belum membuktikan bahwa server Node.js dapat terhubung ke MySQL.

## Menu yang tersedia

- **Overview:** ringkasan catatan reservasi, pengalaman aktif, nilai terkonfirmasi, dan reservasi terbaru. Nilai bukan bukti pembayaran masuk.
- **Kalender:** catatan per pengalaman dan per tanggal, navigasi bulan, tambah/edit reservasi, serta penutupan tanggal. Tanggal akhir termasuk hari terakhir.
- **Reservasi:** pencarian, filter status, edit, dan hapus catatan.
- **Tamu:** daftar yang dihimpun dari reservasi. Tidak ada data tamu contoh.
- **Teks website:** hero, tagline, judul bagian, deskripsi, dan CTA.
- **Foto & media:** upload PNG/JPEG/WebP maksimal 4 MB, atau gunakan URL HTTPS. Gambar disimpan dalam MySQL agar tidak hilang saat redeploy.
- **Pengalaman & harga:** nama, deskripsi, poin, harga opsional, durasi, serta visibilitas. Minimal satu pengalaman tetap aktif.
- **Kontak & sosial media:** WhatsApp, email, lokasi, dan Instagram.

Upload gambar saja belum mengganti gambar website: pilih gambar pada slot hero/reef/ocean lalu tekan **Simpan gambar website**. Teks diperlakukan sebagai teks biasa; HTML/script tidak dijalankan.

## Sesi dan pengamanan

Login memakai cookie HttpOnly, SameSite=Lax, Secure pada HTTPS produksi, dan sesi 8 jam. API admin memerlukan sesi sah, perubahan memerlukan origin yang sesuai, serta login dibatasi setelah 8 kegagalan selama jendela 15 menit. Mengganti password atau SESSION_SECRET membatalkan sesi lama.

Akun staf dengan peran dibuat di **Pengguna & peran** (lihat di bawah). Belum ada MFA.

### Ganti password dengan kode OTP email

Di admin, buka **Ubah password** (menu kiri, atau menu akun di kanan atas). Tekan **Kirim kode OTP**, lalu masukkan kode 6 angka dari email bersama password baru (minimal 10 karakter). Lupa password? Di halaman login, tekan **Lupa password? Reset dengan kode OTP email**, isi email operator, lalu ikuti langkah yang sama. Setelah reset, kamu langsung masuk.

- Kode berlaku 10 menit, sekali pakai, dan batal setelah 5 kali salah. Kode baru bisa diminta 1 menit kemudian, maksimal 5 kode per jam.
- Password baru disimpan sebagai hash scrypt di penyimpanan CMS (folder data demo, atau tabel `zanclus_records` di MySQL). Password ini menggantikan password bawaan akun operator atau `ADMIN_PASSWORD` untuk email yang sama.
- Setelah password diganti, login di perangkat lain berakhir.
- Halaman lupa password tidak memberi tahu apakah sebuah email terdaftar.

Kode dikirim lewat akun email SMTP yang diisi di hPanel → Variabel environment, lalu deploy ulang:

| Nama | Isi |
| --- | --- |
| `SMTP_HOST` | Server SMTP. Email Hostinger: `smtp.hostinger.com`. Gmail: `smtp.gmail.com` |
| `SMTP_PORT` | `465` (SSL, bawaan). Untuk port 587 isi juga `SMTP_SECURE=false`. Di port 587 email hanya terkirim bila server menyalakan STARTTLS, jadi sandi tidak pernah dikirim tanpa enkripsi (`src/smtp-options.js`) |
| `SMTP_USER` | Alamat email pengirim lengkap, mis. `admin@zanclusdive.com` |
| `SMTP_PASS` | Password email itu. Untuk Gmail pakai *App Password*, bukan password akun |
| `SMTP_FROM` | Opsional. Nama dan alamat pengirim, mis. `Zanclus Dive Center <admin@zanclusdive.com>` |
| `ADMIN_OTP_EMAIL` | Opsional. Email yang menerima kode. Tanpa ini, kode dikirim ke email login |

Isi `ADMIN_OTP_EMAIL` dengan email yang benar-benar kamu buka. Alamat login operator belum tentu punya kotak masuk. Selama SMTP belum diisi, halaman **Ubah password** menampilkan variabel yang masih kurang. Jika server email menolak login, halaman menampilkan alasannya. Jangan menetapkan `CMS_COOKIE_SECURE=false` di Hostinger; pengaturan tersebut hanya dipakai untuk pengujian HTTP localhost.

## Peran dan pengguna

Admin dibagi per kategori, dan setiap akun punya satu peran yang menentukan menu dan API yang bisa dipakainya:

| Peran | Dipakai oleh | Menu yang terlihat |
| --- | --- | --- |
| **Superadmin** | Owner, developer, manager | Semua menu, termasuk **Pengguna & peran** dan **Mode developer** |
| **HRD** | Urusan pegawai | **HRD**: Pegawai, Absensi, Slip gaji (lihat Modul HRD) |
| **Finance** | Keuangan | **Keuangan**: Pembayaran online, Buku kas, Laba rugi & pajak (lihat Modul Keuangan) |
| **Gudang** | Stok | **Gudang**: Barang & stok, Keluar masuk (lihat Modul Gudang) |
| **PR** | Media sosial dan website | Kalender reservasi, Tamu, **Situs web**, **PR & mitra** (Kalender konten, Agen & kalender) |

Setiap peran juga bisa mengganti password sendiri lewat **Ubah password**.

- Akun dari hPanel (`ADMIN_EMAIL`/`ADMIN_PASSWORD`) dan akun operator bawaan selalu superadmin dan tidak bisa dihapus dari admin, jadi pemilik tidak pernah terkunci.
- Superadmin membuat akun di **Pengaturan → Pengguna & peran**: nama, email login, peran, dan password awal (minimal 10 karakter). Beri tahu password awalnya; orang itu lalu menggantinya di **Ubah password** dengan kode OTP yang dikirim ke emailnya sendiri (bukan `ADMIN_OTP_EMAIL`, yang hanya berlaku untuk akun bawaan).
- Superadmin bisa mengganti peran, menonaktifkan, mengatur ulang password, dan menghapus akun. Menonaktifkan atau mengatur ulang password langsung mengakhiri sesi akun itu. Akun yang sedang dipakai tidak bisa menonaktifkan atau menurunkan perannya sendiri.
- Halaman di luar peran menampilkan pemberitahuan, dan API-nya menjawab 403. Data admin yang dimuat pun mengikuti peran: HRD dan Gudang tidak menerima reservasi, media, atau agen; Finance hanya menerima reservasi dengan pembayaran online.
- Saat PR menyimpan isi website, bagian yang bukan haknya (kunci mode developer, saklar pembayaran) tetap seperti tersimpan.
- Data akun tersimpan sebagai record `user` di tabel `zanclus_records` (atau folder data demo); password sebagai hash scrypt seperti password yang diganti. Tidak ada tabel baru. Maksimal 50 akun.

## Modul HRD

Peran **HRD** (dan superadmin) mengelola tiga halaman di grup **HRD**:

- **Pegawai**: nama, jabatan, jenis (pegawai tetap, kontrak, harian lepas, magang), tanggal mulai dan akhir kontrak, WhatsApp, email, NIK, status aktif. Di kartu yang sama: gaji pokok per bulan atau upah per hari hadir (harian lepas), potongan per hari tanpa keterangan, tunjangan tetap dan potongan tetap (maksimal 8 baris masing-masing), jatah cuti, BPJS Kesehatan/Ketenagakerjaan, asuransi lain, dan rekening bank. Pegawai nonaktif tidak masuk absensi dan slip gaji baru; hapus hanya menghapus data pegawainya.
- **Absensi**: satu tanggal untuk semua pegawai aktif (hadir, izin, sakit, cuti, tanpa keterangan, libur) dengan jam masuk/pulang dan catatan; simpan sekali untuk semua. Tanggal yang sudah diisi bisa dibuka dan diubah lagi. Di bawahnya rekap per bulan.
- **Slip gaji**: per bulan, satu slip per pegawai aktif. Pegawai tetap/kontrak: gaji pokok + tunjangan − potongan − (hari tanpa keterangan × potongan per hari). Harian lepas: upah harian × hari hadir + tunjangan − potongan. Slip bersifat **draf** dan mengikuti data terbaru sampai ditekan **Kunci (dibayar)**; setelah itu angkanya tersimpan dan tidak berubah walau gaji atau absensi diubah. **Buka** mengembalikannya menjadi draf.
- **Unduh Excel** di tiap halaman: daftar pegawai, rekap dan rincian absensi per bulan, dan daftar gaji per bulan (`.xlsx`, dibuat server tanpa pustaka tambahan).

Data tersimpan di tabel `zanclus_records` sebagai record `employee`, `attendance` (satu per pegawai per hari), dan `payslip` (slip terkunci). Tidak ada tabel baru. Data gaji termasuk data pribadi; jaga backup database seperti data tamu.

## Modul Keuangan

Peran **Finance** (dan superadmin), grup **Keuangan**:

- **Pembayaran online**: pengaturan Midtrans dan riwayat pembayaran (sudah ada).
- **Buku kas**: pemasukan dan pengeluaran per bulan dengan kategori (diving, snorkeling, trip, kursus, Dive Shop, sewa alat, servis; gaji, operasional, perlengkapan, sewa/listrik, pemasaran, konsumsi, pajak), cara bayar, referensi nota, dan catatan. **Pembayaran online yang lunas masuk sendiri** sebagai baris "Otomatis" (dari data reservasi, tidak diketik ulang dan tidak bisa diubah di sini). Total masuk, keluar, dan bersih per bulan, serta unduhan Excel.
- **Laba rugi & pajak**: dua belas bulan dalam setahun (pemasukan, pengeluaran, laba, pajak), rincian per kategori, dan rekap pajak. Pajak dihitung dari pemasukan kotor dengan tarif yang bisa diatur; bawaannya PPh final UMKM 0,5% (PP 55/2022). Ini perkiraan untuk setoran, bukan pengganti perhitungan konsultan pajak. Unduhan Excel per tahun.

## Modul Gudang

Peran **Gudang** (dan superadmin), grup **Gudang**:

- **Barang & stok**: nama, kode, kategori (alat selam, suku cadang, bahan habis pakai, merchandise, perahu & mesin), satuan, stok minimum, harga beli, lokasi simpan. Stok dihitung dari catatan masuk/keluar, bukan diketik; nilai stok = stok × harga beli. Barang dengan stok 0 ditandai **Habis**, dan barang dengan stok di bawah atau sama dengan minimum ditandai **Menipis**. Keduanya dihitung di atas daftar. Tombol **Masuk** dan **Keluar** di tiap baris mencatat mutasi tanpa pindah halaman.
- **Produk Dive Shop**: produk, ukuran, dan stoknya diatur di **Dive Shop**, dengan stok jual di **Barang jual** dan stok sewa di **Barang sewa**. Setiap produk otomatis punya barang di daftar ini per ukuran, dengan label seperti "Dive Shop · Wetsuit 3 mm · Sewa · M", dan angka stok yang diketik di Dive Shop tercatat sebagai stock opname saat katalog disimpan. Pembelian online yang lunas tercatat sendiri sebagai **Keluar · Penjualan** pada barang jual, dan sewa online memakai unit barang sewa pada tanggal sewanya tanpa perlu dicatat Keluar. Kolom **Produk Dive Shop** di formulir barang hanya untuk memindahkan produk ke barang yang sudah ada.
- **Keluar masuk**: catatan per bulan (masuk: pembelian, sewa kembali; keluar: penjualan, sewa keluar, dipakai, rusak/hilang; koreksi stok ± dari stock opname). Mutasi yang salah dihapus lalu dicatat ulang supaya riwayatnya jujur. Unduhan Excel untuk stok dan mutasi per bulan.

## Modul PR: Kalender konten

Peran **PR** (dan superadmin), grup **PR & mitra** → **Kalender konten**:

- Satu kalender bulanan untuk Instagram, TikTok, Facebook, YouTube, dan website. Tiap konten punya judul/ide, format (reel, foto, carousel, story, video panjang, artikel, live), tanggal dan jam tayang, penanggung jawab, caption/catatan produksi, dan tautan setelah tayang.
- Status mengikuti alur kerja: **Ide → Draf → Terjadwal → Tayang → Dievaluasi**. Di kalender, konten ide/draf tampil pudar dan konten yang tayang tampil tebal, dengan warna per platform.
- Saat status Tayang atau Dievaluasi, isi angka hasilnya (tayangan, jangkauan, suka, komentar, simpan, bagikan) dan catatan evaluasi. Kartu **Hasil bulan ini** menjumlahkan konten yang tayang per platform dan angkanya, dan unduhan Excel memuat semua konten bulan itu beserta ringkasannya.

Data ketiga modul tersimpan sebagai record `transaction`, `setting`, `item`, `movement`, dan `post` di tabel `zanclus_records`; tidak ada tabel baru.

## Google Search Console

Situs sudah menyiapkan semua yang dibaca Google:

- **`/sitemap.xml`**: semua halaman publik dalam bahasa Inggris dan Indonesia (`/id/...`) dengan hreflang. Halaman yang dimatikan di CMS (aktivitas, kursus, servis) otomatis keluar dari sitemap.
- **`/robots.txt`**: halaman publik boleh dirayapi; `/admin`, `/api/admin/`, `/partner/`, dan `/payment/` tidak. Foto upload di `/api/media/` tetap boleh dirayapi. Keduanya tetap terbuka saat mode developer mengunci situs.
- **Link kanonik, hreflang, dan gambar share** memakai alamat lengkap `https://zanclusdivecenter.com`. Bila domain utama lain, isi `SITE_URL=https://domain-utama` di hPanel → Variabel environment (dibaca saat berjalan).
- **Data bisnis (schema.org)** di beranda: nama, WhatsApp, email, alamat (Waisai, Papua Barat Daya), dan tautan sosial media dari menu **Kontak & sosial media**.

Langkah mendaftarkan situs (perlu akun Google pemilik):

1. Buka [search.google.com/search-console](https://search.google.com/search-console), **Tambahkan properti**, pilih **Domain**, isi `zanclusdivecenter.com` (tanpa `https://` dan `www`). Properti Domain mencakup www, non-www, http, dan https.
2. Salin catatan TXT dari Google. Di hPanel → **Domain → DNS**, tambah catatan **TXT** dengan nama `@` dan isi catatan tadi. Kembali ke Search Console dan tekan **Verifikasi**; bila belum berhasil, tunggu DNS menyebar lalu coba lagi. Catatan TXT jangan dihapus. Cara ini tidak memakai kolom tag HTML di admin.
   - Tanpa akses DNS: properti **Awalan URL** `https://zanclusdivecenter.com/` dengan metode **Tag HTML**. Tempel tag `<meta name="google-site-verification" …>` (atau `content`-nya saja) di admin **Situs web → SEO & Search Console → Tag HTML (opsional)**, simpan, lalu tekan **Verifikasi**. Kode juga bisa diisi lewat `GOOGLE_SITE_VERIFICATION` di hPanel.
3. Buka **Sitemap**, isi `https://zanclusdivecenter.com/sitemap.xml`, tekan **Kirim**. Status **Couldn't fetch** sesaat setelah dikirim biasanya berubah menjadi **Success** dalam beberapa jam. Sitemap tidak perlu dikirim ulang saat halaman di CMS berubah.
4. Di **Pemeriksaan URL**, periksa `https://zanclusdivecenter.com/` dan `/id`, lalu **Minta pengindeksan**.

Halaman **SEO & Search Console** bisa dibuka superadmin dan PR. Halaman itu juga memperingatkan bila admin dibuka di domain lain dari alamat yang dipakai untuk Google.

## Tentang kami: profil perusahaan

Halaman **Tentang kami** memuat bagian **Profil perusahaan** setelah cerita: nama perusahaan (PT Zanclus Daya Cipta), profil singkat, kalimat sorotan, portofolio (sampai 6 bidang), dan mitra kerja, dalam bahasa Indonesia dan Inggris. Isinya diubah di **Situs web → Tentang kami → Profil perusahaan**. Halaman yang tersimpan sebelum bagian ini ada otomatis memakai isi bawaan dari company profile.

## Halaman kebijakan

Syarat dan ketentuan (`/terms`), Kebijakan privasi (`/privacy`), dan Kebijakan reschedule & refund (`/refund`) diubah di **Situs web → Halaman kebijakan**, dalam bahasa Indonesia dan Inggris. Tautannya ada di kaki setiap halaman dan di bawah tombol bayar. Teks awalnya draf yang mengikuti cara kerja website, jadi periksa dan sesuaikan dengan usaha Zanclus, lalu ganti tanggal **Terakhir diperbarui** (atau tekan **Pakai tanggal hari ini**) setiap kali isinya berubah. Kartu tarif di halaman refund mengikuti **Daftar harga → Tarif Standard, Comfort, Flexi**. Midtrans dan PayPal biasanya meminta ketiga alamat ini saat aktivasi akun.

## Daftar harga, add-on, dan slot di keranjang

Daftar harga diatur di **Situs web → Daftar harga**. Setiap aktivitas (Diving, Snorkeling, Trip laut) berisi layanan utamanya. Untuk diving itu daftar harga 2026 (November 2026): **Discovery Dive** tanpa lisensi selam 1x, 2x, dan 3x selam (Rp 1.800.000, Rp 2.000.000, Rp 2.500.000 per orang), **Fun Dive Waigeo** (2x selam pagi di Friwen Wall dan Five Rocks, Rp 2.450.000, min. 4 penyelam berlisensi), **Fun Dive Kri, Mansuar & Arborek** 2x dan 3x selam (Rp 2.700.000 dan Rp 3.000.000, min. 2 penyelam berlisensi), dan **Fun Dive Piaynemo** (Rp 4.000.000, min. 4 penyelam berlisensi), fun dive per penyelam. Jumlah minimum hanya tertulis di keterangan paket, tamu tetap bisa memesan kurang dari itu, jadi tim mengonfirmasinya lewat WhatsApp. Daftar 2026 itu menggantikan paket diving lama sekali saat versi ini terpasang. Foto yang sudah diunggah sendiri dan paket buatan sendiri tetap ada. Harga, isi, atau paket yang diubah atau dihapus sesudahnya tetap seperti yang disimpan. Karena perahu, divemaster, dan alat selam sudah termasuk, pemandu selam, perlengkapan scuba, dan tabung tidak lagi ditawarkan sebagai add-on diving. Centang lagi di **Add-on Diving** kalau tetap mau menawarkannya. Satuan **/ penyelam** atau **/ diver** dihitung per peserta, sama seperti **/ orang**. Setiap paket Diving, Snorkeling, dan Trip laut punya **Foto** sendiri yang tampil di kartu paketnya, supaya tamu melihat tempat selam atau suasana yang dia pesan. Tekan **Ganti foto** di bawah paketnya lalu pilih dari PC atau HP. Foto langsung dikecilkan, diunggah, dan tampil di website tanpa tombol Simpan. Foto awal paket Diving diambil dari foto yang sudah ada di website, termasuk foto penyelam dan penyu di Selat Dampier untuk Kri, Mansuar & Arborek. Ganti dengan foto asli tempatnya bila ada. **Hapus foto, lalu simpan** membuat kartunya kembali berisi teks saja. Isi paket ditulis di **Termasuk (Indonesia)** dan **Included (English)**, satu per baris, maksimal 8. Isinya tampil sebagai daftar bercentang di kartu paket, di bawah keterangan singkatnya. Kolom English yang kosong memakai daftar Indonesia. Yang tidak termasuk ditulis di **Belum termasuk (Indonesia)** dan **Not included (English)** dengan cara yang sama, dan tampil di bawahnya dengan tanda silang redup, misalnya retribusi taman laut, tip divemaster dan kru, pengeluaran pribadi, dan asuransi.

**Pemandu selam** (Rp 750.000 per hari) ada di daftar **Layanan tambahan** dan ditawarkan sebagai add-on pertama di halaman Diving, bukan sebagai kartu paket. Daftar yang sudah tersimpan memindahkannya sekali saat versi November 2026 terpasang, dengan harga dan teks yang sudah diisi. Untuk menjadikannya paket lagi, hapus dari Layanan tambahan lalu tambahkan di tab Diving.

Alat dan layanan lain ditawarkan sebagai **add-on**, diambil dari daftar yang sudah ada, jadi nama dan harganya cukup diubah di satu tempat.

- Alat sewa Dive Shop (masker, scuba, tabung, dive computer, kamera) ada di kelompok **Sewa alat dari Dive Shop**. Alat ini disewa untuk tanggal aktivitasnya dan memakai stok sewanya. Produk yang punya ukuran tidak bisa jadi add-on.
- Daftar baru **Layanan tambahan** untuk layanan yang bukan alat, misalnya dokumentasi, antar jemput mobil, atau catering. Daftar ini hanya tampil sebagai add-on.
- Di tab setiap aktivitas ada kartu **Add-on**. Centang item dari daftar lain (maksimal 16), lalu tekan **Simpan add-on**.
- Item yang dihapus dari daftarnya otomatis hilang dari add-on.

Di halaman aktivitas, add-on tampil di bawah paket utama dengan nama daftar asalnya, dan di jendela checkout di bagian **Mau tambah sesuatu?**. Add-on dibayar bersama minimal satu paket utama. Harga dihitung ulang di server dari CMS.

Saat pembaruan ini dipasang, daftar diving yang tersimpan dipindahkan sekali secara otomatis. Perlengkapan scuba masuk ke daftar sewa BCD, regulator & wetsuit. Dokumentasi masuk ke Layanan tambahan dengan harga yang tersimpan. Tabung dan dive computer memakai item yang sudah ada di daftar sewa. Semuanya, ditambah tiga kamera sewa, menjadi add-on diving. Snorkeling dan trip tidak diubah dan belum punya add-on.

### Sewa alat pindah ke Dive Shop

Daftar sewa (Sewa masker, snorkel & fin, Sewa BCD, regulator & wetsuit, Tabung & isi ulang, Dive computer, senter & pelampung, Sewa kamera bawah air) tidak lagi diatur di **Daftar harga**. Saat pembaruan ini dipasang, setiap itemnya otomatis menjadi produk Dive Shop untuk disewa saja, dengan nama, keterangan, dan harga per hari yang sama. Setelah itu, atur di **Dive Shop**, tab **Barang sewa**:

- **Stok sewa.** Isi berapa unit yang dimiliki. Ketersediaan langsung mengikuti stok gudang, dan website menolak sewa yang melebihi sisa pada tanggalnya. Selama stok belum diisi, alat tetap bisa dipesan seperti sebelumnya.
- **Foto barang sewa.** Unggah foto alatnya. Tanpa foto, website menampilkan ilustrasi.
- **Ukuran.** Tambahkan kalau tamu perlu memilih, misalnya wetsuit atau fin.

Produk sewa lama dan produk Dive Shop yang sudah ada bisa mirip, misalnya Masker dan Mask & snorkel set. Matikan atau hapus yang tidak dipakai.

### Barang jual dan barang sewa terpisah

Di **Dive Shop**, barang jual dan barang sewa sekarang dua daftar terpisah lewat tab **Barang jual** dan **Barang sewa**. Barang jual adalah barang baru untuk dibeli tamu. Barang sewa adalah alat milik dive center yang disewakan lalu kembali, dan stoknya dihitung per tanggal di **Kalender reservasi**. Masing-masing punya foto, harga, ukuran, dan stoknya sendiri.

Saat pembaruan ini dipasang, setiap produk lama yang dijual sekaligus disewakan otomatis dipecah. Produk itu tetap di **Barang jual** dengan foto dan harga jualnya, dan versi sewanya muncul di **Barang sewa** dengan nama yang sama, harga sewa, dan foto sewanya. Stok sewa di Gudang, reservasi sewa yang sudah ada, dan add-on aktivitas ikut pindah ke barang sewanya, jadi tidak ada yang perlu diisi ulang. Periksa sekali foto barang sewanya, lalu tekan **Simpan katalog Dive Shop**.

Di bawah detail produk, kartu **Juga disewakan** atau **Juga dijual** membuka pasangannya. Kalau model yang sama belum ada di daftar lain, tombol **+ Buat barang sewa** atau **+ Buat barang jual** menyalin nama, deskripsi, spesifikasi, video, dan ukurannya. Foto, harga, dan stoknya diisi sendiri.

### Kalender sewa alat

Di **Kalender reservasi**, tombol **Sewa alat** menampilkan alat yang disewa setiap hari dibanding stok sewanya (misalnya "Masker 2/3"). Hari dengan alat penuh diberi warna oranye. Klik tanggalnya untuk melihat setiap alat, siapa yang menyewanya, dan sisa semua alat pada hari itu. Tombol **Catat sewa tanggal ini** membuka formulir reservasi Dive Shop pada tanggal itu.

Sewa dari WhatsApp atau tamu yang datang langsung dicatat di formulir reservasi, bagian **Alat sewa**: pilih alatnya dan jumlahnya. Di sampingnya tampil sisa alat itu pada tanggal reservasi. Alat baru ditahan setelah status reservasinya **Dikonfirmasi**, lalu ikut dihitung di kalender dan di website.

Antar jemput mobil dan catering belum ada di daftar harga mana pun. Tambahkan di **Layanan tambahan** dengan harganya, lalu centang di kartu Add-on aktivitas yang menawarkannya.

Di jendela checkout, tanggal dipilih dari kalender **Tanggal & slot** tepat di bawah keranjang. Setiap tanggal menunjukkan sisa slot hari itu, tanggal penuh atau tutup tidak bisa dipilih, dan di bawahnya tertulis tanggal yang dipilih beserta sisa slotnya.

## Email tamu & invoice

Tamu yang mengisi email menerima email ber-logo Zanclus dalam bahasa Indonesia atau Inggris. Email dikirim lewat SMTP yang sama dengan kode OTP (lihat tabel `SMTP_*` di atas). Balasan tamu masuk ke email di menu **Kontak & sosial media**.

| Email | Kapan dikirim |
| --- | --- |
| **Pesanan & batas bayar** | Pesanan website dibayar lewat Midtrans, atau reservasi di admin ditagih lewat transfer bank atau link Midtrans. Berisi batas bayar (WIT), tombol bayar atau rekening transfer, dan rincian pesanan. |
| **Invoice** | Begitu Midtrans melaporkan lunas, atau admin mencatat reservasi **Sudah lunas**. Berisi nomor invoice `INV-tanggal-kode`, metode bayar, rincian, dan status LUNAS. |
| **Pesanan dibatalkan** | Link Midtrans kedaluwarsa sebelum dibayar. Tempatnya dilepas dan tamu diajak memesan lagi. |

Pengaturan ada di **Keuangan → Pembayaran online → Email tamu & invoice** (superadmin dan keuangan):

- **Batas waktu pembayaran**: 1 jam sampai 3 hari, bawaan 24 jam. Link Midtrans kedaluwarsa pada batas ini.
- **Rekening untuk transfer bank**: sampai 3 rekening; tampil di email tagihan transfer dan di halaman transfer setelah tamu memesan di website. Isi juga **Nama cabang** (misalnya KCP Waisai), **Kode cabang** (tertulis di buku tabungan, atau tanyakan ke bank), **Kode SWIFT** (8 atau 11 huruf, misalnya BMRIIDJA untuk Mandiri, CENAIDJA untuk BCA), dan **Alamat bank** (misalnya Jl. Raya Waisai, Raja Ampat, Indonesia), karena bank pengirim di luar negeri sering memintanya. Semuanya tampil di halaman transfer dan email tagihan, dan yang kosong tidak ditampilkan.
- **Catatan di invoice**: mis. ketentuan pembatalan, dalam bahasa Indonesia dan Inggris.
- **Salinan setiap email ke**: email kantor yang menerima salinan (BCC) untuk arsip.
- **Pratinjau** dan **Kirim ke email saya** menampilkan contoh setiap email dengan pengaturan yang sudah disimpan.
- Sakelar di kanan atas mematikan email otomatis dari website dan Midtrans.

Reservasi dari WhatsApp, agen, atau walk-in dicatat di **Kalender reservasi**, lewat Agenda lalu **Formulir lengkap**, atau lewat **Edit** di **Daftar reservasi** untuk reservasi yang sudah ada. Isi **Email tamu** dan **Bahasa email**, lalu pilih **Pembayaran**:

- **Tanpa tagihan**: hanya dicatat.
- **Tagih lewat transfer bank**: tamu menerima rekening dan batas bayar. Setelah bukti transfer masuk, ubah ke **Sudah lunas**.
- **Tagih lewat link Midtrans**: website membuat link pembayaran Midtrans untuk nilai reservasi. Begitu dibayar, reservasi otomatis Dikonfirmasi dan invoice terkirim.
- **Sudah lunas** (transfer, tunai, kartu, QRIS): reservasi menjadi Dikonfirmasi dan invoice terkirim.

Centang **Kirim email ke tamu setelah disimpan** untuk mengirim email saat menyimpan. Saat mengedit, kotak **Email ke tamu** menampilkan riwayat kirim, **Pratinjau**, dan **Kirim ulang**. Tagihan transfer yang lewat batas ditandai **Lewat batas bayar**; tagihan transfer tidak dibatalkan otomatis. Pembayaran Midtrans yang masih berjalan atau sudah lunas hanya berubah lewat Midtrans. Pembayaran tunai dan transfer tidak otomatis masuk Buku kas; tim keuangan mencatatnya di sana. Logo dan foto email diambil dari `https://zanclusdivecenter.com/assets/email/`, jadi tampil setelah versi ini di-deploy.

## Transfer bank, PayPal, dan pemberitahuan booking

Di **Keuangan → Pembayaran online**, di bawah kartu Midtrans, ada tiga kartu baru. Masing-masing punya sakelar dan tombol simpan sendiri.

- **Transfer bank di checkout**: tamu bisa memilih transfer bank saat memesan di website. Perlu minimal satu rekening di **Rekening untuk transfer bank**. Setelah memesan, tamu melihat rekening, total, dan batas transfer, lalu mengirim bukti lewat WhatsApp. Saat uang masuk, buka reservasinya dan pilih **Pembayaran → Sudah lunas**. Centang **Arahkan tamu luar negeri transfer lewat Wise** (menyala sejak awal) menampilkan langkah Wise di checkout, halaman transfer, dan email tagihan transfer. **Tautan Wise** boleh diganti tautan undangan Wise milik Zanclus. Wise mencocokkan nama penerima dengan pemilik rekening, jadi **Atas nama** harus sama persis dengan di bank.
- **PayPal**: isi environment berikut di hPanel, lalu deploy ulang dan tekan **Tes koneksi PayPal**. Atur **Kurs, rupiah per 1 USD**, karena PayPal menagih dalam dolar AS.

| Variabel | Isi |
| --- | --- |
| `PAYPAL_CLIENT_ID` | Client ID aplikasi di developer.paypal.com → Apps & Credentials. Mulai dari tab Sandbox untuk uji coba. |
| `PAYPAL_CLIENT_SECRET` | Secret dari aplikasi yang sama. Jangan dibagikan atau ditulis di kode. |
| `PAYPAL_MODE` | `live` hanya saat memakai Client ID dan Secret dari tab Live. Kosongkan untuk sandbox. |

- **Pemberitahuan booking masuk**: email ke tim untuk setiap booking dari website, sampai 3 alamat (kosong berarti email di menu Kontak), dan pilihan email saat pesanan lunas. Panel admin yang terbuka juga berbunyi. Bunyinya diatur per perangkat di lonceng kanan atas. Mengetuk nama tamu di catatan pojok, di lonceng, atau tombol **Buka di panel** di email membuka pemberitahuan singkat dengan satu tombol, **Konfirmasi booking** atau, untuk transfer bank, **Transfer sudah masuk, konfirmasi** (booking tercatat lunas dan tamu menerima invoice). Pembayaran online tidak perlu dikonfirmasi. **Lihat di kalender** di pemberitahuan itu membuka Kalender reservasi di bulan booking tersebut, memilih tanggalnya, dan membingkai booking itu di Agenda. Untuk mengubah isi booking, pakai **Edit** di Daftar reservasi.

Pembayaran PayPal sungguhan (`PAYPAL_MODE=live`) ditawarkan dengan `CMS_MODE=mysql` atau penyimpanan demo di folder akun hosting, sama seperti Midtrans.

## Video dan foto lebih cepat

- **Sampul video.** Setiap video di deretan 9:16 menampilkan sampul seketika, dan sampul itu baru hilang saat videonya benar-benar berputar. Sampul TikTok diambil otomatis oleh server dari TikTok sekali, lalu disimpan. Instagram dan Facebook tidak memberi sampul, jadi unggah sendiri lewat **Situs web → Foto & media → Video vertikal → Upload sampul** (foto tegak 9:16). Sampul sendiri juga bisa menggantikan sampul TikTok atau YouTube.
- **Foto seukuran layar.** Foto yang diunggah dikirim ke HP dalam ukuran kecil (sekitar 85 KB, bukan sekitar 500 KB). Salinannya dibuat server saat pertama diminta, jadi pengunjung pertama setelah upload menunggu sebentar, pengunjung berikutnya langsung cepat. Tidak ada pengaturan yang perlu diisi.
- **Foto bawaan** website disimpan browser sehari, jadi halaman kedua dan kunjungan berikutnya tidak mengunduhnya lagi.
- **Panel admin lebih ringan.** Pratinjau foto di panel (Foto & media, galeri, sampul video, Dive Shop, kursus, aktivitas, daftar harga) memakai salinan kecil yang sama, bukan foto asli, dan baru dimuat saat terlihat di layar. Delapan foto kamera yang dulu sekitar 19 MB kini sekitar 160 KB. Salinan yang sudah ada dikirim tanpa membaca foto aslinya dari database lebih dulu.

## Kalender reservasi

Tombol **Perbarui kalender agen & OTA** di atas kalender membaca ulang semua kalender agen dan OTA saat itu juga, tanpa menunggu jadwal 30 menit. Tombol ini selalu tampil. Bila belum ada kalender agen atau OTA yang tersambung, tombol itu memberi tahu tempat menempel alamat iCal-nya (**PR & mitra → Agen & kalender**). Di **Kalender reservasi**, ketuk tanggal mana saja untuk membuka **Agenda** di sebelah kanan (di HP, di bawah kalender). Agenda menunjukkan siapa saja yang diving, snorkeling, trip, menyewa alat, atau berkegiatan lain pada hari itu, dengan jumlah orang, status, dan tombol WhatsApp. Di bawah Agenda, kartu **Sudah dan akan datang** menunjukkan tamu yang tiba dalam 7 hari terakhir (**Sudah datang**), yang berkegiatan hari ini (**Hari ini**), dan yang tiba dalam 7 hari ke depan (**Akan datang**), dikelompokkan per hari kedatangan, dengan tombol WhatsApp dan pilihan kegiatan yang sama dengan kalender. Mengetuk nama membuka reservasinya. Tombol **+ Catat booking tanggal ini** membuka formulir singkat untuk booking dari WhatsApp atau tamu yang datang langsung. Untuk email tamu, nilai, alat sewa, dan tagihan, pakai **Formulir lengkap**, yang membawa isian formulir singkat. Untuk menutup tanggal, pakai **Tutup tanggal ini**. Di formulir lengkap, **Paket dari daftar harga** mengisi Nilai reservasi dari harga paket, kursus, alat sewa, barang Dive Shop, atau servis, dengan jumlah awal dari peserta atau lama kegiatan. Hapus centang **Hitung dari paket** untuk mengetik nilai sendiri, misalnya 1.500.000. Bila muncul "Penyimpanan belum dapat diakses" atau "Server belum dapat merespons", muat ulang halaman, periksa apakah reservasinya sudah tersimpan, dan lihat log runtime di hPanel (baris `CMS demo failure`) untuk penyebabnya. Formulir lengkap hanya muncul di bawah kalender saat diminta atau saat nama tamu diketuk, dan hilang lagi setelah disimpan atau ditutup. Halaman Reservasi digabung ke sini. **Daftar reservasi** dengan pencarian, filter status, **Edit**, dan **Hapus** ada di bawah kalender, dan alamat lama `/admin/reservations` membuka daftar itu. Lonceng notifikasi menampilkan tiap reservasi yang menunggu sebagai kotak sendiri, dengan tanggal, nama tamu, kegiatan, jumlah orang, dan label **Transfer bank** bila tamu membayar lewat transfer. Mengetuknya membuka pemberitahuan singkat dengan satu tombol konfirmasi. Notifikasi dan menu akun di pojok kanan atas tertutup saat mengetuk di mana saja di luarnya.

## Mode developer

Saklar **Mode developer** dan **Tutup seluruh website untuk pengunjung** langsung tersimpan saat diklik. Menutup seluruh website juga menyalakan saklarnya. Karena admin yang sedang masuk selalu melihat website lengkap, website yang tertutup tetap tampak terbuka di browser admin. Untuk memeriksa yang dilihat pengunjung, tekan **Lihat seperti pengunjung**, lalu **Kembali ke tampilan admin** setelah selesai (atau tunggu 30 menit).

## Data dan reservasi

Pesan WhatsApp **tidak otomatis menjadi reservasi**. Admin mencatat hasil konfirmasi tamu di formulir reservasi, atau sekaligus lewat **Kalender reservasi → Tempel jadwal**: tempel jadwal dari WhatsApp, satu trip per baris (misalnya `29 Okt sd 01 Nov (12 Divers)`), periksa tanggal, peserta, dan nama grup yang terbaca, lalu tekan **Simpan N reservasi**. Baris dengan tanggal yang meragukan diberi peringatan oranye, dan trip yang sudah ada di kalender tidak disimpan dua kali. Kalender di halaman aktivitas menampilkan sisa slot per hari dari reservasi yang dikonfirmasi dan pembayaran online yang sedang menunggu. Kuotanya diatur di **Aktivitas → Kuota peserta per hari**; diving bawaannya 30 orang per hari, dipakai bersama program diving dan kursus. Tanggal penuh atau ditutup tidak bisa dipilih dan pembayarannya ditolak server. Pesan WhatsApp tetap perlu dicatat manual.

Data berada di tabel `zanclus_records`, `zanclus_media`, dan `zanclus_login_attempts`. Backup ketiganya melalui fasilitas backup database/ekspor SQL Hostinger. Simpan backup secara aman; tabel reservasi mengandung data tamu. Media BLOB menambah ukuran database; gunakan URL gambar dari penyimpanan eksternal jika koleksi besar.

Tanpa konfigurasi CMS, website publik tetap memakai konten default dan login CMS belum aktif. Gangguan koneksi database pada website publik membuat halaman menggunakan default; admin menampilkan kesalahan koneksi.

## Hasil pengujian

Build Webpack serta pengujian konten, media, reservasi, login, dan keamanan dilakukan pada instance MySQL 8.4 lokal yang terpisah. Database Hostinger pengguna belum dibuat, sehingga koneksi produksi dan login di domain baru bisa diverifikasi setelah pengaturan di atas selesai.
