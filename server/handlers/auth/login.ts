type VercelRequest = { method?: string; body?: any; headers: Record<string, string | string[] | undefined> };
import { createHash } from "node:crypto";
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { configError, supabaseAdminRequest, supabaseRequest, toAppUser } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (configError()) return res.status(503).json({ error: "Authentication service is not configured." });

  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  const identifier = String(body.username || body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!identifier || !password) return res.status(400).json({ error: "Username and password are required." });
  if (!identifier.includes("@")) return res.status(400).json({ error: "Sign in using the administrator email address." });

  try {
    const authResponse = await supabaseRequest("auth/v1/token?grant_type=password", undefined, {
      method: "POST",
      body: JSON.stringify({ email: identifier, password }),
    });
    const auth = await authResponse.json();
    if (!authResponse.ok) return res.status(401).json({ error: "Invalid credentials." });

    const profileResponse = await supabaseRequest(
      `rest/v1/profiles?select=id,email,full_name,role_code,owner_scope,is_active,business_id&id=eq.${encodeURIComponent(auth.user.id)}&limit=1`,
      auth.access_token
    );
    const profiles = await profileResponse.json();
    if (!profileResponse.ok || !Array.isArray(profiles) || !profiles[0] || !profiles[0].is_active) {
      await supabaseRequest("auth/v1/logout", auth.access_token, { method: "POST" }).catch(() => undefined);
      return res.status(403).json({ error: "This account is not authorised for GALAXY POS." });
    }

    const profile = profiles[0];
    const sessionResponse = await supabaseRequest("rest/v1/app_sessions", auth.access_token, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        user_id: profile.id,
        business_id: profile.business_id,
        device_label: String(req.headers["user-agent"] || "POS terminal").slice(0, 200),
      }),
    });
    if (!sessionResponse.ok) {
      console.error("Could not create application session:", await sessionResponse.text());
      await supabaseRequest("auth/v1/logout", auth.access_token, { method: "POST" }).catch(() => undefined);
      return res.status(503).json({ error: "Could not start a secure POS session. Please try again." });
    }
    const user = toAppUser(profile);
    const deviceHeader = req.headers["x-device-token"];
    const deviceToken = typeof deviceHeader === "string" ? deviceHeader.trim() : "";
    let device = { status: "UNREGISTERED", deviceId: null as string | null, deviceName: null as string | null, pairingCode: null as string | null };
    if (deviceToken) {
      const deviceHash = createHash("sha256").update(deviceToken).digest("hex");
      const deviceResponse = await supabaseAdminRequest(`rest/v1/device_authorisations?select=id,device_name,status&business_id=eq.${encodeURIComponent(profile.business_id)}&device_token_hash=eq.${deviceHash}&limit=1`);
      const devices = deviceResponse.ok ? await deviceResponse.json() : [];
      if (devices?.[0]) device = { status: devices[0].status, deviceId: devices[0].id, deviceName: devices[0].device_name, pairingCode: null };
    }
    return res.status(200).json({
      token: auth.access_token,
      refreshToken: auth.refresh_token,
      expiresAt: Date.now() + Number(auth.expires_in || 3600) * 1000,
      user,
      device,
    });
  } catch (error) {
    console.error("Supabase login failed:", error);
    return res.status(502).json({ error: "Unable to reach the authentication service." });
  }
}
