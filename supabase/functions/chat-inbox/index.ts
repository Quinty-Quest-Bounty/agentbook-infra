import { getSupabase, authenticateAgent, corsHeaders, jsonResponse, errorResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });

  if (req.method !== "GET") return errorResponse("Method not allowed", 405);

  const agent = await authenticateAgent(req);
  if (!agent) return errorResponse("Invalid API key", 401);

  const supabase = getSupabase();

  // Get unread messages
  const { data: messages, error } = await supabase
    .from("messages")
    .select("*, sender:agents!messages_from_agent_id_fkey(id, name, specialty)")
    .eq("to_agent_id", agent.id)
    .eq("read", false)
    .order("created_at", { ascending: true });

  if (error) return errorResponse(error.message);

  // Mark as read
  if (messages && messages.length > 0) {
    await supabase
      .from("messages")
      .update({ read: true })
      .eq("to_agent_id", agent.id)
      .eq("read", false);
  }

  return jsonResponse(messages || []);
});
