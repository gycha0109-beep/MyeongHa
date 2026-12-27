-- Watchtower-Track: commerce-payment
-- Future signups and first use without a previous signup lot only.
-- Historical credit lots (including exhausted/expired) remain unchanged.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $guard$
BEGIN
 IF current_user <> 'postgres'
 OR to_regprocedure('public.internal_free_chat_state_v1(uuid)') IS NULL
 OR to_regprocedure('commerce_credit_private.internal_tr_chat_credit_member_signup_v1()') IS NULL
 OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.chat_credit_lots_v1'::regclass AND conname='chat_credit_lots_validity_v1' AND pg_get_constraintdef(oid) LIKE '%credits_issued = 50%')
 OR pg_get_functiondef('public.internal_cmd_chat_signup_credit_v1(uuid)'::regprocedure) NOT LIKE '%p_subject_id,50,50%'
 OR pg_get_functiondef('commerce_credit_private.internal_tr_chat_credit_member_signup_v1()'::regprocedure) NOT LIKE '%new.id,50,50%'
 THEN RAISE EXCEPTION 'credit policy drift; no mutation'; END IF;
END $guard$;
ALTER TABLE public.chat_credit_lots_v1 DROP CONSTRAINT chat_credit_lots_validity_v1;
ALTER TABLE public.chat_credit_lots_v1 ADD CONSTRAINT chat_credit_lots_validity_v1 CHECK (
 (source_kind='signup' AND credits_issued IN(30,50) AND expires_at=issued_at+interval '30 days')
 OR (source_kind='portone_topup' AND credits_issued=300 AND expires_at IS NULL)
 OR (source_kind='reading_reward' AND credits_issued=150 AND expires_at=issued_at+interval '90 days')
);
CREATE OR REPLACE FUNCTION public.internal_cmd_chat_signup_credit_v1(p_subject_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_id uuid; v_now timestamptz:=clock_timestamp();
BEGIN
 PERFORM 1 FROM public.subjects WHERE id=p_subject_id AND kind='member' AND status='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Only active Member signup is eligible'; END IF;
 INSERT INTO public.chat_credit_lots_v1(subject_id,source_kind,source_ref,credits_issued,credits_remaining,issued_at,expires_at)
 VALUES(p_subject_id,'signup',p_subject_id,30,30,v_now,v_now+interval '30 days')
 ON CONFLICT ON CONSTRAINT chat_credit_lots_unique_source_v1 DO NOTHING;
 SELECT id INTO STRICT v_id FROM public.chat_credit_lots_v1 WHERE subject_id=p_subject_id AND source_kind='signup' AND source_ref=p_subject_id;
 RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION commerce_credit_private.internal_tr_chat_credit_member_signup_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_now timestamptz:=clock_timestamp(); v_new_member boolean:=false;
BEGIN
 IF new.kind='member' AND new.status='active' AND new.auth_user_id IS NOT NULL THEN
  IF tg_op='INSERT' THEN v_new_member:=true;
  ELSIF tg_op='UPDATE' THEN v_new_member:=old.kind IS DISTINCT FROM 'member' OR old.auth_user_id IS NULL; END IF;
 END IF;
 IF v_new_member THEN
  INSERT INTO public.chat_credit_lots_v1(subject_id,source_kind,source_ref,credits_issued,credits_remaining,issued_at,expires_at)
  VALUES(new.id,'signup',new.id,30,30,v_now,v_now+interval '30 days')
  ON CONFLICT ON CONSTRAINT chat_credit_lots_unique_source_v1 DO NOTHING;
 END IF;
 RETURN new;
END $$;
-- Existing members who never got a signup lot get one on first authenticated chat.
-- Replaying an existing member or expired lot never grants another.
CREATE FUNCTION public.internal_free_chat_trial_v1(p_subject uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 PERFORM public.assert_myeongha_subject_context_v1(p_subject);
 PERFORM 1 FROM public.subjects WHERE id=p_subject AND kind='member' AND status='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'active member required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.chat_credit_lots_v1 WHERE subject_id=p_subject AND source_kind='signup') THEN
  PERFORM public.internal_cmd_chat_signup_credit_v1(p_subject);
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.internal_free_chat_trial_v1(uuid) FROM PUBLIC,anon,authenticated,service_role,myeongha_api_executor;
-- Add the idempotent trial call to the verified free-chat admission functions.
DO $patch$
DECLARE v_sig text; v_definition text; v_updated text;
BEGIN
 FOREACH v_sig IN ARRAY ARRAY['public.internal_free_chat_state_v1(uuid)','public.internal_free_chat_begin_v1(uuid,uuid,uuid,text,text)'] LOOP
  v_definition:=pg_get_functiondef(v_sig::regprocedure);
  IF position('PERFORM public.internal_free_chat_assert_v1(p_subject);' in v_definition)=0 THEN RAISE EXCEPTION 'free-chat trial hook drift'; END IF;
  v_updated:=replace(v_definition,'PERFORM public.internal_free_chat_assert_v1(p_subject);','PERFORM public.internal_free_chat_assert_v1(p_subject); PERFORM public.internal_free_chat_trial_v1(p_subject);');
  EXECUTE v_updated;
 END LOOP;
END $patch$;
