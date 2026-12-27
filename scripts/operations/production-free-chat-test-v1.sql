DO $$ BEGIN IF current_database() <> 'myeongha_free_chat_local_test' THEN RAISE EXCEPTION 'LOCAL FIXTURE ONLY'; END IF; END $$;
DO $$BEGIN
 IF has_function_privilege('anon','public.internal_free_chat_state_v1(uuid)','execute') OR has_function_privilege('authenticated','public.internal_free_chat_begin_v1(uuid,uuid,uuid,text,text)','execute') OR has_function_privilege('service_role','public.internal_free_chat_finish_v1(uuid,uuid,uuid,uuid,text,text)','execute') OR has_table_privilege('myeongha_api_executor','public.free_chat_turns_v1','select') THEN RAISE EXCEPTION 'unauthorized grants'; END IF;
END$$;
SET ROLE myeongha_api_executor;
SELECT set_config('myeongha.subject_id','11111111-1111-4111-8111-111111111111',false);
DO $$
DECLARE a uuid:='11111111-1111-4111-8111-111111111111'; b uuid:='22222222-2222-4222-8222-222222222222'; t uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; t2 uuid:='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; r uuid:='cccccccc-cccc-4ccc-8ccc-cccccccccccc'; r2 uuid:='dddddddd-dddd-4ddd-8ddd-dddddddddddd'; q jsonb; l uuid;
BEGIN
 IF (public.internal_free_chat_state_v1(a)->>'balance')::int<>30 THEN RAISE EXCEPTION 'initial balance'; END IF;
 BEGIN PERFORM public.internal_free_chat_state_v1(b); RAISE EXCEPTION 'cross subject exposed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 q:=public.internal_free_chat_begin_v1(a,t,r,'yeoul','hello'); IF q->>'outcome'<>'started' THEN RAISE EXCEPTION 'begin %',q; END IF; l:=(q->>'leaseId')::uuid;
 IF public.internal_free_chat_begin_v1(a,t2,r2,'yeoul','other')->>'outcome'<>'busy' THEN RAISE EXCEPTION 'overlap'; END IF;
 q:=public.internal_free_chat_finish_v1(a,t,r,l,null,null); IF q->>'outcome'<>'released' OR (q->>'balance')::int<>30 THEN RAISE EXCEPTION 'failure charged %',q; END IF;
 q:=public.internal_free_chat_begin_v1(a,t,r,'yeoul','hello'); l:=(q->>'leaseId')::uuid;
 q:=public.internal_free_chat_finish_v1(a,t,r,l,'hi','hash'); IF q->>'outcome'<>'committed' OR (q->>'balance')::int<>20 OR jsonb_array_length(q->'thread'->'messages')<>2 THEN RAISE EXCEPTION 'commit %',q; END IF;
 q:=public.internal_free_chat_finish_v1(a,t,r,l,'should not change',null); IF (q->>'balance')::int<>20 OR q->'thread'->'messages'->1->>'text'<>'hi' THEN RAISE EXCEPTION 'retry charge'; END IF;
 q:=public.internal_free_chat_begin_v1(a,t,r,'yeoul','hello'); IF q->>'outcome'<>'replay' OR q->>'answer'<>'hi' THEN RAISE EXCEPTION 'replay'; END IF;
 q:=public.internal_free_chat_begin_v1(a,t,r2,'doyoon','followup'); IF jsonb_array_length(q->'history')<>2 THEN RAISE EXCEPTION 'history'; END IF; l:=(q->>'leaseId')::uuid;
 q:=public.internal_free_chat_finish_v1(a,t,r2,l,'second',null); IF (q->>'balance')::int<>10 THEN RAISE EXCEPTION 'second charge'; END IF;
 q:=public.internal_free_chat_edit_v1(a,t,'Title'); IF q->'threads'->0->>'title'<>'Title' THEN RAISE EXCEPTION 'rename'; END IF;
 PERFORM set_config('myeongha.subject_id',b::text,false);
 IF jsonb_array_length(public.internal_free_chat_state_v1(b)->'threads')<>0 THEN RAISE EXCEPTION 'cross subject visibility'; END IF;
 IF public.internal_free_chat_begin_v1(b,t,r,'yeoul','hello')->>'outcome'<>'deleted' THEN RAISE EXCEPTION 'cross subject collision'; END IF;
 IF public.internal_free_chat_edit_v1(b,t,null)->>'outcome'<>'not_found' THEN RAISE EXCEPTION 'cross subject mutation'; END IF;
 PERFORM set_config('myeongha.subject_id',a::text,false);
 q:=public.internal_free_chat_edit_v1(a,t,null); IF jsonb_array_length(q->'threads')<>0 OR (q->>'balance')::int<>10 THEN RAISE EXCEPTION 'delete'; END IF;
 IF public.internal_free_chat_begin_v1(a,t,r,'yeoul','hello')->>'outcome'<>'deleted' THEN RAISE EXCEPTION 'tombstone replay'; END IF;
END $$;
RESET ROLE;
DO $$BEGIN IF EXISTS(SELECT 1 FROM public.free_chat_turns_v1) THEN RAISE EXCEPTION 'deleted data remained'; END IF; END$$;
SELECT 'PASS: authorization, initial balance, concurrent admission, failure release, retry idempotence, real charging, history, rename, owner separation, delete/tombstone, data erasure';
