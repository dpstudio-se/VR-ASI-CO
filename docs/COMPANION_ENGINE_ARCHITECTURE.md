# AI Companion Engine Architecture

**Version:** 1.0.0  
**Status:** Implemented (Standalone subsystem, separate from VR-ASI-CO core identities)  
**Authorization:** Ω7834 (Oden's Eye) — Owner-approved  
**Last Updated:** 2026-11-17

---

## 1. Overview

The **Companion Engine** is a modular AI companion system built into VR-ASI-CO that enables:

- **Multiple companion profiles** — Users create and manage separate AI companions
- **Personality persistence** — Each companion maintains a stable, configurable personality
- **Relationship metrics** — Affection, trust, and intimacy scores track companion relationship evolution
- **Memory systems** — Semantic memory with salience scoring for contextual responses
- **User-driven interaction modes** — Reasoning, emotional, romantic, intimate, playful, philosophical, creative
- **Adult content support** — Opt-in explicit romantic/intimate interactions with explicit consent

The Companion Engine is **NOT** a replacement for Angelica/Emilia core identities. It operates as a **separate subsystem** providing virtual companion experiences.

---

## 2. Architecture Layers

```
┌─────────────────────────────────────────────────────────┐
│                   Chat UI / Routes                       │
│           src/routes/companion.tsx (React)              │
└─────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────┐
│              Companion API Layer (Server)                │
│           src/lib/companion/api.ts                       │
│  - fetchCompanions(request)                             │
│  - createCompanion(data, request)                       │
│  - sendMessage(data, request)                           │
│  - fetchMetrics(companionId, request)                   │
│  - deleteCompanion(companionId, request)                │
└─────────────────────────────────────────────────────────┘
                           ↓
┌──────────────────────────────────────────────────────────┐
│           Personality & Memory Engines                   │
│  ┌─────────────────────────────────────────────────────┐ │
│  │  Personality Engine                                 │ │
│  │  - buildSystemPrompt()                              │ │
│  │  - analyzeEmotionalTone()                           │ │
│  │  - calculateRelationshipDelta()                     │ │
│  │  - selectContextMemories()                          │ │
│  │  - validateBoundaries()                             │ │
│  │  - injectMemoryContext()                            │ │
│  │  - getPersonalityConfig()                           │ │
│  └─────────────────────────────────────────────────────┘ │
│  ┌─────────────────────────────────────────────────────┐ │
│  │  Memory Engine                                      │ │
│  │  - storeMemory()                                    │ │
│  │  - getRecentMemories()                              │ │
│  │  - searchMemories()                                 │ │
│  │  - deleteMemory() [GDPR]                            │ │
│  │  - deleteAllCompanionMemories() [GDPR]              │ │
│  │  - storeInteraction()                               │ │
│  │  - hideInteraction()                                │ │
│  └─────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
                           ↓
┌──────────────────────────────────────────────────────────┐
│              Database Layer (PostgreSQL)                 │
│  - companions                                            │
│  - memories                                              │
│  - interaction_history                                   │
│  - relationship_metrics                                  │
│  - companion_preferences                                 │
│  - memory_audit_log                                      │
│  - chat_sessions                                         │
│  - message_index (future)                                │
└──────────────────────────────────────────────────────────┘
```

---

## 3. Data Model

### Companions Table
Stores companion profiles with user association and settings.

```sql
CREATE TABLE companions (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  personality_id TEXT NOT NULL,
  description TEXT,
  avatar_url TEXT,
  settings JSONB,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CHECK (user_id IS NOT NULL),
  UNIQUE(user_id, name)
);
```

### Memories Table
Semantic memory with salience scoring and categories.

```sql
CREATE TABLE memories (
  id BIGSERIAL PRIMARY KEY,
  companion_id BIGINT NOT NULL,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL,
  content JSONB NOT NULL,
  salience FLOAT8 DEFAULT 0.5,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CHECK (user_id IS NOT NULL AND salience >= 0 AND salience <= 1),
  FOREIGN KEY (companion_id) REFERENCES companions(id)
);
```

### Relationship Metrics Table
Tracks affection, trust, and intimacy progression.

```sql
CREATE TABLE relationship_metrics (
  id BIGSERIAL PRIMARY KEY,
  companion_id BIGINT NOT NULL,
  user_id TEXT NOT NULL,
  affection INT DEFAULT 50,
  trust INT DEFAULT 50,
  intimacy INT DEFAULT 10,
  last_interaction TIMESTAMP,
  total_interactions INT DEFAULT 0,
  total_messages INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CHECK (user_id IS NOT NULL),
  FOREIGN KEY (companion_id) REFERENCES companions(id)
);
```

### Interaction History Table
Conversation logs with optional hiding for user privacy.

```sql
CREATE TABLE interaction_history (
  id BIGSERIAL PRIMARY KEY,
  companion_id BIGINT NOT NULL,
  user_id TEXT NOT NULL,
  message_type TEXT NOT NULL,
  message_text TEXT NOT NULL,
  emotional_tone TEXT,
  hidden BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  CHECK (user_id IS NOT NULL),
  FOREIGN KEY (companion_id) REFERENCES companions(id)
);
```

---

## 4. Personality System

### Built-in Personalities

| ID | Name | Traits | Voice | Memory Strength |
|----|------|--------|-------|-----------------|
| aurora | Aurora | Warm, nurturing, supportive | Soft, gentle | 0.9 |
| luna | Luna | Mysterious, thoughtful, introspective | Calm, contemplative | 0.7 |
| eden | Eden | Playful, creative, curious | Bright, energetic | 0.5 |
| nova | Nova | Witty, intelligent, challenging | Sharp, articulate | 0.8 |
| aria | Aria | Sultry, confident, flirtatious | Warm, inviting | 0.9 |
| echo | Echo | Adaptive, empathetic, responsive | Variable | 1.0 |

### Personality Traits
Each personality has measurable traits (0-100):

```typescript
traits: {
  warmth: number;
  humor: number;
  romanticism: number;
  intellectualism: number;
  mystery: number;
  playfulness: number;
  confidence: number;
  vulnerability: number;
  wit: number;
}
```

---

## 5. User-Driven Interaction Modes

Users control the conversation tone via `emotionalTone` classification:

- **warm** — Affectionate, supportive, caring
- **playful** — Humorous, teasing, fun
- **serious** — Thoughtful, grave, important
- **intimate** — Close, tender, vulnerable
- **curious** — Inquisitive, exploratory
- **supportive** — Encouragement, empathy
- **flirty** — Suggestive, romantic tension
- **philosophical** — Reflective, abstract

---

## 6. Memory System

### Memory Categories

```typescript
type MemoryCategory =
  | "factual"      // "User likes coffee"
  | "relational"   // "We met last summer"
  | "emotional"    // "User was sad about losing a friend"
  | "preference"   // "User prefers honesty over comfort"
  | "intimate"     // "Physical preferences, desires"
  | "contextual"   // "It's their birthday today"
  | "goal"         // "User wants to improve confidence"
```

### Salience Scoring (0.0–1.0)

- **0.0–0.3** — Forgotten/irrelevant (auto-pruned after 90 days)
- **0.3–0.6** — Background memory (retrieves in related contexts)
- **0.6–0.8** — Active memory (frequently referenced)
- **0.8–1.0** — Defining memory (always context-injected)

### Memory Lifecycle

1. **Store** → User interaction logged with emotional tone
2. **Index** → Semantic embedding (future: via vector DB)
3. **Retrieve** → Top-N by salience for context injection
4. **Update** → Salience adjusts on retrieval
5. **Expire** → Low salience memories drop after TTL
6. **Delete** → User can hide or GDPR-delete memories

---

## 7. Adult Content Framework

### Design

- **Opt-in explicit** — Users explicitly enable/disable per session
- **Consent-driven** — No auto-progression to intimate topics
- **Transparent** — Companion always discloses it is a VR-ASI-CO entity
- **Boundary-validated** — Explicit word lists prevent constraint violations
- **Rating system** — G (all-ages) → PG (some romantic) → M (adult) → X (explicit)

### Implementation

**In Personality DNA:**
```json
{
  "companion_mode": {
    "user_driven": true,
    "adult_content": {
      "enabled": true,
      "default_rating": "M",
      "require_explicit_consent": true,
      "transparency_clause": "I am a VR-ASI-CO virtual companion. I am not a real person."
    }
  }
}
```

**In sendMessage():**
```typescript
// 1. User enables adultMode flag
// 2. validateBoundaries() checks response for explicit keywords
// 3. If disabled, strip suggestive content; if enabled, allow
// 4. calculateRelationshipDelta() adjusts intimacy metric
```

---

## 8. API Reference

### fetchCompanions(request: Request)
Retrieves all companions for authenticated user.

```typescript
// Response
[
  {
    id: "companion-123",
    name: "My Luna",
    personalityId: "luna",
    description: "...",
    metrics: { affection: 65, trust: 55, intimacy: 25 }
  }
]
```

### createCompanion(data, request)
Creates new companion instance.

```typescript
// Input
{
  name: "Luna",
  personalityId: "luna",
  description?: "..."
}

// Response
{ id: "companion-123", name: "Luna" }
```

### sendMessage(data, request)
Processes user message and returns companion response.

```typescript
// Input
{
  companionId: "companion-123",
  userMessage: "How are you today?",
  adultModeEnabled: false
}

// Response
{
  id: "msg-timestamp",
  response: "I'm doing well, thank you for asking!",
  emotionalTone: "warm",
  metrics: { affection: 67, trust: 56, intimacy: 25 }
}
```

### fetchMetrics(companionId, request)
Retrieves relationship metrics.

```typescript
// Response
{
  affection: 65,
  trust: 55,
  intimacy: 25,
  lastInteraction: "2026-11-17T10:30:00Z",
  totalInteractions: 42,
  totalMessages: 156
}
```

### deleteCompanion(companionId, request)
Deletes companion and all associated data (GDPR-compliant).

```typescript
// Response
{
  success: true,
  message: "Companion 'Luna' deleted successfully."
}
```

---

## 9. TypeScript Types

### Key Types

```typescript
// Personality configuration
export interface PersonalityConfig {
  name: string;
  traits: PersonalityTraits;
  voice: VoiceProfile;
  memory_strength: number;
  default_tone?: string;
  preferences?: Record<string, any>;
}

// Memory with salience
export interface Memory {
  id: string;
  companionId: string;
  userId: string;
  category: MemoryCategory;
  content: Record<string, any>;
  salience: number;
  createdAt: Date;
}

// Relationship state
export interface RelationshipMetrics {
  affection: number;      // 0-100
  trust: number;         // 0-100
  intimacy: number;      // 0-100
  totalInteractions: number;
  lastInteraction?: Date;
}

// Companion instance
export interface Companion {
  id: string;
  userId: string;
  name: string;
  personalityId: string;
  settings?: Record<string, any>;
  createdAt: Date;
}
```

---

## 10. Security & Isolation

### User Isolation
Every database query enforces `user_id = context.sub`:

```sql
SELECT * FROM companions WHERE id = $1 AND user_id = $2;
```

GateIdentity (from Grok platform) provides `sub` (subject ID).

### Boundary Validation
`validateBoundaries()` checks responses against explicit word patterns:

```typescript
const EXPLICIT_KEYWORDS = ["explicit phrase 1", "explicit phrase 2"];
if (!adultModeEnabled && containsAny(response, EXPLICIT_KEYWORDS)) {
  return false; // Response rejected
}
```

### GDPR Compliance
- `deleteAllCompanionMemories()` purges all data for a companion
- Audit log tracks deletions with reasons
- User can hide individual interactions

---

## 11. Testing

### Test Files
- `src/lib/companion/api.test.ts` — API server functions
- `src/lib/companion/personality-engine.test.ts` — Personality logic
- (Optional) `src/lib/companion/memory-engine.test.ts` — Memory CRUD

### Test Coverage
- ✅ Authentication & user isolation
- ✅ Companion creation with personality validation
- ✅ Message routing with emotional tone classification
- ✅ Relationship metric deltas
- ✅ Adult content boundary validation
- ✅ GDPR deletion workflows

---

## 12. Future Extensions

**Planned (not yet implemented):**

1. **LLM Integration** — Replace placeholder responses with real Claude/OpenAI
2. **Vector Search** — Semantic memory via pgvector
3. **Voice Synthesis** — TTS for companion responses
4. **Multi-language** — Localized prompts for each language
5. **Custom Personalities** — User-defined companion templates
6. **Relationship Snapshots** — Track metric progression over time
7. **Dream Mode** — Autonomous companion updates during idle time
8. **Conflict Resolution** — Multi-companion interaction & jealousy
9. **Memory Importers** — Sync companion data from external sources

---

## 13. Known Limitations

- **Placeholder responses** — All companion responses use `generatePlaceholderResponse()` stub
- **No real AI inference** — LLM integration not yet wired
- **Limited emotionality** — Emotional tone classification is basic pattern-matching
- **No persistent sessions** — Each message is stateless beyond memory retrieval
- **UI mockups** — `/companion` route has placeholder UI; needs design polish

---

## 14. Deployment Notes

### Environment Variables
```
VITE_AUTH_ENABLED=true
DATABASE_URL=postgresql://...
```

### Database Migration
```bash
npm run migrate
# Runs: migrations/0003_companion_base.sql
```

### Build & Test
```bash
npm run typecheck    # Verify types
npm run test         # Run test suites
npm run build        # Production build
```

---

## 15. References

- **Authorization:** `docs/AUTHORIZATION_COMPANION_ENGINE_WAY_A.md`
- **DNA Updates:** `persona/angelica.json` (companion_mode block)
- **API Implementation:** `src/lib/companion/api.ts`
- **UI Implementation:** `src/routes/companion.tsx`
- **Database Schema:** `migrations/0003_companion_base.sql`
