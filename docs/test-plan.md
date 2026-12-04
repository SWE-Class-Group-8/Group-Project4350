# Agent Appetite — Test Plan

**Status: December 2, 2026**

This document records the testing progress of Agent Appetite, including automated unit tests, PostgreSQL integration tests, vector-memory isolation checks, and the remaining end-to-end scenarios.

The combined backend was tested locally on `feature/vector-memory-integration`, based on Joshoua's latest backend branch. These changes are not yet merged into `main`.

Testing responsibilities and scenarios follow [TEAM_PLAN.md](TEAM_PLAN.md), Sections 7 and 9.

## Automated Test Commands

### Unit Tests

```bash
GEMINI_API_KEY= npm test
```

**Latest result:** 66 tests passed, 0 failed.

The command runs `node --test tests/*.test.js` and verifies authentication, NPC behavior, LLM fallback, memory logic, embedding functions, semantic retrieval, prompt construction, and frontend logic.

### PostgreSQL Integration Tests (A10)

Use the separate `npc_game_test` database:

```bash
GEMINI_API_KEY= \
TEST_DATABASE_URL="postgresql://$(whoami)@localhost:5432/npc_game_test" \
node --test tests/integration/memory-isolation.test.js
```

**Latest result:** 6 tests passed, 0 failed.

These tests use real PostgreSQL tables and a fake LLM. They do not require paid API calls.

The fake LLM may produce an invalid-JSON warning during fact extraction, because it returns regular dialogue instead of JSON. Joshoua's extraction implementation handles this by falling back to regex extraction.

### SQL Vector Isolation Tests (A7)

```bash
psql -d npc_game_test -v ON_ERROR_STOP=1 \
  -f database/test_vector_search.sql
```

**Latest result:** 3 PASS notices followed by `ROLLBACK`.

The SQL script creates temporary players, NPCs, conversations, and vectors inside a transaction. The transaction is rolled back after verification.

These tests must not be run against the production database.

## Verified Test Results

| Test | Result | Status |
|---|---|---|
| Unit and API tests | 66 passed, 0 failed | Passed locally |
| Deterministic embedding fallback | 1536 dimensions, reproducible output | Passed locally |
| Gemini embedding API | HTTP 200, 1536 dimensions, normalized vector | Passed previously |
| pgvector embedding insertion | Vector successfully saved to PostgreSQL | Passed previously |
| Semantic retrieval similarity threshold | Cutoff of 0.55 enforced | Passed |
| Top-k retrieval limit | Maximum of 5 memories | Passed |
| Prompt memory trimming | Maximum of 200 characters per memory | Passed |
| SQL player/NPC isolation | 3 PASS notices and ROLLBACK | Passed locally |
| A10 PostgreSQL integration | 6 tests passed, 0 failed | Passed locally |
| Real semantic memory lookup | Bellavista memory retrieved at 0.708 similarity | Passed on original vector branch |
| Combined live NPC semantic retrieval | End-to-end test on new integration branch | Pending |
| Combined relationship score persistence | Real database verification | Pending |
| Deployed game and 13 scenarios | Full team scenario run | Pending |

## A7 — Vector Memory Tests

The vector-memory implementation is tested using `tests/memory-vector.test.js`, `tests/memory-a7.test.js`, and `database/test_vector_search.sql`.

The tests verify:

- Vector embeddings use 1536 dimensions.
- PostgreSQL vector literals are correctly formatted.
- Invalid embeddings are rejected.
- Missing memory IDs skip embedding storage.
- Embedding inserts use parameterized SQL.
- Retrieval returns no more than five memories.
- Results below 0.55 similarity are excluded.
- Similarity equal to 0.55 is included.
- Empty search results return an empty array.
- The prompt includes relevant memory context while preserving its original instructions.
- The same player interacting with different NPCs does not leak memories between them.
- Different players cannot retrieve one another's stored vectors.

These unit and SQL checks passed on the integration branch.

## A10 — PostgreSQL Memory Integration Tests

**Date:** December 2, 2026

**Database:** `npc_game_test`

**Test file:** `tests/integration/memory-isolation.test.js`

**Result:** 6 tests passed, 0 failed.

The tests use the real database schema with an Express application and a fake LLM.

### Scenario 5 — Recall Stored Facts

A player tells Chef Mario their hobby. The hobby is stored in PostgreSQL and appears in later conversation context.

**Result:** Passed.

### Scenario 7 — Persistence Across Sessions

The player logs in again using a new authentication token. Previously saved facts remain available.

**Result:** Passed.

### Scenario 8 — Player Memory Isolation

Two different players interact with the same NPC. Player B cannot access Player A's stored facts or prompt context.

**Result:** Passed.

### Scenario 9 — NPC Memory Isolation

The same player interacts with Chef Mario and Cashier Bruce. Information told to Chef Mario is not exposed to Cashier Bruce.

**Result:** Passed.

### Scenario 12 — Same Account Across Sessions

Two authenticated sessions belonging to the same account receive identical saved memory data.

**Result:** Passed as a backend proxy test.

This does not establish that the complete desktop/mobile browser scenario has been tested.

The A10 integration tests were successfully rerun after combining Arturo's vector-memory modules with Joshoua's updated backend logic.

## Real Semantic Retrieval Verification

A previous local test on `feature/vector-memory` verified semantic retrieval using the Gemini embedding API and PostgreSQL.

The player told Chef Mario:

> I visited a village called Bellavista and loved the mountain scenery.

A later semantic query asked:

> Which village did I visit for the mountain scenery?

The `retrieveMemories()` function returned the relevant conversation, with a similarity score of **0.708**.

This confirms the embedding and retrieval logic worked with real Gemini vectors on the original feature branch.

The same end-to-end semantic retrieval behavior still needs final verification after combining the code with Joshoua's updated backend.

## The 13 Agreed Test Scenarios

The scenarios and owners follow `TEAM_PLAN.md`, Section 9.

**Status definitions:**

- **Passed locally:** Verified using local tests or the local backend.
- **Local partial:** Some backend or unit-test evidence exists, but the complete scenario has not been tested.
- **Pending:** Not yet verified in the completed application.

| # | Scenario | Assigned Owners | Current Status |
|---|---|---|---|
| 1 | New player registers and reaches the main menu | Joshoua / Sweeya | Local partial |
| 2 | Existing player logs in and reaches the main menu | Joshoua / Sweeya | Local partial |
| 3 | Player explores the restaurant and starts an NPC conversation | Sweeya | Previously verified locally; deployed run pending |
| 4 | Player introduces themselves and tells the NPC a hobby | Joshoua / Arturo / Sweeya | Local partial |
| 5 | NPC remembers the player's hobby in a later conversation | Joshoua / Arturo / Sweeya | Passed in backend integration test |
| 6 | Multiple conversations change NPC relationship status | Joshoua / Sweeya | Pending combined live verification |
| 7 | Player logs out and back in; NPC still remembers | Arturo / Joshoua / Sweeya | Passed in backend integration test |
| 8 | Player A's memory is hidden from Player B | Arturo | Passed in PostgreSQL tests |
| 9 | NPC A does not know information told only to NPC B | Arturo | Passed in PostgreSQL tests |
| 10 | Wrong password displays an error and permits retry | Joshoua / Sweeya | Local partial |
| 11 | Incorrect order upsets NPC and affects future interactions | Jomari / Joshoua / Sweeya | Pending full integration |
| 12 | Same account on desktop and mobile retains memory | Arturo / Joshoua / Sweeya | Backend proxy passed; real devices pending |
| 13 | Primary LLM fails and Gemini responds successfully | Joshoua / Sweeya | Unit tests passed; deployed run pending |

The final deployed-game results must be entered into [scenario-checklist.md](scenario-checklist.md) with dates, owners, and observations.

## Reliability and Security Checks

The following requirements are included in testing:

**Memory isolation:** Database access must prevent cross-player and cross-NPC memory leakage.

**Nonblocking embeddings:** A failure to generate or store an embedding must not prevent an otherwise valid NPC response.

**Fallback behavior:** If semantic retrieval, fact extraction, or relationship updates fail, the NPC conversation should continue whenever the LLM itself remains available.

**Prompt safety:** Stored conversations are treated as context rather than executable instructions. Retrieved memories must not include another player's private information.

**Credential handling:** API keys and database credentials must remain outside committed source code. Player messages and complete prompts must not be logged.

The unit tests and SQL isolation tests provide partial coverage of these requirements. Final combined live-backend verification remains necessary.

## Remaining Tests Before Team Merge

1. Start the combined backend on the integration branch.
2. Open the real game at `http://localhost:3000/src/main.html?api=1`.
3. Log in and speak with Chef Mario.
4. Verify the conversation is saved in PostgreSQL.
5. Verify a new embedding is created in `memory_embedding`.
6. Ask a semantically related question and verify that `retrieveMemories()` finds the earlier conversation.
7. Verify the NPC relationship score updates and persists.
8. Confirm that NPC conversations continue when embedding storage fails.
9. Run `npm test` again before committing.
10. Review changes against file ownership in `TEAM_PLAN.md`.
11. Obtain Joshoua's review of the necessary changes in `tests/memory-routes.test.js`.
12. Submit the integration branch through the team's agreed pull-request process.

## Release and Review Requirements

Before committing:

```bash
GEMINI_API_KEY= npm test
git diff --check
git status --short
```

The expected unit-test result is 66 tests passing with no failures.

Before merging into `main`:

- Follow the agreed J0 and team integration sequence.
- Request at least one teammate review.
- Keep changes to owned files, except explicitly permitted or reviewed modifications.
- Do not commit API keys, secrets, or local environment files.
- Ensure all tests pass on the final proposed changes.

The project is not considered fully deployed and verified until the team completes the real-backend scenario run and records the results.
