# Agent Appetite — Test plan

**Status (December 2, 2026).** This page records observed results separately from planned tests. Team scenario numbers and owners follow `TEAM_PLAN.md` Section 9; the tracking worksheet is [scenario-checklist.md](scenario-checklist.md).

## Automated test commands

```bash
npm test
# 58 tests passed, 0 failed, at the last run on feature/vector-memory.

# A7: real pgvector SQL isolation, using a transaction that ROLLBACKs
psql -d npc_game -v ON_ERROR_STOP=1 -f database/test_vector_search.sql

# A10: real PostgreSQL + fake LLM; requires a separate seeded test database
TEST_DATABASE_URL="postgresql://$(whoami)@localhost:5432/npc_game_test" \
  node --test tests/integration/memory-isolation.test.js
```

`npm test` runs `node --test tests/*.test.js`. Integration tests are in `tests/integration/` and must be run explicitly until Jomari adds `npm run test:integration` to `package.json` and CI (M2/M3). **Do not edit `package.json` yourself**; Jomari owns it.

The integration test **skips** when `TEST_DATABASE_URL` is not provided. Use a dedicated test database (for example, `npc_game_test`) with `database/schema.sql`, both migrations and `database/seed_npcs.sql`. The fake LLM makes no external API requests. The test creates uniquely named accounts and removes them afterward. Never point `TEST_DATABASE_URL` at the development or production game database.

## Verified results

| Test | Evidence | Current status |
| --- | --- | --- |
| Standard unit and API tests | `npm test`: 58 passed, 0 failed (55 previous + 3 embedding tests) | **Passed locally** |
| Gemini embed API and formatting | HTTP 200, 1,536 finite dimensions, normalized norm 1.000000 | **Passed locally** |
| Deterministic embedding fallback | 1,536 dimensions, identical input produces identical vector | **Passed locally** |
| Vector insertion | `memory_embedding` row for `memory_id = 3` with `vector_dims = 1536` | **Passed locally** |
| Cosine similarity lookup | Food question matched `memory_id = 3` at similarity 0.6776 | **Passed locally — one-vector check only** |
| A7 database isolation SQL | Three player/NPC isolation `PASS` notices, then `ROLLBACK` | **Passed locally** |
| Existing conversational memory persistence | Mario recalled Alex/tacos after backend restart and new login, HTTP 200 | **Passed locally — relational memory** |
| A10 real-database integration test | `tests/integration/memory-isolation.test.js` | **6/6 passed locally (Dec 2, 2026)** |
| End-to-end vector retrieval through NPC talk route | Requires J0 and A3–A6 | **Not yet implemented/verified** |
| Deployed client and 13-scenario run | Requires frontend/deployment integration | **Not yet reported verified** |

## The 13 agreed scenarios

**Status legend:** *Local partial* means backend/mock evidence exists, but the full deployed game scenario has not been run. Do not mark a deployed scenario **Pass** until the team performs the requested run and records a date.

| # | Scenario | Lead/owner(s) per team plan | Current status |
| --- | --- | --- | --- |
| 1 | Register new player; reach menu | Joshoua / Sweeya | Local partial — auth tests passed; deployed game not run |
| 2 | Existing player logs in; reaches menu | Joshoua / Sweeya | Local partial — auth tests passed; deployed game not run |
| 3 | Explore world and start an NPC conversation | Sweeya | Not run on deployed game |
| 4 | First talk: player introduces name and hobby; NPC acknowledges | Joshoua + Arturo / Sweeya | Local partial — NPC talk verified; complete scenario pending |
| 5 | Later talk recalls hobby from stored information | Joshoua + Arturo / Sweeya | Local partial — A10 verified hobby fact retrieval by the backend; deployed client scenario pending |
| 6 | Repeated talks change NPC attitude | Joshoua / Sweeya | Pending relationship score update |
| 7 | Log out/in; NPC still remembers | Arturo + Joshoua / Sweeya | Local partial — server restart/new token recall and A10 real DB new-login check passed; deployed client pending |
| 8 | Player A data is hidden from Player B | Arturo | Unit/fake-pool + SQL isolation + A10 real DB API test passed; deployed app pending |
| 9 | NPC A's memory is not known by NPC B | Arturo | SQL isolation + A10 real DB API test passed; deployed app pending |
| 10 | Wrong password shows error and allows retry | Joshoua / Sweeya | Local partial — login 401 test passed; client display pending |
| 11 | Wrong order upsets NPC and is remembered after login | Jomari + Joshoua / Sweeya | Pending order and relationship work |
| 12 | Same account on desktop and mobile sees same memory | Arturo + Joshoua / Sweeya | Backend two-login proxy in A10 passed locally; real devices not verified |
| 13 | Primary model fails; Gemini responds; game continues | Joshoua / Sweeya | Unit fallback tests pass; deployed game not run |

## Completed A10 integration checks (Arturo) — December 2, 2026

`tests/integration/memory-isolation.test.js` uses the real PostgreSQL tables with `createApp({ pool, llm })` and a fake, deterministic LLM. It covers:

- Scenario 5: a stored hobby fact appears in a subsequent NPC prompt.
- Scenario 7: a freshly authenticated token sees the same memory.
- Scenario 8: another player never receives that fact or prompt context.
- Scenario 9: another NPC never receives that fact or prompt context.
- Scenario 12 (backend proxy only): two logins for the same account read the same facts; **this is not a real desktop/mobile browser test**.

**Observed A10 result:** 6 tests passed, 0 failed (one parent suite and five scenario subtests). Ran on December 2, 2026, **before Joshoua's J0 merge**, against `npc_game_test`, initialized with schema, migrations, and 3 seeded NPCs. Re-run after J0, A3–A6 and relationship/facts changes land.

## Planned vector-specific checks (A7, A10)

- Unit tests for similarity cutoff **0.55**, top-k limit **5** and prompt block trimming to **200 characters** per memory — **pending the `retrieval.js`/`prompt.js` implementation after J0**.
- SQL isolation fixture already passed for two test players and two NPCs using synthetic, equal-similarity vectors. The query filters by both IDs on the embedding and memory rows.
- Test `retrieveMemories()` directly against multiple saved embeddings, and confirm the actual talk route receives the retrieved memories in its prompt — **pending J0 integration**.
- Confirm degraded embeddings cannot prevent an NPC reply, and ensure that no prompts, messages or API keys are logged — **pending integration verification**.

## Release check

Before committing: run `npm test` and `git diff --check`. Before marking the project demo ready, run all 13 scenarios on the deployed real-backend game, and record pass/fail, owners, date and notes in `docs/scenario-checklist.md`. The team must review and merge the feature branch by pull request.
