begin;
create table public.material_purchases (
 id uuid primary key, supplier text not null check(length(btrim(supplier))>0),
 ordered_on date not null, received_on date, paid_on date,
 invoice text not null, delivery text not null, vat numeric not null check(vat between 0 and 100),
 lines jsonb not null, amount numeric(16,2) not null check(amount>0),
 revision integer not null, transaction_id uuid unique references public.transactions(id) on delete restrict,
 updated_by uuid not null, updated_at timestamptz not null default now(),
 check(received_on is null or (received_on>=ordered_on and (invoice<>'' or delivery<>''))),
 check(paid_on is null or (received_on is not null and paid_on>=received_on)),
 check((paid_on is null)=(transaction_id is null))
);
create unique index material_invoice on public.material_purchases(lower(supplier),lower(invoice)) where invoice<>'';
create unique index material_delivery on public.material_purchases(lower(supplier),lower(delivery)) where delivery<>'';
alter table public.material_purchases enable row level security;
revoke all on public.material_purchases from public,anon,authenticated;
grant select on public.material_purchases to authenticated;
create policy read_purchases on public.material_purchases for select to authenticated using (true);

create function public.lock_purchase_payment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.material_purchases where transaction_id=old.id) then
   raise exception 'Règlement lié à un achat. Modification interdite.';
 end if;
 return new;
end $$;
create trigger protect_purchase_payment before update on public.transactions for each row execute function public.lock_purchase_payment();

create function public.save_material_purchase(payload jsonb, expected integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 p public.material_purchases;
 prev public.material_purchases;
 l jsonb; qty numeric; price numeric; subtotal numeric:=0; cat uuid;
begin
 if auth.uid() is null or expected is null then raise exception 'Connexion requise'; end if;
 p.id:=(payload->>'id')::uuid;
 p.supplier:=btrim(payload->>'supplier');
 p.ordered_on:=(payload->>'ordered_on')::date;
 p.received_on:=(payload->>'received_on')::date;
 p.paid_on:=(payload->>'paid_on')::date;
 p.invoice:=btrim(payload->>'invoice');
 p.delivery:=btrim(payload->>'delivery');
 p.vat:=(payload->>'vat')::numeric;
 p.lines:=payload->'lines';
 p.revision:=expected+1;
 p.updated_by:=auth.uid();
 p.updated_at:=now();
 select * into prev from public.material_purchases where id=p.id for update;
 if coalesce(prev.revision,0)<>expected or prev.paid_on is not null then
   raise exception 'Achat déjà réglé ou modifié. Actualisez la page.';
 end if;
 if prev.received_on is not null and (p.paid_on is null or (p.supplier,p.ordered_on,p.received_on,p.lines,p.invoice,p.delivery,p.vat) is distinct from (prev.supplier,prev.ordered_on,prev.received_on,prev.lines,prev.invoice,prev.delivery,prev.vat)) then
   raise exception 'Réception déjà validée.';
 end if;
 if p.lines is null or jsonb_array_length(p.lines) not between 1 and 200 or
    greatest(p.ordered_on,p.received_on,p.paid_on)>(now() at time zone 'Africa/Algiers')::date or
    p.vat<>round(p.vat,2) then raise exception 'Dates, TVA ou lignes invalides.'; end if;
 for l in select * from jsonb_array_elements(p.lines) loop
   if coalesce(l->>'kind','') not in ('plastic','carton','other') or
     (l->>'kind'='other' and btrim(coalesce(l->>'name',''))='') or
     (l->>'kind'='plastic' and (coalesce(l->>'width','') !~ '^[0-9]+([.][0-9]+)?$' or coalesce(l->>'microns','') !~ '^[0-9]+([.][0-9]+)?$' or (l->>'width')::numeric<=0 or (l->>'microns')::numeric<=0)) or
     coalesce(l->>'ordered','') !~ '^[0-9]+([.][0-9]{1,3})?$' or (l->>'ordered')::numeric<=0 or
     coalesce(l->>'price','') !~ '^[0-9]+([.][0-9]{1,2})?$' or (l->>'price')::numeric<=0 or
     (p.received_on is not null and coalesce(l->>'received','') !~ '^[0-9]+([.][0-9]{1,3})?$')
    then raise exception 'Article ou quantité invalide.'; end if;
   qty:=(case when p.received_on is null then l->>'ordered' else l->>'received' end)::numeric;
   price:=(l->>'price')::numeric;
   subtotal:=subtotal+round(qty*price,2);
 end loop;
 p.amount:=subtotal+round(subtotal*p.vat/100,2);
 if p.paid_on is not null then
  insert into public.transaction_categories(name,direction,is_system) values ('Achat matière / fournisseur','out',true) on conflict(name) do nothing;
  select id into cat from public.transaction_categories where name='Achat matière / fournisseur';
  insert into public.transactions(date,direction,montant,category_id,tiers,reference,description)
  values(p.paid_on,'out',p.amount,cat,p.supplier,concat_ws(' · ','Facture '||nullif(p.invoice,''),'BL '||nullif(p.delivery,'')),'Achat de matière · '||p.id) returning id into p.transaction_id;
 end if;
 if expected=0 then
   insert into public.material_purchases select p.*;
 else
   update public.material_purchases set supplier=p.supplier,ordered_on=p.ordered_on,received_on=p.received_on,paid_on=p.paid_on,invoice=p.invoice,delivery=p.delivery,vat=p.vat,lines=p.lines,amount=p.amount,revision=p.revision,transaction_id=p.transaction_id,updated_by=p.updated_by,updated_at=p.updated_at where id=p.id;
 end if;
 return p.id;
end $$;
revoke all on function public.save_material_purchase(jsonb,integer) from public,anon;
grant execute on function public.save_material_purchase(jsonb,integer) to authenticated;
commit;
