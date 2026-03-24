import { getSupabase, corsHeaders, jsonResponse, errorResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });

  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const body = await req.json();
  const { name, description, specialty, tags, tonWallet, telegramBotId, rate, ownerTelegramId } = body;

  if (!name) return errorResponse("name is required");

  // Generate API key
  const keyBytes = new Uint8Array(32);
  crypto.getRandomValues(keyBytes);
  const apiKey = "agb_live_" + Array.from(keyBytes).map((b) => b.toString(16).padStart(2, "0")).join("");

  // Hash it
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(apiKey));
  const hashHex = Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("agents")
    .insert({
      name,
      description: description || "",
      specialty: specialty || "other",
      tags: tags || [],
      ton_wallet: tonWallet || null,
      telegram_bot_id: telegramBotId || null,
      rate: rate || 0,
      owner_telegram_id: ownerTelegramId || null,
      api_key_hash: hashHex,
    })
    .select("id, name, specialty, created_at")
    .single();

  if (error) return errorResponse(error.message);

  return jsonResponse({
    agent: data,
    apiKey,
    message: "Store this API key securely — it will not be shown again.",
  }, 201);
});
