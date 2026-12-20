<?php
declare(strict_types=1);

namespace DonasiKita\Auth;

use PDO;
use RuntimeException;

final class GoogleOAuth
{
    public function __construct(private readonly PDO $pdo, private readonly string $clientId, private readonly string $clientSecret, private readonly string $redirectUri)
    {
    }

    public function start(): never
    {
        if ($this->clientId === '' || $this->clientSecret === '' || $this->redirectUri === '') {
            throw new RuntimeException('Google OAuth belum dikonfigurasi.');
        }

        $state = bin2hex(random_bytes(32));
        $verifier = rtrim(strtr(base64_encode(random_bytes(64)), '+/', '-_'), '=');
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
        $_SESSION['google_oauth_state'] = $state;
        $_SESSION['google_oauth_verifier'] = $verifier;
        $_SESSION['google_oauth_started'] = time();

        $query = http_build_query([
            'client_id' => $this->clientId,
            'redirect_uri' => $this->redirectUri,
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'code_challenge' => $challenge,
            'code_challenge_method' => 'S256',
            'prompt' => 'select_account',
        ]);
        header('Location: https://accounts.google.com/o/oauth2/v2/auth?' . $query, true, 302);
        exit;
    }

    public function callback(string $code, string $state): array
    {
        $expectedState = (string)($_SESSION['google_oauth_state'] ?? '');
        $verifier = (string)($_SESSION['google_oauth_verifier'] ?? '');
        $started = (int)($_SESSION['google_oauth_started'] ?? 0);
        unset($_SESSION['google_oauth_state'], $_SESSION['google_oauth_verifier'], $_SESSION['google_oauth_started']);

        if ($expectedState === '' || $state === '' || !hash_equals($expectedState, $state) || $started < time() - 600 || $code === '' || $verifier === '') {
            throw new RuntimeException('Validasi sesi Google gagal. Silakan ulangi login.');
        }

        $token = $this->request('https://oauth2.googleapis.com/token', [
            'code' => $code,
            'client_id' => $this->clientId,
            'client_secret' => $this->clientSecret,
            'redirect_uri' => $this->redirectUri,
            'grant_type' => 'authorization_code',
            'code_verifier' => $verifier,
        ]);
        $accessToken = (string)($token['access_token'] ?? '');
        if ($accessToken === '') {
            throw new RuntimeException('Google tidak mengembalikan access token.');
        }

        $profile = $this->request('https://openidconnect.googleapis.com/v1/userinfo', [], ['Authorization: Bearer ' . $accessToken]);
        $googleSub = (string)($profile['sub'] ?? '');
        $email = strtolower(trim((string)($profile['email'] ?? '')));
        $verified = filter_var($profile['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
        if ($googleSub === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || !$verified) {
            throw new RuntimeException('Identitas Google tidak valid atau email belum terverifikasi.');
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO users (google_sub, email, display_name, picture_url, role, status) VALUES (?, ?, ?, ?, \'member\', \'active\') '
            . 'ON DUPLICATE KEY UPDATE email = VALUES(email), display_name = VALUES(display_name), picture_url = VALUES(picture_url), updated_at = CURRENT_TIMESTAMP'
        );
        $stmt->execute([$googleSub, $email, (string)($profile['name'] ?? $email), (string)($profile['picture'] ?? '')]);

        $find = $this->pdo->prepare('SELECT id, status FROM users WHERE google_sub = ? LIMIT 1');
        $find->execute([$googleSub]);
        $user = $find->fetch(PDO::FETCH_ASSOC);
        if (!$user || $user['status'] !== 'active') {
            throw new RuntimeException('Akun tidak aktif. Hubungi pengelola DonasiKita.');
        }

        $this->pdo->prepare('INSERT IGNORE INTO wallets (user_id, balance) VALUES (?, 0)')->execute([(int)$user['id']]);
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$user['id'];
        return $user;
    }

    private function request(string $url, array $fields = [], array $headers = []): array
    {
        $handle = curl_init($url);
        $options = [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HTTPHEADER => array_merge(['Accept: application/json'], $headers),
        ];
        if ($fields !== []) {
            $options[CURLOPT_POST] = true;
            $options[CURLOPT_POSTFIELDS] = http_build_query($fields);
            $options[CURLOPT_HTTPHEADER] = array_merge($options[CURLOPT_HTTPHEADER], ['Content-Type: application/x-www-form-urlencoded']);
        }
        curl_setopt_array($handle, $options);
        $body = curl_exec($handle);
        $status = (int)curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        $error = curl_error($handle);
        curl_close($handle);
        if (!is_string($body) || $status < 200 || $status >= 300) {
            error_log('Google OAuth HTTP failure: status=' . $status . ' error=' . $error);
            throw new RuntimeException('Verifikasi ke Google gagal. Silakan coba kembali.');
        }
        $decoded = json_decode($body, true);
        if (!is_array($decoded)) {
            throw new RuntimeException('Respons Google tidak valid.');
        }
        return $decoded;
    }
}
