begin;
create table if not exists public.document_number_history (
  id bigint generated always as identity primary key,
  document_id uuid not null,
  old_number text not null unique,
  new_number text not null,
  reason text not null,
  changed_by uuid not null,
  changed_at timestamptz not null default now()
);
alter table public.document_number_history enable row level security;
revoke all on public.document_number_history from anon, authenticated;
grant select on public.document_number_history to authenticated;
drop policy if exists read_number_history on public.document_number_history;
create policy read_number_history on public.document_number_history
  for select to authenticated using (true);

alter table public.sales_documents add column if not exists correction_reason text;
create or replace function public.track_document_number()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.numero is not distinct from old.numero then
      new.correction_reason := null;
      return new;
    end if;
    if auth.uid() is null or nullif(trim(new.correction_reason),'') is null then
      raise exception 'Motif de correction obligatoire.';
    end if;
    if new.type <> old.type or new.numero !~ (case when old.type = 'facture'
      then '^[1-9][0-9]{0,8}/[0-9]{2}$' else '^[1-9][0-9]{0,8}/(0[1-9]|1[0-2])/[0-9]{2}$' end)
    then raise exception 'Format de numéro incorrect.'; end if;
    insert into public.document_number_history(document_id, old_number, new_number, reason, changed_by)
      values(old.id, old.numero, new.numero, trim(new.correction_reason), auth.uid());
  end if;
  if exists(select 1 from public.document_number_history where old_number = new.numero)
    then raise exception 'Numéro déjà attribué.' using errcode = '23505'; end if;
  new.correction_reason := null;
  return new;
end $$;
drop trigger if exists track_document_number on public.sales_documents;
create trigger track_document_number before insert or update of numero, correction_reason
on public.sales_documents for each row execute function public.track_document_number();
create or replace function public.next_facture_numero()
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  y int := extract(year from current_date);
  yy text := right(y::text, 2);
  n int;
  cand text;
begin
  insert into public.facture_counters (year, last) values (y, 1)
  on conflict (year) do update set last = public.facture_counters.last + 1
  returning last into n;
  cand := n::text || '/' || yy;
  while exists (select 1 from public.sales_documents where numero = cand) or exists (select 1 from public.document_number_history where old_number = cand) loop
    update public.facture_counters set last = last + 1 where year = y returning last into n;
    cand := n::text || '/' || yy;
  end loop;
  return cand;
end $$;
create or replace function public.next_bl_numero()
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  y int := extract(year from current_date);
  m int := extract(month from current_date);
  yy text := right(y::text, 2);
  mm text := lpad(m::text, 2, '0');
  n int;
  cand text;
begin
  insert into public.bl_counters (year, month, last) values (y, m, 1)
  on conflict (year, month) do update set last = public.bl_counters.last + 1
  returning last into n;
  cand := n::text || '/' || mm || '/' || yy;
  while exists (select 1 from public.sales_documents where numero = cand) or exists (select 1 from public.document_number_history where old_number = cand) loop
    update public.bl_counters set last = last + 1 where year = y and month = m returning last into n;
    cand := n::text || '/' || mm || '/' || yy;
  end loop;
  return cand;
end $$;
commit;

