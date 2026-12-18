type VercelRequest = { method?: string; body?: any };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { configError, supabaseRequest } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (configError()) return res.status(503).json({ error: "Authentication service is not configured." });
  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  const refreshToken = String(body.refreshToken || "");
  if (!refreshToken) return res.status(401).json({ error: "Please sign in again." });
  try {
    const refreshedResponse = await supabaseRequest("auth/v1/token?grant_type=refresh_token", undefined, {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const refreshed = await refreshedResponse.json();
    if (!refreshedResponse.ok) return res.status(401).json({ error: "Your sign-in has expired. Please sign in again." });
    const sessionResponse = await supabaseRequest(
      `rest/v1/app_sessions?select=id&user_id=eq.${encodeURIComponent(refreshed.user.id)}&revoked_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`,
      refreshed.access_token
    );
    const sessions = sessionResponse.ok ? await sessionResponse.json() : [];
    if (!sessions?.[0]) {
      await supabaseRequest("auth/v1/logout", refreshed.access_token, { method: "POST" }).catch(() => undefined);
      return res.status(401).json({ error: "Your POS session has expired. Please sign in again." });
    }
    return res.status(200).json({
      token: refreshed.access_token,
      refreshToken: refreshed.refresh_token,
      expiresAt: Date.now() + Number(refreshed.expires_in || 3600) * 1000,
    });
  } catch (error) {
    console.error("Token refresh failed:", error);
    return res.status(502).json({ error: "Unable to refresh your sign-in." });
  }
}
