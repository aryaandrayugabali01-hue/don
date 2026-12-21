# Audit Rekonsiliasi Paket ZIP DonasiKita

Tanggal audit: 21 Desember 2026  
Acuan UI: `DonasiKita-main.zip` di root repository  
Runtime produksi: Cloudflare Workers + Neon PostgreSQL

## 1. Identitas paket acuan

- File unggahan: `DonasiKita-main.zip`
- SHA-256: `5c5a15b0da365a17fa3d631623e50f7e38e6d3e476a1b2b3ed2407d05826c97f`
- Git blob SHA di repository: `b3d17ddcb45458984f0936d28e4b521fb8206f37`
- Pemeriksaan Git blob SHA terhadap file unggahan cocok; paket di GitHub adalah file yang sama.
- Arsip berisi 25 halaman HTML, 32 aset gambar/ikon, CSS Tailwind terkompilasi, konfigurasi Tailwind, dan dependency `node_modules`.
- Timestamp file di dalam ZIP: 16 Januari 2025.

## 2. Batas fungsi paket ZIP

Paket ini adalah acuan tampilan/prototipe frontend, bukan aplikasi backend siap produksi.

Temuan yang diperiksa:
- Tidak ditemukan tag `<form>` dengan action untuk mengirim transaksi atau autentikasi.
- Elemen input dan tombol pada halaman donasi, login, daftar, profil, dan pembayaran masih berupa kontrol statis.
- Tidak ada implementasi API, koneksi database, session, autentikasi, atau validasi pembayaran.
- JavaScript eksternal hanya dipakai untuk komponen tanggal Flatpickr di halaman edit profil.
- Paket menampilkan identitas contoh dan data kampanye contoh.
- Satu rujukan gambar Midtrans pada `pembayaran.html` memakai `assets/images/Midtrans 2.png`, sedangkan file aset berada di `dist/assets/images/`; rujukan tersebut perlu dibetulkan saat integrasi.
- `node_modules` ikut dikemas; dependency itu tidak perlu dibawa ke artefak produksi karena CSS hasil build sudah tersedia.

## 3. Peta halaman ZIP terhadap aplikasi Worker

| Halaman dalam ZIP | Padanan route aplikasi | Status audit |
|---|---|---|
| `index.html` | `/` | Halaman beranda sudah ada, tetapi markup dan layout Worker belum sama dengan acuan ZIP. |
| `kategori.html` | `/kategori` | Belum tersedia. |
| `kategori_kemanusiaan.html` | `/kategori/kemanusiaan` | Belum tersedia. |
| `detail_post.html` | `/campaign/:slug` | Detail kampanye tersedia; layout dan aset acuan belum diintegrasikan. |
| `cerita.html` | `/campaign/:slug/cerita` | Belum tersedia sebagai route terpisah. |
| `donasi.html` | alur donasi kampanye | Logika donasi saldo tersedia pada backend, tetapi layar khusus dari ZIP belum dipetakan. |
| `konfirmasi_donasi.html` | konfirmasi donasi | Belum tersedia sebagai route tersendiri. |
| `pembayaran.html` | pembayaran/top-up | Belum aktif; Dipayuk masih dikunci sampai kontrak merchant diverifikasi. |
| `pembayaran_berhasil.html` | status pembayaran | Belum tersedia sebagai route tersendiri. |
| `login.html`, `daftar.html`, `before_login.html` | `/login` | Worker memakai Google OAuth; formulir email/password dalam ZIP bukan implementasi autentikasi yang dapat dipakai. |
| `lupa_katasandi.html`, `ubah_katasandi.html`, `ubah_katasandi2.html` | alur akun | Tidak cocok langsung dengan autentikasi Google-only; belum ada padanan route. |
| `akun.html`, `profile.html`, `edit_profile.html` | `/akun`, `/profil`, `/profil/edit` | Belum tersedia. |
| `riwayat.html` | `/wallet` / riwayat donasi | Worker menampilkan ledger saldo; halaman riwayat donasi dari ZIP belum ada. |
| `faq.html`, `faq2.html` | `/faq` | Belum tersedia. |
| `syarat-ketentuan.html`, `syarat-ketentuan2.html` | `/syarat-ketentuan` | Belum tersedia. |
| `tentang-donasikita.html`, `tentang-donasikita2.html` | `/tentang-donasikita` | Belum tersedia. |

## 4. Ketidaksinkronan repository yang ditemukan

1. Root `README.md` masih mengatakan database D1 tidak tersedia dan fitur penyimpanan menunggu D1. Pernyataan itu sudah kedaluwarsa; Worker aktif memakai Neon Data API.
2. Folder `application/` berisi prototipe PHP/PDO MySQL yang terpisah, dengan skema role `member/admin/owner`. Itu bukan runtime produksi Worker dan tidak sesuai keputusan aktif yang hanya memakai role `member/admin`.
3. Worker saat ini menggunakan CSS dan markup inline buatan sendiri. Paket ZIP masih tersimpan sebagai arsip, belum menjadi sumber markup/aset yang dipakai oleh Worker.
4. Worker produksi sudah memiliki alur kampanye, wallet, Google OAuth placeholder, Admin tunggal, dan penanda kampanye simulasi. Perlindungan kampanye simulasi harus tetap dipertahankan selama penyesuaian UI.
5. Cloudflare saat audit mengonfirmasi Worker `donasikita` versi `b98bf659-f868-4165-8982-7f854ed7eb95` pada 100% traffic, binding `JWT_KEY_STORE` dan `NEON_DATA_API_URL`, serta secret binding `ADMIN_EMAIL`.

## 5. Keputusan sumber kebenaran

- ZIP menjadi acuan visual/struktur halaman publik dan area akun.
- Cloudflare Worker + Neon tetap menjadi satu-satunya runtime produksi.
- Implementasi ZIP dilakukan dengan menghubungkan tampilan ke route/API Worker, bukan menyalin data contoh atau kontrol statis sebagai transaksi nyata.
- Google OAuth tetap menjadi mekanisme login aktif. Layar email/password dan reset password pada ZIP diperlakukan sebagai referensi visual saja sampai ada keputusan autentikasi berbeda.
- Pembayaran tetap nonaktif sampai integrasi Dipayuk tervalidasi. Halaman pembayaran ZIP tidak boleh mengaktifkan transaksi palsu.
- Kampanye simulasi tetap berlabel SIMULASI dan ditolak oleh backend.
- Folder `application/` dipertahankan sebagai prototipe historis, bukan target deployment.

## 6. Pekerjaan penyelarasan tersisa

- [STAGED] Integrasi aset gambar/ikon, CSS kompilasi, dan 25 halaman HTML tersedia pada branch `integration/zip-ui-worker-20261221`. Build mengabaikan `node_modules`.
- [STAGED] Route kanonis dan alias halaman ZIP dipetakan ke Worker; Google OAuth tetap menjadi autentikasi satu-satunya.
- [STAGED] UI mengambil sesi, saldo, ledger transaksi, daftar kampanye, dan detail kampanye melalui endpoint same-origin Worker.
- [STAGED] Donasi memakai endpoint saldo yang sudah ada dengan CSRF, UUID idempotency key, dan pemeriksaan bukti transaksi yang dibatasi ke user pemiliknya.
- [STAGED] Layar top-up tetap nonaktif sampai kontrak Dipayuk diverifikasi; formulir password statis ZIP tidak diaktifkan.
- [CHECKED] Syntax Worker/app/build-script, konfigurasi assets, pemetaan route, proteksi CSRF/idempotency, cakupan receipt per user, dan guard simulasi lolos pemeriksaan statis. Runtime smoke test belum dilakukan pada deployment.

## 7. Status akhir audit ini

**Integrasi UI dan adapter Worker sudah disiapkan pada branch `integration/zip-ui-worker-20261221`, tetapi belum dideploy ke Worker produksi.** Pemeriksaan statis source/config lulus. Runtime smoke test dan uji Google OAuth tetap menunggu deployment dan kredensial OAuth. Guard kampanye simulasi pada database tetap menjadi sumber penegakan akhir.
