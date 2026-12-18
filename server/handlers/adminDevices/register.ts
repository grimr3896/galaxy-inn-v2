import { createHash, randomBytes } from "node:crypto";
type VercelRequest = { method?: string; body?: any };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { configError, supabaseAdminRequest } from "../../supabase-api.ts";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (configError()) return res.status(503).json({ error: "Authentication service is not configured." });
  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  const deviceName = String(body.deviceName || "POS Terminal").trim().slice(0, 100);
  const deviceType = String(body.deviceType || "Web Browser").trim().slice(0, 40);
  const rawToken = randomBytes(32).toString("hex");
  const pairingCode = randomBytes(3).toString("hex").toUpperCase();
  try {
    const profileResponse = await supabaseAdminRequest("rest/v1/profiles?select=business_id&role_code=eq.ADMIN_1&is_active=eq.true&limit=1");
    const profiles = profileResponse.ok ? await profileResponse.json() : [];
    if (!profiles?.[0]?.business_id) return res.status(503).json({ error: "Business setup is incomplete." });
    const insert = await supabaseAdminRequest("rest/v1/device_authorisations", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        business_id: profiles[0].business_id,
        device_token_hash: sha256(rawToken),
        pairing_code_hash: sha256(pairingCode),
        device_name: deviceName || "POS Terminal",
        device_type: deviceType || "Web Browser",
        status: "PENDING",
      }),
    });
    const rows = insert.ok ? await insert.json() : null;
    if (!insert.ok || !rows?.[0]) {
      console.error("Device registration failed:", rows || await insert.text());
      return res.status(503).json({ error: "Could not register this terminal. Please try again." });
    }
    return res.status(201).json({
      deviceToken: rawToken,
      device: { id: rows[0].id, deviceName, deviceType, pairingCode, status: "PENDING" },
    });
  } catch (error) {
    console.error("Device registration failed:", error);
    return res.status(502).json({ error: "Unable to register this terminal." });
  }
}
