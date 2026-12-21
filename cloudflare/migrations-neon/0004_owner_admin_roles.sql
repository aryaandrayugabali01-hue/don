-- Owner-only promotion and demotion of administrator accounts.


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
