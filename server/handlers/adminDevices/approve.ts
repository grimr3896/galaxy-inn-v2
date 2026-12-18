type VercelRequest = { method?: string; headers: Record<string, string | string[] | undefined>; query: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireAdminProfile, supabaseAdminRequest } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  const id = String(req.query.id || "");
  if (!id) return res.status(400).json({ error: "Terminal ID is required." });
  try {
    const profile = await requireAdminProfile(token);
    if (!profile) return res.status(403).json({ error: "Administrator access required." });
    const response = await supabaseAdminRequest(`rest/v1/device_authorisations?id=eq.${encodeURIComponent(id)}&business_id=eq.${encodeURIComponent(profile.business_id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ status: "APPROVED", approved_by: profile.id, revoked_at: null }),
    });
    const rows = response.ok ? await response.json() : null;
    if (!response.ok) return res.status(502).json({ error: "Could not update terminal authorisation." });
    if (!rows?.length) return res.status(404).json({ error: "Terminal not found." });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Terminal authorisation failed:", error);
    return res.status(502).json({ error: "Could not update terminal authorisation." });
  }
}
