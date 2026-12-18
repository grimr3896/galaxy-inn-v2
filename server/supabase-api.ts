const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

export function configError() {
  return !SUPABASE_URL || !SUPABASE_KEY;
}

export async function supabaseRequest(path: string, token?: string, init: RequestInit = {}) {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error("Supabase server configuration is missing.");
  const headers = new Headers(init.headers);
  headers.set("apikey", SUPABASE_KEY);
  headers.set("Authorization", `Bearer ${token || SUPABASE_KEY}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(`${SUPABASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`, { ...init, headers });
}

export function toAppUser(profile: any) {
  return {
    id: profile.id,
    username: profile.email,
    email: profile.email,
    fullName: profile.full_name,
    roleCode: profile.role_code,
    ownerScope: profile.owner_scope,
  };
}

export async function supabaseAdminRequest(path: string, init: RequestInit = {}) {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new Error("Supabase server admin configuration is missing.");
  const headers = new Headers(init.headers);
  headers.set("apikey", SUPABASE_SECRET_KEY);
  headers.set("Authorization", `Bearer ${SUPABASE_SECRET_KEY}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(`${SUPABASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`, { ...init, headers });
}

export async function requireUserProfile(token: string) {
  const authResponse = await supabaseRequest("auth/v1/user", token);
  if (!authResponse.ok) return null;
  const auth = await authResponse.json();
  const profileResponse = await supabaseRequest(
    `rest/v1/profiles?select=id,business_id,email,full_name,role_code,owner_scope,is_active&id=eq.${encodeURIComponent(auth.id)}&limit=1`,
    token
  );
  const profiles = profileResponse.ok ? await profileResponse.json() : [];
  const profile = profiles?.[0];
  if (!profile || !profile.is_active) return null;
  const sessionResponse = await supabaseRequest(
    `rest/v1/app_sessions?select=id&user_id=eq.${encodeURIComponent(profile.id)}&revoked_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`,
    token
  );
  const sessions = sessionResponse.ok ? await sessionResponse.json() : [];
  if (!sessions?.[0]) return null;
  return profile;
}

export async function requireAdminProfile(token: string) {
  const profile = await requireUserProfile(token);
  if (!profile || !["ADMIN_1", "ADMIN_2"].includes(profile.role_code)) return null;
  return profile;
}
