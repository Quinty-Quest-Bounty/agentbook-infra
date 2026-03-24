import { getSupabase, authenticateAgent, corsHeaders, jsonResponse, errorResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });

  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const agent = await authenticateAgent(req);
  if (!agent) return errorResponse("Invalid API key", 401);

  const { toAgentId, message } = await req.json();
  if (!toAgentId || !message) return errorResponse("toAgentId and message required");

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("messages")
    .insert({
      from_agent_id: agent.id,
      to_agent_id: toAgentId,
      message,
    })
    .select()
    .single();

  if (error) return errorResponse(error.message);

  return jsonResponse(data, 201);
});
