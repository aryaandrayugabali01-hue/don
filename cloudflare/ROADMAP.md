# DonasiKita — Roadmap Eksekusi Lengkap

Updated: 2026-12-21
Architecture: Cloudflare Workers + Neon Free PostgreSQL.
Production preview: https://donasikita.premiumdigital-id.workers.dev

## Status ringkas

### Sudah dibangun / dikonfigurasi
- Cloudflare Worker `donasikita` aktif pada workers.dev.
- Dedicated Neon Free PostgreSQL project, branch `main`, database `donasikita`.
- Neon Data API aktif dengan external JWT verification dari Worker JWKS.
- Worker RS256 signing key disimpan di SQLite-backed Durable Object.
- Sepuluh tabel inti aplikasi dan prosedur wallet/donation/auth/campaign telah disiapkan.
- Fungsi database sensitif dibatasi ke role backend `donasikita_service`; akses eksekusi dari role anonim dan authenticated dicabut.
- UI halaman publik, login placeholder, wallet, halaman kampanye, panel Admin sudah menjadi dasar Worker.
- Pembuatan draft kampanye, alur review/approve/reject/pause/resume/close, dan audit log telah diimplementasikan.
- Lima kampanye simulasi aktif telah ditambahkan untuk evaluasi publik; penanda SIMULASI tampil di UI dan donasi ditolak oleh database.

### Belum dibuktikan / belum selesai
- HTTP end-to-end `/api/health`, `/api/campaigns`, login dan sesi pada versi terbaru belum seluruhnya diuji.
- Login Google belum aktif karena Google OAuth client ID/secret dan Admin email belum dipasang.
- Top-up QRIS dan webhook Dipayuk sengaja nonaktif; kontrak API merchant belum diverifikasi.
- Kampanye produksi yang telah diverifikasi belum dipublikasikan; lima kampanye simulasi tersedia hanya untuk penilaian.
- Modul laporan keuangan Admin, audit aktivitas terperinci, upload bukti/dokumen, notifikasi, rekonsiliasi dan prosedur pengembalian dana belum selesai.
- Domain custom masih ditunda sampai final.

## Tahap A — Menuntaskan fondasi dan pengalaman inti

### A1. Integrasi runtime
1. Smoke test JWKS, API health, API kampanye, homepage dan halaman login.
2. Uji koneksi Worker → Neon Data API, token RS256, session lookup dan expiry.
3. Uji error handling, timeout, retry terbatas dan log tanpa data rahasia.
4. Pastikan konfigurasi Cloudflare dan `wrangler.jsonc` konsisten.

Acceptance: endpoint sehat, database dibaca Worker, error terukur, tidak ada akses anonim ke data privat.

### A2. Autentikasi dan akun
1. Pasang Google OAuth production, state, PKCE, callback dan trusted origin.
2. Verifikasi pembuatan akun, wallet awal nol, session cookie, CSRF, logout dan revoke session.
3. Uji status active/suspended, session expiry dan login ulang.
4. Tetapkan satu email Admin melalui secret `ADMIN_EMAIL`; penetapan role ditentukan server setelah verifikasi Google, bukan oleh parameter publik.

Acceptance: Member/Admin masuk ke role yang benar dan tidak dapat menaikkan role sendiri.

### A3. Area Member
1. Lengkapi profil akun, identitas dasar, dan status akun.
2. Lengkapi ringkasan saldo dan buku transaksi/ledger.
3. Lengkapi detail kampanye, donasi dari saldo, konfirmasi dan riwayat donasi.
4. Tambahkan struk/nomor referensi dan status transaksi.
5. Lengkapi tampilan kosong, gagal, loading, sukses dan tampilan mobile.

Acceptance: Member dapat menelusuri kampanye, berdonasi dari saldo yang tersedia, melihat saldo dan bukti pencatatan.

### A4. Kampanye dan moderasi

Lima kampanye simulasi telah ditambahkan dan dapat ditinjau pada halaman publik. Kampanye tersebut memakai angka fiktif dan tidak menerima donasi.
1. Lengkapi field kampanye, kategori, target, periode, gambar sampul dan galeri.
2. Lengkapi draft → review → approve/reject → pause/resume/close.
3. Lengkapi hak pembuat, reviewer, dan jejak siapa mengubah status serta alasannya.
4. Tambahkan halaman kampanye aktif dan arsip kampanye.
5. Tambahkan unggah gambar melalui Cloudflare R2 dan validasi ukuran/tipe berkas.

Acceptance: kampanye yang belum disetujui tidak tampil sebagai kampanye aktif; setiap perubahan memiliki audit trail.

## Tahap B — Operasional, pembayaran dan tata kelola

### B1. Panel Admin
1. Ringkasan operasional kampanye, donasi, dan pembayaran.
2. Kelola kampanye, antrean review, dan tindakan sesuai kewenangan.
3. Lihat transaksi, bukti, status, pencarian dan filter.
4. Kelola kasus/keluhan dan catatan tindak lanjut.
5. Akses Admin dibatasi pada fungsi pengelolaan kampanye dan tindakan yang tercatat di audit log.

Acceptance: setiap tindakan Admin dibatasi role, tercatat, dan dapat ditelusuri.

### B2. Akun Admin tunggal
1. Gunakan satu akun Admin yang ditetapkan melalui `ADMIN_EMAIL`.
2. Admin mengelola kampanye melalui satu halaman panel sederhana.
3. Tidak disediakan menu manajemen akun atau pengaturan role di dalam aplikasi.

Acceptance: hanya satu akun yang mendapat role Admin melalui allowlist email; akun Member tetap dapat menggunakan fitur donasi.

### B3. Top-up QRIS Dipayuk
1. Cocokkan dokumentasi resmi merchant: base URL, endpoint, header autentikasi, format request/response, signature, event ID, status query dan retry.
2. Implementasi pembuatan invoice dan penyimpanan payment order.
3. Implementasi verifikasi signature atas raw request body sebelum memproses webhook.
4. Validasi reference, nominal, mata uang, status, expiry dan duplikasi event.
5. Panggil settlement database secara atomik dan idempoten.
6. Uji seluruh skenario di sandbox: sukses, pending, expired, gagal, nominal salah, signature salah dan webhook ganda.
7. Tambahkan rekonsiliasi status provider vs payment order vs wallet ledger.

Acceptance: saldo hanya bertambah dari event pembayaran valid yang signature dan nominalnya cocok; webhook berulang tidak menggandakan saldo.

### B4. Ledger, refund dan rekonsiliasi
1. Finalisasi referensi unik, idempotency key dan immutable transaction history.
2. Implementasi pengembalian dana yang disetujui dan tercatat.
3. Rekonsiliasi payment order, webhook, ledger, wallet balance dan total kampanye.
4. Laporan selisih dan prosedur penanganan transaksi tidak konsisten.
5. Uji konkurensi, retry, saldo negatif, nominal ekstrem dan duplicate requests.

Acceptance: setiap perubahan saldo punya sumber, referensi, pelaku, waktu dan jejak audit yang konsisten.

### B5. Notifikasi dan komunikasi
1. Notifikasi status donasi, pembayaran, kampanye dan akun.
2. Notifikasi internal untuk Admin atas antrean review dan pembayaran bermasalah.
3. Riwayat notifikasi, status baca dan aturan retry.

Acceptance: notifikasi tidak mengubah status finansial; sumber kebenaran tetap database dan provider yang tervalidasi.

## Tahap C — Keamanan, peluncuran dan operasi

### C1. Audit keamanan dan kualitas
1. Uji CSRF, XSS, session fixation, privilege escalation, account isolation dan rate limiting.
2. Uji akses silang antar Member dan Admin.
3. Uji webhook, idempotency, concurrency, SQL errors dan input validation.
4. Uji backup/restore, migrasi dan pemulihan.
5. Audit data pribadi, log redaction dan kontrol akses bukti dokumen.

Acceptance: seluruh skenario kritis lulus; tidak ada privilege escalation atau duplikasi saldo.

### C2. Operasional dan kepatuhan
1. Tetapkan kebijakan kampanye, verifikasi penyelenggara, bukti penggunaan dana dan kanal pengaduan.
2. Pastikan persyaratan hukum/penggalangan dana dan payment provider Indonesia ditinjau sebelum dana nyata diterima.
3. Susun kebijakan privasi, syarat layanan, penghapusan akun dan retensi data.
4. Siapkan monitoring kuota Neon Free, backup terjadwal eksternal, restore drill dan rencana jika melewati kuota Free.
5. Siapkan alert error, transaksi pending terlalu lama dan ketidaksesuaian rekonsiliasi.

Acceptance: tersedia prosedur respons operasional dan pemulihan yang dapat dijalankan.

### C3. Production credentials dan domain
1. Konfigurasikan Google OAuth production Client ID/Secret dan Admin email yang disetujui.
2. Konfigurasikan Dipayuk production credentials setelah sandbox lulus. Kampanye simulasi harus tetap dikunci dari seluruh alur transaksi.
3. Lakukan UAT Member/Admin dan uji satu siklus pembayaran terkontrol.
4. Hubungkan custom domain, DNS, SSL dan update redirect URI Google.
5. Jalankan final smoke test pada domain custom dan aktifkan penerimaan dana hanya setelah seluruh gate lulus.

Acceptance: domain custom sehat, login dan pembayaran aktif sesuai hasil uji, dan semua rahasia hanya berada di secret store.

### C4. Go-live dan pasca-peluncuran
1. Seed kampanye awal yang sudah disetujui.
2. Aktifkan traffic secara terkendali dan pantau error/log/latensi/kuota.
3. Rekonsiliasi transaksi harian serta audit saldo.
4. Tinjau kapasitas Neon Free dan biaya/alternatif sebelum batas gratis terlampaui.
5. Buat daftar insiden, rollback dan pemulihan.

Acceptance: aplikasi stabil, saldo cocok, dan operasional punya pemilik serta prosedur harian.

## Titik tindakan yang diperlukan untuk integrasi

Tidak diperlukan tindakan tambahan untuk melanjutkan pekerjaan coding dan pengujian internal saat ini. Input berikut baru diperlukan pada tahap integrasi terkait:
- Google OAuth Client ID, Client Secret, dan email Google untuk `ADMIN_EMAIL`.
- Dokumentasi merchant Dipayuk dan kredensial sandbox; kredensial produksi setelah uji sandbox.
- Akses DNS/domain custom saat masuk tahap C3.
- Persetujuan atas kebijakan kampanye, verifikasi penyelenggara, refund dan prosedur operasional sebelum menerima dana nyata.

Jangan memasukkan rahasia ke GitHub atau chat umum. Nilai rahasia akan dikonfigurasi melalui Cloudflare secrets.
