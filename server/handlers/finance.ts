import dashboard from "./finance/dashboard.ts";
import expenses from "./finance/expenses.ts";
import reverseExpense from "./finance/reverse-expense.ts";

export default async function handler(req: any, res: any) {
  const segments = Array.isArray(req.query?.segments) ? req.query.segments.map(String) : [];
  if (segments.length === 1 && segments[0] === "dashboard") return dashboard(req, res);
  if (segments.length === 1 && segments[0] === "expenses") return expenses(req, res);
  if (segments.length === 3 && segments[0] === "expenses" && segments[2] === "reverse") {
    req.query.id = segments[1];
    return reverseExpense(req, res);
  }
  return res.status(404).json({ error: "Finance route not found." });
}
