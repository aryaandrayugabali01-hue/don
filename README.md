# DonasiKita

Repository aplikasi DonasiKita.

## Implementasi

- [PHP native foundation](./application/README.md)
- [Cloudflare Workers application](./cloudflare/README.md)
- [Cloudflare build status](./cloudflare/BUILD_STATUS.md)

## Cloudflare preview

https://donasikita.premiumdigital-id.workers.dev

Custom domain sengaja ditunda hingga aplikasi dan pengujian selesai.

## Status saat ini

Worker sudah dideploy dan URL workers.dev diaktifkan. Database D1 belum dapat dibuat karena akun Cloudflare sudah mencapai batas 10 database. Fitur yang membutuhkan penyimpanan (Google login, saldo, kampanye, donasi dan top up) belum dapat diaktifkan sampai kapasitas D1 tersedia.

Dipayuk belum diaktifkan karena kontrak API merchant dan aturan signature webhook untuk dipayuk.com belum diverifikasi.
