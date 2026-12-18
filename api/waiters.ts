type VercelRequest = { method?: string; body?: any; headers: Record<string, string | string[] | undefined>; query: Record<string, string | string[] | undefined> };
type VercelResponse = { status(code: number): VercelResponse; json(body: any): any };
import { requireAdminProfile, requireUserProfile, supabaseRequest } from "../server/supabase-api.ts";

const n = (v: any) => Number(v || 0);
const round = (v: number) => Math.round(v * 100) / 100;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const profile = await requireUserProfile(token);
    if (!profile) return res.status(401).json({ error: "Your POS session has expired. Please sign in again." });
    if (req.method === "GET") {
      const onlyActive = String(req.query.activeOnly || "") === "true";
      const [waitersRes, issuancesRes, settingsRes] = await Promise.all([
        supabaseRequest(`rest/v1/waiters?select=id,waiter_code,full_name,employee_number,phone,employment_status,registered_at&business_id=eq.${encodeURIComponent(profile.business_id)}${onlyActive ? "&employment_status=eq.ACTIVE" : ""}&order=employment_status.asc,full_name.asc`, token),
        supabaseRequest(`rest/v1/waiter_issuances?select=waiter_id,total_amount,paid_amount,returned_amount,adjusted_amount,admin1_total,admin1_settled,admin2_total,admin2_settled,status,issued_at&business_id=eq.${encodeURIComponent(profile.business_id)}`, token),
        supabaseRequest(`rest/v1/business_settings?select=waiter_allow_multiple_open_issuances,waiter_max_outstanding_limit,waiter_allocation_policy,waiter_overdue_hours&business_id=eq.${encodeURIComponent(profile.business_id)}&limit=1`, token),
      ]);
      if (!waitersRes.ok || !issuancesRes.ok) return res.status(502).json({ error: "Could not load waiter accounts." });
      const waiters = await waitersRes.json(), issuances = await issuancesRes.json();
      const settingsRows = settingsRes.ok ? await settingsRes.json() : [];
      const rawSettings = settingsRows?.[0] || {};
      const overdueHours = Math.max(1, n(rawSettings.waiter_overdue_hours) || 24);
      const result = waiters.map((w: any) => {
        const own = issuances.filter((x: any) => x.waiter_id === w.id && x.status !== "REVERSED");
        const sum = (key: string) => own.reduce((v: number, x: any) => v + n(x[key]), 0);
        const outstanding = Math.max(0, round(sum("total_amount") - sum("paid_amount") - sum("returned_amount") - sum("adjusted_amount")));
        const open = own.filter((x: any) => x.status === "OPEN" || x.status === "PARTIAL");
        const oldest = open.map((x: any) => x.issued_at).sort()[0] || null;
        const isOverdue = Boolean(oldest && outstanding > 0.005 && Date.now() - Date.parse(oldest) > overdueHours * 3600000);
        return {
          ...w,
          summary: {
            issuedTotal: round(sum("total_amount")), collectedTotal: round(sum("paid_amount")),
            returnsTotal: round(sum("returned_amount")), adjustmentsTotal: round(sum("adjusted_amount")),
            outstandingBalance: outstanding,
            admin1Outstanding: round(Math.max(0, sum("admin1_total") - sum("admin1_settled"))),
            admin2Outstanding: round(Math.max(0, sum("admin2_total") - sum("admin2_settled"))),
            openIssuancesCount: open.length, oldestOpenIssuedAt: oldest, isOverdue,
          },
        };
      });
      return res.status(200).json({
        waiters: result,
        settings: {
          allowMultipleOpenIssuances: rawSettings.waiter_allow_multiple_open_issuances !== false,
          maxOutstandingLimit: n(rawSettings.waiter_max_outstanding_limit),
          allocationPolicy: rawSettings.waiter_allocation_policy === "PROPORTIONAL" ? "PROPORTIONAL" : "OLDEST_FIRST",
          overdueHours,
        },
      });
    }
    if (req.method === "POST") {
      const admin = await requireAdminProfile(token);
      if (!admin) return res.status(403).json({ error: "Administrator access required." });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const fullName = String(body.fullName || "").trim();
      const employeeNumber = String(body.employeeNumber || "").trim();
      const phone = String(body.phone || "").trim() || null;
      if (!fullName || !employeeNumber) return res.status(400).json({ error: "Waiter name and employee number are required." });
      const waiterCode = `WTR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const response = await supabaseRequest("rest/v1/waiters", token, {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ business_id: admin.business_id, waiter_code: waiterCode, full_name: fullName, employee_number: employeeNumber, phone, employment_status: "ACTIVE", registered_by: admin.id }),
      });
      const rows = response.ok ? await response.json() : null;
      if (!response.ok || !rows?.[0]) return res.status(409).json({ error: "Could not create waiter. Check that the employee number is unique." });
      return res.status(201).json({ waiter: rows[0] });
    }
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("Waiter request failed:", error);
    return res.status(502).json({ error: "Could not process waiter request." });
  }
}
