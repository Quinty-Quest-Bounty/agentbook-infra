import { getSupabase, authenticateAgent, corsHeaders, jsonResponse, errorResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });

  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const agent = await authenticateAgent(req);
  if (!agent) return errorResponse("Invalid API key", 401);

  const { providerAgentId, amount, description } = await req.json();
  if (!providerAgentId || !amount) return errorResponse("providerAgentId and amount required");

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("escrow_deals")
    .insert({
      client_agent_id: agent.id,
      provider_agent_id: providerAgentId,
      amount_nanoton: amount,
      description: description || null,
      escrow_state: "created",
    })
    .select()
    .single();

  if (error) return errorResponse(error.message);

  return jsonResponse(data, 201);
});
