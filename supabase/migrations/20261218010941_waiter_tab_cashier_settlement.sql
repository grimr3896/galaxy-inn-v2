create or replace function private.settle_waiter_tab(
  p_waiter_tab_id uuid,
  p_amount_received numeric,
  p_payment_method text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text := coalesce(auth.jwt()->'app_metadata'->>'role','cashier');
  v_tab public.waiter_tabs%rowtype;
  v_gross_due numeric(14,2) := 0;
  v_already_collected numeric(14,2) := 0;
  v_outstanding numeric(14,2) := 0;
  v_remaining numeric(14,2) := 0;
  v_settled boolean := false;
begin
  if v_uid is null or v_role not in ('admin','owner','cashier') then
    raise exception 'Only an authenticated cashier/admin can collect waiter payments';
  end if;
  if p_amount_received is null or p_amount_received < 0 then
    raise exception 'Collection amount cannot be negative';
  end if;
  if p_payment_method not in ('cash','mpesa','card','other') then
    raise exception 'Unsupported waiter collection payment method';
  end if;
  select * into v_tab from public.waiter_tabs
    where id=p_waiter_tab_id and status='open' for update;
  if not found then raise exception 'Open waiter tab not found'; end if;
  select coalesce(sum((wi.quantity-wi.returned_quantity) *
    case when wi.sale_type='shot' then coalesce(p.shot_price,0)
         else coalesce(p.bottle_price,0) end),0)
    into v_gross_due
    from public.waiter_issues wi
    join public.products p on p.id=wi.product_id
    where wi.waiter_tab_id=p_waiter_tab_id
      and wi.status in ('issued','partially_returned');
  select coalesce(sum(amount_received),0) into v_already_collected
    from public.waiter_collections where waiter_tab_id=p_waiter_tab_id;
  v_outstanding := greatest(v_gross_due-v_already_collected,0);
  if p_amount_received > v_outstanding then
    raise exception 'Collection exceeds outstanding balance of %',v_outstanding;
  end if;
  if v_outstanding > 0 and p_amount_received = 0 then
    raise exception 'Collection amount must be greater than zero';
  end if;
  if v_outstanding > 0 then
    insert into public.waiter_collections(waiter_tab_id,amount_due,amount_received,payment_method,cashier_id,notes)
    values(p_waiter_tab_id,v_outstanding,p_amount_received,p_payment_method,v_uid,p_notes);
  end if;
  v_remaining := greatest(v_outstanding-p_amount_received,0);
  if v_remaining=0 then
    update public.waiter_issues set status='charged'
      where waiter_tab_id=p_waiter_tab_id and status in ('issued','partially_returned');
    update public.waiter_tabs set status='settled',settled_at=now() where id=p_waiter_tab_id;
    v_settled := true;
  end if;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,after_data)
  values(v_uid,'waiter_tab.collection_recorded','waiter_tab',p_waiter_tab_id,
    jsonb_build_object('amount_due',v_outstanding,'amount_received',p_amount_received,
      'remaining',v_remaining,'settled',v_settled,'payment_method',p_payment_method));
  return jsonb_build_object('amount_due',v_outstanding,'amount_received',p_amount_received,
    'remaining',v_remaining,'settled',v_settled);
end;
$function$;

revoke all on function private.settle_waiter_tab(uuid,numeric,text,text) from public;
grant execute on function private.settle_waiter_tab(uuid,numeric,text,text) to authenticated;

create or replace function public.settle_waiter_tab(
  p_waiter_tab_id uuid,p_amount_received numeric,p_payment_method text,p_notes text default null
)
returns jsonb language sql set search_path = ''
as $function$
  select private.settle_waiter_tab(p_waiter_tab_id,p_amount_received,p_payment_method,p_notes)
$function$;
revoke all on function public.settle_waiter_tab(uuid,numeric,text,text) from public,anon;
grant execute on function public.settle_waiter_tab(uuid,numeric,text,text) to authenticated;
