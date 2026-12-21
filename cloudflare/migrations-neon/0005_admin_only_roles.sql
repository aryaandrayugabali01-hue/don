-- DonasiKita: keep only Member and Admin application roles.
-- Existing Owner-role accounts are retained and converted to Admin; no user data is deleted.

BEGIN;

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;
UPDATE public.users SET role='admin', updated_at=now() WHERE role='owner';
ALTER TABLE public.users
  ADD CONSTRAINT users_role_check CHECK (role IN ('member','admin'));

-- Replace the Owner bootstrap flag with a single configured Admin email allowlist.
DROP FUNCTION IF EXISTS public.auth_google_sync(text,text,text,text,boolean,text,text);
CREATE FUNCTION public.auth_google_sync(
 p_google_sub text,
 p_email text,
 p_display_name text,
 p_picture_url text,
 p_is_admin boolean,
 p_token_hash text,
 p_csrf_token text
) RETURNS TABLE(id uuid, email text, display_name text, picture_url text, role text, status text)
LANGUAGE plpgsql
AS $$
DECLARE
 u users%ROWTYPE;
BEGIN
 IF coalesce(trim(p_google_sub),'')='' OR coalesce(trim(p_email),'')='' OR
    coalesce(trim(p_display_name),'')='' OR coalesce(trim(p_token_hash),'')='' OR
    coalesce(trim(p_csrf_token),'')='' THEN
   RAISE EXCEPTION 'INVALID_AUTH_PROFILE';
 END IF;

 INSERT INTO users(google_sub,email,display_name,picture_url,role,status)
 VALUES(
   p_google_sub, lower(p_email), p_display_name, p_picture_url,
   CASE WHEN p_is_admin THEN 'admin' ELSE 'member' END, 'active'
 )
 ON CONFLICT(google_sub) DO UPDATE SET
   email=EXCLUDED.email,
   display_name=EXCLUDED.display_name,
   picture_url=EXCLUDED.picture_url,
   role=CASE WHEN p_is_admin THEN 'admin' ELSE 'member' END,
   updated_at=now()
 RETURNING * INTO u;

 IF u.status <> 'active' THEN RAISE EXCEPTION 'ACCOUNT_INACTIVE'; END IF;

 INSERT INTO wallets(user_id,balance) VALUES(u.id,0)
 ON CONFLICT(user_id) DO NOTHING;

 INSERT INTO sessions(token_hash,user_id,csrf_token,expires_at)
 VALUES(p_token_hash,u.id,p_csrf_token,now()+interval '30 days');

 RETURN QUERY SELECT u.id,u.email,u.display_name,u.picture_url,u.role,u.status;
END;
$$;

REVOKE ALL ON FUNCTION public.auth_google_sync(text,text,text,text,boolean,text,text)
  FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_google_sync(text,text,text,text,boolean,text,text)
  TO donasikita_service;

-- Campaign authoring is exclusively an Admin capability.
CREATE OR REPLACE FUNCTION public.create_campaign_draft(
 p_user_id uuid,
 p_title text,
 p_summary text,
 p_description text,
 p_category text,
 p_target_amount bigint
) RETURNS TABLE(id uuid, slug text)
LANGUAGE plpgsql
AS $$
DECLARE
 u users%ROWTYPE;
 v_id uuid;
 v_slug text;
 base_slug text;
BEGIN
 SELECT * INTO u FROM users WHERE users.id=p_user_id;
 IF NOT FOUND OR u.role <> 'admin' OR u.status <> 'active' THEN
   RAISE EXCEPTION 'ADMIN_REQUIRED';
 END IF;
 IF coalesce(trim(p_title),'')='' OR coalesce(trim(p_summary),'')='' OR
    coalesce(trim(p_description),'')='' OR p_target_amount < 1000 THEN
   RAISE EXCEPTION 'INVALID_CAMPAIGN';
 END IF;
 base_slug := trim(both '-' from regexp_replace(lower(p_title),'[^a-z0-9]+','-','g'));
 IF base_slug='' THEN base_slug:='kampanye'; END IF;
 v_slug := left(base_slug,100)||'-'||substring(replace(gen_random_uuid()::text,'-','') from 1 for 8);
 INSERT INTO campaigns(slug,title,summary,description,target_amount,category,status,created_by)
 VALUES(v_slug,p_title,p_summary,p_description,p_target_amount,
        coalesce(nullif(trim(p_category),''),'Umum'),'DRAFT',p_user_id)
 RETURNING campaigns.id,campaigns.slug INTO v_id,v_slug;
 INSERT INTO admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
 VALUES(p_user_id,'CAMPAIGN_CREATED','campaign',v_id,
        jsonb_build_object('slug',v_slug,'title',p_title,'status','DRAFT'));
 RETURN QUERY SELECT v_id,v_slug;
END;
$$;

REVOKE ALL ON FUNCTION public.create_campaign_draft(uuid,text,text,text,text,bigint)
  FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.create_campaign_draft(uuid,text,text,text,text,bigint)
  TO donasikita_service;

-- Campaign status changes are also restricted to Admin.
CREATE OR REPLACE FUNCTION public.transition_campaign(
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
 IF NOT FOUND OR actor.role <> 'admin' THEN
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
     rejection_reason=CASE WHEN normalized_action='reject' THEN rejection
                           WHEN normalized_action='approve' THEN NULL ELSE c.rejection_reason END,
     updated_at=now()
 WHERE c.id=campaign.id;

 INSERT INTO admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
 VALUES(actor.id,'CAMPAIGN_'||upper(normalized_action),'campaign',campaign.id::text,
        jsonb_build_object('from',campaign.status,'to',next_status,
          'reason',CASE WHEN normalized_action='reject' THEN rejection ELSE NULL END));

 RETURN QUERY SELECT c.id,c.slug,c.status FROM campaigns c WHERE c.id=campaign.id;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_campaign(uuid,uuid,text,text)
  FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_campaign(uuid,uuid,text,text)
  TO donasikita_service;

-- The Owner-only account promotion endpoint is retired.
REVOKE ALL ON FUNCTION public.set_user_role(uuid,uuid,text)
  FROM PUBLIC, anonymous, authenticated, donasikita_service;
DROP FUNCTION IF EXISTS public.set_user_role(uuid,uuid,text);

COMMIT;
