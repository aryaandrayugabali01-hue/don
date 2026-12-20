CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    google_sub VARCHAR(191) NOT NULL UNIQUE,
    email VARCHAR(190) NOT NULL UNIQUE,
    display_name VARCHAR(150) NOT NULL,
    picture_url VARCHAR(500) NULL,
    role ENUM('member','admin','owner') NOT NULL DEFAULT 'member',
    status ENUM('active','suspended') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wallets (
    user_id BIGINT UNSIGNED PRIMARY KEY,
    balance BIGINT UNSIGNED NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_wallet_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS campaigns (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(160) NOT NULL UNIQUE,
    title VARCHAR(180) NOT NULL,
    summary VARCHAR(300) NOT NULL,
    description TEXT NOT NULL,
    target_amount BIGINT UNSIGNED NOT NULL,
    collected_amount BIGINT UNSIGNED NOT NULL DEFAULT 0,
    cover_image VARCHAR(500) NULL,
    status ENUM('DRAFT','REVIEW','ACTIVE','PAUSED','CLOSED') NOT NULL DEFAULT 'DRAFT',
    start_at DATETIME NULL,
    end_at DATETIME NULL,
    created_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_campaign_status_created (status, created_at),
    CONSTRAINT fk_campaign_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_orders (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    purpose ENUM('TOPUP','DONATION') NOT NULL,
    campaign_id BIGINT UNSIGNED NULL,
    reference VARCHAR(64) NOT NULL UNIQUE,
    amount BIGINT UNSIGNED NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'IDR',
    gateway VARCHAR(40) NOT NULL DEFAULT 'DIPAYUK',
    external_id VARCHAR(120) NULL UNIQUE,
    checkout_url VARCHAR(1000) NULL,
    qr_payload TEXT NULL,
    status ENUM('PENDING','PAID','EXPIRED','FAILED','CANCELLED') NOT NULL DEFAULT 'PENDING',
    provider_event_id VARCHAR(191) NULL,
    expires_at DATETIME NULL,
    paid_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_payment_user_created (user_id, created_at),
    INDEX idx_payment_status_expiry (status, expires_at),
    CONSTRAINT fk_payment_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_payment_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS donations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    campaign_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    payment_order_id BIGINT UNSIGNED NULL,
    amount BIGINT UNSIGNED NOT NULL,
    donor_name VARCHAR(150) NULL,
    is_anonymous TINYINT(1) NOT NULL DEFAULT 0,
    message VARCHAR(1000) NULL,
    source ENUM('WALLET','GATEWAY') NOT NULL,
    status ENUM('PENDING','CONFIRMED','CANCELLED') NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_donation_campaign_status (campaign_id, status, created_at),
    CONSTRAINT fk_donation_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE RESTRICT,
    CONSTRAINT fk_donation_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_donation_payment FOREIGN KEY (payment_order_id) REFERENCES payment_orders(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wallet_transactions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    type ENUM('TOPUP','DONATION','REFUND','ADJUSTMENT') NOT NULL,
    direction ENUM('CREDIT','DEBIT') NOT NULL,
    amount BIGINT UNSIGNED NOT NULL,
    balance_before BIGINT UNSIGNED NOT NULL,
    balance_after BIGINT UNSIGNED NOT NULL,
    reference VARCHAR(100) NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL UNIQUE,
    description VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_wallet_tx_user_created (user_id, created_at),
    CONSTRAINT fk_wallet_tx_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS webhook_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    gateway VARCHAR(40) NOT NULL,
    provider_event_id VARCHAR(191) NOT NULL,
    signature_valid TINYINT(1) NOT NULL DEFAULT 0,
    payload_json JSON NOT NULL,
    processed_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_webhook_gateway_event (gateway, provider_event_id)
) ENGINE=InnoDB;

-- First owner is assigned manually only after the first verified Google login:
-- UPDATE users SET role = 'owner' WHERE email = 'verified-owner@example.com';
