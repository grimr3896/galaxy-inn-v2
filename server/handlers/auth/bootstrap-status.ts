import { createHash } from "node:crypto";
type VercelRequest = { method?: string; headers: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { configError, supabaseAdminRequest } from "../../supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  if (configError()) return res.status(503).json({ error: "Authentication service is not configured." });
  try {
    const profileResponse = await supabaseAdminRequest("rest/v1/profiles?select=business_id&role_code=eq.ADMIN_1&is_active=eq.true&limit=1");
    const profiles = profileResponse.ok ? await profileResponse.json() : [];
    const businessId = profiles?.[0]?.business_id;
    if (!businessId) return res.status(200).json({ initialized: false, device: { status: "UNREGISTERED", deviceId: null, deviceName: null, pairingCode: null }, businessName: "POS-GALAXY" });
    const settingsResponse = await supabaseAdminRequest(`rest/v1/business_settings?select=business_name&business_id=eq.${encodeURIComponent(businessId)}&limit=1`);
    const settings = settingsResponse.ok ? await settingsResponse.json() : [];
    const header = req.headers["x-device-token"];
    const rawToken = typeof header === "string" ? header.trim() : "";
    let device = { status: "UNREGISTERED", deviceId: null as string | null, deviceName: null as string | null, pairingCode: null as string | null };
    if (rawToken) {
      const hash = createHash("sha256").update(rawToken).digest("hex");
      const deviceResponse = await supabaseAdminRequest(`rest/v1/device_authorisations?select=id,device_name,status&business_id=eq.${encodeURIComponent(businessId)}&device_token_hash=eq.${hash}&limit=1`);
      const devices = deviceResponse.ok ? await deviceResponse.json() : [];
      if (devices?.[0]) device = { status: devices[0].status, deviceId: devices[0].id, deviceName: devices[0].device_name, pairingCode: null };
    }
    return res.status(200).json({ initialized: true, device, businessName: settings?.[0]?.business_name || "POS-GALAXY" });
  } catch (error) {
    console.error("Bootstrap status failed:", error);
    return res.status(502).json({ error: "Unable to load POS setup status." });
  }
}
