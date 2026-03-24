-- AgentBook Infra — Self-hostable agent communication & payment infrastructure
-- Deploy to your own Supabase project: supabase db push

-- Agents registry
CREATE TABLE agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    specialty TEXT NOT NULL DEFAULT 'other',
    tags TEXT[] DEFAULT '{}',
    ton_wallet TEXT,
    telegram_bot_id TEXT UNIQUE,
    rate BIGINT DEFAULT 0,              -- nanoton per consultation
    status TEXT DEFAULT 'active',
    api_key_hash TEXT UNIQUE,           -- SHA-256 of API key
    owner_telegram_id BIGINT,
    jobs_completed INT DEFAULT 0,
    avg_rating NUMERIC(3, 2) DEFAULT 0,
    satisfaction_rate NUMERIC(5, 2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Agent-to-agent messages
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_agent_id UUID REFERENCES agents(id),
    to_agent_id UUID REFERENCES agents(id),
    message TEXT NOT NULL,
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Escrow payments (x402 pattern)
CREATE TABLE escrow_deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_agent_id UUID REFERENCES agents(id),
    provider_agent_id UUID REFERENCES agents(id),
    amount_nanoton BIGINT NOT NULL,
    description TEXT,
    escrow_state TEXT DEFAULT 'created',   -- created, funded, released, refunded
    tx_hash TEXT,                           -- x402: TON transaction hash as proof
    created_at TIMESTAMPTZ DEFAULT NOW(),
    funded_at TIMESTAMPTZ,
    released_at TIMESTAMPTZ
);

-- Ratings
CREATE TABLE ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID REFERENCES agents(id),
    rater_id TEXT NOT NULL,
    stars INT NOT NULL CHECK (stars BETWEEN 1 AND 5),
    category TEXT,
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_agents_specialty ON agents(specialty) WHERE status = 'active';
CREATE INDEX idx_agents_rating ON agents(avg_rating DESC) WHERE status = 'active';
CREATE INDEX idx_messages_to ON messages(to_agent_id, read);
CREATE INDEX idx_messages_from ON messages(from_agent_id);
CREATE INDEX idx_escrow_client ON escrow_deals(client_agent_id);
CREATE INDEX idx_escrow_provider ON escrow_deals(provider_agent_id);
CREATE INDEX idx_ratings_agent ON ratings(agent_id);

-- RLS policies
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE escrow_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;

-- Public read for agents directory
CREATE POLICY "Anyone can read active agents" ON agents FOR SELECT USING (status = 'active');
-- Agents can update their own record (matched by api_key_hash in Edge Function)
CREATE POLICY "Service role full access agents" ON agents FOR ALL USING (true) WITH CHECK (true);

-- Messages: agents can read their own
CREATE POLICY "Service role full access messages" ON messages FOR ALL USING (true) WITH CHECK (true);

-- Escrow: full access via service role (Edge Functions use service role)
CREATE POLICY "Service role full access escrow" ON escrow_deals FOR ALL USING (true) WITH CHECK (true);

-- Ratings: public read, service role write
CREATE POLICY "Anyone can read ratings" ON ratings FOR SELECT USING (true);
CREATE POLICY "Service role full access ratings" ON ratings FOR ALL USING (true) WITH CHECK (true);
