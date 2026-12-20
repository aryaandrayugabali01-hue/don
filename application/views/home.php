<section class="hero">
  <div class="hero-copy">
    <span class="eyebrow">KEBAIKAN DIMULAI DARI KITA</span>
    <h1>Ulurkan bantuan.<br><span>Hadirkan harapan.</span></h1>
    <p>Temukan kampanye terpercaya dan salurkan bantuan dengan proses yang jelas, mudah, dan tercatat.</p>
    <div class="hero-actions"><a class="button button-light" href="#kampanye">Jelajahi donasi</a><a class="hero-link" href="/login">Mulai berdonasi <span>↗</span></a></div>
  </div>
  <div class="hero-art" aria-hidden="true"><div class="sun"></div><div class="heart">♥</div><div class="circle circle-one"></div><div class="circle circle-two"></div><div class="hero-note">Satu kebaikan<br>berarti banyak.</div></div>
</section>
<section class="section" id="kampanye">
  <div class="section-heading"><div><span class="eyebrow">PILIH KEPEDULIANMU</span><h2>Kampanye pilihan</h2><p>Setiap kontribusi memberi arti.</p></div></div>
  <?php if (!$campaigns): ?>
    <div class="empty-state"><div class="empty-icon">♡</div><h3>Belum ada kampanye aktif</h3><p>Kampanye akan muncul di sini setelah dibuat dan disetujui oleh pengelola.</p></div>
  <?php else: ?>
    <div class="campaign-grid">
      <?php foreach ($campaigns as $campaign): $progress = $campaign['target_amount'] > 0 ? min(100, (int)round(((int)$campaign['collected_amount'] / (int)$campaign['target_amount']) * 100)) : 0; ?>
        <article class="campaign-card">
          <?php if (!empty($campaign['cover_image'])): ?><img class="campaign-image" src="<?= e($campaign['cover_image']) ?>" alt=""><?php else: ?><div class="campaign-image placeholder-image"><span>DonasiKita</span></div><?php endif; ?>
          <div class="campaign-content"><span class="campaign-label">KAMPANYE AKTIF</span><h3><?= e($campaign['title']) ?></h3><p><?= e($campaign['summary']) ?></p><div class="progress"><span style="width:<?= $progress ?>%"></span></div><div class="campaign-stats"><strong><?= number_format((int)$campaign['collected_amount'], 0, ',', '.') ?></strong><span><?= $progress ?>% terkumpul</span></div><a class="button button-primary button-full" href="/campaign/<?= e($campaign['slug']) ?>">Lihat kampanye</a></div>
        </article>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</section>
<section class="trust-strip"><div><strong>Terencana</strong><span>Setiap kampanye memiliki target dan status.</span></div><div><strong>Tercatat</strong><span>Saldo dan donasi memiliki riwayat transaksi.</span></div><div><strong>Terjaga</strong><span>Pembayaran diproses melalui verifikasi server.</span></div></section>
