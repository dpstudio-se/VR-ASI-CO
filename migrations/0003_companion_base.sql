-- Companion Engine base tables
-- VR-ASI-CO / OdinOS integration
-- 2026-11-17

-- Companion profiles
CREATE TABLE companions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  personality_id TEXT NOT NULL, -- references built-in configs or custom
  description TEXT,
  avatar_url TEXT,
  settings JSONB DEFAULT '{}'::jsonb, -- { warmth, humor, romance, intellect, independence, language, adultRating }
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT companion_user_unique UNIQUE(user_id, name)
);

CREATE INDEX idx_companions_user_id ON companions(user_id);
CREATE INDEX idx_companions_created_at ON companions(created_at);

-- Relationship memories (semantic)
CREATE TABLE memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  companion_id UUID NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  category TEXT NOT NULL, -- "personal", "emotional", "intimate", "factual", "inside_joke"
  content JSONB NOT NULL, -- { date, topic, feeling, context, keywords, ... }
  summary TEXT,
  salience FLOAT DEFAULT 0.5, -- 0-1, importance for recall
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT memory_user_isolation CHECK (user_id = memories.user_id)
);

CREATE INDEX idx_memories_companion_id ON memories(companion_id);
CREATE INDEX idx_memories_user_id ON memories(user_id);
CREATE INDEX idx_memories_category ON memories(category);
CREATE INDEX idx_memories_created_at ON memories(created_at DESC);

-- Interaction history
CREATE TABLE interaction_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  companion_id UUID NOT NULL REFERENCES companions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  message_type TEXT NOT NULL, -- "user", "companion"
  message_text TEXT NOT NULL,
  emotional_tone TEXT, -- inferred: "warm", "playful", "serious", "intimate", "apologetic", ...
  hidden BOOLEAN DEFAULT FALSE, -- user can hide specific messages
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT interaction_user_isolation CHECK (user_id = interaction_history.user_id)
);

CREATE INDEX idx_interaction_history_companion_id ON interaction_history(companion_id);
CREATE INDEX idx_interaction_history_user_id ON interaction_history(user_id);
CREATE INDEX idx_interaction_history_created_at ON interaction_history(created_at DESC);

-- Relationship metrics
CREATE TABLE relationship_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  companion_id UUID NOT NULL REFERENCES companions(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  affection INT DEFAULT 50, -- 0-100
  trust INT DEFAULT 50, -- 0-100
  intimacy INT DEFAULT 10, -- 0-100
  last_interaction TIMESTAMP WITH TIME ZONE,
  total_interactions INT DEFAULT 0,
  total_messages INT DEFAULT 0,
  avg_message_length FLOAT DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT affection_range CHECK (affection >= 0 AND affection <= 100),
  CONSTRAINT trust_range CHECK (trust >= 0 AND trust <= 100),
  CONSTRAINT intimacy_range CHECK (intimacy >= 0 AND intimacy <= 100),
  CONSTRAINT metrics_user_isolation CHECK (user_id = relationship_metrics.user_id),
  CONSTRAINT one_metric_per_companion UNIQUE(companion_id)
);

CREATE INDEX idx_relationship_metrics_companion_id ON relationship_metrics(companion_id);
CREATE INDEX idx_relationship_metrics_user_id ON relationship_metrics(user_id);
CREATE INDEX idx_relationship_metrics_updated_at ON relationship_metrics(updated_at DESC);

-- User companion preferences / settings
CREATE TABLE companion_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  adult_content_enabled BOOLEAN DEFAULT FALSE,
  memory_retention_days INT DEFAULT 365, -- 0 = forever
  auto_delete_conversations BOOLEAN DEFAULT FALSE,
  conversation_summary_enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT one_prefs_per_user UNIQUE(user_id)
);

CREATE INDEX idx_companion_preferences_user_id ON companion_preferences(user_id);

-- Memory deletion audit trail (for GDPR compliance)
CREATE TABLE memory_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
  companion_id UUID REFERENCES companions(id) ON DELETE SET NULL,
  action TEXT NOT NULL, -- "delete_memory", "delete_all_memories", "delete_companion"
  count INT DEFAULT 1, -- number of items deleted
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_memory_audit_log_user_id ON memory_audit_log(user_id);
CREATE INDEX idx_memory_audit_log_created_at ON memory_audit_log(created_at DESC);

-- Trigger: auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_companions_updated_at BEFORE UPDATE ON companions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_memories_updated_at BEFORE UPDATE ON memories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_relationship_metrics_updated_at BEFORE UPDATE ON relationship_metrics
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_companion_preferences_updated_at BEFORE UPDATE ON companion_preferences
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
