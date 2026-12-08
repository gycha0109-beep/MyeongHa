// Disposable historical purchase fixture only; never executed against an operational DB.
export function legacyUiFixture(source) {
 let s=source;
 const one=(a,b)=>{if(!s.includes(a))throw Error('LEGACY_UI_FIXTURE_ANCHOR '+a.slice(0,90));s=s.replace(a,()=>b)};
 const wrap=(a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);if(start<0||end<0)throw Error('LEGACY_UI_CANCELLATION_ANCHOR');s=s.slice(0,start)+'        begin;\n'.replace('begin;','begin')+s.slice(start,end)+"          raise sqlstate 'ZX098' using message='Retain paid synthetic UI fixtures after cancellation assertion';\n        exception when sqlstate 'ZX098' then null;\n        end;\n"+s.slice(end)};
 const hash="create function pg_temp.legacy_ui_canonical(j jsonb) returns text language plpgsql immutable as $canon$\nbegin\n case jsonb_typeof(j)\n when 'object' then return (select '{'||coalesce(string_agg(to_jsonb(k)::text||':'||pg_temp.legacy_ui_canonical(v),',' order by k collate \"C\"),'')||'}' from jsonb_each(j) as e(k,v));\n when 'array' then return (select '['||coalesce(string_agg(pg_temp.legacy_ui_canonical(v),',' order by n),'')||']' from jsonb_array_elements(j) with ordinality as e(v,n));\n else return j::text;\n end case;\nend $canon$;\n";
 one('create function pg_temp.approved_fixture_reading(',hash+'create function pg_temp.approved_fixture_reading(');
 one('  authorized record;','  authorized record;\n  fixture_label text;');
 one('  select * into strict authorized\n    from commerce_saju_private.approved_component_entitlement_v1(actor,intent_id,field);',
 "  select 'LEGACY TEST ONLY ' || replace(idempotency_key,'atomic-','') || ' / ' || field into strict fixture_label from public.purchase_intents where id=intent_id;\n"+
 "  snapshot_body:=jsonb_build_object('responseVersion','myeonghwa-product-reading-response-v2','responseId','reading_response_'||substr(replace(reading_id::text,'-',''),1,24),'state','delivered','messageCode','READING_DELIVERED','requiredAction','none','reading',jsonb_build_object('readingId',reading_id,'sections',jsonb_build_array(jsonb_build_object('sectionType','overview','state','complete','title',fixture_label,'blocks',jsonb_build_array(jsonb_build_object('type','paragraph','text',fixture_label||' archived synthetic text.')))),'disclosures',jsonb_build_array(jsonb_build_object('type','scope_limitation','text','Synthetic fixture; not official advice.'))));\n"+
 "  response_hash:='sha256:v1:'||encode(pg_catalog.sha256(convert_to(pg_temp.legacy_ui_canonical(snapshot_body),'UTF8')),'hex');\n"+
 '  select * into strict authorized\n    from commerce_saju_private.approved_component_entitlement_v1(actor,intent_id,field);');
 one("    v_pair_envelope := jsonb_build_object(\n      'payload',v_pair_payload,'sourceBody',v_pair_body,'signature',repeat('A',86));",
 "    v_pair_snapshot:=v_pair_snapshot||jsonb_build_object('responseId','reading_response_'||substr(replace(reading_id::text,'-',''),1,24));\n"+
 "    v_pair_snapshot:=jsonb_set(v_pair_snapshot,'{reading,disclosures}',jsonb_build_array(jsonb_build_object('type','scope_limitation','text','Synthetic pair fixture; not official advice.')));\n"+
 "    v_pair_snapshot:=jsonb_set(v_pair_snapshot,'{reading,sections,0}',(v_pair_snapshot#>'{reading,sections,0}')||jsonb_build_object('state','complete','title','Synthetic chart structure'));\n"+
 "    v_pair_snapshot:=jsonb_set(v_pair_snapshot,'{reading,sections,1}',(v_pair_snapshot#>'{reading,sections,1}')||jsonb_build_object('state','complete','title',fixture_label));\n"+
 "    response_hash:='sha256:v1:'||encode(pg_catalog.sha256(convert_to(pg_temp.legacy_ui_canonical(v_pair_snapshot),'UTF8')),'hex');\n"+
 "    v_pair_envelope := jsonb_build_object('payload',v_pair_payload,'sourceBody',v_pair_body,'signature',repeat('A',86));");
 // Execute existing revocation assertions in subtransactions; rollback only their fixture mutations.
 wrap("        cancelled_at := clock_timestamp();\n        cancel_result := pg_temp.approved_fixture_full_cancellation(receipt_for_offer,cancelled_at);\n        if cancel_result->>'disposition'<>'revoked'", "      end if;\n      if offer_key='basic-month'");
 const n=s.indexOf("raise notice 'LEGACY_OFFER_REOPENED basic-month';");
 const a=s.indexOf("        cancelled_at := clock_timestamp();",n);
 const b=s.indexOf("      end if;\n      if offer_key = 'additional-counterpart'",a);
 if(n<0||a<0||b<0)throw Error('LEGACY_MONTH_ANCHOR');
 s=s.slice(0,a)+"        begin\n"+s.slice(a,b)+"          raise sqlstate 'ZX098' using message='Retain monthly synthetic order';\n        exception when sqlstate 'ZX098' then null;\n        end;\n"+s.slice(b);
 wrap("        select * into strict first_grant from public.entitlement_grants where source_receipt_id=first_receipt;","      end if;\n    end if;\n  end loop;");
 return s;
}
