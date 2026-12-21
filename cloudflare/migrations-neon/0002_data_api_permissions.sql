-- Apply after Neon Data API provisioning creates the donasikita_service role.
-- Least-privilege grants used by the Cloudflare Worker application routes.
GRANT USAGE ON SCHEMA public TO donasikita_service;

GRANT SELECT, INSERT, UPDATE ON TABLE public.users TO donasikita_service;
GRANT SELECT, INSERT, DELETE ON TABLE public.sessions TO donasikita_service;
GRANT SELECT, INSERT, UPDATE ON TABLE public.wallets TO donasikita_service;
GRANT SELECT, INSERT, UPDATE ON TABLE public.campaigns TO donasikita_service;
GRANT SELECT, INSERT, UPDATE ON TABLE public.donations TO donasikita_service;
GRANT SELECT, INSERT ON TABLE public.wallet_ledger TO donasikita_service;
GRANT INSERT ON TABLE public.admin_audit_logs TO donasikita_service;

GRANT EXECUTE ON FUNCTION public.auth_google_sync(text,text,text,text,boolean,text,text) TO donasikita_service;
GRANT EXECUTE ON FUNCTION public.create_campaign_draft(uuid,text,text,text,text,bigint) TO donasikita_service;
GRANT EXECUTE ON FUNCTION public.donate_from_wallet(uuid,text,bigint,text,boolean,text) TO donasikita_service;
GRANT EXECUTE ON FUNCTION public.settle_topup(uuid,text,bigint,text,jsonb) TO donasikita_service;

-- payment_orders and webhook_events stay ungranted until the merchant webhook
-- signature contract is verified and the payment routes are implemented.

GRANT EXECUTE ON FUNCTION public.transition_campaign(uuid,uuid,text,text) TO donasikita_service;
