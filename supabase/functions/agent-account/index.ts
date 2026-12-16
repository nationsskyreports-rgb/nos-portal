// Edge Function: agent-account
// Called by create-account.html. Sends a "set your password" email to an agent.
// Only emails that exist as an Active row in public.agents get a link.
// If the agent has no login yet, the login is created first (the
// link_agent_on_signup trigger then fills agents.auth_id).
// Deploy with "Verify JWT" turned OFF (the portal calls it before login).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ status: "error", msg: "Method not allowed" }, 405);

  let body: { email?: unknown; redirectTo?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ status: "error", msg: "Invalid request" }, 400);
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const redirectTo = typeof body.redirectTo === "string" ? body.redirectTo : undefined;

  if (!/^[^\s@]+@nationsofsky\.com$/.test(email)) {
    return json({ status: "error", msg: "Only @nationsofsky.com emails are allowed" });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // 1. The email must belong to an Active agent
  const { data: agents, error: agentsErr } = await admin
    .from("agents")
    .select("id, email, status");
  if (agentsErr) {
    return json({ status: "error", msg: "Could not check your email. Please try again." }, 500);
  }
  const agent = (agents ?? []).find(
    (a) => String(a.email ?? "").trim().toLowerCase() === email,
  );
  if (!agent) {
    return json({ status: "error", msg: "This email is not registered. Ask your admin to add you first." });
  }
  if (agent.status !== "Active") {
    return json({ status: "error", msg: "Your account is not active. Please contact your admin." });
  }

  // 2. Create the login if it doesn't exist yet
  let hasLogin = false;
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      return json({ status: "error", msg: "Could not check your account. Please try again." }, 500);
    }
    const users = data?.users ?? [];
    if (users.some((u) => (u.email ?? "").toLowerCase() === email)) {
      hasLogin = true;
      break;
    }
    if (users.length < 200) break;
  }

  if (!hasLogin) {
    const { error: createErr } = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (createErr && !/already/i.test(createErr.message)) {
      return json({ status: "error", msg: "Could not create your account. Please contact your admin." }, 500);
    }
  }

  // 3. Send the set-password email (same email and page as "Forgot password")
  const { error: sendErr } = await admin.auth.resetPasswordForEmail(
    email,
    redirectTo ? { redirectTo } : undefined,
  );
  if (sendErr) {
    const msg = /rate|seconds|too many/i.test(sendErr.message)
      ? "Please wait a minute before requesting another link."
      : "Could not send the email. Please try again.";
    return json({ status: "error", msg });
  }

  return json({ status: "success" });
});
