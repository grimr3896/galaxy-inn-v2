import type { SupabaseClient } from "@supabase/supabase-js";

export type SaleLineInput = {
  product_id: string;
  quantity: number;
  sale_type: "unit" | "bottle" | "shot" | "portion";
  unit_price?: number;
  volume_ml?: number;
  discount_amount?: number;
};
export type PaymentInput = {
  method: "cash" | "mpesa" | "card" | "bank" | "credit" | "other";
  amount: number;
  reference?: string;
};

export async function checkoutSale(supabase: SupabaseClient, input: {
  items: SaleLineInput[]; payments: PaymentInput[]; discount?: number; notes?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("checkout_sale", {
    p_items: input.items, p_payments: input.payments,
    p_discount: input.discount ?? 0, p_notes: input.notes ?? null
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Checkout did not return a sale ID.");
  return data;
}

export async function receivePurchase(supabase: SupabaseClient, purchaseId: string): Promise<void> {
  const { error } = await supabase.rpc("receive_purchase", { p_purchase_id: purchaseId });
  if (error) throw error;
}

export async function issueWaiterItem(supabase: SupabaseClient, input: {
  waiterTabId: string; productId: string; quantity: number;
  saleType: "unit" | "bottle" | "shot" | "portion";
}): Promise<string> {
  const { data, error } = await supabase.rpc("issue_waiter_item", {
    p_waiter_tab_id: input.waiterTabId, p_product_id: input.productId,
    p_quantity: input.quantity, p_sale_type: input.saleType
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Waiter issue did not return an ID.");
  return data;
}

export async function returnWaiterItem(supabase: SupabaseClient, issueId: string, quantity: number): Promise<void> {
  const { error } = await supabase.rpc("return_waiter_item", { p_issue_id: issueId, p_quantity: quantity });
  if (error) throw error;
}

export async function adjustInventory(
  supabase: SupabaseClient,
  input: { productId: string; quantityDelta: number; notes?: string }
): Promise<void> {
  const { error } = await supabase.rpc("adjust_inventory", {
    p_product_id: input.productId,
    p_quantity_delta: input.quantityDelta,
    p_notes: input.notes ?? null
  });
  if (error) throw error;
}

export async function listActiveProducts(supabase: SupabaseClient) {
  const { data, error } = await supabase.from("products")
    .select("*, categories(name), inventory_balances(quantity)")
    .eq("is_active", true).order("name", { ascending: true });
  if (error) throw error;
  return data;
}

export async function listOpenWaiterTabs(supabase: SupabaseClient) {
  const { data, error } = await supabase.from("waiter_tabs")
    .select("*, staff_members(full_name, staff_code), waiter_issues(*)")
    .eq("status", "open").order("opened_at", { ascending: true });
  if (error) throw error;
  return data;
}
