<?php
declare(strict_types=1);

use DonasiKita\Auth\GoogleOAuth;
use DonasiKita\Services\WalletService;

require dirname(__DIR__) . '/config/bootstrap.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = rtrim($path, '/') ?: '/';

try {
    if ($path === '/health' && $method === 'GET') {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => true, 'app' => 'DonasiKita', 'time' => date(DATE_ATOM)]);
        exit;
    }

    if ($path === '/' && $method === 'GET') {
        $campaigns = [];
        try {
            $campaigns = db()->query("SELECT id, slug, title, summary, target_amount, collected_amount, cover_image FROM campaigns WHERE status = 'ACTIVE' ORDER BY created_at DESC LIMIT 12")->fetchAll();
        } catch (Throwable $exception) {
            error_log('Campaign list unavailable: ' . $exception->getMessage());
        }
        render('home', ['title' => 'Bantu Sesama', 'campaigns' => $campaigns]);
        exit;
    }

    if ($path === '/login' && $method === 'GET') {
        render('login', ['title' => 'Masuk ke DonasiKita']);
        exit;
    }

    if ($path === '/auth/google' && $method === 'GET') {
        $oauth = new GoogleOAuth(db(), env_value('GOOGLE_CLIENT_ID', ''), env_value('GOOGLE_CLIENT_SECRET', ''), env_value('GOOGLE_REDIRECT_URI', ''));
        $oauth->start();
    }

    if ($path === '/auth/google/callback' && $method === 'GET') {
        $oauth = new GoogleOAuth(db(), env_value('GOOGLE_CLIENT_ID', ''), env_value('GOOGLE_CLIENT_SECRET', ''), env_value('GOOGLE_REDIRECT_URI', ''));
        $oauth->callback((string)($_GET['code'] ?? ''), (string)($_GET['state'] ?? ''));
        $_SESSION['flash'] = ['type' => 'success', 'message' => 'Berhasil masuk ke DonasiKita.'];
        redirect_to('/wallet');
    }

    if ($path === '/logout' && $method === 'POST') {
        verify_csrf();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        redirect_to('/');
    }

    if ($path === '/wallet' && $method === 'GET') {
        $user = require_user();
        $wallet = new WalletService(db());
        $stmt = db()->prepare('SELECT type, direction, amount, balance_after, description, created_at FROM wallet_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 20');
        $stmt->execute([(int)$user['id']]);
        render('wallet', ['title' => 'Saldo Saya', 'user' => $user, 'balance' => $wallet->balance((int)$user['id']), 'transactions' => $stmt->fetchAll()]);
        exit;
    }

    if ($path === '/topup' && $method === 'GET') {
        $user = require_user();
        render('topup', ['title' => 'Top Up Saldo', 'user' => $user]);
        exit;
    }

    if (preg_match('#^/campaign/([a-z0-9-]+)$#', $path, $matches) && $method === 'GET') {
        $stmt = db()->prepare("SELECT * FROM campaigns WHERE slug = ? AND status = 'ACTIVE' LIMIT 1");
        $stmt->execute([$matches[1]]);
        $campaign = $stmt->fetch();
        if (!$campaign) {
            http_response_code(404);
            render('not-found', ['title' => 'Kampanye tidak ditemukan']);
            exit;
        }
        render('campaign', ['title' => $campaign['title'], 'campaign' => $campaign]);
        exit;
    }

    if (preg_match('#^/campaign/([a-z0-9-]+)/donate$#', $path, $matches) && $method === 'POST') {
        $user = require_user();
        verify_csrf();
        $campaignQuery = db()->prepare("SELECT id FROM campaigns WHERE slug = ? AND status = 'ACTIVE' LIMIT 1");
        $campaignQuery->execute([$matches[1]]);
        $campaignId = $campaignQuery->fetchColumn();
        if ($campaignId === false) {
            throw new RuntimeException('Kampanye tidak ditemukan atau sudah ditutup.');
        }
        $amount = filter_var($_POST['amount'] ?? null, FILTER_VALIDATE_INT);
        if ($amount === false) {
            throw new RuntimeException('Nominal donasi tidak valid.');
        }
        $wallet = new WalletService(db());
        $wallet->donate((int)$user['id'], (int)$campaignId, $amount, (string)$user['display_name'], isset($_POST['anonymous']), trim((string)($_POST['message'] ?? '')));
        $_SESSION['flash'] = ['type' => 'success', 'message' => 'Donasi berhasil dicatat. Terima kasih atas kebaikan Anda.'];
        redirect_to('/wallet');
    }

    if ($path === '/admin' && $method === 'GET') {
        $user = require_role(['admin', 'owner']);
        $campaigns = db()->query('SELECT id, title, target_amount, collected_amount, status, created_at FROM campaigns ORDER BY created_at DESC')->fetchAll();
        render('admin', ['title' => 'Pengelolaan Kampanye', 'user' => $user, 'campaigns' => $campaigns]);
        exit;
    }

    if ($path === '/admin/campaigns' && $method === 'POST') {
        $user = require_role(['admin', 'owner']);
        verify_csrf();
        $title = trim((string)($_POST['title'] ?? ''));
        $summary = trim((string)($_POST['summary'] ?? ''));
        $description = trim((string)($_POST['description'] ?? ''));
        $target = filter_var($_POST['target_amount'] ?? null, FILTER_VALIDATE_INT);
        if ($title === '' || $summary === '' || $description === '' || $target === false || $target < 1000) {
            throw new RuntimeException('Lengkapi data kampanye dan target minimal Rp1.000.');
        }
        $slug = strtolower(trim(preg_replace('/[^a-z0-9]+/i', '-', $title), '-')) . '-' . bin2hex(random_bytes(3));
        $stmt = db()->prepare('INSERT INTO campaigns (slug, title, summary, description, target_amount, status, created_by) VALUES (?, ?, ?, ?, ?, \'DRAFT\', ?)');
        $stmt->execute([$slug, $title, $summary, $description, $target, (int)$user['id']]);
        $_SESSION['flash'] = ['type' => 'success', 'message' => 'Kampanye tersimpan sebagai draft untuk diperiksa.'];
        redirect_to('/admin');
    }

    if ($path === '/webhooks/dipayuk' && $method === 'POST') {
        http_response_code(503);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => false, 'error' => 'Dipayuk webhook belum diaktifkan karena kontrak API dan signature merchant belum diverifikasi.']);
        exit;
    }

    http_response_code(404);
    render('not-found', ['title' => 'Halaman tidak ditemukan']);
} catch (Throwable $exception) {
    error_log('DonasiKita request error: ' . $exception->getMessage());
    $safeMessage = $exception instanceof RuntimeException ? $exception->getMessage() : 'Terjadi kesalahan. Periksa konfigurasi aplikasi atau log server.';
    if (str_starts_with($path, '/auth/google')) {
        http_response_code(400);
        render('error', ['title' => 'Login Google gagal', 'message' => $safeMessage]);
    } else {
        $_SESSION['flash'] = ['type' => 'error', 'message' => $safeMessage];
        redirect_to($path === '/topup' ? '/topup' : ($path === '/admin/campaigns' ? '/admin' : '/'));
    }
}
