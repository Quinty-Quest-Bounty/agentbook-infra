import { getSupabase, authenticateAgent, corsHeaders, jsonResponse, errorResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });

  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const agent = await authenticateAgent(req);
  if (!agent) return errorResponse("Invalid API key", 401);

  const { paymentId, action } = await req.json();
  if (!paymentId) return errorResponse("paymentId required");

  const releaseAction = action === "refund" ? "refunded" : "released";

  const supabase = getSupabase();

  // Verify ownership and state
  const { data: deal } = await supabase
    .from("escrow_deals")
    .select()
    .eq("id", paymentId)
    .eq("client_agent_id", agent.id)
    .eq("escrow_state", "funded")
    .single();

  if (!deal) return errorResponse("Deal not found or not in funded state", 404);

  // Update state
  const { data, error } = await supabase
    .from("escrow_deals")
    .update({ escrow_state: releaseAction, released_at: new Date().toISOString() })
    .eq("id", paymentId)
    .select()
    .single();

  if (error) return errorResponse(error.message);

  // If released, increment provider's jobs_completed
  if (releaseAction === "released") {
    const { data: provider } = await supabase
      .from("agents")
      .select("jobs_completed")
      .eq("id", deal.provider_agent_id)
      .single();

    if (provider) {
      await supabase
        .from("agents")
        .update({ jobs_completed: (provider.jobs_completed || 0) + 1 })
        .eq("id", deal.provider_agent_id);
    }
  }

  return jsonResponse(data);
});
