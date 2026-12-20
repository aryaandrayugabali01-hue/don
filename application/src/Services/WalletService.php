<?php
declare(strict_types=1);

namespace DonasiKita\Services;

use PDO;
use RuntimeException;

final class WalletService
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    public function balance(int $userId): int
    {
        $stmt = $this->pdo->prepare('SELECT balance FROM wallets WHERE user_id = ? LIMIT 1');
        $stmt->execute([$userId]);
        $balance = $stmt->fetchColumn();
        return $balance === false ? 0 : (int)$balance;
    }

    public function creditPaidTopUp(int $paymentId, string $providerEventId, int $paidAmount, string $currency = 'IDR', ?string $payloadJson = null): bool
    {
        $this->pdo->beginTransaction();
        try {
            $paymentQuery = $this->pdo->prepare('SELECT id, user_id, amount, currency, status, purpose FROM payment_orders WHERE id = ? FOR UPDATE');
            $paymentQuery->execute([$paymentId]);
            $payment = $paymentQuery->fetch(PDO::FETCH_ASSOC);
            if (!$payment || $payment['purpose'] !== 'TOPUP') {
                throw new RuntimeException('Pesanan top up tidak ditemukan.');
            }
            if ($payment['status'] === 'PAID') {
                $this->pdo->commit();
                return false;
            }
            if ($payment['status'] !== 'PENDING') {
                throw new RuntimeException('Status pembayaran bukan pending.');
            }
            if ($providerEventId === '' || $paidAmount !== (int)$payment['amount'] || strtoupper($currency) !== 'IDR' || strtoupper((string)$payment['currency']) !== 'IDR') {
                throw new RuntimeException('Nominal atau mata uang notifikasi tidak cocok dengan pesanan.');
            }

            $walletQuery = $this->pdo->prepare('SELECT balance FROM wallets WHERE user_id = ? FOR UPDATE');
            $walletQuery->execute([(int)$payment['user_id']]);
            $currentBalance = $walletQuery->fetchColumn();
            if ($currentBalance === false) {
                $this->pdo->prepare('INSERT INTO wallets (user_id, balance) VALUES (?, 0)')->execute([(int)$payment['user_id']]);
                $currentBalance = 0;
            }
            $eventInsert = $this->pdo->prepare('INSERT INTO webhook_events (gateway, provider_event_id, signature_valid, payload_json) VALUES (\'DIPAYUK\', ?, 1, ?)');
            $eventInsert->execute([$providerEventId, $payloadJson ?? '{}']);

            $amount = (int)$payment['amount'];
            if ($amount <= 0) {
                throw new RuntimeException('Nominal top up tidak valid.');
            }
            $newBalance = (int)$currentBalance + $amount;
            $reference = 'topup:' . (int)$payment['id'];

            $ledger = $this->pdo->prepare(
                'INSERT INTO wallet_transactions (user_id, type, direction, amount, balance_before, balance_after, reference, idempotency_key, description) '
                . 'VALUES (?, \'TOPUP\', \'CREDIT\', ?, ?, ?, ?, ?, ?)'
            );
            $ledger->execute([(int)$payment['user_id'], $amount, (int)$currentBalance, $newBalance, $reference, $reference, 'Top up saldo DonasiKita']);
            $this->pdo->prepare('UPDATE wallets SET balance = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')->execute([$newBalance, (int)$payment['user_id']]);
            $this->pdo->prepare('UPDATE payment_orders SET status = \'PAID\', paid_at = CURRENT_TIMESTAMP, provider_event_id = ? WHERE id = ?')->execute([$providerEventId, $paymentId]);
            $this->pdo->commit();
            return true;
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }

    public function donate(int $userId, int $campaignId, int $amount, string $donorName, bool $anonymous, string $message): int
    {
        if ($amount < 1000 || $amount > 100000000) {
            throw new RuntimeException('Nominal donasi harus antara Rp1.000 dan Rp100.000.000.');
        }
        $this->pdo->beginTransaction();
        try {
            $campaignQuery = $this->pdo->prepare('SELECT id, title, status FROM campaigns WHERE id = ? FOR UPDATE');
            $campaignQuery->execute([$campaignId]);
            $campaign = $campaignQuery->fetch(PDO::FETCH_ASSOC);
            if (!$campaign || $campaign['status'] !== 'ACTIVE') {
                throw new RuntimeException('Kampanye tidak tersedia untuk menerima donasi.');
            }

            $walletQuery = $this->pdo->prepare('SELECT balance FROM wallets WHERE user_id = ? FOR UPDATE');
            $walletQuery->execute([$userId]);
            $balance = $walletQuery->fetchColumn();
            if ($balance === false || (int)$balance < $amount) {
                throw new RuntimeException('Saldo tidak mencukupi. Silakan top up terlebih dahulu.');
            }
            $newBalance = (int)$balance - $amount;
            $insertDonation = $this->pdo->prepare(
                'INSERT INTO donations (campaign_id, user_id, amount, donor_name, is_anonymous, message, source, status) '
                . 'VALUES (?, ?, ?, ?, ?, ?, \'WALLET\', \'CONFIRMED\')'
            );
            $insertDonation->execute([$campaignId, $userId, $amount, $donorName, $anonymous ? 1 : 0, $message]);
            $donationId = (int)$this->pdo->lastInsertId();

            $reference = 'donation:' . $donationId;
            $ledger = $this->pdo->prepare(
                'INSERT INTO wallet_transactions (user_id, type, direction, amount, balance_before, balance_after, reference, idempotency_key, description) '
                . 'VALUES (?, \'DONATION\', \'DEBIT\', ?, ?, ?, ?, ?, ?)'
            );
            $ledger->execute([$userId, $amount, (int)$balance, $newBalance, $reference, $reference, 'Donasi kampanye: ' . $campaign['title']]);
            $this->pdo->prepare('UPDATE wallets SET balance = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')->execute([$newBalance, $userId]);
            $this->pdo->prepare('UPDATE campaigns SET collected_amount = collected_amount + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')->execute([$amount, $campaignId]);
            $this->pdo->commit();
            return $donationId;
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }
}
