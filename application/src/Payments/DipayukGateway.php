<?php
declare(strict_types=1);

namespace DonasiKita\Payments;

use RuntimeException;

/**
 * Provider boundary for Dipayuk.
 *
 * This adapter intentionally refuses to send live requests until the exact
 * merchant API documentation has been matched to dipayuk.com and its request,
 * response, and webhook-signature contract has been confirmed.
 */
final class DipayukGateway
{
    public function isEnabled(): bool
    {
        return filter_var(getenv('DIPAYUK_ENABLED') ?: 'false', FILTER_VALIDATE_BOOLEAN);
    }

    public function createInvoice(array $invoice): array
    {
        $this->assertProviderContractConfirmed();
        throw new RuntimeException('Adapter Dipayuk belum diimplementasikan terhadap kontrak merchant yang terverifikasi.');
    }

    public function verifyWebhook(string $rawBody, array $headers): array
    {
        $this->assertProviderContractConfirmed();
        throw new RuntimeException('Verifikasi webhook Dipayuk belum diimplementasikan terhadap aturan tanda tangan resmi.');
    }

    private function assertProviderContractConfirmed(): void
    {
        if (!$this->isEnabled()) {
            throw new RuntimeException('Pembayaran Dipayuk belum diaktifkan. Integrasi menunggu dokumen API merchant dan kredensial resmi.');
        }
        if (trim((string)getenv('DIPAYUK_API_BASE_URL')) === '' || trim((string)getenv('DIPAYUK_API_KEY')) === '' || trim((string)getenv('DIPAYUK_WEBHOOK_SECRET')) === '') {
            throw new RuntimeException('Konfigurasi Dipayuk belum lengkap.');
        }
        if (getenv('DIPAYUK_PROTOCOL_CONFIRMED') !== 'yes') {
            throw new RuntimeException('Kontrak API Dipayuk belum dikonfirmasi. Permintaan live ditolak demi keamanan transaksi.');
        }
    }
}
