PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 display_name TEXT NOT NULL, picture_url TEXT, role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin','owner')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 csrf_token TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS wallets (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
 balance INTEGER NOT NULL DEFAULT 0 CHECK(balance >= 0), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS campaigns (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, summary TEXT NOT NULL, description TEXT NOT NULL,
 target_amount INTEGER NOT NULL CHECK(target_amount > 0), collected_amount INTEGER NOT NULL DEFAULT 0 CHECK(collected_amount >= 0),
 cover_image TEXT, category TEXT NOT NULL DEFAULT 'Umum',
 status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PENDING_REVIEW','ACTIVE','PAUSED','CLOSED','REJECTED')),
 start_at TEXT, end_at TEXT, created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL, reviewed_at TEXT, rejection_reason TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_campaign_public ON campaigns(status,created_at DESC);
CREATE TABLE IF NOT EXISTS payment_orders (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 purpose TEXT NOT NULL CHECK(purpose IN ('TOPUP','DIRECT_DONATION')),
 campaign_id TEXT REFERENCES campaigns(id) ON DELETE RESTRICT, reference TEXT NOT NULL UNIQUE,
 amount INTEGER NOT NULL CHECK(amount >= 1000), currency TEXT NOT NULL DEFAULT 'IDR' CHECK(currency='IDR'),
 gateway TEXT NOT NULL DEFAULT 'DIPAYUK', external_id TEXT UNIQUE, checkout_url TEXT, qr_payload TEXT,
 status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','PAID','EXPIRED','FAILED','CANCELLED')),
 provider_event_id TEXT, expires_at TEXT, paid_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_payment_user ON payment_orders(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_status ON payment_orders(status,expires_at);
CREATE TABLE IF NOT EXISTS donations (
 id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE RESTRICT,
 user_id TEXT REFERENCES users(id) ON DELETE SET NULL, payment_order_id TEXT REFERENCES payment_orders(id) ON DELETE RESTRICT,
 amount INTEGER NOT NULL CHECK(amount >= 1000), donor_name TEXT, is_anonymous INTEGER NOT NULL DEFAULT 0 CHECK(is_anonymous IN (0,1)),
 message TEXT, source TEXT NOT NULL CHECK(source IN ('WALLET','GATEWAY')),
 status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','CONFIRMED','CANCELLED','REFUNDED')),
 idempotency_key TEXT NOT NULL UNIQUE, accounted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_donations_campaign ON donations(campaign_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_donations_user ON donations(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS wallet_ledger (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES wallets(user_id) ON DELETE RESTRICT,
 direction TEXT NOT NULL CHECK(direction IN ('CREDIT','DEBIT')), amount INTEGER NOT NULL CHECK(amount > 0),
 balance_before INTEGER NOT NULL CHECK(balance_before >= 0), balance_after INTEGER NOT NULL CHECK(balance_after >= 0),
 entry_type TEXT NOT NULL CHECK(entry_type IN ('TOPUP','DONATION','REFUND','ADJUSTMENT')),
 reference_type TEXT NOT NULL, reference_id TEXT NOT NULL, idempotency_key TEXT NOT NULL UNIQUE,
 note TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON wallet_ledger(user_id,created_at DESC);
CREATE TRIGGER IF NOT EXISTS wallet_ledger_guard_debit BEFORE INSERT ON wallet_ledger WHEN NEW.direction='DEBIT'
BEGIN
 SELECT CASE WHEN (SELECT balance FROM wallets WHERE user_id=NEW.user_id) IS NULL THEN RAISE(ABORT,'WALLET_NOT_FOUND') END;
 SELECT CASE WHEN (SELECT balance FROM wallets WHERE user_id=NEW.user_id) < NEW.amount THEN RAISE(ABORT,'INSUFFICIENT_BALANCE') END;
END;
CREATE TRIGGER IF NOT EXISTS wallet_ledger_apply_balance AFTER INSERT ON wallet_ledger
BEGIN
 UPDATE wallets SET balance=balance+CASE WHEN NEW.direction='CREDIT' THEN NEW.amount ELSE -NEW.amount END,
 updated_at=CURRENT_TIMESTAMP WHERE user_id=NEW.user_id;
END;
CREATE TABLE IF NOT EXISTS webhook_events (
 id TEXT PRIMARY KEY, gateway TEXT NOT NULL, provider_event_id TEXT NOT NULL,
 signature_valid INTEGER NOT NULL DEFAULT 0 CHECK(signature_valid IN (0,1)), payload_json TEXT NOT NULL,
 processed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(gateway,provider_event_id)
);
CREATE TABLE IF NOT EXISTS admin_audit_logs (
 id TEXT PRIMARY KEY, actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL, action TEXT NOT NULL,
 target_type TEXT NOT NULL, target_id TEXT, details_json TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_logs(created_at DESC);
CREATE TABLE IF NOT EXISTS system_settings (
 setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO system_settings(setting_key,setting_value) VALUES
 ('app_name','DonasiKita'),('payments_enabled','false'),('campaigns_require_review','true');
