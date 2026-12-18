-- Performance indexes for foreign-key lookup paths identified by Supabase database linter.
create index if not exists audit_logs_actor_id_idx on public.audit_logs(actor_id);
create index if not exists cash_sessions_cashier_id_idx on public.cash_sessions(cashier_id);
create index if not exists expenses_recorded_by_idx on public.expenses(recorded_by);
create index if not exists inventory_movements_created_by_idx on public.inventory_movements(created_by);
create index if not exists payments_received_by_idx on public.payments(received_by);
create index if not exists purchase_items_product_id_idx on public.purchase_items(product_id);
create index if not exists purchase_items_purchase_id_idx on public.purchase_items(purchase_id);
create index if not exists purchases_received_by_idx on public.purchases(received_by);
create index if not exists purchases_supplier_id_idx on public.purchases(supplier_id);
create index if not exists sale_items_product_id_idx on public.sale_items(product_id);
create index if not exists waiter_collections_cashier_id_idx on public.waiter_collections(cashier_id);
create index if not exists waiter_collections_waiter_tab_id_idx on public.waiter_collections(waiter_tab_id);
create index if not exists waiter_issues_issued_by_idx on public.waiter_issues(issued_by);
create index if not exists waiter_issues_product_id_idx on public.waiter_issues(product_id);
create index if not exists waiter_issues_waiter_tab_id_idx on public.waiter_issues(waiter_tab_id);
create index if not exists waiter_tabs_opened_by_idx on public.waiter_tabs(opened_by);
