-- Add explicitly marked demonstration campaigns that can never accept donations.
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS is_simulation boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.donate_from_wallet(
 p_user_id uuid,
 p_campaign_slug text,
 p_amount bigint,
 p_message text DEFAULT NULL,
 p_anonymous boolean DEFAULT false,
 p_idempotency_key text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
 c campaigns%ROWTYPE;
 w wallets%ROWTYPE;
 existing_id uuid;
 existing_user_id uuid;
 new_donation_id uuid;
BEGIN
 IF p_amount IS NULL OR p_amount < 1000 OR p_amount > 100000000 THEN
   RAISE EXCEPTION 'INVALID_DONATION_AMOUNT';
 END IF;
 IF p_idempotency_key IS NULL OR length(p_idempotency_key) < 12 THEN
   RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_idempotency_key, 0));
 SELECT id,user_id INTO existing_id,existing_user_id
 FROM donations WHERE idempotency_key=p_idempotency_key;
 IF existing_id IS NOT NULL THEN
   IF existing_user_id <> p_user_id THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;
   RETURN existing_id;
 END IF;
 SELECT * INTO c FROM campaigns
 WHERE slug=p_campaign_slug AND status='ACTIVE'
 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_NOT_ACTIVE'; END IF;
 IF c.is_simulation THEN RAISE EXCEPTION 'SIMULATION_CAMPAIGN'; END IF;
 SELECT * INTO w FROM wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND OR w.balance < p_amount THEN RAISE EXCEPTION 'INSUFFICIENT_BALANCE'; END IF;
 INSERT INTO donations(campaign_id,user_id,amount,donor_name,is_anonymous,message,source,status,idempotency_key)
 SELECT c.id,u.id,p_amount,CASE WHEN p_anonymous THEN NULL ELSE u.display_name END,
        p_anonymous,left(p_message,1000),'WALLET','PENDING',p_idempotency_key
 FROM users u WHERE u.id=p_user_id AND u.status='active'
 RETURNING id INTO new_donation_id;
 IF new_donation_id IS NULL THEN RAISE EXCEPTION 'USER_NOT_ACTIVE'; END IF;
 INSERT INTO wallet_ledger(user_id,direction,amount,entry_type,reference_type,reference_id,idempotency_key,note)
 VALUES(p_user_id,'DEBIT',p_amount,'DONATION','DONATION',new_donation_id::text,
        'donation:'||p_idempotency_key,'Donasi kampanye '||c.title);
 UPDATE donations SET status='CONFIRMED',accounted_at=now() WHERE id=new_donation_id;
 UPDATE campaigns SET collected_amount=collected_amount+p_amount,updated_at=now() WHERE id=c.id;
 RETURN new_donation_id;
END;
$$;

INSERT INTO public.campaigns
 (slug,title,summary,description,target_amount,collected_amount,category,status,is_simulation,created_by)
VALUES
 ('simulasi-bantuan-banjir-sumatera','SIMULASI — Bantuan Darurat Banjir Sumatera',
  'Contoh kampanye tanggap darurat untuk keluarga terdampak banjir. Data dan nominal sepenuhnya simulasi.',
  'CONTOH SIMULASI. Kampanye ini menggambarkan kebutuhan paket pangan, air bersih, perlengkapan bayi, selimut, dan layanan kesehatan bagi keluarga terdampak banjir.\n\nSeluruh angka penggalangan dan progres pada halaman ini bersifat fiktif untuk penilaian tampilan aplikasi. Tidak ada penyaluran bantuan nyata dari kampanye contoh ini.',
  150000000,48650000,'Simulasi · Kemanusiaan','ACTIVE',true,NULL),
 ('simulasi-beasiswa-pendidikan-anak','SIMULASI — Beasiswa Pendidikan Anak',
  'Contoh program dukungan perlengkapan sekolah dan biaya pendidikan bagi anak dari keluarga prasejahtera.',
  'CONTOH SIMULASI. Program ini mencontohkan bantuan seragam, buku, alat tulis, transportasi sekolah, dan dukungan biaya pendidikan.\n\nSeluruh data target dan dana terkumpul adalah angka fiktif untuk menguji kartu kampanye, detail, dan indikator progres.',
  75000000,28750000,'Simulasi · Pendidikan','ACTIVE',true,NULL),
 ('simulasi-layanan-kesehatan-desa','SIMULASI — Layanan Kesehatan Desa',
  'Contoh pengadaan alat pemeriksaan dasar dan dukungan layanan kesehatan keliling di wilayah terpencil.',
  'CONTOH SIMULASI. Program ini menggambarkan dukungan alat pemeriksaan dasar, obat esensial, pemeriksaan ibu dan anak, serta kunjungan tenaga kesehatan.\n\nTidak ada penggalangan dana nyata. Target dan jumlah terkumpul dibuat khusus sebagai data contoh.',
  125000000,61250000,'Simulasi · Kesehatan','ACTIVE',true,NULL),
 ('simulasi-air-bersih-kekeringan','SIMULASI — Akses Air Bersih',
  'Contoh penyediaan tandon, instalasi penampungan, dan distribusi air bersih untuk wilayah rawan kekeringan.',
  'CONTOH SIMULASI. Kampanye contoh ini menunjukkan kebutuhan sarana tampung air, pipa distribusi, dan dukungan air bersih untuk keluarga di wilayah rawan kekeringan.\n\nAngka pada halaman ini fiktif dan tidak mewakili donasi atau proyek yang sedang berjalan.',
  90000000,42300000,'Simulasi · Lingkungan','ACTIVE',true,NULL),
 ('simulasi-pemberdayaan-umkm-perempuan','SIMULASI — Pemberdayaan UMKM Perempuan',
  'Contoh program modal alat produksi, kemasan, dan pelatihan usaha mikro bagi kelompok perempuan.',
  'CONTOH SIMULASI. Program ini mencontohkan bantuan peralatan produksi, bahan baku awal, desain kemasan, dan pelatihan pencatatan usaha sederhana.\n\nSemua data dana terkumpul serta target adalah angka fiktif untuk evaluasi tampilan dan navigasi.',
  60000000,21900000,'Simulasi · Pemberdayaan','ACTIVE',true,NULL)
ON CONFLICT (slug) DO NOTHING;

-- Store readable line breaks in sample descriptions.
UPDATE public.campaigns
SET description=replace(description,chr(92)||'n',chr(10))
WHERE is_simulation=true AND description LIKE '%'||chr(92)||'n%';
