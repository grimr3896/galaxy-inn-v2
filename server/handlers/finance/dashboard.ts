type VercelRequest = { method?: string; headers: Record<string, string | string[] | undefined>; query: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireUserProfile, supabaseRequest } from "../../supabase-api.ts";

const num = (v: any) => Number(v || 0);
const round = (v: number) => Math.round(v * 100) / 100;
const dateKey = (v: string) => v.slice(0, 10);
const today = () => new Date().toISOString().slice(0, 10);
const shift = (days: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
const zeroOwner = (ownerId: string) => ({
  ownerId, salesRevenue: 0, posSalesRevenue: 0, waiterIssuedValue: 0, waiterCollectedRevenue: 0,
  waiterOutstandingBalance: 0, waiterApprovedReturns: 0, waiterApprovedLosses: 0, cogs: 0,
  grossProfit: 0, expenses: 0, netEarnings: 0, transactionCount: 0, unitsSold: 0,
  inventoryValue: 0, retailValue: 0, lowStockItems: [],
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const profile = await requireUserProfile(token);
    if (!profile) return res.status(401).json({ error: "Your POS session has expired. Please sign in again." });
    const range = String(req.query.range || "month");
    const fromParam = String(req.query.from || "");
    const toParam = String(req.query.to || today());
    const minDate = range === "today" ? today() : range === "week" ? shift(-6) : range === "month" ? today().slice(0, 8) + "01" : range === "custom" ? fromParam : "1970-01-01";
    const maxDate = range === "custom" ? toParam : today();
    const [salesRes, expensesRes, productsRes] = await Promise.all([
      supabaseRequest(`rest/v1/sales?select=id,receipt_number,client_tx_id,cashier_id,subtotal,discount_amount,tax_amount,total_amount,admin1_total,admin2_total,unallocated_total,payment_method,amount_received,change_given,mpesa_reference,status,void_reason,created_at,sale_items(id,product_id,product_name_snapshot,owner_code_snapshot,sale_mode,quantity,volume_ml_sold,unit_selling_price,discount_allocation,tax_allocation,line_total,cogs_total)&business_id=eq.${encodeURIComponent(profile.business_id)}&created_at=gte.${minDate}T00:00:00Z&created_at=lte.${maxDate}T23:59:59Z&order=created_at.desc`, token),
      supabaseRequest(`rest/v1/expenses?select=id,owner_code,category,description,amount,expense_date,status,reversal_reason,created_at&business_id=eq.${encodeURIComponent(profile.business_id)}&expense_date=gte.${minDate}&expense_date=lte.${maxDate}`, token),
      supabaseRequest(`rest/v1/products?select=id,name,owner_code,unit_type,purchase_price,buying_price_per_ml,selling_price,bottle_size_ml,low_stock_threshold,inventories(sealed_quantity,opened_bottles_count,remaining_volume_ml,unit_quantity)&business_id=eq.${encodeURIComponent(profile.business_id)}&is_archived=eq.false`, token),
    ]);
    if (!salesRes.ok || !expensesRes.ok || !productsRes.ok) return res.status(502).json({ error: "Could not load financial dashboard data." });
    const sales = await salesRes.json();
    const expenses = await expensesRes.json();
    const products = await productsRes.json();

    const metrics = (owner: string, from: string, to: string) => {
      const selectedSales = sales.filter((s: any) => s.status === "COMPLETED" && dateKey(s.created_at) >= from && dateKey(s.created_at) <= to);
      const items = selectedSales.flatMap((s: any) => (s.sale_items || []).filter((i: any) => i.owner_code_snapshot === owner));
      const salesRevenue = round(items.reduce((sum: number, i: any) => sum + num(i.line_total), 0));
      const cogs = round(items.reduce((sum: number, i: any) => sum + num(i.cogs_total), 0));
      const ownerExpenses = round(expenses.filter((e: any) => e.owner_code === owner && e.status === "ACTIVE" && e.expense_date >= from && e.expense_date <= to).reduce((sum: number, e: any) => sum + num(e.amount), 0));
      const ownedProducts = products.filter((p: any) => p.owner_code === owner);
      let inventoryValue = 0, retailValue = 0;
      const lowStockItems = ownedProducts.map((p: any) => {
        const inv = p.inventories || {};
        const sealed = num(inv.sealed_quantity), units = num(inv.unit_quantity), opened = num(inv.opened_bottles_count), volume = num(inv.remaining_volume_ml);
        const stock = p.unit_type === "CAN_UNIT" ? units : sealed;
        inventoryValue += p.unit_type === "CAN_UNIT" ? units * num(p.purchase_price) : sealed * num(p.purchase_price) + (num(p.bottle_size_ml) > 0 ? volume / num(p.bottle_size_ml) * num(p.purchase_price) : 0);
        retailValue += p.unit_type === "CAN_UNIT" ? units * num(p.selling_price) : (sealed + opened) * num(p.selling_price);
        return { id: p.id, name: p.name, unit_type: p.unit_type, low_stock_threshold: p.low_stock_threshold, sealed_quantity: sealed, opened_bottles_count: opened, remaining_volume_ml: volume, unit_quantity: units, stock };
      }).filter((p: any) => p.stock <= num(p.low_stock_threshold));
      return { ...zeroOwner(owner), salesRevenue, posSalesRevenue: salesRevenue, cogs, grossProfit: round(salesRevenue - cogs), expenses: ownerExpenses, netEarnings: round(salesRevenue - cogs - ownerExpenses), transactionCount: new Set(selectedSales.filter((s: any) => (s.sale_items || []).some((i: any) => i.owner_code_snapshot === owner)).map((s: any) => s.id)).size, unitsSold: items.reduce((sum: number, i: any) => sum + num(i.quantity), 0), inventoryValue: round(inventoryValue), retailValue: round(retailValue), lowStockItems };
    };
    const combined = (from: string, to: string) => {
      const a1 = metrics("ADMIN_1", from, to), a2 = metrics("ADMIN_2", from, to);
      return {
        ...zeroOwner("ADMIN_1"), salesRevenue: round(a1.salesRevenue + a2.salesRevenue), posSalesRevenue: round(a1.salesRevenue + a2.salesRevenue),
        cogs: round(a1.cogs + a2.cogs), grossProfit: round(a1.grossProfit + a2.grossProfit),
        expenses: round(a1.expenses + a2.expenses + expenses.filter((e: any) => e.owner_code === "SHARED" && e.status === "ACTIVE" && e.expense_date >= from && e.expense_date <= to).reduce((sum: number, e: any) => sum + num(e.amount), 0)), netEarnings: round(a1.netEarnings + a2.netEarnings - expenses.filter((e: any) => e.owner_code === "SHARED" && e.status === "ACTIVE" && e.expense_date >= from && e.expense_date <= to).reduce((sum: number, e: any) => sum + num(e.amount), 0)),
        transactionCount: new Set(sales.filter((s: any) => s.status === "COMPLETED" && dateKey(s.created_at) >= from && dateKey(s.created_at) <= to).map((s: any) => s.id)).size,
        unitsSold: a1.unitsSold + a2.unitsSold, inventoryValue: round(a1.inventoryValue + a2.inventoryValue), retailValue: round(a1.retailValue + a2.retailValue),
      };
    };
    const a1 = metrics("ADMIN_1", minDate, maxDate), a2 = metrics("ADMIN_2", minDate, maxDate), all = combined(minDate, maxDate);
    const period = (from: string) => {
      const p1 = metrics("ADMIN_1", from, today()), p2 = metrics("ADMIN_2", from, today()), both = combined(from, today());
      return { ...both, admin1GrossProfit: p1.grossProfit, admin2GrossProfit: p2.grossProfit, admin1NetEarnings: p1.netEarnings, admin2NetEarnings: p2.netEarnings, admin1SalesRevenue: p1.salesRevenue, admin2SalesRevenue: p2.salesRevenue };
    };
    const daily = new Map<string, { day: string; admin1_sales: number; admin2_sales: number; total_sales: number; gross_profit: number }>();
    for (const s of sales.filter((s: any) => s.status === "COMPLETED")) {
      const day = dateKey(s.created_at);
      if (day < minDate || day > maxDate) continue;
      const row = daily.get(day) || { day, admin1_sales: 0, admin2_sales: 0, total_sales: 0, gross_profit: 0 };
      for (const item of s.sale_items || []) {
        const amount = num(item.line_total);
        if (item.owner_code_snapshot === "ADMIN_1") row.admin1_sales += amount;
        if (item.owner_code_snapshot === "ADMIN_2") row.admin2_sales += amount;
        row.total_sales += amount;
        row.gross_profit += amount - num(item.cogs_total);
      }
      daily.set(day, row);
    }
    const best = new Map<string, any>();
    for (const s of sales) for (const i of s.sale_items || []) {
      if (i.owner_code_snapshot !== "ADMIN_1" && i.owner_code_snapshot !== "ADMIN_2") continue;
      const key = i.product_id || i.product_name_snapshot;
      const row = best.get(key) || { product_id: i.product_id, name: i.product_name_snapshot, owner_id: i.owner_code_snapshot, qty_sold: 0, revenue: 0, profit: 0 };
      row.qty_sold += num(i.quantity); row.revenue += num(i.line_total); row.profit += num(i.line_total) - num(i.cogs_total); best.set(key, row);
    }
    const low1 = a1.lowStockItems, low2 = a2.lowStockItems;
    const recentTransactions = sales.slice(0, 20).map((s: any) => ({ ...s, cashier_name: null, items: (s.sale_items || []).map((i: any) => ({ ...i, owner_id_snapshot: i.owner_code_snapshot })) }));
    return res.status(200).json({
      range, from: minDate, to: maxDate, activeOwner: profile.owner_scope || "ADMIN_1",
      periods: { today: period(today()), week: period(shift(-6)), month: period(today().slice(0, 8) + "01") },
      admin1: a1, admin2: a2, sharedExpenses: round(expenses.filter((e: any) => e.owner_code === "SHARED" && e.status === "ACTIVE").reduce((sum: number, e: any) => sum + num(e.amount), 0)),
      combined: all, legacyUnallocated: { total: 0, count: 0 },
      bestSelling: [...best.values()].sort((x: any, y: any) => y.qty_sold - x.qty_sold).slice(0, 10),
      slowMoving: products.map((p: any) => ({ id: p.id, name: p.name, owner_id: p.owner_code, stock_left: num(p.inventories?.sealed_quantity) + num(p.inventories?.unit_quantity), qty_sold: best.get(p.id)?.qty_sold || 0 })).sort((x: any, y: any) => x.qty_sold - y.qty_sold).slice(0, 10),
      dailyTrend: [...daily.values()].sort((x, y) => x.day.localeCompare(y.day)),
      recentTransactions,
    });
  } catch (error) {
    console.error("Financial dashboard failed:", error);
    return res.status(502).json({ error: "Could not load financial dashboard data." });
  }
}
