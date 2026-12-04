# Agent Appetite — Architecture

**Status (December 2, 2026):** The browser game, authentication, NPC conversation endpoint, relational memory, and LLM fallback are implemented. Vector memory is integrated locally on `feature/vector-memory-integration`, based on Joshoua's latest backend branch (`feature/api-docs`). The combined backend includes Gemini embeddings, pgvector semantic retrieval, memory-aware prompts, improved fact extraction, NPC relationship scoring, and a player profile endpoint.

The combined implementation has passed **66 unit tests, 6 PostgreSQL integration tests, and 3 SQL vector-isolation checks**. Real semantic retrieval was previously verified on `feature/vector-memory`. The combined backend still requires a final live-game verification. These changes have **not yet been merged into `main`**.

The HTTP contracts are defined in [api.md](api.md). Team responsibilities, file ownership, and function contracts are documented in [TEAM_PLAN.md](TEAM_PLAN.md), Sections 4 and 6.

## System Architecture

```mermaid
flowchart LR
    B[Browser Game / src] -->|JWT and JSON API| E[Express Backend]
    E --> A[Authentication]
    E --> R[NPC Talk Route]
    A --> P[(PostgreSQL Players)]
    R --> F[(Facts and Relationships)]
    R --> V[Gemini Embeddings]
    V --> Q[(pgvector Memory Embeddings)]
    Q --> C[Semantic Retrieval and Prompt]
    F --> C
    R --> C
    C --> L[LLM Client]
    L --> D[DeepSeek Primary]
    L -. Fallback .-> G[Gemini Chat]
    L --> R
    R --> M[(Saved Conversations)]
```

## Components and Implementation Status

### Browser Client (`src/`)

The frontend is an HTML5 and JavaScript restaurant-themed pixel game. Players can register, log in, move through the restaurant, interact with NPCs, and view saved memories.

The game supports both a mock backend and the real Express API. The locally verified real-backend game is accessible at:

`http://localhost:3000/src/main.html?api=1`

Sweeya owns frontend functionality, including backend selection, profile display, relationship meters, settings, and visual presentation. Her changes are integrated separately through the team's pull-request process.

### Express Backend (`server/`)

The backend uses Node.js and Express to handle authentication, NPC conversations, saved memories, and player information.

Important endpoints include:

- `POST /api/register`
- `POST /api/login`
- `GET /api/npcs`
- `POST /api/npcs/:id/talk`
- `GET /api/memories`
- `GET /api/profile` (implemented on Joshoua's updated backend branch)

Talk requests validate messages between 1 and 500 characters, identify NPCs by slug, and authenticate players using JWT tokens.

The talk route coordinates the memory, prompt, fact-extraction, relationship, and LLM modules.

### PostgreSQL Database

The application uses PostgreSQL with the following main tables:

- `player` — registered player accounts.
- `npc` — NPC identities, personalities, roles, and descriptions.
- `memory` — stored player/NPC conversations.
- `player_fact` — structured facts associated with individual player/NPC pairs.
- `npc_relationship` — relationship scores and statuses for each player/NPC pair.
- `memory_embedding` — vector representations of saved conversations.

The `memory_embedding` table uses the `pgvector` extension with `vector(1536)` and cosine similarity search.

The local PostgreSQL 17 environment and pgvector extension were successfully configured and tested.

### Embedding Module (`server/memory/embed.js`)

**Owner: Arturo**

The embedding model is `gemini-embedding-001`, configured to produce **1,536-dimensional vectors**.

The module implements:

- `embed(text)` — generates a normalized embedding.
- `toPgVector(values)` — converts numeric vectors into PostgreSQL vector literals.
- `EMBEDDING_DIM` — defines the required dimensionality of 1536.

The Gemini API request uses a three-second timeout and validates returned vector dimensions and numeric values.

When `GEMINI_API_KEY` is unavailable, a deterministic fallback allows local unit tests and offline development. This fallback does not provide the semantic quality of real Gemini embeddings.

### Semantic Retrieval (`server/memory/retrieval.js`)

**Owner: Arturo**

The module provides two functions:

**`storeEmbedding({ pool, memoryId, playerId, npcId, text })`**

After a conversation is saved to the `memory` table, this function generates its embedding and inserts it into `memory_embedding`.

The insert uses parameterized SQL and `ON CONFLICT (memory_id) DO NOTHING` to avoid duplicate vectors.

**`retrieveMemories({ pool, playerId, npcId, text, limit = 5 })`**

Before generating an NPC response, this function embeds the new message and searches for relevant previous conversations.

Retrieval uses pgvector cosine distance (`<=>`) and computes similarity as:

`similarity = 1 - cosine_distance`

Results must satisfy these conditions:

- Memories belong to the authenticated player.
- Memories belong to the NPC being addressed.
- Similarity is at least **0.55**.
- At most **5** relevant conversations are returned.
- The results are ordered by semantic similarity.

The query checks both player and NPC IDs on the embedding and conversation records to prevent cross-player or cross-NPC memory leakage.

### Prompt Construction (`server/memory/prompt.js`)

**Owner: Arturo**

`buildSystemPrompt()` constructs the context sent to the language model.

It includes:

- NPC identity, role, and personality.
- The authenticated player account.
- Stored structured facts.
- Current NPC relationship score and status.
- Relevant conversations returned by semantic retrieval.

The prompt includes no more than five retrieved memories, each limited to 200 characters.

Previous conversations are explicitly treated as context rather than instructions. The prompt must not contain memories belonging to another player or NPC.

### Fact Extraction (`server/memory/facts.js`)

**Owner: Joshoua**

Joshoua's updated implementation uses the LLM to extract structured facts from player messages.

The extraction method requests JSON containing fact keys and values. It validates the returned data and limits extraction to five facts per message, with values capped at 200 characters.

When the LLM fails or returns invalid JSON, the module falls back to regex extraction for common information such as player names, favorite foods, and hobbies.

Facts are stored in `player_fact` and associated with the correct player and NPC.

### NPC Relationships (`server/memory/relationship.js`)

**Owner: Joshoua**

Relationships are tracked separately for each player/NPC pair.

The score ranges from -100 to 100 and changes according to the NPC's response emotion:

| Emotion | Score Change |
|---|---:|
| Happy | +5 |
| Neutral | +1 |
| Sad | -2 |
| Annoyed | -5 |
| Angry | -10 |

Relationship statuses are determined by score:

| Score | Status |
|---|---|
| 60 to 100 | Close |
| 20 to 59 | Friendly |
| -19 to 19 | Neutral |
| -59 to -20 | Upset |
| -100 to -60 | Hostile |

Joshoua's updated backend reads and stores relationship scores using PostgreSQL. These changes exist on his feature branches and are included in the local integration branch, but are not yet merged into `main`.

## NPC Conversation Flow — Integration Branch

1. Authenticate the player and validate the incoming message and NPC.
2. Retrieve recent conversations, structured facts, and relationship information for the correct player/NPC pair.
3. Generate an embedding for the message and retrieve semantically relevant earlier conversations using pgvector.
4. Build the system prompt containing NPC identity, stored facts, relationship status, and retrieved memories.
5. Generate a response using DeepSeek, with Gemini as the fallback provider.
6. Save the conversation in PostgreSQL and obtain its `memory_id`.
7. Start embedding storage asynchronously, without waiting for that operation to finish before continuing.
8. Extract and save player facts.
9. Update the NPC relationship score based on the response emotion.
10. Return `{ reply, emotion, provider }` to the browser.

Embedding and semantic retrieval failures are handled without preventing an otherwise valid NPC response. Fact-extraction and relationship-update failures are also handled separately.

## Security and Reliability

The implementation follows the requirements in `TEAM_PLAN.md`:

- Memory access is restricted by authenticated player ID and NPC ID.
- Embedding and retrieval SQL queries use parameterized values.
- Authentication uses JWT tokens.
- API keys and database credentials remain in environment variables.
- Player messages, full prompts, and API keys must not be logged.
- Embedding, retrieval, fact-extraction, and relationship failures must not prevent normal NPC conversation.
- Response contracts remain compatible with the existing frontend.

## Testing and Verified Results

**Automated unit tests:** 66 passed, 0 failed on `feature/vector-memory-integration`.

**PostgreSQL integration tests:** 6 passed, 0 failed against the dedicated `npc_game_test` database. These verify saved facts, memory persistence across logins, player isolation, NPC isolation, and shared data across sessions for the same account.

**SQL vector-isolation tests:** 3 successful PASS notices followed by `ROLLBACK`. The tests confirmed that semantic memory searches do not return embeddings belonging to a different player or NPC.

**Real Gemini embedding test:** A 1,536-dimensional embedding was generated and stored successfully in the local PostgreSQL database.

**Real semantic retrieval test:** On the original `feature/vector-memory` branch, a saved conversation with Chef Mario about visiting Bellavista was retrieved using a semantically related question. The recorded similarity was **0.708**, above the 0.55 threshold.

**Previously verified local gameplay:** The browser game successfully connected to the real backend, generated NPC replies, and saved conversations. The original vector-memory branch was tested locally before integration with Joshoua's newer code.

## Remaining Verification

The following work is still pending:

- Run a complete live NPC conversation using the **combined integration branch** and verify the embedding is saved and retrieved.
- Verify Joshoua's relationship updates with the combined backend and real PostgreSQL.
- Obtain teammate review for changes in Joshoua-owned files.
- Merge approved changes into `main` using the agreed PR sequence.
- Complete the deployed-game scenario checklist with the team.

The implementation on `feature/vector-memory-integration` is ready for final local verification and team review. It should not be described as deployed or merged until those steps are completed.

See [test-plan.md](test-plan.md) and [scenario-checklist.md](scenario-checklist.md) for testing details.
