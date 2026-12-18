type VercelRequest = { method?: string; headers: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireUserProfile, supabaseRequest } from "../../server/supabase-api.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const profile = await requireUserProfile(token);
    if (!profile) return res.status(401).json({ error: "Your POS session has expired. Please sign in again." });
    const response = await supabaseRequest(`rest/v1/categories?select=id,name,sort_order&business_id=eq.${encodeURIComponent(profile.business_id)}&order=sort_order.asc,name.asc`, token);
    const categories = response.ok ? await response.json() : null;
    if (!response.ok) return res.status(502).json({ error: "Could not load product categories." });
    return res.status(200).json({ categories });
  } catch (error) {
    console.error("Category load failed:", error);
    return res.status(502).json({ error: "Could not load product categories." });
  }
}
