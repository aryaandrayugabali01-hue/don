# DonasiKita

Repository aplikasi DonasiKita.

## Sumber kebenaran

- **Acuan UI/UX:** [DonasiKita-main.zip](./DonasiKita-main.zip)
- **Audit penyelarasan ZIP:** [ZIP_REFERENCE_AUDIT.md](./cloudflare/ZIP_REFERENCE_AUDIT.md)
- **Runtime produksi:** [Cloudflare Workers + Neon](./cloudflare/README.md)
- **Status build:** [BUILD_STATUS.md](./cloudflare/BUILD_STATUS.md)
- **Roadmap:** [ROADMAP.md](./cloudflare/ROADMAP.md)

Folder `application/` adalah prototipe historis PHP/MySQL dan bukan runtime yang dideploy. Runtime aktif adalah Cloudflare Worker `donasikita` dengan Neon PostgreSQL.

## Preview

https://donasikita.premiumdigital-id.workers.dev

Custom domain sengaja menjadi langkah terakhir setelah implementasi dan pengujian selesai.

## Status saat ini

- Cloudflare Worker `donasikita` aktif pada workers.dev.
- Database produksi menggunakan Neon Free PostgreSQL melalui Neon Data API, bukan Cloudflare D1.
- Kampanye demonstrasi ditandai SIMULASI dan tidak dapat menerima donasi.
- Secret `ADMIN_EMAIL` sudah dikonfigurasi. Google OAuth Client ID dan Client Secret masih diperlukan untuk mengaktifkan login.
- Integrasi Dipayuk tetap nonaktif sampai dokumentasi merchant, autentikasi, dan signature webhook terverifikasi.
- Paket ZIP sudah tersimpan identik di repository; integrasi penuh tampilan/halaman ZIP ke Worker masih menjadi pekerjaan penyelarasan.
