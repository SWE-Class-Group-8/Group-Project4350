-- Agent Appetite / A7: real-PostgreSQL vector search isolation test
-- Arturo-owned file: database/test_vector_search.sql
-- Requires database/schema.sql, migrations/001_pgvector_embeddings.sql, and pgvector.
-- Run from repository root:
--   psql -d npc_game -v ON_ERROR_STOP=1 -f database/test_vector_search.sql
-- Expected: three PASS notices, then ROLLBACK.
-- All test rows are inserted in a transaction and rolled back; existing data remains unchanged.

\set ON_ERROR_STOP on
BEGIN;

DO $isolation_test$
DECLARE
  player_a INTEGER;
  player_b INTEGER;
  npc_one INTEGER;
  npc_two INTEGER;
  memory_a_one INTEGER;
  memory_a_two INTEGER;
  memory_b_one INTEGER;
  memory_b_two INTEGER;
  query_vector vector(1536);
  match_count INTEGER;
  match_id INTEGER;
BEGIN
  -- Ephemeral test accounts and NPCs. No real users or credentials are touched.
  INSERT INTO player (username, password_hash)
  VALUES ('__vec_test_a_' || pg_backend_pid(), 'test-only-not-a-real-password')
  RETURNING player_id INTO player_a;

  INSERT INTO player (username, password_hash)
  VALUES ('__vec_test_b_' || pg_backend_pid(), 'test-only-not-a-real-password')
  RETURNING player_id INTO player_b;

  INSERT INTO npc (name, role, personality)
  VALUES ('__Vec Test NPC One ' || pg_backend_pid(), 'test', 'test persona')
  RETURNING npc_id INTO npc_one;

  INSERT INTO npc (name, role, personality)
  VALUES ('__Vec Test NPC Two ' || pg_backend_pid(), 'test', 'test persona')
  RETURNING npc_id INTO npc_two;

  -- One conversation for each of the four player/NPC combinations.
  INSERT INTO memory (player_id, npc_id, player_message, npc_response)
  VALUES (player_a, npc_one, 'I like ramen', 'I remember ramen')
  RETURNING memory_id INTO memory_a_one;

  INSERT INTO memory (player_id, npc_id, player_message, npc_response)
  VALUES (player_a, npc_two, 'I like ramen', 'I remember ramen')
  RETURNING memory_id INTO memory_a_two;

  INSERT INTO memory (player_id, npc_id, player_message, npc_response)
  VALUES (player_b, npc_one, 'I like ramen', 'I remember ramen')
  RETURNING memory_id INTO memory_b_one;

  INSERT INTO memory (player_id, npc_id, player_message, npc_response)
  VALUES (player_b, npc_two, 'I like ramen', 'I remember ramen')
  RETURNING memory_id INTO memory_b_two;

  -- Synthetic, normalized 1536-dimensional vector. Identical vectors make
  -- cross-player/cross-NPC leakage easy to detect: all four would match
  -- without both ID filters. No Gemini key or network call is required.
  query_vector := ('[1,' || repeat('0,', 1534) || '0]')::vector(1536);

  INSERT INTO memory_embedding (memory_id, player_id, npc_id, embedding)
  VALUES
    (memory_a_one, player_a, npc_one, query_vector),
    (memory_a_two, player_a, npc_two, query_vector),
    (memory_b_one, player_b, npc_one, query_vector),
    (memory_b_two, player_b, npc_two, query_vector);

  -- Same SQL filtering semantics required for retrieveMemories: BOTH IDs,
  -- including rechecking IDs on the joined memory record.
  SELECT COUNT(*), MIN(m.memory_id)
  INTO match_count, match_id
  FROM memory_embedding AS e
  JOIN memory AS m ON m.memory_id = e.memory_id
  WHERE e.player_id = player_a AND e.npc_id = npc_one
    AND m.player_id = player_a AND m.npc_id = npc_one
    AND (1 - (e.embedding <=> query_vector)) >= 0.55;

  IF match_count <> 1 OR match_id <> memory_a_one THEN
    RAISE EXCEPTION 'FAIL A+NPC1: expected only %, got % rows / id %',
      memory_a_one, match_count, match_id;
  END IF;
  RAISE NOTICE 'PASS: Player A / NPC 1 cannot see other player or NPC memories';

  SELECT COUNT(*), MIN(m.memory_id)
  INTO match_count, match_id
  FROM memory_embedding AS e
  JOIN memory AS m ON m.memory_id = e.memory_id
  WHERE e.player_id = player_b AND e.npc_id = npc_one
    AND m.player_id = player_b AND m.npc_id = npc_one
    AND (1 - (e.embedding <=> query_vector)) >= 0.55;

  IF match_count <> 1 OR match_id <> memory_b_one THEN
    RAISE EXCEPTION 'FAIL B+NPC1: expected only %, got % rows / id %',
      memory_b_one, match_count, match_id;
  END IF;
  RAISE NOTICE 'PASS: Player B / NPC 1 cannot see Player A memories';

  SELECT COUNT(*), MIN(m.memory_id)
  INTO match_count, match_id
  FROM memory_embedding AS e
  JOIN memory AS m ON m.memory_id = e.memory_id
  WHERE e.player_id = player_a AND e.npc_id = npc_two
    AND m.player_id = player_a AND m.npc_id = npc_two
    AND (1 - (e.embedding <=> query_vector)) >= 0.55;

  IF match_count <> 1 OR match_id <> memory_a_two THEN
    RAISE EXCEPTION 'FAIL A+NPC2: expected only %, got % rows / id %',
      memory_a_two, match_count, match_id;
  END IF;
  RAISE NOTICE 'PASS: Player A / NPC 2 cannot see NPC 1 memories';
END;
$isolation_test$;

ROLLBACK;
