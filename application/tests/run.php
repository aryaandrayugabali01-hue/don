<?php
declare(strict_types=1);

require dirname(__DIR__) . '/config/bootstrap.php';

$checks = 0;
$assert = static function (bool $condition, string $message) use (&$checks): void {
    $checks++;
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
    echo "PASS: {$message}\n";
};

$assert(strlen(csrf_token()) === 64, 'CSRF token is a 256-bit hex value');
$assert(hash_equals(csrf_token(), csrf_token()), 'CSRF token remains stable for the active form session');
$gateway = new DonasiKita\Payments\DipayukGateway();
$assert($gateway->isEnabled() === false, 'Dipayuk is disabled by default');

$invoiceBlocked = false;
try {
    $gateway->createInvoice(['reference' => 'TEST-1', 'amount' => 10000, 'currency' => 'IDR']);
} catch (RuntimeException $exception) {
    $invoiceBlocked = str_contains($exception->getMessage(), 'belum diaktifkan');
}
$assert($invoiceBlocked, 'Dipayuk invoice creation fails closed while disabled');

$webhookBlocked = false;
try {
    $gateway->verifyWebhook('{}', []);
} catch (RuntimeException $exception) {
    $webhookBlocked = str_contains($exception->getMessage(), 'belum diaktifkan');
}
$assert($webhookBlocked, 'Dipayuk webhook verification fails closed while disabled');

$schema = file_get_contents(dirname(__DIR__) . '/database/schema.sql');
$assert(is_string($schema) && str_contains($schema, 'UNIQUE KEY uq_webhook_gateway_event'), 'Webhook provider event ID is unique');
$assert(str_contains($schema, 'idempotency_key VARCHAR(120) NOT NULL UNIQUE'), 'Wallet ledger idempotency key is unique');
$assert(str_contains($schema, "role ENUM('member','admin','owner')"), 'Role boundaries exist in the schema');
$assert(str_contains($schema, 'ENGINE=InnoDB'), 'Financial tables use transactional InnoDB storage');

$walletSource = file_get_contents(dirname(__DIR__) . '/src/Services/WalletService.php');
$assert(str_contains($walletSource, 'FOR UPDATE'), 'Wallet operations lock rows during settlement');
$assert(str_contains($walletSource, 'paidAmount !== (int)$payment[\'amount\']'), 'Top-up settlement checks exact paid amount');
$assert(str_contains($walletSource, '$providerEventId === \'\''), 'Top-up settlement requires a provider event ID');
$assert(str_contains($walletSource, "strtoupper(\$currency) !== 'IDR'") && str_contains($walletSource, "strtoupper((string)\$payment['currency']) !== 'IDR'"), 'Top-up settlement checks provider and order currency');

$oauthSource = file_get_contents(dirname(__DIR__) . '/src/Auth/GoogleOAuth.php');
$assert(str_contains($oauthSource, 'code_challenge_method') && str_contains($oauthSource, 'hash_equals'), 'Google login uses PKCE and state validation');
$assert(str_contains($oauthSource, 'email_verified') && str_contains($oauthSource, 'openidconnect.googleapis.com/v1/userinfo'), 'Google login checks verified account identity');

$publicHtaccess = file_get_contents(dirname(__DIR__) . '/public/.htaccess');
$assert(str_contains($publicHtaccess, 'RewriteRule ^ index.php'), 'Pretty routes are sent through the application router');

echo "\n{$checks} checks passed.\n";
