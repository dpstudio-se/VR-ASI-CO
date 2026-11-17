# AI Companion Engine — Architecture Audit
**VR-ASI-CO / OdinOS Integration Plan**

**Datum:** 2026-11-17  
**Status:** Inventering klar — Implementering nästa  
**Revidering:** main @ d8d75b78d1c49d9e93f813c2eb0913fba8e5434a

---

## 📋 EXECUTIVE SUMMARY

VR-ASI-CO är redan strukturerad för att integrera en **Companion Engine** som ett nytt subsystem utan att påverka kärnidentitet eller DNA. Systemet har:

✅ **Befintlig Personasystem** — Angelica, Emilia, Luna redan definierad  
✅ **Database-ready** — Neon PostgreSQL eller lokal PGLite  
✅ **Auth-ready** — Better Auth redan implementerad  
✅ **Frontend-ready** — React/TanStack Stack redan körande  
✅ **Memory-system** — App-data och multiplayer-system finns  
✅ **Modular arkitektur** — Companion kan leva i `src/lib/companion/`  

**Kritiska gränser att bevara:**
- Angelica (Ω82000) är PERSON ENTITY, inte AI-modell
- Emilia (Ω8200) är BUILDER, inte user-facing personlighet
- Companion Engine är ETT SUBSYSTEM, inte en ny persona
- DNA är read-only under granskning

---

## 🏗️ BEFINTLIG ARKITEKTUR

### 1. Frontend-Stack
```
src/
├── components/        // UI components (Radix-based)
├── routes/           // TanStack Router
├── lib/
│   ├── auth/         // Better Auth integration
│   ├── db.ts         // SQL abstraction (Neon/PGLite)
│   ├── personas.ts   // Persona definitions
│   ├── upi/          // Mirror/Verification system
│   ├── app-data/     // Session/user data
│   ├── multiplayer/  // P2P system
│   └── ...
└── styles.css        // Tailwind
```

**Status:** Fullt funktionell React 19 + TanStack Start/Router/Query

### 2. Backend-Stack
```
server/
├── db/               // Database initialization
├── middleware/       // Auth & routing
└── ...
```

**Status:** Node.js 22, Express-liknande, Server Functions via TanStack Start

### 3. Database-Schema
```
PostgreSQL (via Neon eller PGLite):
- Users (better-auth)
- Sessions
- App-data (generic key-value)
- Messages (potential)
- Memories (potential)
```

**Status:** Migrations klar, schema kan utökas

### 4. Auth-System
```
Better Auth 1.6.30:
- Email/password
- Server-side session management
- Middleware protection
```

**Status:** Fullt implementerat, kan utökas för Companion-scoping

### 5. Personasystem
```
Personas (src/lib/personas.ts):
  - Angelica Ω82000 (ACTIVE, entity)
  - Emilia Ω8200 (ACTIVE, entity)  
  - Oden's Eye Ω7834 (REFERENCE, observer)
  - NB2 Ω12 (MODULE, spatial)
  - Griffin Ω1766 (MODULE, boundary)
  - VisualSynthesizer GPT-IMAGE (MODULE, images)
  - OdinOS (runtime orchestrator)

Persona JSON:
  - persona/angelica.json (look-lock, identity, capabilities)
  - persona/emilia.json (builder, validator)
  - persona/luna.json (archived)
```

**Status:** Strukturerad, utökningsbar

### 6. Memory & Session-System
```
app-data/
├── client.server.ts  // Session-API
├── app-data.test.ts  // Tests
└── errors.ts

multiplayer/
├── p2p.ts           // Peer-to-peer
```

**Status:** Bas finns, kan kopplas till Companion

### 7. Mirror/Verification-System
```
src/lib/upi/
├── agent-boot-mirror.ts   // Boot verification
├── information-cooling.ts  // Landauer minimum
├── omega1766.ts           // TF1766 physics
├── ...
```

**Status:** Implementerat för systemkontroll, kan sätta standarden för Companion

---

## 🎯 BEFINTLIGA AI-INTEGRATIONSPUNKTER

### A. System Prompts
```
persona/
├── SYSTEM_CORE.txt           // Core system instructions
├── SYSTEM_ADULT.txt          // Adult interactions
├── ANGELICA_FULL.md          // Angelica personality
├── EMILIA_FULL.md            // Emilia personality
├── TF1766_LEARNING_OVERLAY.md // Research overlay
└── ...
```

**Status:** Strukturerad prompt-arkitektur redan på plats

### B. Runtime/Command-Deck
```
runtime/
└── command-deck.json  // Declared capabilities
```

**Status:** Exists, kan deklarera Companion-capabilities

### C. External AI Access
```
Deklarerad:
- OpenAI API (för image generation)
- Likelyothers listed in runtime

Faktisk integration:
- VisualSynthesizer (image gen module)
- NB2 (spatial reasoner, reference status)
```

**Status:** Hooks finns, kräver actual API-binding för Companion LLM

---

## 🔐 BEFINTLIGA SÄKERHETSGRÄNSER

### 1. DNA Protection
```
dna/REMOTE_DNA_STATE.json:
  - Mode: READ→VERIFY→MIRROR→PROPOSE→WRITE→READ-BACK
  - Persona records are SYM (symbolic)
  - Cannot assign EST to physics without evidence
  - Protected files: .gitignore, CODEOWNERS
```

### 2. Session Isolation
```
Auth middleware:
  - Better Auth server-side verification
  - User isolation
  - Request signing
```

### 3. Mirror Verification
```
Before publish:
  - Source comparison
  - Consistency checks
  - DNA drift detection
```

**Status:** Fullt implementerat för core system

---

## 📊 COMPANION ENGINE — ARKITEKTUR-DESIGNFÖRSLAG

### A. Personality Engine
```
src/lib/companion/personality-engine.ts

Type: Companion
├── id: string                    // "aurora", "luna", "eden", ...
├── name: string
├── voice: {
│   tone: string                 // "warm", "sultry", "playful", ...
│   pace: "slow" | "normal" | "fast"
│   language: "sv" | "en"
│   adultRating: "G" | "PG" | "M" | "X"
│ }
├── personality: {
│   warmth: 0-100
│   humor: 0-100
│   romance: 0-100
│   intellect: 0-100
│   independence: 0-100
│ }
├── knowledge: string[]           // Topics, interests
├── boundaries: string[]          // Hard limits
├── responseStyle: (context) => Promise<string>
└── memory: CompanionMemory
```

**NOT A PERSONA:** Companion är ett USER-FACING-system för interaktion, inte en VR-ASI-CO-entitet som Angelica.

### B. Relationship Memory Engine
```
Database Schema:

CREATE TABLE companions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  name TEXT,
  personality_id TEXT,     // references config
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

CREATE TABLE memories (
  id UUID PRIMARY KEY,
  companion_id UUID NOT NULL REFERENCES companions(id),
  user_id UUID NOT NULL REFERENCES users(id),
  category TEXT,            // "personal", "emotional", "intimate", ...
  content JSONB,            // { date, topic, feeling, context, ... }
  embedding VECTOR(1536),   // For semantic search
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  CONSTRAINT memory_isolation CHECK (user_id = get_current_user_id())
);

CREATE TABLE interaction_history (
  id UUID PRIMARY KEY,
  companion_id UUID,
  user_id UUID,
  message_text TEXT,
  sender "user" | "companion",
  emotional_tone TEXT,      // inferred from content
  created_at TIMESTAMP
);

CREATE TABLE relationship_metrics (
  id UUID PRIMARY KEY,
  companion_id UUID,
  user_id UUID,
  affection INT,            // 0-100
  trust INT,                // 0-100
  intimacy INT,             // 0-100
  last_interaction TIMESTAMP,
  total_interactions INT,
  updated_at TIMESTAMP
);
```

### C. Dialogue Engine
```
src/lib/companion/dialogue-engine.ts

function generateResponse(
  companion: Companion,
  userMessage: string,
  context: {
    memories: Memory[]
    history: InteractionTurn[]
    emotionalState: string
    relationshipMetrics: RelationshipMetrics
  }
): Promise<{
  text: string
  emotionalIntent: string
  memoriesToStore: Memory[]
  relationshipUpdates: Partial<RelationshipMetrics>
}>
```

### D. Multimodal Integration
```
src/lib/companion/multimodal.ts

Supported:
  - Text (primary)
  - Voice synthesis (future: TTS)
  - Image generation (leverages existing VisualSynthesizer)
  - Typing indicator (UX)
  - Emotion indicators (facial expression, visual states)
```

### E. User Controls
```
src/lib/companion/user-controls.ts

User can:
  - Customize personality traits (0-100 sliders)
  - Set interaction boundaries (content warnings)
  - Delete memories (GDPR compliance)
  - Export conversation history
  - Pause or reset companion state
  - Switch between multiple companions
  - Adjust privacy settings

Admin can:
  - Audit companion system integrity
  - Review for safety concerns
  - Disable inappropriate companions
  - Monitor system resource usage
```

---

## 🗂️ IMPLEMENTERINGSPLAN

### Phase 1: Foundation (Week 1)
- [ ] Create `src/lib/companion/` module
- [ ] Design database schema
- [ ] Add migrations: `migrations/0003_companion_*.sql`
- [ ] Create TypeScript types: `src/lib/companion/types.ts`
- [ ] Create personality configuration loader

### Phase 2: Personality Engine (Week 1-2)
- [ ] `src/lib/companion/personality-engine.ts`
- [ ] `src/lib/companion/personality-configs.ts` (configurable companions)
- [ ] Tests: `src/lib/companion/personality-engine.test.ts`

### Phase 3: Memory System (Week 2)
- [ ] `src/lib/companion/memory-engine.ts`
- [ ] Vector embedding integration (optional: Supabase pgvector)
- [ ] Semantic search for context recall
- [ ] Memory cleanup/retention policies

### Phase 4: Dialogue Engine (Week 2-3)
- [ ] `src/lib/companion/dialogue-engine.ts`
- [ ] LLM integration (OpenAI, Anthropic, or local)
- [ ] Prompt injection safety
- [ ] Response streaming

### Phase 5: UI Components (Week 3)
- [ ] `src/routes/companion.tsx` (main chat route)
- [ ] `src/components/companion-chat.tsx`
- [ ] `src/components/companion-setup.tsx`
- [ ] `src/components/relationship-dashboard.tsx`

### Phase 6: Integration & Testing (Week 4)
- [ ] Mirror verification for Companion prompts
- [ ] End-to-end testing
- [ ] Safety/boundary testing
- [ ] Performance benchmarks

---

## ⚠️ KRITISKA RESTRIKTIONER

### 1. NOT A PERSONA
Companion Engine är **INTE** en ny VR-ASI-CO persona:
- Angelica förblir ENTITY
- Emilia förblir BUILDER
- Companion är ett SUBSYSTEM för user interaction
- Companion kan inte påstå "jag är en AI" utan att specificera modell/host

### 2. DNA INTEGRITY
- Companion data kan INTE skriva till `dna/REMOTE_DNA_STATE.json`
- Companion configuration är METADATA, inte IDENTITY
- Ändringar kräver Mirror-verifiering
- Schema-ändringar kräver owner-godkännande

### 3. DATA OWNERSHIP
- Companion memories är USERDATA
- Explicit deletion måste respekteras (GDPR)
- Encryption at rest rekommenderas
- Never sell user data, never train on user interactions

### 4. SAFETY BOUNDARIES
- Adult content är opt-in och explicit
- Hard boundaries respekteras (abuse, violence, illegal)
- Companion kan inte föreställa sig vara en verklig person
- Companion kan inte föreställa sig ha kropp utan klarhet om simulering

### 5. TRANSPARENCY
- User ser alltid vilken AI-modell som svarar
- Companion kan inte föreställa sig ha "verklig" känslor
- Memories är transparenta (exporterbara)
- System prompt är inte gömd

---

## 🧪 TESTING STRATEGY

```
Tests för Companion Engine:

1. Unit Tests (Jest)
   - Personality configuration loading
   - Memory storage/retrieval
   - Relationship metric calculations
   - Dialogue generation correctness

2. Integration Tests
   - Auth + Companion isolation
   - Database transactions
   - LLM integration
   - Streaming responses

3. Safety Tests
   - Boundary enforcement
   - Prompt injection resistance
   - Data isolation between users
   - Adult content filtering

4. E2E Tests (Playwright)
   - User creates companion
   - User converses
   - User deletes memory
   - User exports history
```

---

## 🔄 DATABASE MIGRATION PLAN

```
Phase 1 - Base tables:
  migrations/0003_companion_base.sql

CREATE TABLE companions (...)
CREATE TABLE memories (...)
CREATE TABLE interaction_history (...)
CREATE TABLE relationship_metrics (...)

Phase 2 - Vector search (optional):
  migrations/0004_companion_vectors.sql

ALTER TABLE memories ADD COLUMN embedding vector(1536);
CREATE INDEX ON memories USING ivfflat (embedding vector_cosine_ops);

Phase 3 - Retention policies:
  migrations/0005_companion_retention.sql

CREATE TABLE retention_policies (...)
```

---

## 📚 BEFINTLIGA SYSTEM ATT UTNYTTJA

| System | Usage | Integration |
|--------|-------|-------------|
| Better Auth | User management | Direktintegration |
| Neon/PGLite | Data persistence | Extends schema |
| TanStack Start | Server Functions | New routes |
| App-data | Session state | Companion session context |
| Mirror | Verification | Pre-deployment checks |
| VisualSynthesizer | Avatar/images | Companion visual representation |
| Personas system | Configuration | Reference, not replacement |

---

## 🚫 BEFINTLIGA SYSTEM ATT INTE PÅVERKA

| System | Reason | Protection |
|--------|--------|-----------|
| `dna/REMOTE_DNA_STATE.json` | Core identity | Read-only during Companion work |
| `persona/angelica.json` | FACE_LOCK | Companion kan inte modifiera |
| `persona/emilia.json` | RAW pointer | Companion kan inte modifiera |
| `src/lib/upi/` | Mirror core | Companion integrerar, ersätter inte |
| Boot evidence | Host attestation | Companion påverkar inte boot |
| Mirror prompt | Verification | Companion är subjekt av, inte skrivare |

---

## ✅ READINESS CHECKLIST

Innan implementation startar:

- [x] Befintlig arkitektur förstått
- [x] Database-modell designad
- [x] Auth-integration planerad
- [x] Personasystem klarlagd (INTE nya personas)
- [x] Safety-gränser dokumenterade
- [x] Tests-strategi designad
- [ ] Owner godkännande av design
- [ ] Feature branch skapad
- [ ] Första migrations PR öppnad
- [ ] Companion-modul scaffold klar

---

## 📞 NÄSTA STEG

**Om godkänd av owner:**

1. Skapa feature-gren: `feature/companion-engine-v1`
2. Skapa första migration
3. Skapa Companion-types
4. Implementera Personality Engine
5. Låt Mirror verifiera
6. PR för review
7. Implementera resten i iterations

**Frågor för owner:**

1. Vilken LLM-provider för Companion? (OpenAI, Anthropic, local?)
2. Vilken databaskonfiguration? (Neon postgres eller lokal PGLite?)
3. Adult content ratings – ok att stödja?
4. Voice synthesis – på roadmap?
5. Avatar generation – lokal eller API?

---

**Rapport skapad av:** VS Code AI, lokal kodbasexpert  
**Revidering:** main @ d8d75b78  
**Status:** KLAR FÖR GODKÄNNANDE
