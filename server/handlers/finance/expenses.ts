type VercelRequest = { method?: string; body?: any; headers: Record<string, string | string[] | undefined>; query: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireAdminProfile, supabaseRequest } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const profile = await requireAdminProfile(token);
    if (!profile) return res.status(403).json({ error: "Administrator access required." });
    if (req.method === "GET") {
      const owner = String(req.query.owner || "ALL");
      const filter = owner === "ADMIN_1" || owner === "ADMIN_2" || owner === "SHARED" ? `&owner_code=eq.${owner}` : "";
      const response = await supabaseRequest(`rest/v1/expenses?select=id,owner_code,category,description,amount,expense_date,status,reversal_reason,created_at&business_id=eq.${encodeURIComponent(profile.business_id)}${filter}&order=expense_date.desc,created_at.desc`, token);
      const rows = response.ok ? await response.json() : null;
      if (!response.ok) return res.status(502).json({ error: "Could not load expenses." });
      return res.status(200).json({ expenses: rows.map((x: any) => ({ ...x, owner_id: x.owner_code, amount: Number(x.amount) })) });
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const owner = String(body.ownerId || profile.owner_scope || "");
      const amount = Number(body.amount);
      const description = String(body.description || "").trim();
      const category = String(body.category || "").trim();
      const expenseDate = String(body.expenseDate || new Date().toISOString().slice(0, 10));
      if (!["ADMIN_1", "ADMIN_2", "SHARED"].includes(owner) || !description || !category || !Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ error: "A valid owner, category, description, and positive amount are required." });
      }
      if (owner !== "SHARED" && owner !== profile.owner_scope) return res.status(403).json({ error: "You can only record expenses for your own portfolio or shared overhead." });
      const response = await supabaseRequest("rest/v1/expenses", token, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ business_id: profile.business_id, owner_code: owner, category, description, amount, expense_date: expenseDate, created_by: profile.id }),
      });
      const rows = response.ok ? await response.json() : null;
      if (!response.ok || !rows?.[0]) return res.status(502).json({ error: "Could not save the expense." });
      return res.status(201).json({ expense: { ...rows[0], owner_id: rows[0].owner_code, amount: Number(rows[0].amount) } });
    }
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("Expenses request failed:", error);
    return res.status(502).json({ error: "Could not process expenses." });
  }
}
