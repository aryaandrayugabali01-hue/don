-- DonasiKita help-request module adapted from the PeduliKasih workflow.
-- Adds goods/financial/service requests, Admin moderation, votes and comments.
BEGIN;

CREATE TABLE IF NOT EXISTS public.help_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  title varchar(180) NOT NULL,
  request_type text NOT NULL CHECK (request_type IN ('GOODS','FINANCIAL','SERVICE')),
  category varchar(80) NOT NULL DEFAULT 'Umum',
  description text NOT NULL,
  quantity varchar(120),
  location varchar(180) NOT NULL,
  target_amount bigint,
  status text NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (status IN ('PENDING_REVIEW','APPROVED','REJECTED','FULFILLED','CLOSED')),
  moderation_reason text,
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT help_requests_quantity_check CHECK (
    request_type = 'FINANCIAL' OR nullif(trim(quantity),'') IS NOT NULL
  ),
  CONSTRAINT help_requests_target_check CHECK (
    (request_type = 'FINANCIAL' AND target_amount IS NOT NULL AND target_amount >= 1000)
    OR
    (request_type <> 'FINANCIAL' AND target_amount IS NULL)
  )
);
CREATE INDEX IF NOT EXISTS help_requests_public_idx
  ON public.help_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS help_requests_user_idx
  ON public.help_requests(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.help_request_votes (
  request_id uuid NOT NULL REFERENCES public.help_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (request_id, user_id)
);
CREATE INDEX IF NOT EXISTS help_request_votes_user_idx
  ON public.help_request_votes(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.help_request_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.help_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  body varchar(1500) NOT NULL,
  is_hidden boolean NOT NULL DEFAULT false,
  hidden_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  hidden_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT help_request_comments_body_check CHECK (length(trim(body)) BETWEEN 1 AND 1500)
);
CREATE INDEX IF NOT EXISTS help_request_comments_public_idx
  ON public.help_request_comments(request_id, is_hidden, created_at ASC);

CREATE OR REPLACE VIEW public.public_help_requests AS
SELECT
  r.id, r.user_id, r.title, r.request_type, r.category, r.description,
  r.quantity, r.location, r.target_amount, r.status,
  r.created_at, r.updated_at,
  u.display_name AS requester_name,
  (SELECT count(*)::integer FROM public.help_request_votes v WHERE v.request_id=r.id) AS votes_count,
  (SELECT count(*)::integer FROM public.help_request_comments c
    WHERE c.request_id=r.id AND c.is_hidden=false) AS comments_count
FROM public.help_requests r
JOIN public.users u ON u.id=r.user_id
WHERE r.status='APPROVED' AND u.status='active';

CREATE OR REPLACE FUNCTION public.create_help_request(
  p_user_id uuid,
  p_title text,
  p_request_type text,
  p_category text,
  p_description text,
  p_quantity text,
  p_location text,
  p_target_amount bigint DEFAULT NULL
) RETURNS TABLE(id uuid, status text)
LANGUAGE plpgsql
AS $$
DECLARE
  actor public.users%ROWTYPE;
  new_id uuid;
  normalized_type text := upper(trim(coalesce(p_request_type,'')));
  normalized_title text := trim(coalesce(p_title,''));
  normalized_category text := trim(coalesce(p_category,'Umum'));
  normalized_description text := trim(coalesce(p_description,''));
  normalized_quantity text := nullif(trim(coalesce(p_quantity,'')),'');
  normalized_location text := trim(coalesce(p_location,''));
BEGIN
  SELECT * INTO actor FROM public.users
  WHERE users.id=p_user_id AND users.status='active';
  IF NOT FOUND THEN RAISE EXCEPTION 'USER_NOT_ACTIVE'; END IF;

  IF normalized_title='' OR length(normalized_title)>180 OR
     normalized_description='' OR length(normalized_description)>10000 OR
     normalized_category='' OR length(normalized_category)>80 OR
     normalized_location='' OR length(normalized_location)>180 THEN
    RAISE EXCEPTION 'INVALID_HELP_REQUEST';
  END IF;
  IF normalized_type NOT IN ('GOODS','FINANCIAL','SERVICE') THEN
    RAISE EXCEPTION 'INVALID_HELP_REQUEST_TYPE';
  END IF;
  IF normalized_type='FINANCIAL' THEN
    IF p_target_amount IS NULL OR p_target_amount < 1000 OR p_target_amount > 1000000000 THEN
      RAISE EXCEPTION 'INVALID_HELP_REQUEST_AMOUNT';
    END IF;
    normalized_quantity := NULL;
  ELSE
    IF normalized_quantity IS NULL OR length(normalized_quantity)>120 OR p_target_amount IS NOT NULL THEN
      RAISE EXCEPTION 'INVALID_HELP_REQUEST_QUANTITY';
    END IF;
  END IF;

  INSERT INTO public.help_requests(
    user_id,title,request_type,category,description,quantity,location,target_amount,status
  ) VALUES (
    actor.id,normalized_title,normalized_type,normalized_category,
    normalized_description,normalized_quantity,normalized_location,p_target_amount,'PENDING_REVIEW'
  ) RETURNING help_requests.id INTO new_id;

  INSERT INTO public.admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
  VALUES(actor.id,'HELP_REQUEST_SUBMITTED','help_request',new_id::text,
    jsonb_build_object('request_type',normalized_type,'category',normalized_category));

  RETURN QUERY SELECT new_id,'PENDING_REVIEW'::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.transition_help_request(
  p_admin_user_id uuid,
  p_request_id uuid,
  p_action text,
  p_reason text DEFAULT NULL
) RETURNS TABLE(id uuid, status text)
LANGUAGE plpgsql
AS $$
DECLARE
  actor public.users%ROWTYPE;
  item public.help_requests%ROWTYPE;
  action_name text := lower(trim(coalesce(p_action,'')));
  reason_text text := left(trim(coalesce(p_reason,'')),1000);
  next_status text;
BEGIN
  SELECT * INTO actor FROM public.users
  WHERE users.id=p_admin_user_id AND users.status='active' AND users.role='admin';
  IF NOT FOUND THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;

  SELECT * INTO item FROM public.help_requests
  WHERE help_requests.id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'HELP_REQUEST_NOT_FOUND'; END IF;

  CASE action_name
    WHEN 'approve' THEN
      IF item.status <> 'PENDING_REVIEW' THEN RAISE EXCEPTION 'INVALID_HELP_REQUEST_TRANSITION'; END IF;
      next_status := 'APPROVED';
    WHEN 'reject' THEN
      IF item.status <> 'PENDING_REVIEW' THEN RAISE EXCEPTION 'INVALID_HELP_REQUEST_TRANSITION'; END IF;
      IF reason_text='' THEN RAISE EXCEPTION 'HELP_REQUEST_REASON_REQUIRED'; END IF;
      next_status := 'REJECTED';
    WHEN 'fulfill' THEN
      IF item.status <> 'APPROVED' THEN RAISE EXCEPTION 'INVALID_HELP_REQUEST_TRANSITION'; END IF;
      next_status := 'FULFILLED';
    WHEN 'close' THEN
      IF item.status NOT IN ('APPROVED','FULFILLED') THEN RAISE EXCEPTION 'INVALID_HELP_REQUEST_TRANSITION'; END IF;
      next_status := 'CLOSED';
    ELSE
      RAISE EXCEPTION 'INVALID_HELP_REQUEST_TRANSITION';
  END CASE;

  UPDATE public.help_requests
  SET status=next_status,
      moderation_reason=CASE WHEN action_name='reject' THEN reason_text
        WHEN action_name='approve' THEN NULL ELSE moderation_reason END,
      reviewed_by=CASE WHEN action_name IN ('approve','reject') THEN actor.id ELSE reviewed_by END,
      reviewed_at=CASE WHEN action_name IN ('approve','reject') THEN now() ELSE reviewed_at END,
      fulfilled_at=CASE WHEN action_name='fulfill' THEN now() ELSE fulfilled_at END,
      updated_at=now()
  WHERE help_requests.id=item.id;

  INSERT INTO public.admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
  VALUES(actor.id,'HELP_REQUEST_'||upper(action_name),'help_request',item.id::text,
    jsonb_build_object('from',item.status,'to',next_status,
      'reason',CASE WHEN action_name='reject' THEN reason_text ELSE NULL END));

  RETURN QUERY SELECT item.id,next_status;
END;
$$;

CREATE OR REPLACE FUNCTION public.toggle_help_request_vote(
  p_user_id uuid,
  p_request_id uuid
) RETURNS TABLE(voted boolean, votes_count integer)
LANGUAGE plpgsql
AS $$
DECLARE
  actor public.users%ROWTYPE;
  item public.help_requests%ROWTYPE;
  already_voted boolean;
BEGIN
  SELECT * INTO actor FROM public.users
  WHERE users.id=p_user_id AND users.status='active';
  IF NOT FOUND THEN RAISE EXCEPTION 'USER_NOT_ACTIVE'; END IF;

  SELECT * INTO item FROM public.help_requests
  WHERE help_requests.id=p_request_id AND help_requests.status='APPROVED'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'HELP_REQUEST_NOT_AVAILABLE'; END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.help_request_votes
    WHERE request_id=item.id AND user_id=actor.id
  ) INTO already_voted;

  IF already_voted THEN
    DELETE FROM public.help_request_votes WHERE request_id=item.id AND user_id=actor.id;
  ELSE
    INSERT INTO public.help_request_votes(request_id,user_id) VALUES(item.id,actor.id);
  END IF;

  RETURN QUERY
    SELECT NOT already_voted,
      (SELECT count(*)::integer FROM public.help_request_votes WHERE request_id=item.id);
END;
$$;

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

  RETURN QUERY SELECT c.id,c.body,c.created_at
    FROM public.help_request_comments c WHERE c.id=comment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.moderate_help_request_comment(
  p_admin_user_id uuid,
  p_comment_id uuid,
  p_hidden boolean
) RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
  actor public.users%ROWTYPE;
  item public.help_request_comments%ROWTYPE;
BEGIN
  SELECT * INTO actor FROM public.users
  WHERE users.id=p_admin_user_id AND users.status='active' AND users.role='admin';
  IF NOT FOUND THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;

  UPDATE public.help_request_comments
  SET is_hidden=coalesce(p_hidden,true),
      hidden_by=CASE WHEN coalesce(p_hidden,true) THEN actor.id ELSE NULL END,
      hidden_at=CASE WHEN coalesce(p_hidden,true) THEN now() ELSE NULL END
  WHERE help_request_comments.id=p_comment_id
  RETURNING * INTO item;
  IF NOT FOUND THEN RAISE EXCEPTION 'HELP_REQUEST_COMMENT_NOT_FOUND'; END IF;

  INSERT INTO public.admin_audit_logs(actor_user_id,action,target_type,target_id,details_json)
  VALUES(actor.id,CASE WHEN item.is_hidden THEN 'HELP_REQUEST_COMMENT_HIDDEN' ELSE 'HELP_REQUEST_COMMENT_RESTORED' END,
    'help_request_comment',item.id::text,jsonb_build_object('request_id',item.request_id));

  RETURN item.is_hidden;
END;
$$;

-- The Worker service is the only direct table reader/writer.
REVOKE ALL ON TABLE public.help_requests, public.help_request_votes,
  public.help_request_comments FROM PUBLIC, anonymous, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.help_requests TO donasikita_service;
GRANT SELECT, INSERT, DELETE ON TABLE public.help_request_votes TO donasikita_service;
GRANT SELECT, INSERT, UPDATE ON TABLE public.help_request_comments TO donasikita_service;
GRANT SELECT ON TABLE public.public_help_requests TO donasikita_service;

REVOKE ALL ON FUNCTION public.create_help_request(uuid,text,text,text,text,text,text,bigint)
  FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.create_help_request(uuid,text,text,text,text,text,text,bigint)
  TO donasikita_service;

REVOKE ALL ON FUNCTION public.transition_help_request(uuid,uuid,text,text)
  FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_help_request(uuid,uuid,text,text)
  TO donasikita_service;

REVOKE ALL ON FUNCTION public.toggle_help_request_vote(uuid,uuid)
  FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_help_request_vote(uuid,uuid)
  TO donasikita_service;

REVOKE ALL ON FUNCTION public.create_help_request_comment(uuid,uuid,text)
  FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.create_help_request_comment(uuid,uuid,text)
  TO donasikita_service;

REVOKE ALL ON FUNCTION public.moderate_help_request_comment(uuid,uuid,boolean)
  FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_help_request_comment(uuid,uuid,boolean)
  TO donasikita_service;

COMMIT;
