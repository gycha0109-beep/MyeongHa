-- Watchtower-Track: commerce-payment
-- Scoped additive free-chat release. Only the authenticated server executor
-- can call these RPCs. No direct table grants, no checkout authority.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $guard$
BEGIN
 IF current_user <> 'postgres' OR to_regclass('public.chat_credit_lots_v1') IS NULL
 OR to_regclass('public.conversation_threads') IS NULL
 OR to_regprocedure('public.assert_myeongha_subject_context_v1(uuid)') IS NULL
 OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname='myeongha_api_executor' AND (rolcanlogin OR rolsuper OR rolbypassrls))
 OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='myeongha_api_executor')
 THEN RAISE EXCEPTION 'free chat release prerequisites not met'; END IF;
END $guard$;

CREATE TABLE public.free_chat_threads_v1 (
 thread_id uuid NOT NULL, subject_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(thread_id,subject_id),
 FOREIGN KEY(thread_id,subject_id) REFERENCES public.conversation_threads(id,subject_id) ON DELETE CASCADE
);
CREATE TABLE public.free_chat_turns_v1 (
 subject_id uuid NOT NULL, thread_id uuid NOT NULL, request_id uuid NOT NULL,
 character_id text NOT NULL CHECK(character_id IN('seorin','seyeon','yeoul','baekheon','rahyeon','mira','taegyeom','yunho','doyoon','doyun')),
 question text NOT NULL CHECK(length(question) BETWEEN 1 AND 2000),
 answer text NULL CHECK(answer IS NULL OR length(answer) BETWEEN 1 AND 16000),
 engine_hash text NULL CHECK(engine_hash IS NULL OR length(engine_hash)<=256),
 state text NOT NULL CHECK(state IN('pending','committed','released')),
 lease_id uuid NOT NULL, lease_until timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), completed_at timestamptz,
 PRIMARY KEY(subject_id,thread_id,request_id),
 FOREIGN KEY(thread_id,subject_id) REFERENCES public.free_chat_threads_v1(thread_id,subject_id) ON DELETE CASCADE,
 CHECK ((state='committed' AND answer IS NOT NULL AND completed_at IS NOT NULL) OR (state<>'committed' AND answer IS NULL AND completed_at IS NULL))
);
CREATE UNIQUE INDEX free_chat_one_pending_v1 ON public.free_chat_turns_v1(subject_id) WHERE state='pending';
CREATE INDEX free_chat_history_v1 ON public.free_chat_turns_v1(subject_id,thread_id,created_at,request_id);
CREATE TABLE public.free_chat_charges_v1 (
 subject_id uuid NOT NULL,thread_id uuid NOT NULL,request_id uuid NOT NULL,lot_id uuid NOT NULL,
 credits integer NOT NULL CHECK(credits BETWEEN 1 AND 10),
 PRIMARY KEY(subject_id,thread_id,request_id,lot_id),
 FOREIGN KEY(subject_id,thread_id,request_id) REFERENCES public.free_chat_turns_v1(subject_id,thread_id,request_id) ON DELETE CASCADE,
 FOREIGN KEY(lot_id) REFERENCES public.chat_credit_lots_v1(id) ON DELETE CASCADE
);
ALTER TABLE public.free_chat_threads_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.free_chat_turns_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.free_chat_charges_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.free_chat_threads_v1 FORCE ROW LEVEL SECURITY;
ALTER TABLE public.free_chat_turns_v1 FORCE ROW LEVEL SECURITY;
ALTER TABLE public.free_chat_charges_v1 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.free_chat_threads_v1,public.free_chat_turns_v1,public.free_chat_charges_v1 FROM PUBLIC,anon,authenticated,service_role,myeongha_api_executor;

CREATE FUNCTION public.internal_free_chat_assert_v1(p_subject uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 PERFORM public.assert_myeongha_subject_context_v1(p_subject);
 IF NOT EXISTS(SELECT 1 FROM public.subjects WHERE id=p_subject AND kind='member' AND status='active') THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='active member required';
 END IF;
END $$;

CREATE FUNCTION public.internal_free_chat_thread_v1(p_subject uuid,p_thread uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT jsonb_build_object('id',t.id,'title',t.title,'updated',extract(epoch from t.updated_at)*1000,
  'messages',coalesce((SELECT jsonb_agg(m ORDER BY created_at,request_id,ord) FROM
    (SELECT x.created_at,x.request_id,1 ord,jsonb_build_object('role','user','text',x.question,'char',x.character_id) m
      FROM public.free_chat_turns_v1 x WHERE x.subject_id=p_subject AND x.thread_id=t.id AND x.state='committed'
     UNION ALL
     SELECT x.created_at,x.request_id,2,jsonb_strip_nulls(jsonb_build_object('role','assistant','text',x.answer,'char',x.character_id,'engineHash',x.engine_hash))
      FROM public.free_chat_turns_v1 x WHERE x.subject_id=p_subject AND x.thread_id=t.id AND x.state='committed') msgs),'[]'::jsonb))
 FROM public.conversation_threads t JOIN public.free_chat_threads_v1 f ON f.thread_id=t.id AND f.subject_id=t.subject_id
 WHERE t.subject_id=p_subject AND t.id=p_thread AND t.status='active' AND t.deleted_at IS NULL
$$;
CREATE FUNCTION public.internal_free_chat_state_v1(p_subject uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_balance bigint; v_threads jsonb;
BEGIN
 PERFORM public.internal_free_chat_assert_v1(p_subject);
 SELECT available_credits INTO v_balance FROM public.internal_qry_chat_credit_balance_v1(p_subject);
 SELECT coalesce(jsonb_agg(public.internal_free_chat_thread_v1(p_subject,id) ORDER BY updated_at DESC),'[]'::jsonb)
 INTO v_threads FROM (SELECT t.id,t.updated_at FROM public.conversation_threads t JOIN public.free_chat_threads_v1 f ON f.thread_id=t.id AND f.subject_id=t.subject_id
  WHERE t.subject_id=p_subject AND t.status='active' AND t.deleted_at IS NULL ORDER BY t.updated_at DESC LIMIT 100) q;
 RETURN jsonb_build_object('balance',v_balance,'threads',v_threads);
END $$;

CREATE FUNCTION public.internal_free_chat_begin_v1(p_subject uuid,p_thread uuid,p_request uuid,p_character text,p_question text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_balance bigint; v_turn public.free_chat_turns_v1%rowtype; v_lease uuid; v_history jsonb; v_now timestamptz:=clock_timestamp();
BEGIN
 PERFORM public.internal_free_chat_assert_v1(p_subject);
 IF p_thread IS NULL OR p_request IS NULL OR p_character NOT IN('seorin','seyeon','yeoul','baekheon','rahyeon','mira','taegyeom','yunho','doyoon','doyun') OR p_character IS NULL OR p_question IS NULL OR length(btrim(p_question)) NOT BETWEEN 1 AND 2000 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid chat input'; END IF;
 PERFORM 1 FROM public.subjects WHERE id=p_subject AND kind='member' AND status='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Member inactive'; END IF;
 IF EXISTS(SELECT 1 FROM public.conversation_threads WHERE id=p_thread) AND NOT EXISTS(
  SELECT 1 FROM public.conversation_threads t JOIN public.free_chat_threads_v1 f ON f.thread_id=t.id AND f.subject_id=t.subject_id
  WHERE t.id=p_thread AND t.subject_id=p_subject AND t.status='active' AND t.deleted_at IS NULL) THEN
  RETURN jsonb_build_object('outcome','deleted'); END IF;
 SELECT available_credits INTO v_balance FROM public.internal_qry_chat_credit_balance_v1(p_subject);
 SELECT * INTO v_turn FROM public.free_chat_turns_v1 WHERE subject_id=p_subject AND thread_id=p_thread AND request_id=p_request;
 IF FOUND THEN
  IF v_turn.question<>btrim(p_question) OR v_turn.character_id<>p_character THEN RETURN jsonb_build_object('outcome','conflict'); END IF;
  IF v_turn.state='committed' THEN RETURN jsonb_build_object('outcome','replay','answer',v_turn.answer,'balance',v_balance,'thread',public.internal_free_chat_thread_v1(p_subject,p_thread)); END IF;
 END IF;
 UPDATE public.free_chat_turns_v1 SET state='released' WHERE subject_id=p_subject AND state='pending' AND lease_until<=v_now;
 IF EXISTS(SELECT 1 FROM public.free_chat_turns_v1 WHERE subject_id=p_subject AND state='pending') THEN RETURN jsonb_build_object('outcome','busy','balance',v_balance); END IF;
 IF v_balance<10 THEN RETURN jsonb_build_object('outcome','insufficient','balance',v_balance); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.free_chat_threads_v1 WHERE thread_id=p_thread AND subject_id=p_subject) THEN
  INSERT INTO public.conversation_threads(id,subject_id,thread_type,status,title,created_at,updated_at)
   VALUES(p_thread,p_subject,'system','active',left(btrim(p_question),80),v_now,v_now) ON CONFLICT(id) DO NOTHING;
  IF NOT FOUND THEN RETURN jsonb_build_object('outcome','deleted'); END IF;
  INSERT INTO public.free_chat_threads_v1(thread_id,subject_id) VALUES(p_thread,p_subject);
 END IF;
 v_lease:=gen_random_uuid();
 INSERT INTO public.free_chat_turns_v1(subject_id,thread_id,request_id,character_id,question,state,lease_id,lease_until,created_at)
 VALUES(p_subject,p_thread,p_request,p_character,btrim(p_question),'pending',v_lease,v_now+interval '10 minutes',v_now)
 ON CONFLICT(subject_id,thread_id,request_id) DO UPDATE SET state='pending',lease_id=v_lease,lease_until=v_now+interval '10 minutes',created_at=v_now
 WHERE public.free_chat_turns_v1.state='released';
 IF NOT FOUND THEN RETURN jsonb_build_object('outcome','conflict'); END IF;
 SELECT coalesce(jsonb_agg(m ORDER BY created_at,request_id,ord),'[]'::jsonb) INTO v_history FROM
  (SELECT b.created_at,b.request_id,z.ord,z.m FROM
    (SELECT * FROM public.free_chat_turns_v1 WHERE subject_id=p_subject AND thread_id=p_thread AND state='committed' ORDER BY created_at DESC,request_id DESC LIMIT 20) b
   CROSS JOIN LATERAL (VALUES(1,jsonb_build_object('role','user','text',b.question,'char',b.character_id)),(2,jsonb_build_object('role','assistant','text',b.answer,'char',b.character_id))) z(ord,m)) q;
 RETURN jsonb_build_object('outcome','started','leaseId',v_lease,'history',v_history,'balance',v_balance);
END $$;

CREATE FUNCTION public.internal_free_chat_finish_v1(p_subject uuid,p_thread uuid,p_request uuid,p_lease uuid,p_answer text,p_engine_hash text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_turn public.free_chat_turns_v1%rowtype; v_balance bigint; v_lot record; v_remaining integer:=10; v_take integer; v_now timestamptz:=clock_timestamp();
BEGIN
 PERFORM public.internal_free_chat_assert_v1(p_subject);
 PERFORM 1 FROM public.subjects WHERE id=p_subject AND kind='member' AND status='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Member inactive'; END IF;
 SELECT available_credits INTO v_balance FROM public.internal_qry_chat_credit_balance_v1(p_subject);
 IF NOT EXISTS(SELECT 1 FROM public.conversation_threads t JOIN public.free_chat_threads_v1 f ON f.thread_id=t.id AND f.subject_id=t.subject_id WHERE t.id=p_thread AND t.subject_id=p_subject AND t.status='active' AND t.deleted_at IS NULL) THEN RETURN jsonb_build_object('outcome','conflict','balance',v_balance); END IF;
 SELECT * INTO v_turn FROM public.free_chat_turns_v1 WHERE subject_id=p_subject AND thread_id=p_thread AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR v_turn.lease_id IS DISTINCT FROM p_lease THEN RETURN jsonb_build_object('outcome','conflict','balance',v_balance); END IF;
 IF v_turn.state='committed' THEN RETURN jsonb_build_object('outcome','committed','balance',v_balance,'thread',public.internal_free_chat_thread_v1(p_subject,p_thread)); END IF;
 IF v_turn.state='released' THEN RETURN jsonb_build_object('outcome','released','balance',v_balance); END IF;
 IF p_answer IS NULL OR length(btrim(p_answer)) NOT BETWEEN 1 AND 16000 OR length(p_engine_hash)>256 OR v_turn.lease_until<=v_now OR v_balance<10 THEN
  UPDATE public.free_chat_turns_v1 SET state='released' WHERE subject_id=p_subject AND thread_id=p_thread AND request_id=p_request;
  RETURN jsonb_build_object('outcome','released','balance',v_balance);
 END IF;
 FOR v_lot IN SELECT id,credits_remaining FROM public.chat_credit_lots_v1 WHERE subject_id=p_subject AND credits_remaining>0 AND (expires_at IS NULL OR expires_at>v_now) ORDER BY expires_at NULLS LAST,issued_at,id FOR UPDATE LOOP
  v_take:=least(v_remaining,v_lot.credits_remaining);
  UPDATE public.chat_credit_lots_v1 SET credits_remaining=credits_remaining-v_take WHERE id=v_lot.id AND subject_id=p_subject;
  INSERT INTO public.free_chat_charges_v1 VALUES(p_subject,p_thread,p_request,v_lot.id,v_take);
  v_remaining:=v_remaining-v_take; EXIT WHEN v_remaining=0;
 END LOOP;
 IF v_remaining<>0 THEN RAISE EXCEPTION 'credit settlement conflict'; END IF;
 UPDATE public.free_chat_turns_v1 SET state='committed',answer=btrim(p_answer),engine_hash=p_engine_hash,completed_at=v_now WHERE subject_id=p_subject AND thread_id=p_thread AND request_id=p_request;
 UPDATE public.conversation_threads SET updated_at=v_now WHERE id=p_thread AND subject_id=p_subject;
 SELECT available_credits INTO v_balance FROM public.internal_qry_chat_credit_balance_v1(p_subject);
 RETURN jsonb_build_object('outcome','committed','balance',v_balance,'thread',public.internal_free_chat_thread_v1(p_subject,p_thread));
END $$;

CREATE FUNCTION public.internal_free_chat_edit_v1(p_subject uuid,p_thread uuid,p_title text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 PERFORM public.internal_free_chat_assert_v1(p_subject);
 PERFORM 1 FROM public.subjects WHERE id=p_subject AND kind='member' AND status='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Member inactive'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.conversation_threads t JOIN public.free_chat_threads_v1 f ON f.thread_id=t.id AND f.subject_id=t.subject_id WHERE t.id=p_thread AND t.subject_id=p_subject AND t.status='active' AND t.deleted_at IS NULL) THEN RETURN jsonb_build_object('outcome','not_found'); END IF;
 IF p_title IS NULL THEN
  DELETE FROM public.free_chat_turns_v1 WHERE subject_id=p_subject AND thread_id=p_thread;
  UPDATE public.conversation_threads SET title=NULL,status='deleted',deleted_at=clock_timestamp(),updated_at=clock_timestamp() WHERE id=p_thread AND subject_id=p_subject;
 ELSE
  IF length(btrim(p_title)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid title'; END IF;
  UPDATE public.conversation_threads SET title=btrim(p_title),updated_at=clock_timestamp() WHERE id=p_thread AND subject_id=p_subject;
 END IF;
 RETURN public.internal_free_chat_state_v1(p_subject)||jsonb_build_object('outcome','ok');
END $$;

REVOKE ALL ON FUNCTION public.internal_free_chat_assert_v1(uuid),public.internal_free_chat_thread_v1(uuid,uuid),public.internal_free_chat_state_v1(uuid),public.internal_free_chat_begin_v1(uuid,uuid,uuid,text,text),public.internal_free_chat_finish_v1(uuid,uuid,uuid,uuid,text,text),public.internal_free_chat_edit_v1(uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role,myeongha_api_executor;
GRANT EXECUTE ON FUNCTION public.internal_free_chat_state_v1(uuid),public.internal_free_chat_begin_v1(uuid,uuid,uuid,text,text),public.internal_free_chat_finish_v1(uuid,uuid,uuid,uuid,text,text),public.internal_free_chat_edit_v1(uuid,uuid,text) TO myeongha_api_executor;
