type VercelRequest = { method?: string; body?: any; headers: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { configError, supabaseRequest, toAppUser } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  if (configError()) return res.status(503).json({ error: "Authentication service is not configured." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const authResponse = await supabaseRequest("auth/v1/user", token);
    if (!authResponse.ok) return res.status(401).json({ error: "Session expired or invalid. Please log in again." });
    const auth = await authResponse.json();
    const profileResponse = await supabaseRequest(
      `rest/v1/profiles?select=id,email,full_name,role_code,owner_scope,is_active,business_id&id=eq.${encodeURIComponent(auth.id)}&limit=1`,
      token
    );
    const profiles = await profileResponse.json();
    if (!profileResponse.ok || !profiles?.[0] || !profiles[0].is_active) return res.status(403).json({ error: "Account is disabled or not found." });
    const sessionResponse = await supabaseRequest(`rest/v1/app_sessions?select=id&user_id=eq.${encodeURIComponent(profiles[0].id)}&revoked_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`, token);
    const sessions = sessionResponse.ok ? await sessionResponse.json() : [];
    if (!sessions?.[0]) return res.status(401).json({ error: "POS session expired. Please sign in again." });
    const settingsResponse = await supabaseRequest(
      `rest/v1/business_settings?select=business_name,currency_code,tax_rate_percent,tax_enabled,receipt_footer,default_shot_ml,waiter_allow_multiple_open_issuances,waiter_max_outstanding_limit,waiter_allocation_policy,waiter_overdue_hours&business_id=eq.${profiles[0].business_id}&limit=1`,
      token
    );
    const settings = settingsResponse.ok ? (await settingsResponse.json())[0] || null : null;
    return res.status(200).json({
      user: toAppUser(profiles[0]),
      device: { status: "UNREGISTERED", deviceId: null, deviceName: null, pairingCode: null },
      settings,
    });
  } catch (error) {
    console.error("Session lookup failed:", error);
    return res.status(502).json({ error: "Unable to validate the session." });
  }
}
