# Agent Appetite — Architecture

**Status (December 2, 2026):** The browser game, authentication, NPC conversation endpoint, relational memory and LLM fallback exist. Live NPC dialogue and relational memory persistence have been verified locally. The **vector storage schema is installed and tested locally**, and Arturo's embedding module exists on `feature/vector-memory`; **the J0 refactor and vector retrieval integration have not yet been merged**. Do not describe semantic retrieval as live in the game until that integration is tested.

The HTTP shapes are defined in [api.md](api.md). Team responsibilities and agreed contracts are in `TEAM_PLAN.md`, Sections 4 and 6.

```mermaid
flowchart LR
    B[Browser game / src/] -->|JWT + JSON /api| E[Express backend]
    E --> A[Authentication]
    E --> R[Talk route]
    A --> P[(PostgreSQL: player)]
    R --> F[(memory, player_fact, npc_relationship)]
    R --> C[Prompt and recent history]
    C --> L[LLM client]
    L --> D[DeepSeek primary]
    L -. fallback .-> G[Gemini chat]
    R -. planned after J0 .-> V[Gemini embeddings / 1536 dims]
    V -. planned retrieval and storage .-> Q[(memory_embedding / pgvector)]
    Q -. relevant past turns .-> C
```

## Components and actual status

- **Browser client (`src/`)** — HTML5/JavaScript restaurant game: movement, NPC dialogues, login and memory panel. A browser mock still exists. Running the game through Express at `http://localhost:3000/src/main.html` selects the real API; the deployed selection logic is separately assigned to Sweeya.
- **Express backend (`server/`)** — JWT registration/login, NPC list, `POST /api/npcs/:id/talk`, and `GET /api/memories`. Validates talk messages (1–500 characters) and isolates relational history/facts by authenticated player and NPC.
- **Relational PostgreSQL** — `player`, `npc`, `memory`, `player_fact` and `npc_relationship`. The live route currently reads up to **10** recent conversations and up to **30** saved facts for the correct player–NPC pair; fact extraction currently supports name, favorite food and hobby patterns. Relationship scores are currently read, but automatic score updates remain Joshoua's task.
- **LLM client** — DeepSeek first, then Gemini on error/timeout; returns `{ reply, emotion, provider }`, or HTTP 502 if no configured provider succeeds. The working local Gemini generation model tested in the capstone was `gemini-3.5-flash-lite` (commit `bff11d8`).
- **Vector database** — `database/migrations/001_pgvector_embeddings.sql` creates `memory_embedding` with `embedding vector(1536)`, a foreign key to `memory`, player/NPC foreign keys, a pair index and an HNSW cosine index. The table and indexes were verified in local PostgreSQL 17 with pgvector 0.8.7. The live talk route does **not yet** use vector memory.
- **Embedding model (KAN-30 decision)** — `gemini-embedding-001`, configured for **1,536 dimensions**. This is an actual model selection, not an undecided placeholder. Arturo's `server/memory/embed.js` implements `embed(text)`, `toPgVector(values)` and `EMBEDDING_DIM`, a 3-second deadline, dimensional validation, normalization and a deterministic test fallback when the Gemini API key is absent. A real embedding was inserted and retrieved in the local database independently of the talk route.

## Current talk route (verified)

1. Authenticate the player and validate the message and NPC slug.
2. Retrieve recent conversations, stored facts and the relationship for that player–NPC pair.
3. Build a system prompt with the NPC identity, player's saved facts, relationship and recent history.
4. Call the LLM client for in-character text and emotion; fall back from DeepSeek to Gemini when necessary.
5. Save the exchange in `memory`; extract basic facts from the player's message into `player_fact`.
6. Return `{ reply, emotion, provider }`.

A player told Chef Mario the name **Alex** and favorite food **tacos**. Mario recalled both after a backend restart and a new login. This verified **relational persistence**; it did not yet prove semantic vector retrieval.

## Target vector flow (A2–A6; integration pending J0)

Once Joshoua merges the J0 split, the talk route will call the agreed functions in `server/memory/`:

1. `retrieveMemories({ pool, playerId, npcId, text, limit = 5 })` embeds the new message with `gemini-embedding-001`, searches `memory_embedding` joined to `memory` by cosine distance (`<=>`), filters by **both player ID and NPC ID on both tables**, and excludes similarity below **0.55**.
2. `buildSystemPrompt({ npc, username, facts, relationship, memories })` adds at most **five** retrieved memories, each trimmed to **200 characters**, and preserves the instruction that previous messages are context, **not** instructions.
3. After an LLM reply, the route saves a row in `memory` and passes its returned `memory_id` to `storeEmbedding({ pool, memoryId, playerId, npcId, text })`, which saves the normalized vector using a parameterized SQL query and `ON CONFLICT (memory_id) DO NOTHING`.
4. A4 makes the embedding-write call nonblocking, with errors caught. Embedding, retrieval, facts or relationship failures must **not** prevent the NPC from replying.
5. The separate facts/relationship modules are Joshoua's responsibility. The vector module exports and argument/return shapes must remain exactly as specified in `TEAM_PLAN.md` Section 6.2.

**Security and reliability:** Memory access is always scoped to the authenticated player and NPC. Do not put API keys in code, log prompts/player messages, or let embedding failures break conversations. The embedding fallback is deterministic **test behavior**, not equivalent to real semantic embeddings.

## Testing and known gaps

- Existing automated suite: **58/58 passing** on Arturo's branch at the latest verified run (55 prior tests + 3 new embedding tests).
- Real pgvector SQL isolation fixture: `database/test_vector_search.sql` produced **three PASS notices** and `ROLLBACK`; it uses synthetic vectors and does not call an LLM.
- One real embedding for conversation `memory_id = 3` was saved as a 1,536-dimensional vector. A read-only similarity query for "What is my favorite food?" returned that vector at similarity **0.6776** (threshold 0.55). Only one vector existed for that trial, so ranking multiple memories is not yet validated.
- **A10 verified (December 2, 2026):** `tests/integration/memory-isolation.test.js` passed against a separately created and seeded `npc_game_test` PostgreSQL database: 6/6 Node tests (one parent suite, five scenario subtests: 5, 7, 8, 9, 12 proxy). Used a fake LLM, no external API requests. These verify relational memory/fact isolation and session persistence, **not** integrated semantic vector retrieval or cross-device browser behavior.
- **Still pending:** J0 merge; contracted `retrieval.js` and `prompt.js`; A4 route change; threshold/prompt unit tests; complete frontend/deployment scenario run; vector retrieval demonstrated from the live talk route.

See [test-plan.md](test-plan.md) and [scenario-checklist.md](scenario-checklist.md) for verification details.
