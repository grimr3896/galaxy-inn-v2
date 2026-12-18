type VercelRequest = { method?: string; headers: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireAdminProfile, supabaseAdminRequest } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const profile = await requireAdminProfile(token);
    if (!profile) return res.status(403).json({ error: "Administrator access required." });
    const response = await supabaseAdminRequest(`rest/v1/device_authorisations?select=id,device_name,device_type,status,last_seen_at,created_at,revoked_at,approved_by&business_id=eq.${encodeURIComponent(profile.business_id)}&order=created_at.desc`);
    const rows = response.ok ? await response.json() : null;
    if (!response.ok) return res.status(502).json({ error: "Could not load authorised terminals." });
    return res.status(200).json({ devices: rows });
  } catch (error) {
    console.error("Device list failed:", error);
    return res.status(502).json({ error: "Could not load authorised terminals." });
  }
}
