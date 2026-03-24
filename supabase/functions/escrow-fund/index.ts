import { getSupabase, authenticateAgent, corsHeaders, jsonResponse, errorResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });

  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const agent = await authenticateAgent(req);
  if (!agent) return errorResponse("Invalid API key", 401);

  const { paymentId, txHash } = await req.json();
  if (!paymentId || !txHash) return errorResponse("paymentId and txHash required");

  const supabase = getSupabase();

  // Verify ownership and state
  const { data: deal } = await supabase
    .from("escrow_deals")
    .select()
    .eq("id", paymentId)
    .eq("client_agent_id", agent.id)
    .eq("escrow_state", "created")
    .single();

  if (!deal) return errorResponse("Deal not found or not in created state", 404);

  // Update to funded with x402 proof
  const { data, error } = await supabase
    .from("escrow_deals")
    .update({ escrow_state: "funded", tx_hash: txHash, funded_at: new Date().toISOString() })
    .eq("id", paymentId)
    .select()
    .single();

  if (error) return errorResponse(error.message);

  return jsonResponse(data);
});
