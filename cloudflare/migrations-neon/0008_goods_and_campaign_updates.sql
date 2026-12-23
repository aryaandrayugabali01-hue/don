-- DonasiKita: community goods donations and campaign story updates.
-- Uses existing Google users, campaigns and audit logs; no separate MySQL runtime.
BEGIN;

CREATE TABLE IF NOT EXISTS public.goods_donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  title varchar(180) NOT NULL,
  category varchar(80) NOT NULL DEFAULT 'Umum',
  quantity varchar(120) NOT NULL,
  description text NOT NULL,
  location varchar(180) NOT NULL,
  contact_note varchar(300),
  is_anonymous boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (status IN ('PENDING_REVIEW','AVAILABLE','ALLOCATED','FULFILLED','REJECTED','CLOSED')),
  moderation_reason text,
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  allocated_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT goods_donations_title_check CHECK (length(trim(title)) BETWEEN 1 AND 180),
  CONSTRAINT goods_donations_quantity_check CHECK (length(trim(quantity)) BETWEEN 1 AND 120),
  CONSTRAINT goods_donations_description_check CHECK (length(trim(description)) BETWEEN 1 AND 10000),
  CONSTRAINT goods_donations_location_check CHECK (length(trim(location)) BETWEEN 1 AND 180)
);
CREATE INDEX IF NOT EXISTS goods_donations_public_idx
  ON public.goods_donations(status, created_at DESC);
CREATE INDEX IF NOT EXISTS goods_donations_user_idx
  ON public.goods_donations(user_id, created_at DESC);

CREATE OR REPLACE VIEW public.public_goods_donations AS
SELECT
  g.id,g.title,g.category,g.quantity,g.description,g.location,g.status,g.created_at,
  CASE WHEN g.is_anonymous THEN 'Donatur Anonim' ELSE u.display_name END AS donor_name
FROM public.goods_donations g
JOIN public.users u ON u.id=g.user_id
WHERE g.status IN ('AVAILABLE','ALLOCATED') AND u.status='active';

CREATE TABLE IF NOT EXISTS public.campaign_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE RESTRICT,
  author_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  title varchar(180) NOT NULL,
  body text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT campaign_updates_title_check CHECK (length(trim(title)) BETWEEN 1 AND 180),
  CONSTRAINT campaign_updates_body_check CHECK (length(trim(body)) BETWEEN 1 AND 10000)
);
CREATE INDEX IF NOT EXISTS campaign_updates_campaign_idx
  ON public.campaign_updates(campaign_id, is_published, created_at DESC);

CREATE OR REPLACE VIEW public.public_campaign_updates AS
SELECT u.id,u.campaign_id,c.slug AS campaign_slug,u.title,u.body,u.created_at,
       author.display_name AS author_name
FROM public.campaign_updates u
JOIN public.campaigns c ON c.id=u.campaign_id
JOIN public.users author ON author.id=u.author_user_id
WHERE u.is_published=true AND c.status='ACTIVE' AND c.is_simulation=false;

CREATE OR REPLACE FUNCTION public.create_goods_donation(
  p_user_id uuid,p_title text,p_category text,p_quantity text,
  p_description text,p_location text,p_contact_note text DEFAULT NULL,
  p_is_anonymous boolean DEFAULT false
) RETURNS TABLE(id uuid,status text)
LANGUAGE plpgsql
AS $$
DECLARE actor public.users%ROWTYPE; new_id uuid;
BEGIN
 SELECT * INTO actor FROM public.users WHERE users.id=p_user_id AND users.status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'USER_NOT_ACTIVE'; END IF;
 IF trim(coalesce(p_title,''))='' OR length(trim(p_title))>180 OR
    trim(coalesce(p_quantity,''))='' OR length(trim(p_quantity))>120 OR
    trim(coalesce(p_description,''))='' OR length(trim(p_description))>10000 OR
    trim(coalesce(p_location,''))='' OR length(trim(p_location))>180 THEN
   RAISE EXCEPTION 'INVALID_GOODS_DONATION';
 END IF;
 INSERT INTO public.goods_donations(
   user_id,title,category,quantity,description,location,contact_note,is_anonymous,status
 ) VALUES (
   actor.id,trim(p_title),left(trim(coalesce(p_category,'Umum')),80),
   trim(p_quantity),trim(p_description),trim(p_location),
   nullif(trim(coalesce(p_contact_note,'')),''),coalesce(p_is_anonymous,false),'PENDING_REVIEW'
 ) RETURNING goods_donations.id INTO new_id;
 INSERT INTO public.admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
 VALUES(actor.id,'GOODS_DONATION_SUBMITTED','goods_donation',new_id::text,
   jsonb_build_object('category',left(trim(coalesce(p_category,'Umum')),80)));
 RETURN QUERY SELECT new_id,'PENDING_REVIEW'::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.transition_goods_donation(
 p_admin_user_id uuid,p_goods_donation_id uuid,p_action text,p_reason text DEFAULT NULL
) RETURNS TABLE(id uuid,status text)
LANGUAGE plpgsql
AS $$
DECLARE actor public.users%ROWTYPE; item public.goods_donations%ROWTYPE;
 action_name text:=lower(trim(coalesce(p_action,'')));
 reason_text text:=left(trim(coalesce(p_reason,'')),1000);
 next_status text;
BEGIN
 SELECT * INTO actor FROM public.users
 WHERE users.id=p_admin_user_id AND users.status='active' AND users.role='admin';
 IF NOT FOUND THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 SELECT * INTO item FROM public.goods_donations
 WHERE goods_donations.id=p_goods_donation_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'GOODS_DONATION_NOT_FOUND'; END IF;
 CASE action_name
  WHEN 'approve' THEN
   IF item.status<>'PENDING_REVIEW' THEN RAISE EXCEPTION 'INVALID_GOODS_DONATION_TRANSITION'; END IF;
   next_status:='AVAILABLE';
  WHEN 'reject' THEN
   IF item.status<>'PENDING_REVIEW' THEN RAISE EXCEPTION 'INVALID_GOODS_DONATION_TRANSITION'; END IF;
   IF reason_text='' THEN RAISE EXCEPTION 'GOODS_DONATION_REASON_REQUIRED'; END IF;
   next_status:='REJECTED';
  WHEN 'allocate' THEN
   IF item.status<>'AVAILABLE' THEN RAISE EXCEPTION 'INVALID_GOODS_DONATION_TRANSITION'; END IF;
   next_status:='ALLOCATED';
  WHEN 'fulfill' THEN
   IF item.status<>'ALLOCATED' THEN RAISE EXCEPTION 'INVALID_GOODS_DONATION_TRANSITION'; END IF;
   next_status:='FULFILLED';
  WHEN 'close' THEN
   IF item.status NOT IN ('AVAILABLE','REJECTED') THEN RAISE EXCEPTION 'INVALID_GOODS_DONATION_TRANSITION'; END IF;
   next_status:='CLOSED';
  ELSE RAISE EXCEPTION 'INVALID_GOODS_DONATION_TRANSITION';
 END CASE;
 UPDATE public.goods_donations
 SET status=next_status,
     moderation_reason=CASE WHEN action_name='reject' THEN reason_text
       WHEN action_name='approve' THEN NULL ELSE moderation_reason END,
     reviewed_by=CASE WHEN action_name IN ('approve','reject') THEN actor.id ELSE reviewed_by END,
     reviewed_at=CASE WHEN action_name IN ('approve','reject') THEN now() ELSE reviewed_at END,
     allocated_at=CASE WHEN action_name='allocate' THEN now() ELSE allocated_at END,
     fulfilled_at=CASE WHEN action_name='fulfill' THEN now() ELSE fulfilled_at END,
     updated_at=now()
 WHERE goods_donations.id=item.id;
 INSERT INTO public.admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
 VALUES(actor.id,'GOODS_DONATION_'||upper(action_name),'goods_donation',item.id::text,
   jsonb_build_object('from',item.status,'to',next_status,'reason',
     CASE WHEN action_name='reject' THEN reason_text ELSE NULL END));
 RETURN QUERY SELECT item.id,next_status;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_campaign_update(
 p_admin_user_id uuid,p_campaign_id uuid,p_title text,p_body text
) RETURNS TABLE(id uuid,campaign_id uuid,title text,body text,created_at timestamptz)
LANGUAGE plpgsql
AS $$
DECLARE actor public.users%ROWTYPE; campaign public.campaigns%ROWTYPE; new_id uuid;
BEGIN
 SELECT * INTO actor FROM public.users
 WHERE users.id=p_admin_user_id AND users.status='active' AND users.role='admin';
 IF NOT FOUND THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
 SELECT * INTO campaign FROM public.campaigns
 WHERE campaigns.id=p_campaign_id AND campaigns.status IN ('ACTIVE','PAUSED') AND campaigns.is_simulation=false;
 IF NOT FOUND THEN RAISE EXCEPTION 'CAMPAIGN_NOT_AVAILABLE_FOR_UPDATES'; END IF;
 IF trim(coalesce(p_title,''))='' OR length(trim(p_title))>180 OR
    trim(coalesce(p_body,''))='' OR length(trim(p_body))>10000 THEN
   RAISE EXCEPTION 'INVALID_CAMPAIGN_UPDATE';
 END IF;
 INSERT INTO public.campaign_updates(campaign_id,author_user_id,title,body,is_published)
 VALUES(campaign.id,actor.id,trim(p_title),trim(p_body),true)
 RETURNING campaign_updates.id INTO new_id;
 INSERT INTO public.admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
 VALUES(actor.id,'CAMPAIGN_UPDATE_CREATED','campaign_update',new_id::text,
   jsonb_build_object('campaign_id',campaign.id,'campaign_slug',campaign.slug));
 RETURN QUERY SELECT u.id,u.campaign_id,u.title,u.body,u.created_at
 FROM public.campaign_updates u WHERE u.id=new_id;
END;
$$;

REVOKE ALL ON TABLE public.goods_donations,public.campaign_updates FROM PUBLIC,anonymous,authenticated;
GRANT SELECT,INSERT,UPDATE ON TABLE public.goods_donations TO donasikita_service;
GRANT SELECT,INSERT ON TABLE public.campaign_updates TO donasikita_service;
GRANT SELECT ON TABLE public.public_goods_donations,public.public_campaign_updates TO donasikita_service;

REVOKE ALL ON FUNCTION public.create_goods_donation(uuid,text,text,text,text,text,text,boolean)
 FROM PUBLIC,anonymous,authenticated;
GRANT EXECUTE ON FUNCTION public.create_goods_donation(uuid,text,text,text,text,text,text,boolean)
 TO donasikita_service;

REVOKE ALL ON FUNCTION public.transition_goods_donation(uuid,uuid,text,text)
 FROM PUBLIC,anonymous,authenticated;
GRANT EXECUTE ON FUNCTION public.transition_goods_donation(uuid,uuid,text,text)
 TO donasikita_service;

REVOKE ALL ON FUNCTION public.create_campaign_update(uuid,uuid,text,text)
 FROM PUBLIC,anonymous,authenticated;
GRANT EXECUTE ON FUNCTION public.create_campaign_update(uuid,uuid,text,text)
 TO donasikita_service;

COMMIT;
