-- DonasiKita PostgreSQL schema for Neon Free.
-- Run on a dedicated Neon project/database only.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 google_sub text NOT NULL UNIQUE,
 email text NOT NULL,
 display_name text NOT NULL,
 picture_url text,
 role text NOT NULL DEFAULT 'member' CHECK (role IN ('member','admin','owner')),
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uq ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 csrf_token text NOT NULL,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS wallets (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
 balance bigint NOT NULL DEFAULT 0 CHECK (balance >= 0),
 updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS campaigns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 slug text NOT NULL UNIQUE,
 title varchar(180) NOT NULL,
 summary varchar(300) NOT NULL,
 description text NOT NULL,
 target_amount bigint NOT NULL CHECK (target_amount > 0),
 collected_amount bigint NOT NULL DEFAULT 0 CHECK (collected_amount >= 0),
 cover_image text,
 category varchar(80) NOT NULL DEFAULT 'Umum',
 status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PENDING_REVIEW','ACTIVE','PAUSED','CLOSED','REJECTED')),
 start_at timestamptz,
 end_at timestamptz,
 created_by uuid REFERENCES users(id) ON DELETE SET NULL,
 reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
 reviewed_at timestamptz,
 rejection_reason text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS campaigns_public_idx ON campaigns(status, created_at DESC);

CREATE TABLE IF NOT EXISTS payment_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 purpose text NOT NULL CHECK (purpose IN ('TOPUP','DIRECT_DONATION')),
 campaign_id uuid REFERENCES campaigns(id) ON DELETE RESTRICT,
 reference text NOT NULL UNIQUE,
 amount bigint NOT NULL CHECK (amount >= 1000),
 currency char(3) NOT NULL DEFAULT 'IDR' CHECK (currency = 'IDR'),
 gateway text NOT NULL DEFAULT 'DIPAYUK',
 external_id text UNIQUE,
 checkout_url text,
 qr_payload text,
 status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID','EXPIRED','FAILED','CANCELLED')),
 provider_event_id text,
 expires_at timestamptz,
 paid_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_orders_user_idx ON payment_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_orders_status_idx ON payment_orders(status, expires_at);

CREATE TABLE IF NOT EXISTS donations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE RESTRICT,
 user_id uuid REFERENCES users(id) ON DELETE SET NULL,
 payment_order_id uuid REFERENCES payment_orders(id) ON DELETE RESTRICT,
 amount bigint NOT NULL CHECK (amount >= 1000),
 donor_name text,
 is_anonymous boolean NOT NULL DEFAULT false,
 message varchar(1000),
 source text NOT NULL CHECK (source IN ('WALLET','GATEWAY')),
 status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','CONFIRMED','CANCELLED','REFUNDED')),
 idempotency_key text NOT NULL UNIQUE,
 accounted_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS donations_campaign_idx ON donations(campaign_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS donations_user_idx ON donations(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wallet_ledger (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES wallets(user_id) ON DELETE RESTRICT,
 direction text NOT NULL CHECK (direction IN ('CREDIT','DEBIT')),
 amount bigint NOT NULL CHECK (amount > 0),
 balance_before bigint NOT NULL CHECK (balance_before >= 0),
 balance_after bigint NOT NULL CHECK (balance_after >= 0),
 entry_type text NOT NULL CHECK (entry_type IN ('TOPUP','DONATION','REFUND','ADJUSTMENT')),
 reference_type text NOT NULL,
 reference_id text NOT NULL,
 idempotency_key text NOT NULL UNIQUE,
 note text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wallet_ledger_user_idx ON wallet_ledger(user_id, created_at DESC);

CREATE OR REPLACE FUNCTION wallet_ledger_apply() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE current_balance bigint;
BEGIN
 SELECT balance INTO current_balance FROM wallets WHERE user_id = NEW.user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'WALLET_NOT_FOUND'; END IF;
 IF NEW.direction = 'DEBIT' AND current_balance < NEW.amount THEN
   RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
 END IF;
 NEW.balance_before := current_balance;
 IF NEW.direction = 'CREDIT' THEN
   NEW.balance_after := current_balance + NEW.amount;
 ELSE
   NEW.balance_after := current_balance - NEW.amount;
 END IF;
 UPDATE wallets SET balance = NEW.balance_after, updated_at = now() WHERE user_id = NEW.user_id;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS wallet_ledger_apply_before_insert ON wallet_ledger;
CREATE TRIGGER wallet_ledger_apply_before_insert BEFORE INSERT ON wallet_ledger
 FOR EACH ROW EXECUTE FUNCTION wallet_ledger_apply();

CREATE TABLE IF NOT EXISTS webhook_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 gateway text NOT NULL,
 provider_event_id text NOT NULL,
 signature_valid boolean NOT NULL DEFAULT false,
 payload_json jsonb NOT NULL,
 processed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(gateway, provider_event_id)
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
 action text NOT NULL,
 target_type text NOT NULL,
 target_id text,
 details_json jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_audit_created_idx ON admin_audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS system_settings (
 setting_key text PRIMARY KEY,
 setting_value text NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO system_settings(setting_key,setting_value) VALUES
 ('app_name','DonasiKita'),('payments_enabled','false'),('campaigns_require_review','true')
ON CONFLICT (setting_key) DO NOTHING;

CREATE OR REPLACE FUNCTION donate_from_wallet(
 p_user_id uuid, p_campaign_slug text, p_amount bigint, p_message text DEFAULT NULL,
 p_anonymous boolean DEFAULT false, p_idempotency_key text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql AS $$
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
 SELECT * INTO c FROM campaigns WHERE slug=p_campaign_slug AND status='ACTIVE' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_NOT_ACTIVE'; END IF;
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

CREATE OR REPLACE FUNCTION settle_topup(
 p_payment_id uuid, p_provider_event_id text, p_paid_amount bigint,
 p_currency text, p_payload jsonb
) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE p payment_orders%ROWTYPE; existing_event boolean;
BEGIN
 IF p_provider_event_id IS NULL OR p_provider_event_id='' THEN RAISE EXCEPTION 'INVALID_PROVIDER_EVENT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('DIPAYUK:'||p_provider_event_id,0));
 SELECT * INTO p FROM payment_orders WHERE id=p_payment_id FOR UPDATE;
 IF NOT FOUND OR p.purpose <> 'TOPUP' THEN RAISE EXCEPTION 'TOPUP_NOT_FOUND'; END IF;
 IF p.status='PAID' THEN RETURN false; END IF;
 IF p.status <> 'PENDING' OR p.amount <> p_paid_amount OR upper(p.currency) <> upper(p_currency) OR upper(p_currency) <> 'IDR' THEN
   RAISE EXCEPTION 'PAYMENT_MISMATCH';
 END IF;
 SELECT EXISTS(SELECT 1 FROM webhook_events WHERE gateway='DIPAYUK' AND provider_event_id=p_provider_event_id) INTO existing_event;
 IF existing_event THEN RETURN false; END IF;
 INSERT INTO webhook_events(gateway,provider_event_id,signature_valid,payload_json,processed_at)
 VALUES('DIPAYUK',p_provider_event_id,true,coalesce(p_payload,'{}'::jsonb),now());
 INSERT INTO wallet_ledger(user_id,direction,amount,balance_before,balance_after,entry_type,reference_type,reference_id,idempotency_key,note)
 SELECT p.user_id,'CREDIT',p.amount,w.balance,w.balance+p.amount,'TOPUP','PAYMENT',p.id::text,'topup:'||p.id::text,'Top up saldo DonasiKita'
 FROM wallets w WHERE w.user_id=p.user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'WALLET_NOT_FOUND'; END IF;
 UPDATE payment_orders SET status='PAID',paid_at=now(),provider_event_id=p_provider_event_id,updated_at=now() WHERE id=p.id;
 RETURN true;
END;
$$;


CREATE OR REPLACE FUNCTION transition_campaign(
 p_user_id uuid,
 p_campaign_id uuid,
 p_action text,
 p_reason text DEFAULT NULL
) RETURNS TABLE(id uuid, slug text, status text)
LANGUAGE plpgsql
AS $$
DECLARE
 actor users%ROWTYPE;
 campaign campaigns%ROWTYPE;
 next_status text;
 normalized_action text := lower(trim(coalesce(p_action,'')));
 rejection text := left(trim(coalesce(p_reason,'')),1000);
BEGIN
 SELECT * INTO actor FROM users
 WHERE users.id=p_user_id AND users.status='active';
 IF NOT FOUND OR actor.role NOT IN ('admin','owner') THEN
   RAISE EXCEPTION 'ADMIN_REQUIRED';
 END IF;

 SELECT * INTO campaign FROM campaigns
 WHERE campaigns.id=p_campaign_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_NOT_FOUND'; END IF;

 CASE normalized_action
   WHEN 'submit' THEN
     IF campaign.status <> 'DRAFT' THEN RAISE EXCEPTION 'INVALID_CAMPAIGN_TRANSITION'; END IF;
     next_status := 'PENDING_REVIEW';
   WHEN 'approve' THEN
     IF campaign.status <> 'PENDING_REVIEW' THEN RAISE EXCEPTION 'INVALID_CAMPAIGN_TRANSITION'; END IF;
     next_status := 'ACTIVE';
   WHEN 'reject' THEN
     IF campaign.status <> 'PENDING_REVIEW' THEN RAISE EXCEPTION 'INVALID_CAMPAIGN_TRANSITION'; END IF;
     IF rejection = '' THEN RAISE EXCEPTION 'REJECTION_REASON_REQUIRED'; END IF;
     next_status := 'REJECTED';
   WHEN 'pause' THEN
     IF campaign.status <> 'ACTIVE' THEN RAISE EXCEPTION 'INVALID_CAMPAIGN_TRANSITION'; END IF;
     next_status := 'PAUSED';
   WHEN 'resume' THEN
     IF campaign.status <> 'PAUSED' THEN RAISE EXCEPTION 'INVALID_CAMPAIGN_TRANSITION'; END IF;
     next_status := 'ACTIVE';
   WHEN 'close' THEN
     IF campaign.status NOT IN ('ACTIVE','PAUSED') THEN RAISE EXCEPTION 'INVALID_CAMPAIGN_TRANSITION'; END IF;
     next_status := 'CLOSED';
   ELSE
     RAISE EXCEPTION 'INVALID_CAMPAIGN_TRANSITION';
 END CASE;

 UPDATE campaigns AS c
 SET status=next_status,
     reviewed_by=CASE WHEN normalized_action IN ('approve','reject') THEN actor.id ELSE c.reviewed_by END,
     reviewed_at=CASE WHEN normalized_action IN ('approve','reject') THEN now() ELSE c.reviewed_at END,
     rejection_reason=CASE WHEN normalized_action='reject' THEN rejection WHEN normalized_action='approve' THEN NULL ELSE c.rejection_reason END,
     updated_at=now()
 WHERE c.id=campaign.id;

 INSERT INTO admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
 VALUES(
   actor.id,
   'CAMPAIGN_'||upper(normalized_action),
   'campaign',
   campaign.id::text,
   jsonb_build_object('from',campaign.status,'to',next_status,'reason',CASE WHEN normalized_action='reject' THEN rejection ELSE NULL END)
 );

 RETURN QUERY SELECT c.id,c.slug,c.status FROM campaigns c WHERE c.id=campaign.id;
END;
$$;


CREATE OR REPLACE FUNCTION set_user_role(
 p_actor_user_id uuid,
 p_target_user_id uuid,
 p_new_role text
) RETURNS TABLE(id uuid, email text, display_name text, role text)
LANGUAGE plpgsql
AS $$
DECLARE
 actor users%ROWTYPE;
 target users%ROWTYPE;
 new_role text := lower(trim(coalesce(p_new_role,'')));
 previous_role text;
BEGIN
 SELECT * INTO actor FROM users
 WHERE users.id=p_actor_user_id AND users.status='active';
 IF NOT FOUND OR actor.role <> 'owner' THEN RAISE EXCEPTION 'OWNER_REQUIRED'; END IF;
 IF p_target_user_id=p_actor_user_id THEN RAISE EXCEPTION 'SELF_ROLE_CHANGE_BLOCKED'; END IF;
 IF new_role NOT IN ('member','admin') THEN RAISE EXCEPTION 'INVALID_TARGET_ROLE'; END IF;
 SELECT * INTO target FROM users WHERE users.id=p_target_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'TARGET_USER_NOT_FOUND'; END IF;
 IF target.role='owner' THEN RAISE EXCEPTION 'OWNER_ROLE_PROTECTED'; END IF;
 previous_role := target.role;
 IF previous_role = new_role THEN
   RETURN QUERY SELECT target.id,target.email,target.display_name,target.role;
   RETURN;
 END IF;
 UPDATE users SET role=new_role,updated_at=now() WHERE users.id=target.id;
 INSERT INTO admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
 VALUES(actor.id,'USER_ROLE_CHANGED','user',target.id::text,
        jsonb_build_object('email',target.email,'from',previous_role,'to',new_role));
 RETURN QUERY SELECT u.id,u.email,u.display_name,u.role FROM users u WHERE u.id=target.id;
END;
$$;
