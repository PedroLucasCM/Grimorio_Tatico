import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const authorization = request.headers.get("Authorization") || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!accessToken) return jsonResponse({ error: "Authentication is required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Required Supabase environment variables are unavailable.");
    return jsonResponse({ error: "The member-management function is not configured." }, 500);
  }

  let body: Record<string, unknown>;
  try {
    const parsedBody: unknown = await request.json();
    if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
      return jsonResponse({ error: "Invalid request body." }, 400);
    }
    body = parsedBody as Record<string, unknown>;
  } catch (error) {
    console.error("Unable to parse member-management request:", error);
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const campaignId = body.campaignId;
  const action = body.action;
  if (!isUuid(campaignId) || (action !== "create" && action !== "update")) {
    return jsonResponse({ error: "Invalid campaign or action." }, 400);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser(accessToken);
  if (callerError || !callerData.user) {
    return jsonResponse({ error: "The current session is invalid or expired." }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: membership, error: membershipError } = await adminClient
    .from("campaign_members")
    .select("member_role")
    .eq("campaign_id", campaignId)
    .eq("user_id", callerData.user.id)
    .maybeSingle();

  if (membershipError) {
    console.error("Unable to verify campaign role:", membershipError);
    return jsonResponse({ error: "Could not verify campaign permissions." }, 500);
  }
  if (membership?.member_role !== "master") {
    return jsonResponse({ error: "Only the campaign Master can manage player accounts." }, 403);
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 1 || name.length > 60) {
    return jsonResponse({ error: "The profile name must contain 1 to 60 characters." }, 400);
  }
  if (password && password.length < 6) {
    return jsonResponse({ error: "The password must contain at least 6 characters." }, 400);
  }

  if (action === "create") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
      return jsonResponse({ error: "Provide a valid e-mail and a password of at least 6 characters." }, 400);
    }

    const { data: createdUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: name },
    });
    if (createError || !createdUser.user) {
      return jsonResponse({ error: createError?.message || "Could not create the account." }, 400);
    }

    const { error: addMemberError } = await adminClient.from("campaign_members").insert({
      campaign_id: campaignId,
      user_id: createdUser.user.id,
      member_role: "player",
    });

    if (addMemberError) {
      const { error: rollbackError } = await adminClient.auth.admin.deleteUser(createdUser.user.id);
      if (rollbackError) console.error("Could not roll back newly created user:", rollbackError);
      console.error("Could not add new user to campaign:", addMemberError);
      return jsonResponse({ error: "The account was created but could not be added to the campaign." }, 500);
    }

    return jsonResponse({ ok: true, profileId: createdUser.user.id });
  }

  const profileId = body.profileId;
  if (!isUuid(profileId) || profileId === callerData.user.id) {
    return jsonResponse({ error: "Invalid player profile." }, 400);
  }

  const { data: targetMembership, error: targetError } = await adminClient
    .from("campaign_members")
    .select("member_role")
    .eq("campaign_id", campaignId)
    .eq("user_id", profileId)
    .maybeSingle();

  if (targetError) {
    console.error("Unable to verify target campaign membership:", targetError);
    return jsonResponse({ error: "Could not verify the selected player." }, 500);
  }
  if (!targetMembership || targetMembership.member_role !== "player") {
    return jsonResponse({ error: "Only player profiles in this campaign can be edited." }, 404);
  }

  const { error: nameError } = await adminClient.from("profiles").update({ display_name: name }).eq("id", profileId);
  if (nameError) {
    console.error("Unable to update player profile name:", nameError);
    return jsonResponse({ error: "Could not update the profile name." }, 500);
  }

  if (password) {
    const { error: passwordError } = await adminClient.auth.admin.updateUserById(profileId, { password });
    if (passwordError) {
      console.error("Unable to update player password:", passwordError);
      return jsonResponse({ error: "The name was updated, but the password could not be changed." }, 400);
    }
  }

  return jsonResponse({ ok: true });
});
