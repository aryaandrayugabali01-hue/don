-- Campaign moderation and lifecycle workflow for DonasiKita.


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
