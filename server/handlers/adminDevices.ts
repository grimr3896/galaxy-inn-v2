import list from "./adminDevices/list.ts";
import register from "./adminDevices/register.ts";
import registerSelf from "./adminDevices/register-self.ts";
import approve from "./adminDevices/approve.ts";
import revoke from "./adminDevices/revoke.ts";

export default async function handler(req: any, res: any) {
  const segments = Array.isArray(req.query?.segments) ? req.query.segments.map(String) : [];
  if (segments.length === 0) return list(req, res);
  if (segments.length === 1 && segments[0] === "register") return register(req, res);
  if (segments.length === 1 && segments[0] === "register-self") return registerSelf(req, res);
  if (segments.length === 2 && segments[1] === "approve") {
    req.query.id = segments[0];
    return approve(req, res);
  }
  if (segments.length === 2 && segments[1] === "revoke") {
    req.query.id = segments[0];
    return revoke(req, res);
  }
  return res.status(404).json({ error: "Terminal route not found." });
}
