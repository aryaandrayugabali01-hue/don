<?php
$currentUser = null;
try { $currentUser = current_user(); } catch (Throwable $ignored) { $currentUser = null; }
$flashMessage = $_SESSION['flash'] ?? null;
unset($_SESSION['flash']);
?><!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#4d8b30">
  <title><?= e($title ?? 'DonasiKita') ?> | DonasiKita</title>
  <meta name="description" content="Bersama DonasiKita, salurkan bantuan dengan aman dan transparan.">
  <link rel="stylesheet" href="/assets/app.css">
</head>
<body>
<header class="site-header">
  <a class="brand" href="/" aria-label="DonasiKita beranda"><span class="brand-mark">D</span><span>Donasi<span class="brand-light">Kita</span></span></a>
  <nav class="nav-links">
    <a href="/">Beranda</a>
    <?php if ($currentUser): ?>
      <a href="/wallet">Saldo</a>
      <?php if (in_array($currentUser['role'], ['admin','owner'], true)): ?><a href="/admin">Admin</a><?php endif; ?>
      <span class="nav-user"><?= e($currentUser['display_name']) ?></span>
      <form method="post" action="/logout" class="inline-form"><input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>"><button class="nav-button" type="submit">Keluar</button></form>
    <?php else: ?>
      <a class="nav-login" href="/login">Masuk</a>
    <?php endif; ?>
  </nav>
</header>
<main class="container">
  <?php if (is_array($flashMessage)): ?>
    <div class="alert <?= e($flashMessage['type'] ?? 'info') ?>" role="status"><?= e($flashMessage['message'] ?? '') ?></div>
  <?php endif; ?>
  <?php require $viewFile; ?>
</main>
<footer class="site-footer"><div class="container footer-inner"><strong>DonasiKita</strong><span>Transparansi dan kepedulian, bersama.</span><a href="/health">Status aplikasi</a></div></footer>
</body>
</html>
