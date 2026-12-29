-- Paid purchases are already represented in transactions.
create or replace view public.treasury_totals with (security_invoker=true) as
select coalesce(sum(amount),0) as balance from (
 select case when direction='in' then round(montant,2) else -round(montant,2) end as amount from public.transactions
 union all select round(montant,2) from public.payments
 union all select round(montant,2) from public.prospect_deposits
 union all select -round(montant,2) from public.salary_entries where type in ('paiement','avance')
) movements;
revoke all on public.treasury_totals from public,anon;
grant select on public.treasury_totals to authenticated;
