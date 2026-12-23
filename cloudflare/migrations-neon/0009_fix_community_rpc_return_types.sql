-- DonasiKita: correct varchar-to-text return columns in community RPCs.
BEGIN;

CREATE OR REPLACE FUNCTION public.create_help_request_comment(
  p_user_id uuid,
  p_request_id uuid,
  p_body text
) RETURNS TABLE(id uuid, body text, created_at timestamptz)
LANGUAGE plpgsql
AS $$
DECLARE
  actor public.users%ROWTYPE;
  item public.help_requests%ROWTYPE;
  comment_id uuid;
  comment_body text := trim(coalesce(p_body,''));
BEGIN
  SELECT * INTO actor FROM public.users
  WHERE users.id=p_user_id AND users.status='active';
  IF NOT FOUND THEN RAISE EXCEPTION 'USER_NOT_ACTIVE'; END IF;
  IF comment_body='' OR length(comment_body)>1500 THEN RAISE EXCEPTION 'INVALID_COMMENT'; END IF;

  SELECT * INTO item FROM public.help_requests
  WHERE help_requests.id=p_request_id AND help_requests.status='APPROVED';
  IF NOT FOUND THEN RAISE EXCEPTION 'HELP_REQUEST_NOT_AVAILABLE'; END IF;

  INSERT INTO public.help_request_comments(request_id,user_id,body)
  VALUES(item.id,actor.id,comment_body)
  RETURNING help_request_comments.id INTO comment_id;

  RETURN QUERY
    SELECT c.id,c.body::text,c.created_at
    FROM public.help_request_comments c WHERE c.id=comment_id;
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
 RETURN QUERY SELECT u.id,u.campaign_id,u.title::text,u.body::text,u.created_at
 FROM public.campaign_updates u WHERE u.id=new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_help_request_comment(uuid,uuid,text)
 FROM PUBLIC,anonymous,authenticated;
GRANT EXECUTE ON FUNCTION public.create_help_request_comment(uuid,uuid,text)
 TO donasikita_service;

REVOKE ALL ON FUNCTION public.create_campaign_update(uuid,uuid,text,text)
 FROM PUBLIC,anonymous,authenticated;
GRANT EXECUTE ON FUNCTION public.create_campaign_update(uuid,uuid,text,text)
 TO donasikita_service;

COMMIT;
