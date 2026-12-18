type VercelRequest = { method?: string; body?: any; headers: Record<string, string | string[] | undefined>; query: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireAdminProfile, supabaseRequest } from "../../server/supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "PATCH") return res.status(405).json({ error: "Method not allowed." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  const id = String(req.query.id || "");
  if (!id) return res.status(400).json({ error: "Waiter ID is required." });
  try {
    const profile = await requireAdminProfile(token);
    if (!profile) return res.status(403).json({ error: "Administrator access required." });
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const update: Record<string, unknown> = {};
    if (body.fullName !== undefined) update.full_name = String(body.fullName).trim();
    if (body.employeeNumber !== undefined) update.employee_number = String(body.employeeNumber).trim();
    if (body.phone !== undefined) update.phone = body.phone ? String(body.phone).trim() : null;
    if (body.employmentStatus !== undefined) {
      if (!["ACTIVE", "INACTIVE"].includes(body.employmentStatus)) return res.status(400).json({ error: "Invalid employment status." });
      update.employment_status = body.employmentStatus;
    }
    if (!Object.keys(update).length) return res.status(400).json({ error: "No waiter changes supplied." });
    update.updated_at = new Date().toISOString();
    const response = await supabaseRequest(`rest/v1/waiters?id=eq.${encodeURIComponent(id)}&business_id=eq.${encodeURIComponent(profile.business_id)}`, token, {
      method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(update),
    });
    const rows = response.ok ? await response.json() : null;
    if (!response.ok) return res.status(502).json({ error: "Could not update waiter." });
    if (!rows?.length) return res.status(404).json({ error: "Waiter not found." });
    return res.status(200).json({ waiter: rows[0] });
  } catch (error) {
    console.error("Waiter update failed:", error);
    return res.status(502).json({ error: "Could not update waiter." });
  }
}
