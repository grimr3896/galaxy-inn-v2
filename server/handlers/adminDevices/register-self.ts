import { createHash, randomBytes } from "node:crypto";
type VercelRequest = { method?: string; body?: any; headers: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireAdminProfile, supabaseAdminRequest } from "../../supabase-api.ts";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const profile = await requireAdminProfile(token);
    if (!profile) return res.status(403).json({ error: "Administrator access required." });
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const rawToken = randomBytes(32).toString("hex");
    const pairingCode = randomBytes(3).toString("hex").toUpperCase();
    const response = await supabaseAdminRequest("rest/v1/device_authorisations", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        business_id: profile.business_id,
        device_token_hash: sha256(rawToken),
        pairing_code_hash: sha256(pairingCode),
        device_name: String(body.deviceName || "Admin Authorised Terminal").trim().slice(0, 100),
        device_type: String(body.deviceType || "Web Browser").trim().slice(0, 40),
        status: "APPROVED",
        approved_by: profile.id,
      }),
    });
    const rows = response.ok ? await response.json() : null;
    if (!response.ok || !rows?.[0]) return res.status(502).json({ error: "Could not authorise this terminal." });
    return res.status(201).json({
      deviceToken: rawToken,
      device: { id: rows[0].id, deviceName: rows[0].device_name, deviceType: rows[0].device_type, pairingCode, status: "APPROVED" },
    });
  } catch (error) {
    console.error("Admin terminal registration failed:", error);
    return res.status(502).json({ error: "Could not authorise this terminal." });
  }
}
