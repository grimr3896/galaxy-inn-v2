type VercelRequest = { method?: string; body?: any; headers: Record<string, string | string[] | undefined>; query: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireAdminProfile, supabaseRequest } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  const id = String(req.query.id || "");
  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  const reason = String(body.reason || "").trim();
  if (!id || !reason) return res.status(400).json({ error: "A reversal reason is required." });
  try {
    const profile = await requireAdminProfile(token);
    if (!profile) return res.status(403).json({ error: "Administrator access required." });
    const response = await supabaseRequest(`rest/v1/expenses?id=eq.${encodeURIComponent(id)}&business_id=eq.${encodeURIComponent(profile.business_id)}&owner_code=eq.${profile.owner_scope}&status=eq.ACTIVE`, token, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ status: "REVERSED", reversal_reason: reason, reversed_by: profile.id, reversed_at: new Date().toISOString() }),
    });
    const rows = response.ok ? await response.json() : null;
    if (!response.ok) return res.status(502).json({ error: "Could not reverse this expense." });
    if (!rows?.length) return res.status(404).json({ error: "Active expense not found in your portfolio." });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Expense reversal failed:", error);
    return res.status(502).json({ error: "Could not reverse this expense." });
  }
}
