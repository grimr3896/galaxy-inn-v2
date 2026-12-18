import login from "./auth/login.ts";
import me from "./auth/me.ts";
import bootstrapStatus from "./auth/bootstrap-status.ts";
import logout from "./auth/logout.ts";
import refresh from "./auth/refresh.ts";

export default async function handler(req: any, res: any) {
  const action = String(req.query?.action || "");
  const routes: Record<string, (req: any, res: any) => any> = {
    login, me, "bootstrap-status": bootstrapStatus, logout, refresh,
  };
  const route = routes[action];
  if (!route) return res.status(404).json({ error: "Authentication route not found." });
  return route(req, res);
}
