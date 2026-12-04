'use strict';

// A10 — real-PostgreSQL memory isolation integration tests.
// Run ONLY against a dedicated test database, never the normal npc_game DB.
// Setup example:
//   createdb npc_game_test
//   psql -d npc_game_test -v ON_ERROR_STOP=1 -f database/schema.sql
//   for f in database/migrations/*.sql; do psql -d npc_game_test -v ON_ERROR_STOP=1 -f "$f"; done
//   psql -d npc_game_test -v ON_ERROR_STOP=1 -f database/seed_npcs.sql
//   TEST_DATABASE_URL="postgresql://$(whoami)@localhost:5432/npc_game_test" \
//     node --test tests/integration/memory-isolation.test.js
// Without TEST_DATABASE_URL, this file intentionally skips itself.
// An in-memory LLM stub is used; it makes no paid AI requests.

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { Pool } = require('pg');
const { createApp } = require('../../server/app');

test('A10: facts persist and stay isolated by player, NPC and session',
  { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
    const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
    const oldSecret = process.env.JWT_SECRET;
    const oldGeminiKey = process.env.GEMINI_API_KEY;
    const oldDeepseekKey = process.env.DEEPSEEK_API_KEY;
    let server;
    const suffix = randomBytes(5).toString('hex');
    const usernameA = `a10a_${suffix}`;
    const usernameB = `a10b_${suffix}`;
    const password = 'A10_Test_Password_2026!';
    const observed = [];

    // Tests never call a live Gemini/DeepSeek endpoint.
    process.env.JWT_SECRET = 'local-a10-test-secret-not-for-production';
    delete process.env.GEMINI_API_KEY;
    delete process.env.DEEPSEEK_API_KEY;

    try {
      // Guardrail against accidentally inserting test users into the real game DB.
      const info = await pool.query('SELECT current_database() AS db_name');
      const dbName = info.rows[0].db_name;
      if (!/test/i.test(dbName) && process.env.CI !== 'true') {
        throw new Error(`Refusing to run A10 against non-test database: ${dbName}`);
      }
      if (process.env.DATABASE_URL &&
          process.env.TEST_DATABASE_URL === process.env.DATABASE_URL) {
        throw new Error('TEST_DATABASE_URL must differ from DATABASE_URL');
      }

      const npcs = await pool.query(
        "SELECT slug FROM npc WHERE slug IN ('chef_mario','cashier_bruce')"
      );
      assert.deepEqual(
        npcs.rows.map((row) => row.slug).sort(),
        ['cashier_bruce', 'chef_mario'],
        'Apply the schema, migrations and seed to the test database first'
      );

      const llm = {
        async generate(context) {
          // Record NPC conversation prompts, not fact-extraction prompts.
          if (!context.system.startsWith('You are a fact extractor.')) {
            observed.push(context);
          }

          return {
            text: 'I will remember that.',
            emotion: 'happy',
            provider: 'gemini'
          };
        },
      };

      server = createApp({ pool, llm }).listen(0, '127.0.0.1');
      await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
      });
      const base = `http://127.0.0.1:${server.address().port}`;

      async function request(path, { token, body } = {}) {
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;
        const response = await fetch(base + path, {
          method: body === undefined ? 'GET' : 'POST',
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        return { status: response.status, data: await response.json() };
      }
      async function register(username) {
        const result = await request('/api/register', {
          body: { username, password },
        });
        assert.equal(result.status, 201, JSON.stringify(result.data));
        assert.ok(result.data.token);
        return result.data.token;
      }
      async function login(username) {
        const result = await request('/api/login', {
          body: { username, password },
        });
        assert.equal(result.status, 200, JSON.stringify(result.data));
        assert.ok(result.data.token);
        return result.data.token;
      }
      async function talk(npc, token, message) {
        const result = await request(`/api/npcs/${npc}/talk`, {
          token,
          body: { message },
        });
        assert.equal(result.status, 200, JSON.stringify(result.data));
        assert.equal(result.data.provider, 'gemini');
        return result.data;
      }
      function memoryFor(response, slug) {
        return response.data.memories.find((m) => m.npcId === slug);
      }

      const tokenA = await register(usernameA);
      const tokenB = await register(usernameB);

      await t.test('scenario 5: player fact is recalled on a later turn', async () => {
        await talk('chef_mario', tokenA, 'My name is Avery. My hobby is tennis.');
        const memories = await request('/api/memories', { token: tokenA });
        assert.equal(memories.status, 200);
        assert.equal(memoryFor(memories, 'chef_mario').facts.hobby.toLowerCase(), 'tennis');
        await talk('chef_mario', tokenA, 'Do you remember my hobby?');
        assert.match(observed.at(-1).system, /tennis/i);
      });

      const tokenANew = await login(usernameA);
      await t.test('scenario 7: new login still sees the saved fact', async () => {
        await talk('chef_mario', tokenANew, 'What hobby did I tell you about?');
        assert.match(observed.at(-1).system, /tennis/i);
        const memories = await request('/api/memories', { token: tokenANew });
        assert.equal(memoryFor(memories, 'chef_mario').facts.hobby.toLowerCase(), 'tennis');
      });

      await t.test('scenario 8: another player never sees the first player\'s facts', async () => {
        const before = await request('/api/memories', { token: tokenB });
        assert.deepEqual(before.data.memories, []);
        await talk('chef_mario', tokenB, 'Do you know my hobby?');
        assert.doesNotMatch(observed.at(-1).system, /tennis|avery/i);
        await talk('chef_mario', tokenB, 'My hobby is chess.');
        const after = await request('/api/memories', { token: tokenB });
        assert.equal(memoryFor(after, 'chef_mario').facts.hobby.toLowerCase(), 'chess');
        const stillA = await request('/api/memories', { token: tokenANew });
        assert.equal(memoryFor(stillA, 'chef_mario').facts.hobby.toLowerCase(), 'tennis');
      });

      await t.test('scenario 9: another NPC does not see Chef Mario\'s memories', async () => {
        await talk('cashier_bruce', tokenANew, 'Do you remember my hobby?');
        assert.doesNotMatch(observed.at(-1).system, /tennis|avery/i);
        const memories = await request('/api/memories', { token: tokenANew });
        assert.deepEqual(memoryFor(memories, 'cashier_bruce').facts, {});
        assert.equal(memoryFor(memories, 'chef_mario').facts.hobby.toLowerCase(), 'tennis');
      });

      await t.test('scenario 12 proxy: two logins for one account read the same memories', async () => {
        const otherSession = await login(usernameA);
        const first = await request('/api/memories', { token: tokenANew });
        const second = await request('/api/memories', { token: otherSession });
        assert.deepEqual(first.data.memories, second.data.memories);
      });
    } finally {
      // Stop requests before removing just our uniquely named test users.
      if (server) {
        server.closeAllConnections?.();
        await new Promise((resolve) => server.close(resolve));
      }
      try {
        const idsResult = await pool.query(
          'SELECT player_id FROM player WHERE username = ANY($1::text[])',
          [[usernameA, usernameB]]
        );
        const ids = idsResult.rows.map((row) => row.player_id);
        if (ids.length) {
          await pool.query('DELETE FROM memory_embedding WHERE player_id = ANY($1::int[])', [ids]);
          await pool.query('DELETE FROM player_fact WHERE player_id = ANY($1::int[])', [ids]);
          await pool.query('DELETE FROM npc_relationship WHERE player_id = ANY($1::int[])', [ids]);
          await pool.query('DELETE FROM memory WHERE player_id = ANY($1::int[])', [ids]);
          await pool.query('DELETE FROM player WHERE player_id = ANY($1::int[])', [ids]);
        }
      } finally {
        await pool.end();
        if (oldSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = oldSecret;
        if (oldGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = oldGeminiKey;
        if (oldDeepseekKey === undefined) delete process.env.DEEPSEEK_API_KEY;
        else process.env.DEEPSEEK_API_KEY = oldDeepseekKey;
      }
    }
  });
