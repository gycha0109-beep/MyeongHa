-- Restore the hidden trial's former no-charge issuance path.
-- Preserve recorded PortOne attempts and receipts for reconciliation; never alter ordinary commerce.
begin;
grant execute on function public.cmd_saju_direct_trial_checkout_v1(uuid,uuid,text) to myeongha_api_executor;
revoke execute on function public.qry_saju_direct_trial_test_channel_probe_v1() from myeongha_api_executor;
revoke execute on function public.cmd_saju_direct_trial_payment_prepare_v1(uuid,uuid,text) from myeongha_api_executor;
revoke execute on function public.qry_saju_direct_trial_payment_v1(uuid,text) from myeongha_api_executor;
revoke execute on function public.cmd_saju_direct_trial_payment_finish_v1(uuid,text,text,text,boolean) from myeongha_api_executor;
commit;
