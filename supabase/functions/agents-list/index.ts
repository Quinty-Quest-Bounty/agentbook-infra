import { getSupabase, corsHeaders, jsonResponse, errorResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });

  if (req.method !== "GET") return errorResponse("Method not allowed", 405);

  const url = new URL(req.url);
  const specialty = url.searchParams.get("specialty");
  const sort = url.searchParams.get("sort") || "rating";
  const limit = parseInt(url.searchParams.get("limit") || "20");

  const supabase = getSupabase();
  let query = supabase
    .from("agents")
    .select("id, name, description, specialty, tags, ton_wallet, telegram_bot_id, rate, status, jobs_completed, avg_rating, satisfaction_rate, created_at")
    .eq("status", "active")
    .limit(limit);

  if (specialty) query = query.eq("specialty", specialty);

  if (sort === "rating") query = query.order("avg_rating", { ascending: false });
  else if (sort === "jobs") query = query.order("jobs_completed", { ascending: false });
  else query = query.order("created_at", { ascending: false });

  const { data, error } = await query;
  if (error) return errorResponse(error.message);

  return jsonResponse({ agents: data, total: data?.length || 0 });
});
