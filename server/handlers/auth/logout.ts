type VercelRequest = { method?: string; headers: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { configError, supabaseRequest } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (configError()) return res.status(503).json({ error: "Authentication service is not configured." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(200).json({ ok: true });
  try {
    const authResponse = await supabaseRequest("auth/v1/user", token);
    if (authResponse.ok) {
      const auth = await authResponse.json();
      await supabaseRequest(`rest/v1/app_sessions?user_id=eq.${encodeURIComponent(auth.id)}&revoked_at=is.null`, token, {
        method: "PATCH",
        body: JSON.stringify({ revoked_at: new Date().toISOString() }),
      });
      await supabaseRequest("auth/v1/logout", token, { method: "POST" });
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Logout failed:", error);
    return res.status(200).json({ ok: true });
  }
}
