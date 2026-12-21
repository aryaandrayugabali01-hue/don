-- Apply after Neon Data API provisioning creates the donasikita_service role.
GRANT INSERT ON TABLE public.wallet_ledger TO donasikita_service;
GRANT EXECUTE ON FUNCTION public.auth_google_sync(text,text,text,text,boolean,text,text) TO donasikita_service;
GRANT EXECUTE ON FUNCTION public.create_campaign_draft(uuid,text,text,text,text,bigint) TO donasikita_service;
GRANT EXECUTE ON FUNCTION public.donate_from_wallet(uuid,text,bigint,text,boolean,text) TO donasikita_service;
GRANT EXECUTE ON FUNCTION public.settle_topup(uuid,text,bigint,text,jsonb) TO donasikita_service;
