type VercelRequest = { method?: string; headers: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireUserProfile, supabaseRequest } from "../../server/supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const profile = await requireUserProfile(token);
    if (!profile) return res.status(401).json({ error: "Your POS session has expired. Please sign in again." });
    const [productsResponse, settingsResponse] = await Promise.all([
      supabaseRequest(
        `rest/v1/products?select=id,owner_code,category_id,name,sku,unit_type,bottle_size_ml,shot_size_ml,is_liquor,allow_shot_sales,selling_price,shot_selling_price,low_stock_threshold,image_url,categories(name),inventories(sealed_quantity,opened_bottles_count,remaining_volume_ml,unit_quantity),product_pour_variants(id,product_id,label,volume_ml,selling_price,is_active,sort_order)&business_id=eq.${encodeURIComponent(profile.business_id)}&is_archived=eq.false&order=name.asc`,
        token
      ),
      supabaseRequest(
        `rest/v1/business_settings?select=business_name,currency_code,tax_rate_percent,tax_enabled,receipt_footer,default_shot_ml,waiter_allow_multiple_open_issuances,waiter_max_outstanding_limit,waiter_allocation_policy,waiter_overdue_hours&business_id=eq.${encodeURIComponent(profile.business_id)}&limit=1`,
        token
      ),
    ]);
    if (!productsResponse.ok) return res.status(502).json({ error: "Could not load the POS product catalog." });
    const rows = await productsResponse.json();
    const products = rows.map((p: any) => ({
      id: p.id,
      owner_id: p.owner_code,
      category_id: p.category_id,
      category_name: p.categories?.name ?? null,
      name: p.name,
      sku: p.sku,
      unit_type: p.unit_type,
      bottle_size_ml: p.bottle_size_ml,
      shot_size_ml: p.shot_size_ml,
      is_liquor: p.is_liquor ? 1 : 0,
      allow_shot_sales: p.allow_shot_sales ? 1 : 0,
      selling_price: Number(p.selling_price),
      shot_selling_price: Number(p.shot_selling_price),
      low_stock_threshold: p.low_stock_threshold,
      image_url: p.image_url,
      sealed_quantity: p.inventories?.sealed_quantity ?? 0,
      opened_bottles_count: p.inventories?.opened_bottles_count ?? 0,
      remaining_volume_ml: p.inventories?.remaining_volume_ml ?? 0,
      unit_quantity: p.inventories?.unit_quantity ?? 0,
      pour_variants: (p.product_pour_variants || []).filter((v: any) => v.is_active).map((v: any) => ({
        ...v, selling_price: Number(v.selling_price), is_active: v.is_active ? 1 : 0,
      })),
    }));
    const settingsRows = settingsResponse.ok ? await settingsResponse.json() : [];
    const rawSettings = settingsRows?.[0] || {};
    const settings = {
      ...rawSettings,
      tax_rate_percent: Number(rawSettings.tax_rate_percent || 0),
      tax_enabled: rawSettings.tax_enabled ? 1 : 0,
      waiter_allow_multiple_open_issuances: rawSettings.waiter_allow_multiple_open_issuances ? 1 : 0,
      waiter_max_outstanding_limit: Number(rawSettings.waiter_max_outstanding_limit || 0),
    };
    return res.status(200).json({ products, settings });
  } catch (error) {
    console.error("POS catalog load failed:", error);
    return res.status(502).json({ error: "Could not load the POS product catalog." });
  }
}
