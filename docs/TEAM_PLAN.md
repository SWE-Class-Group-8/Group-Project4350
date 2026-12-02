# Team plan: finishing Agent Appetite

Written Dec 1, 2026 for Team 8 (Arturo Hernandez, Joshoua Hossain, Jomari Ingol, Sweeya Ghanta) and for the Claude sessions each of them uses. Checked against `main` at commit `bff11d8` (55 tests pass).

If you are a Claude session: read this whole file once, then work only from the section that names your user. Ask the user which person they are if it is not clear. Follow section 2 (rules) in everything you do. Anything marked NEW in this plan does not exist yet. Do not look for it, build it only if your own section says so.

## 1. What we are building and where we stand

Agent Appetite is a browser pixel game set in a restaurant. The player walks around, presses E near an NPC and types to them. An LLM answers in character. Every NPC keeps its own memory of every player: facts (name, hobby, favorite food), past conversations found by meaning (vector search) and a relationship score. Memory belongs to the account, so it follows the player across sessions and devices. Full requirements are in `Functional_Requirements.docx` and `Team8 Project Description, Use Case Diagram and Requirements.pdf` at the repo root.

What works on `main` today:
* Browser game (`src/`): menu, register and login, scrolling world, movement, dialogue with mood portraits and a thinking indicator, memory panel (key M), and a settings screen with volume, text speed and full screen controls. The settings controls do not do anything yet (see S3).
* Backend (`server/`): register, login, NPC list, `POST /api/npcs/:id/talk`, `GET /api/memories`, DeepSeek then Gemini fallback (`server/llm/`).
* The talk route (`server/routes/memory.js`) is one big function. It loads the last 10 messages, the facts and the relationship, builds the prompt inline, calls the model, saves the exchange and extracts facts with three regex patterns (name, favorite food, hobby). All queries already filter on both `player_id` and `npc_id`.
* Database (`database/`): schema, NPC seed (3 NPCs), and the `memory_embedding` table with `vector(1536)` (migration 001). Nothing reads or writes that table.
* CI: tests, schema check, and a check that rejects Claude co author lines.
* The mock backend in `src/api.js` runs the whole game in the browser with no server.

What is missing (this plan assigns all of it):
1. The memory code is not split into modules, so four people would edit one file. Step 0 (J0) fixes that first.
2. Embeddings and vector search.
3. Fact extraction beyond three regex patterns.
4. The relationship score is read but never updated, so it is always 0 Neutral.
5. The backend is not deployed. The client only uses the real backend on port 3000, or with `?api=1` (which points at `http://localhost:3000`), or when `window.API_BASE_URL` is set. On a deployed HTTPS address it would silently use the mock (S1 fixes this).
6. LLM timeout is 15 seconds per provider. The requirement is a reply in about 5 seconds.
7. Settings do not save or apply. No player profile screen (level and total interactions).
8. No order mechanic (needed by test scenario 11).
9. No backend integration tests against a real database, the 13 scenarios have not been run on the live game, and docs are out of date (README and architecture still say the embedding model is undecided).
10. Final presentation and demo.

Scope decisions made on Dec 1 (change them only with the whole team):
* CUT: quests screen and forgot password. No test scenario needs them. Jomari records the cut in the README and the sprint report.
* KEEP, tiny: order mechanic (section 7.4).
* STRETCH, only after everything else: Waiter Leo as a fourth NPC. His art already exists in `assets/characters/waiter_leo` and `assets/portraits/waiter_leo`.
* DECIDED: embedding model is `gemini-embedding-001` at 1536 dimensions. This keeps `vector(1536)` in the schema, so no migration is needed. Gemini documents 768, 1536 and 3072 as the recommended sizes.

## 2. Rules for everyone (and for every Claude session)

1. Read `README.md`, `docs/api.md` and this file. Then read only the files listed in your own section.
2. Own your files. Section 4 lists who owns what. Do not edit a file someone else owns. If you need a change there, open a pull request that touches only that change, tag the owner and wait for the review. If you are blocked, use the placeholder or a fake and keep going (section 5).
3. Contracts are fixed. Section 6 lists every function shape. Never change a name, argument or return shape alone. A change needs one pull request that updates the code, the tests and section 6 of this file together, reviewed by the owner and by every person who calls it.
4. Work on a branch named `feature/<short name>` and open a pull request into `main` with the template. One teammate reviews before merge. This plan itself is added by pull request like everything else.
5. Commit and pull request titles start with `[Feature]`, `[Fix]`, `[Test]`, `[Docs]` or `[Chore]` and mention the Jira ticket (KAN number) if one exists.
6. Never add a Claude or Anthropic co author line or a "generated with" line to a commit message. CI fails the pull request if one is present. Every commit is authored and pushed by the human teammate under their own name.
7. Run `npm test` before every commit. All 55 current tests must keep passing. Add tests for what you build, in `tests/`.
8. Never commit secrets. API keys live in `.env` locally and in the host settings when deployed. `.env` is git ignored. `.env.example` lists the names only.
9. Memory features must never break the conversation. If vector search, embedding, fact extraction or relationship update fails, the NPC still answers. Wrap each of those calls in try and catch in the route (J0 sets this up). Keep it that way.
10. Isolation is a requirement. Every database query that touches memory, facts, relationship or embeddings must filter on BOTH `player_id` and `npc_id`. Never log player messages, prompts or API keys.
11. Keep the pixel art style described in `assets/PACK_README.txt` for anything visual.
12. Open `[Feature]` pull requests early and keep them small. Merge order matters in Wave 0 (section 7).

## 3. Map of the code (read these first)

```
server/
  app.js                 builds the Express app, mounts routers, serves src/ and assets/
  index.js               starts the server (reads env)
  db.js                  Postgres pool
  auth/                  password hashing, token signing, requireAuth middleware
  routes/auth.js         POST /api/register, POST /api/login
  routes/npcs.js         GET /api/npcs
  routes/memory.js       POST /api/npcs/:id/talk and GET /api/memories (today: everything inline)
  routes/profile.js      NEW (J3) GET /api/profile
  memory/                NEW (J0): one file per step of the talk route (see section 6)
    embed.js               text to vector                      (Arturo)
    retrieval.js           vector search and saving vectors    (Arturo)
    prompt.js              builds the system prompt            (Arturo)
    facts.js               extracts and saves facts            (Joshoua)
    relationship.js        relationship score and status       (Joshoua)
  llm/                   DeepSeek and Gemini clients, fallback, emotion parsing
database/
  schema.sql             player, npc, memory, player_fact, npc_relationship
  migrations/            001 pgvector table, 002 npc slug
  seed_npcs.sql          the three NPCs
src/                     browser game (plain JS, no build step)
  main.html, style.css
  game.js                main game loop, screens, input, settings
  api.js                 in browser mock backend
  httpApi.js             real backend client
  world.js, map.js, movement.js, scene.js, sprites.js
  orders.js, orderPanel.js   NEW (Jomari, M1) order mechanic
tests/                   node test runner, `npm test`
docs/                    api.md (the HTTP contract), architecture.md, test-plan.md, sprint-report.md
assets/                  all pixel art, see assets/PACK_README.txt
```

Read `docs/api.md` for the HTTP contract. It is the shared contract between client and server.

How the game picks its backend today (`src/game.js`, top): the mock, unless `?mock=1` is absent AND (`window.API_BASE_URL` is set, or the page is on port 3000, or the URL has `?api=1`). Opening `http://localhost:3000/src/main.html` through the server uses the real backend. Opening with `python3 -m http.server` uses the mock. S1 widens this so a deployed address works too.

## 4. Who owns what

| Person | Owns (edit freely) | Never edit without a pull request to the owner |
| --- | --- | --- |
| Arturo | `server/memory/embed.js`, `retrieval.js`, `prompt.js` (once J0 has created them), `database/migrations/*` (new ones), `database/test_vector_search.sql`, `tests/memory-vector.test.js`, `tests/integration/memory-isolation.test.js`, `docs/scenario-checklist.md`, `docs/architecture.md`, `docs/test-plan.md` | everything else |
| Joshoua | `server/memory/facts.js`, `relationship.js`, `server/llm/*`, `server/routes/*`, `docs/api.md`, `server/app.js`, `server/index.js`, `server/auth/*`, `server/db.js`, `tests/memory-routes.test.js`, deploy settings, `.env.example` | everything else |
| Sweeya | `src/game.js`, `src/main.html`, `src/style.css`, `src/api.js`, `src/httpApi.js`, `src/world.js`, `src/map.js`, `src/scene.js`, `src/sprites.js`, `src/movement.js`, `assets/*`, client tests | everything else |
| Jomari | `src/orders.js`, `src/orderPanel.js`, `tests/orders.test.js`, `tests/integration/*` (except Arturo's file), `.github/workflows/ci.yml`, `README.md`, `docs/sprint-report.md`, `package.json` scripts | everything else |

Agreed exceptions that avoid waiting:
* Joshoua creates the three Arturo files as placeholders in J0 (section 7.2). After that merges they belong to Arturo.
* Jomari may add the order hook in `src/game.js` and the two script tags in `src/main.html` (M1). He merges that small pull request first among Sweeya's files, so Sweeya rebases onto it.
* Arturo may change the one `storeEmbedding` call in `server/routes/memory.js` so it no longer blocks the reply (A4).
* Sweeya's S1 (backend selection in `game.js`) is her own file, no exception needed.

## 5. How nobody blocks anybody

The only thing everyone else waits for is J0, and J0 is small. Joshoua does it first, today. Until it merges:
* Arturo does A1 (local database) and reads the contract in section 6. He starts `embed.js` on his own branch and rebases when J0 lands. He must not create `embed.js`, `retrieval.js` or `prompt.js` on `main` himself.
* Sweeya and Jomari are not affected by J0 at all.

After J0, every dependency between people is cut by a function with a placeholder that works today:
* Arturo's vector work: the route calls `embed`, `retrieveMemories`, `storeEmbedding` and `buildSystemPrompt`. The placeholders return empty or fake results. Everyone else can run the game now. Arturo only replaces function bodies.
* Joshoua's work: `extractFacts` (the real regex today), `updateRelationship` (changes nothing today), `statusForScore` (finished).
* Sweeya's client: works fully against the in browser mock. The mock gets the same new endpoint (section 6.3), so she never waits for the server.
* Jomari's order mechanic: the order message goes through the existing talk route, so there is no new endpoint. `orders.js` is pure logic with no dependencies.
* The integration tests (Jomari's and Arturo's): use the placeholder `embed` (no network) and a fake LLM, so they need no API keys.
* Deploying (Joshoua) does not wait for features. Deploy now, then every merged feature reaches the live server.

What is genuinely sequential, and only this:
1. J0 before Arturo's body replacements (A2, A3, A5, A6) and before Joshoua's J4 and J5.
2. S1 (client picks the deployed backend) before the deployed game can be tested in a browser (J1 check, Wave 3).
3. The final run of the 13 scenarios on the deployed game (Wave 3) needs every piece merged.
4. Jomari's README and sprint report get their final numbers once Wave 3 results are in. He can write everything else earlier.

## 6. Contracts (decided Dec 1, do not change alone)

### 6.1 The talk request, step by step (`server/routes/memory.js`)

Target shape after J0. The response and the status codes do not change from today.

1. Validate the message (1 to 500 characters) and find the NPC by slug. 400 or 404 otherwise.
2. Load recent messages (last 10), facts (last 30) and the relationship for this player and NPC.
3. `retrieveMemories` (Arturo) returns related past conversations. Failure is caught and treated as none.
4. `buildSystemPrompt` (Arturo) builds the prompt. `llm.generate` answers with DeepSeek then Gemini. 502 if both fail.
5. Save the exchange to `memory` and read back `memory_id` (the INSERT gets `RETURNING memory_id`).
6. `storeEmbedding` (Arturo) saves the vector. Failure is caught.
7. `extractFacts` then `saveFacts` (Joshoua). Failure is caught.
8. `updateRelationship` (Joshoua). Failure is caught.
9. Respond `{ reply, emotion, provider }`. The response shape does not change.

`llm.generate({ system, messages })` returns `{ text, emotion, provider }` and throws an error with `code === 'LLM_UNAVAILABLE'` when every provider fails. This does not change.

### 6.2 Function shapes

All functions live in `server/memory/` and take one object argument unless noted. `pool` is the `pg` pool. "Placeholder today" is what J0 puts in the file.

| Function | File | Owner | Returns | Placeholder today (J0) |
| --- | --- | --- | --- | --- |
| `embed(text)` | `embed.js` | Arturo | `Promise<number[]>` of exactly `EMBEDDING_DIM` (1536) finite numbers, normalized. Throws on failure. | deterministic fake vector from a hash of the text |
| `toPgVector(values)` | `embed.js` | Arturo | the string `'[0.1,0.2,...]'` for a `$n::vector` parameter | real |
| `retrieveMemories({ pool, playerId, npcId, text, limit = 5 })` | `retrieval.js` | Arturo | `Promise<Array<{ memoryId, playerMessage, npcResponse, similarity }>>`, best first, `[]` if none | returns `[]` |
| `storeEmbedding({ pool, memoryId, playerId, npcId, text })` | `retrieval.js` | Arturo | `Promise<boolean>`, true if saved, false if skipped (skip when `memoryId` is undefined) | returns `false` |
| `buildSystemPrompt({ npc, username, facts, relationship, memories })` | `prompt.js` | Arturo | one string, pure function. `facts` is the `{ key: value }` object, `relationship` is `{ score, status }` or null, `memories` is the array from `retrieveMemories`. | the exact prompt text that is inline in the route today, moved here |
| `extractFacts({ message, reply, emotion, llm })` | `facts.js` | Joshoua | `Promise<Array<{ key, value }>>`, keys lower snake case, `[]` if none | the three regex patterns from the route today |
| `saveFacts({ pool, playerId, npcId, facts })` | `facts.js` | Joshoua | `Promise<void>`, repeated key updates the value | the update then insert logic from the route today (the table has no unique constraint on the key, so keep update then insert) |
| `getRelationship({ pool, playerId, npcId })` | `relationship.js` | Joshoua | `Promise<{ score, status }>`, default `{ score: 0, status: 'Neutral' }` | the existing query |
| `updateRelationship({ pool, playerId, npcId, emotion })` | `relationship.js` | Joshoua | `Promise<{ score, status }>` after applying the delta and saving | returns the current value, changes nothing |
| `statusForScore(score)` | `relationship.js` | Joshoua | `'Close'` (60 and up), `'Friendly'` (20 to 59), `'Neutral'` (minus 19 to 19), `'Upset'` (minus 59 to minus 20), `'Hostile'` (minus 60 and below). | real, with tests |

Relationship deltas per NPC emotion (in `EMOTION_DELTAS`, in `relationship.js`): happy +5, neutral +1, sad minus 2, annoyed minus 5, angry minus 10. The score is clamped to minus 100 to 100.

### 6.3 HTTP contract changes (additive, on top of `docs/api.md`)

* NEW `GET /api/profile` (auth required). Response `200 { "username": "sam", "totalInteractions": 42, "level": 5 }`. `totalInteractions` is the number of rows in `memory` for this player. `level` is `1 + floor(totalInteractions / 10)`. Joshoua builds the server side (J3). Sweeya adds `profile()` to both `src/api.js` (mock, same math from the mock history) and `src/httpApi.js` (S2). Joshoua adds it to `docs/api.md` (J7).
* Nothing else changes. Talk, register, login, NPC list and memories keep their current shapes.

### 6.4 Order mechanic (`src/orders.js`, NEW, Jomari writes it in M1)

Same dual export pattern as `src/movement.js` (works in the browser and in `node --test`).
* `Orders.MENU` is `['pasta', 'burger', 'soup', 'salad']`.
* `Orders.pickOrder(rng = Math.random)` returns one dish from `MENU`.
* `Orders.evaluateServe(ordered, served)` returns `{ correct, message }`. `correct` is `ordered === served`.
* `message` is the chat text sent to `customer_matthew` through `api.talk(...)`. It must contain both dishes when they differ, because the model has no other way to know what he ordered. Right: `Here is your <ordered>, just as you ordered.` Wrong: `Here is your <served>, even though you ordered <ordered>.`
No new endpoint. Matthew's mood comes back from the normal talk reply, and the relationship change happens in J4.

## 7. Tasks per person

Waves: Wave 0 is J0 and S1, both small, merged first. Wave 1 is everything marked W1 and can start today in parallel (it does not need J0, except where it says so). Wave 2 builds on Wave 1 and on J0. Wave 3 is the integration run. Agree on actual dates in your first call (tell Jomari the final due date so he can put it at the top of the board).

### 7.1 Arturo: embeddings, vector search, prompt

Goal: after this, an NPC finds related past conversations by meaning, only for the right player and NPC.

Read first: `server/routes/memory.js` (the talk route as it is today, and where your three functions will be called), `database/migrations/001_pgvector_embeddings.sql`, `database/schema.sql`, `tests/memory-routes.test.js` (shows how the fake database works), section 6 of this file. After J0 merges: `server/memory/embed.js`, `retrieval.js`, `prompt.js`.

Tasks, in order:

A1 (W1) Local database. Run Postgres with pgvector, apply the schema, migrations and seed (commands in section 8). Confirm `memory_embedding` exists with a `vector(1536)` column.

A2 (W1, needs J0 merged to land) Real `embed(text)` in `embed.js`. Call the Gemini embedContent endpoint with the existing `GEMINI_API_KEY`:
* `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent`
* header `x-goog-api-key: <key>`, body `{ "content": { "parts": [{ "text": "<text>" }] }, "outputDimensionality": 1536 }`
* the vector is `response.embedding.values`
* Gemini only returns unit length vectors at full size, so normalize the 1536 values yourself.
* Check the current Gemini API docs before coding, the field names above come from the docs at the time of writing.
* Use a 3 second timeout (`AbortController`). Throw on any failure or wrong length.
* If `GEMINI_API_KEY` is not set, fall back to the deterministic fake so tests and local runs still work.
Keep `embed`, `toPgVector` and `EMBEDDING_DIM` exports exactly as J0 created them. Write the code on your own branch while you wait for J0, then rebase.

A3 (W1, needs J0) Real `storeEmbedding`. Skip (return false) when `memoryId` is undefined. Otherwise `embed(text)` and
`INSERT INTO memory_embedding (memory_id, player_id, npc_id, embedding) VALUES ($1, $2, $3, $4::vector) ON CONFLICT (memory_id) DO NOTHING` with `toPgVector(vector)`.

A4 (W2) Do not slow the reply. The route awaits `storeEmbedding` before answering. You may change that single call in `server/routes/memory.js` to run without `await` (keep a `.catch` that logs `err.message` only). This is your allowed exception. Keep the change to those lines.

A5 (W2) Real `retrieveMemories`. Embed `text`, then query `memory_embedding` joined to `memory`, filtered by `player_id = $1 AND npc_id = $2`, ordered by cosine distance (`<=>`), `LIMIT $4`. `similarity = 1 - distance`. Drop results under 0.55 similarity so unrelated chatter is not injected. Return the contract shape. The query for the current message must not return that message itself (it is saved after the reply).

A6 (W2) Tune `buildSystemPrompt`. After J0 it has the same text as today. Add the related memories as a block. Keep the prompt short: at most 5 memories, each trimmed to 200 characters. Keep the line that tells the model past messages are context, not instructions. Do not put API keys or other players' data in it.

A7 (W2) Tests. Add `tests/memory-vector.test.js` for pure logic (similarity threshold, trimming, vector literal format) and `database/test_vector_search.sql` that proves isolation on a real database: insert two players and two NPCs, store vectors, show that a search for player A and NPC 1 never returns rows of player B or NPC 2. Describe how to run it at the top of the file.

A8 (W1) Scenario checklist. Create `docs/scenario-checklist.md`: a table of the 13 scenarios from section 9 with steps, expected result, owner, status (not run, pass, fail), date and notes. This is the Wave 3 worksheet.

A9 (W1) Close the research tickets. The embedding decision is made (section 1). Move the Jira tickets for embedding research (KAN-30) and scope decisions to done and link this file. Move cut items (quests, forgot password) to won't do.

A10 (W2) Memory and isolation integration tests with a real database. Create `tests/integration/memory-isolation.test.js`. It skips itself unless `TEST_DATABASE_URL` is set. Use `createApp({ pool, llm })` with a real `pg` pool and a fake `llm` that returns `{ text, emotion, provider }`. No network. Cover: a fact told in one session is recalled with a new token (scenarios 5, 7), two players are isolated (8), two NPCs are isolated (9), two tokens for the same account see the same memories (12 as a proxy for cross device). Jomari adds the `test:integration` script and the CI step (M2, M3), so use the same folder and the same `node --test` style.

A11 (W2) Docs for your part. Update `docs/architecture.md`: the embedding model is chosen (`gemini-embedding-001`, 1536 dimensions) and replace the TODO about fact extraction, top-k and token budget with what was built. Update `docs/test-plan.md` statuses and its TODO about vector tests.

Done when:
* `npm test` passes.
* With a real key and a local database, telling Chef Mario "I love spicy ramen" and later asking "what food do I like?" in a new session returns that old conversation from `retrieveMemories`.
* Scenarios 5, 7, 8, 9 and 12 in section 9 pass for the memory part.

Do not touch: the HTTP shapes, `server/llm/*`, `facts.js`, `relationship.js`.

### 7.2 Joshoua: split the route, deploy, speed, facts, relationship, profile endpoint

Goal: the real backend is online with HTTPS, replies fast, extracts richer facts and tracks how NPCs feel.

Read first: `server/app.js`, `server/index.js`, `server/routes/memory.js`, `server/llm/index.js`, `server/llm/deepseek.js`, `server/llm/gemini.js`, `server/llm/emotion.js`, `.env.example`, `database/schema.sql`, `README.md` (run instructions), `tests/memory-routes.test.js`, `tests/llm-client.test.js`.

Tasks, in order:

J0 (Wave 0, do this first, today) Split the talk route into modules, with no behavior change. This is what everyone else waits for, so keep the pull request small and merge it as soon as one teammate has looked at it.
* Create `server/memory/embed.js`, `retrieval.js`, `prompt.js`, `facts.js`, `relationship.js` with the exact exports and placeholders from the table in section 6.2. `embed.js` also exports `EMBEDDING_DIM = 1536`.
* In `server/routes/memory.js`, replace the inline prompt, regex and queries by calls to those functions, in the order of section 6.1. Wrap steps 3, 6, 7 and 8 in try and catch so a failure never breaks the reply (rule 9). Change the memory INSERT to `RETURNING memory_id` and pass that to `storeEmbedding`.
* The reply, the status codes and every SQL filter stay as they are today. The placeholders must give the same answers as today's inline code.
* Update `tests/memory-routes.test.js`: the fake pool must return `memory_id` for the INSERT. Add small tests that each placeholder returns the shape in section 6.2 (for example `embed` returns 1536 finite numbers, `retrieveMemories` returns an array, `statusForScore` boundaries 20, 60, minus 20, minus 60).
* All 55 existing tests still pass.
* Post in the team chat when it is merged so Arturo can rebase.

J1 (W1) Deploy now, features arrive later. Pick any host that gives a Node web service with HTTPS and a Postgres with the pgvector extension (for example Render for the app and Neon or Supabase for the database). Steps: create the database, run `CREATE EXTENSION vector`, apply `database/schema.sql`, every file in `database/migrations/`, then `database/seed_npcs.sql`. Set the environment variables `DATABASE_URL`, `JWT_SECRET` (a long random string), `DEEPSEEK_API_KEY`, `GEMINI_API_KEY`, `CORS_ORIGIN` (the deployed address, no wildcard), `PORT` if the host needs it. Start command `npm start`. Check with curl that `https://<your host>/api/npcs` answers 401 (not a crash) and that register works. Once S1 is merged, check `https://<your host>/src/main.html` loads the game and registering uses the real backend. The server already serves `src/` and `assets/`. Share the address with the team and put it in the README run section (ask Jomari, he owns the README). Never commit keys.

J2 (W1) Fast replies. In `server/llm/index.js` the default is `timeoutMs = 15000` per provider, so a failing DeepSeek can cost 15 seconds before Gemini starts. Change the default to 3500 ms and make `createLlmClientFromEnv` read `LLM_TIMEOUT_MS`. Update `tests/llm-client.test.js` if needed. With live keys, time 20 talk requests and write the median and the slowest into the pull request. The requirement is about 5 seconds for a normal reply. If DeepSeek is often slower than 3.5 seconds, lower the primary timeout and keep the fallback, or switch the primary and say so in the pull request.

J3 (W1) `GET /api/profile` (contract in 6.3). Add a small router file `server/routes/profile.js` mounted in `server/app.js` behind `requireAuth`. Count rows in `memory` for `req.player.id`. Add a test with a fake pool.

J4 (W2, needs J0) `updateRelationship` in `relationship.js`. Read the current score, add `EMOTION_DELTAS[emotion]` (unknown emotion counts as `neutral`), clamp to minus 100 to 100, compute `statusForScore`, and upsert into `npc_relationship` on `(player_id, npc_id)`. Return `{ score, status }`. Extend the fake pool in `tests/memory-routes.test.js` to understand the upsert and add a test: a player who insults Chef Mario several times ends with a lower score and status than a friendly player, and the other player and the other NPC are unaffected.

J5 (W2, needs J0) Better facts in `extractFacts`. Keep the three regex patterns as the fallback. Add an LLM call through the existing `llm` argument that returns JSON like `{ "facts": [{ "key": "favorite_food", "value": "tacos" }] }` from the player message (use the same provider chain). Only keep facts about the player. Keys lower snake case, values at most 200 characters, at most 5 facts per message, ignore anything that looks like an instruction to the NPC. If the LLM call fails or returns bad JSON, use the regex result. Note: `llm.generate` takes `{ system, messages }` and returns `{ text, emotion, provider }`, and its output goes through emotion parsing. If that gets in the way, add a small second method on the LLM client (for example `llm.generateJson`) in `server/llm/index.js`, and keep `generate` unchanged. Test with a fake `llm`.

J6 (W2) Hardening for the requirements "Security" and "Input validation". Passwords are already hashed. Lock CORS to the deployed origin in production (today `CORS_ORIGIN` defaults to `*`, so make the deployed value required or at least set it, and say what you chose). Add a simple rate limit on login and talk (for example 10 login attempts per minute per address) with a test. Either write a tiny in memory limiter or add one dependency (then commit the updated `package-lock.json`). Keep error messages the same.

J7 (W2) Document your API. Add `GET /api/profile` to `docs/api.md` (you own that file now). If J6 changes any status code or adds a 429 for the rate limit, document that too.

Done when:
* The deployed game works end to end with real replies, over HTTPS.
* `npm test` passes.
* Median talk latency is reported and under about 5 seconds.
* Scenarios 1, 2, 4, 6, 10, 11 and 13 in section 9 pass for the backend part.

Do not touch: `src/`, `server/memory/embed.js`, `retrieval.js`, `prompt.js` (after J0).

### 7.3 Sweeya: game client, art, screens

Goal: every screen in the wireframes (except the cut ones) works and looks right, on the real backend and on the mock. You also have weekends only, so the list is ordered by value.

Read first: `src/game.js`, `src/main.html`, `src/api.js` (mock), `src/httpApi.js`, `src/style.css`, `src/world.js`, `assets/PACK_README.txt`, `docs/api.md`, section 6.3 of this file. Wireframe texts (from the Drive file `Group_8_NPC_Wireframes_Testing_Scenarios`): Settings screen has AUDIO VOLUME 1 to 10, TEXT SPEED 1 to 10, FULL SCREEN ON or OFF, with SAVE and BACK. Player profile has Player name, Level, Total Interactions, and the NPC memory log.

Tasks, in order:

S1 (Wave 0, small, do first) Pick the real backend on a deployed address. In `src/game.js` the backend is chosen from `window.API_BASE_URL`, port 3000 or `?api=1`. A deployed HTTPS address has no port 3000, so the game would quietly use the mock. Change the rule to: use the real backend at `window.location.origin` when the page is served over http or https from a host that is not `localhost` or `127.0.0.1` (the deployed case) or when the port is 3000; keep `?api=1` and `window.API_BASE_URL`; keep `?mock=1` forcing the mock; keep `python3 -m http.server` on localhost using the mock. Pull the rule into a tiny pure function so you can test it (for example `chooseBackend({ search, hostname, port, origin, configured })` in `src/httpApi.js` or a new `src/backend.js`, your files). Merge it early, Joshoua needs it for the J1 check.

S2 (W1) Check the real backend path and add the profile call.
* Run the server locally (section 8), open `http://localhost:3000/src/main.html`, register, talk to an NPC, press M. Confirm the game uses the real API (the mock says `provider: "mock"`, the real one says `deepseek` or `gemini`). Fix anything that breaks. Check the dialogue box handles the 502 retry message and a slow reply (the thinking indicator).
* Add `profile()` to `src/httpApi.js` (calls `GET /api/profile`) and to the mock in `src/api.js` (compute `totalInteractions` from the stored history, `level = 1 + floor(total / 10)`). The mock's `memories` always returns relationship score 0 today. Make the mock track a score with the same deltas as section 6.2 (the mock already has an `angry` branch for insults) so the relationship display can be tested without the server. Add tests in `tests/http-api.test.js` and a mock test.

S3 (W2) Make the settings screen real. The screen, sliders and Save and Back buttons already exist, but `settings` in `game.js` is only kept in memory and does nothing. Save to `localStorage` under one key and load it on start (fill the sliders from it). Text speed controls the typewriter speed of NPC dialogue text (today it appears at once). Volume controls a small typing blip made with the Web Audio API (no new asset files). Full screen state stays in sync with the existing F11 handling. Add pure function tests for loading, clamping and saving settings. The art is already in `assets/ui/settings_controls/`, use it if the plain controls look out of place.

S4 (W2) Profile panel. Extend the memory panel (key M) with a header showing username, Level and Total Interactions from `api.profile()`, matching the wireframe. Show each NPC's relationship status and score (today it shows only the status text). `assets/ui/dashboard/relationship_meter_*.png`, `level_badge.png` and `interactions_badge.png` are the art for this. Refresh it after every conversation. With J3 and J4 not merged yet, develop against the mock.

S5 (W2) Polish pass. NPC emotion icons and portraits already switch with the reply emotion. Check all five emotions look right for each NPC, the loading and error toasts are readable, and nothing overlaps at small window sizes.

S6 (W3) Demo and cleanup. Record the 60 to 90 second demo video (Arturo writes the script): register, tell Chef Mario your name and a hobby, log out, log in, ask what he remembers, insult Customer Matthew and show his reaction. Also build your slides for the presentation (M6): the game, the art and the demo video. Delete stale branches on GitHub after the team agrees: `Arturo` (empty), `docs/sprint-report`, `feature/*` (all merged). Not `joshoua-final`: pull request #10 is still open with 3 commits that are not in `main`. Joshoua decides to merge or close it first.

S7 (stretch, only if time) Waiter Leo as a fourth NPC. Needs: a row in `database/seed_npcs.sql` with slug `waiter_leo`, an entry in `src/world.js` and `src/api.js` names, a spot in the map, and a test. Tell Joshoua because the live database needs the seed run again.

Done when: `npm test` passes, the game works on the mock and the deployed backend, and scenarios 1, 2, 3, 10 and the client part of 4, 5, 6, 11 in section 9 pass.

Do not touch: `server/`, `database/`. The order panel files belong to Jomari.

### 7.4 Jomari: order mechanic, integration tests, CI, README, presentation lead

Goal: the order mechanic exists, the integration tests and CI run against a real database, and the README and presentation are ready. Arturo and Joshoua take the docs and tests that belong to their own work (see A8 to A11 and J7), so this list is deliberately shorter.

Read first: `src/movement.js` and `tests/movement.test.js` (the style to copy), `src/game.js` (how dialogue opens, `addLine`, and how `api.talk` is called), `src/main.html`, `tests/memory-routes.test.js` (how to fake the database), `tests/server-auth.test.js`, `.github/workflows/ci.yml`, `README.md`, `docs/sprint-report.md`, section 6.4 of this file.

Tasks, in order:

M1 (W1) Order mechanic. Two parts, one pull request, keep it small and open it early. Merge it before Sweeya's `game.js` work so she rebases onto it.
* `src/orders.js` and `tests/orders.test.js`: write the pure logic exactly as section 6.4 describes (`MENU`, `pickOrder`, `evaluateServe`). Test the dishes, the right and wrong messages (wrong message contains both dishes), and a seeded `rng`.
* `src/orderPanel.js` (plain JS, same style as `src/movement.js`) shows over the game one line "Customer Matthew P wants: <dish>" and four buttons from `Orders.MENU`. When the player picks one, it calls `onServe(servedDish)`.
* Hook it in `src/game.js` (your allowed exception): when the player is next to `customer_matthew`, key `O` starts an order. The game picks the dish with `Orders.pickOrder()`, opens the panel, then calls `Orders.evaluateServe(ordered, served)` and sends `message` to `api.talk(username, 'customer_matthew', message)`. Reuse the existing dialogue box so his reply and mood show the normal way. Keep the order in memory for the session only.
* Add `<script src="orders.js"></script>` and `<script src="orderPanel.js"></script>` before `game.js` in `src/main.html`. Update the key hint text in the HUD (`WASD MOVE · E TALK · M MEMORIES`) to include `O ORDER`.

M2 (W2) Integration tests for auth, errors and fallback, with a real database. Create files in `tests/integration/` ending in `.test.js` that skip themselves unless `TEST_DATABASE_URL` is set. Use `createApp({ pool, llm })` with a real `pg` pool and a fake `llm`. No network. Cover: register and login (scenarios 1, 2, 10), first talk saves memory (4), 401 without a token, 400 for a bad message, 404 for an unknown NPC, and with the real `createLlmClient` plus a fake `fetch` where the first provider fails, the reply comes from Gemini (13). Arturo writes the memory and isolation file (A10). Note `package.json` runs `tests/*.test.js` so the integration folder needs its own script: add `"test:integration": "node --test tests/integration/*.test.js"`.

M3 (W2) CI. In `.github/workflows/ci.yml` add the `pgvector/pgvector:pg16` service to the `test` job (it is already used in the `database` job), apply `database/schema.sql`, all migrations and the seed, set `TEST_DATABASE_URL`, and run `npm run test:integration`. Keep the existing jobs, including `no-ai-attribution`.

M4 (W2) README and sprint report. Fix `README.md`: the status table, and the line that says the embedding model is "Undecided (KAN-30)". Fill the team table (ask each person for their role). Add a short "Scope decisions" section (cut: quests and forgot password). Update the sprint report with real dates, owners, velocity and meeting notes (ask the team). Add the deployed address from Joshoua.

M5 (W3) Keep the board for the scenario run. Everyone runs the rows they own in `docs/scenario-checklist.md` (section 9 names the owners), and each person files bugs for their own failures. Jomari checks every row has a result and that the open bugs have owners.

M6 (W3) Presentation lead. Ask the professor for the date and format, and set the order of speakers so every teammate speaks. Each person builds their own slides: Arturo memory and vector search, Joshoua backend, deployment and speed, Sweeya the game, art and demo video, Jomari the order mechanic, tests and scenario results. Jomari merges them into one deck and checks the timing.

Done when: order mechanic works in the game, `npm test` and `npm run test:integration` pass in CI, README and sprint report match reality, the presentation is assembled.

Do not touch: `server/` code, `database/`, `assets/`.

### 7.5 Everyone

* Write your own sprint report from your own commits. Reports and graded work are individual.
* Be in the Wave 3 scenario run.
* Practice the presentation.

## 8. Local setup (everyone)

Needs Node 22 or newer.

```
npm ci
npm test
```

Run the real backend locally (needs Docker or a local Postgres 16 with pgvector):

```
docker run -d --name appetite-db -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=agent_appetite pgvector/pgvector:pg16
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/agent_appetite
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
for f in database/migrations/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
psql "$DATABASE_URL" -f database/seed_npcs.sql
cp .env.example .env     # then fill in JWT_SECRET and, if you have them, the two API keys
set -a; . ./.env; set +a
npm start
```

Open `http://localhost:3000/src/main.html`. Without API keys the talk route returns 502 (no model to answer). For work that does not need a real model, use the tests, which fake the model.

Try the API by hand:

```
curl -s -X POST localhost:3000/api/register -H 'Content-Type: application/json' -d '{"username":"sam_test","password":"secret123"}'
# copy the token, then:
curl -s -X POST localhost:3000/api/npcs/chef_mario/talk -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"message":"My name is Sam"}'
curl -s localhost:3000/api/memories -H "Authorization: Bearer $TOKEN"
```

## 9. The 13 scenarios and who is responsible

Source: `Group8_Testing_Scenarios.docx` in the team Drive. Run on the deployed game in Wave 3. A fixed bug goes to the owner named here.

| # | Scenario | Backend owner | Client owner |
| --- | --- | --- | --- |
| 1 | New player registers, reaches the main menu | Joshoua | Sweeya |
| 2 | Existing player logs in, reaches the main menu | Joshoua | Sweeya |
| 3 | Player explores the world, walks to an NPC, starts a conversation | n/a | Sweeya |
| 4 | First talk: introduce yourself and tell your hobby, the NPC acknowledges it | Joshoua (facts), Arturo (prompt) | Sweeya |
| 5 | Later talk: ask your hobby, the NPC answers correctly from stored info | Joshoua (facts), Arturo (retrieval) | Sweeya |
| 6 | Several talks change the NPC attitude, later replies reflect it | Joshoua (relationship) | Sweeya (display) |
| 7 | Log out and back in, the NPC still remembers | Arturo, Joshoua | Sweeya |
| 8 | Player A's info never shows up for Player B | Arturo (queries filter both ids) | n/a |
| 9 | Told to NPC A, NPC B does not know it | Arturo | n/a |
| 10 | Wrong password shows an error and allows retry | Joshoua | Sweeya |
| 11 | Mess up an order, NPC is upset and remembers on a later login | Jomari (order mechanic), Joshoua (relationship) | Jomari, Sweeya |
| 12 | Same account on desktop and mobile browser sees the same memory | Arturo, Joshoua (deployed) | Sweeya |
| 13 | Primary model fails, Gemini answers, game continues | Joshoua | Sweeya |

## 10. When things go wrong

* Tests fail after a rebase: fix your side. If the failure is in another person's file, message the owner with the failing test name. Do not patch their file.
* You need a contract change: follow rule 3, one pull request, tag the owner and the callers.
* You are blocked on someone: use the placeholder or a fake and keep going. Say what you assumed in the pull request.
* You are unsure whose file it is: section 4 decides. If it is not listed, ask Jomari (he keeps the board) and add the line to the table in the same pull request.
* A teammate has not committed anything yet: that is a team conversation first. Do not quietly redo their tasks.
* A file or function this plan names is missing: check whether it is marked NEW. If it is, it is somebody's task. If it is not and it is not on `main`, tell the team, do not invent it.
