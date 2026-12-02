'use strict';
const express = require('express');
const { retrieveMemories, storeEmbedding } = require('../memory/retrieval');
const { buildSystemPrompt } = require('../memory/prompt');
const { extractFacts, saveFacts } = require('../memory/facts');
const { getRelationship, updateRelationship } = require('../memory/relationship');

// All queries are scoped to the authenticated player's numeric ID.
function createMemoryRouter({ pool, requireAuth, llm }) {
  const router = express.Router();
  router.use(requireAuth);

  router.get('/memories', async (req, res, next) => {
    try {
      const playerId = req.player.id;
      const [npcs, facts, relationships] = await Promise.all([
        pool.query(`SELECT DISTINCT n.npc_id, n.slug, n.name
          FROM npc n
          WHERE EXISTS (SELECT 1 FROM memory m WHERE m.npc_id = n.npc_id AND m.player_id = $1)
             OR EXISTS (SELECT 1 FROM player_fact f WHERE f.npc_id = n.npc_id AND f.player_id = $1)
             OR EXISTS (SELECT 1 FROM npc_relationship r WHERE r.npc_id = n.npc_id AND r.player_id = $1)
          ORDER BY n.name`, [playerId]),
        pool.query(`SELECT npc_id, fact_key, fact_value FROM player_fact
          WHERE player_id = $1 ORDER BY created_at ASC, fact_id ASC`, [playerId]),
        pool.query(`SELECT npc_id, relationship_score, relationship_status FROM npc_relationship
          WHERE player_id = $1`, [playerId]),
      ]);
      const result = npcs.rows.map((npc) => {
        const known = {};
        for (const fact of facts.rows) if (fact.npc_id === npc.npc_id) known[fact.fact_key] = fact.fact_value;
        const rel = relationships.rows.find((r) => r.npc_id === npc.npc_id);
        return { npcId: npc.slug, npcName: npc.name, facts: known,
          relationship: rel ? { score: rel.relationship_score, status: rel.relationship_status } : { score: 0, status: 'Neutral' } };
      });
      res.json({ memories: result });
    } catch (err) { next(err); }
  });

  router.post('/npcs/:id/talk', async (req, res, next) => {
    try {
      const message = req.body && req.body.message;
      if (typeof message !== 'string' || !message.trim() || message.length > 500) {
        return res.status(400).json({ error: 'Message must be 1-500 characters' });
      }
      const npcResult = await pool.query(
        'SELECT npc_id, slug, name, role, personality, description FROM npc WHERE slug = $1',
        [req.params.id]
      );
      const npc = npcResult.rows[0];
      if (!npc) return res.status(404).json({ error: 'Unknown NPC' });
      const playerId = req.player.id;
      const [recent, facts, relationship] = await Promise.all([
        pool.query(`SELECT player_message, npc_response FROM memory
          WHERE player_id = $1 AND npc_id = $2 ORDER BY created_at DESC, memory_id DESC LIMIT 10`, [playerId, npc.npc_id]),
        pool.query(`SELECT fact_key, fact_value FROM player_fact
          WHERE player_id = $1 AND npc_id = $2 ORDER BY created_at DESC, fact_id DESC LIMIT 30`, [playerId, npc.npc_id]),
        getRelationship({ pool, playerId, npcId: npc.npc_id }),
      ]);
      const uniqueFacts = {};
      for (const fact of facts.rows) if (!(fact.fact_key in uniqueFacts)) uniqueFacts[fact.fact_key] = fact.fact_value;
      // J0: retrieval is optional and must never prevent a conversation.
      let memories = [];
      try {
        memories = await retrieveMemories({ pool, playerId, npcId: npc.npc_id, text: message.trim(), limit: 5 });
      } catch (_) { /* best effort; do not log messages or prompts */ }
      const system = buildSystemPrompt({
        npc, username: req.player.username, facts: uniqueFacts, relationship, memories
      });
      const messages = [];
      for (const m of recent.rows.slice().reverse()) {
        messages.push({ role: 'user', content: m.player_message });
        if (m.npc_response) messages.push({ role: 'assistant', content: m.npc_response });
      }
      messages.push({ role: 'user', content: message.trim() });
      let answer;
      try {
        answer = await llm.generate({ system, messages });
      } catch (err) {
        if (err && err.code === 'LLM_UNAVAILABLE') return res.status(502).json({ error: 'AI service unavailable' });
        throw err;
      }
      // Do not save a reply until the model produces an answer.
      const saved = await pool.query(`INSERT INTO memory (player_id, npc_id, player_message, npc_response)
        VALUES ($1, $2, $3, $4) RETURNING memory_id`,
      [playerId, npc.npc_id, message.trim(), answer.text]);
      const memoryId = saved.rows[0]?.memory_id;

      // J0 placeholders: optional steps must not break an otherwise valid reply.
      try {
        void storeEmbedding({
          pool,
          memoryId,
          playerId,
          npcId: npc.npc_id,
          text: message.trim()
        }).catch(err => {
          console.error('[memory] Embedding storage failed:', err.message);
        });
      } catch (_) { /* best effort */ }
      try {
        const extracted = await extractFacts({ message: message.trim(), reply: answer.text,
          emotion: answer.emotion, llm });
        await saveFacts({ pool, playerId, npcId: npc.npc_id, facts: extracted });
      } catch (_) { /* best effort */ }
      try {
        await updateRelationship({ pool, playerId, npcId: npc.npc_id, emotion: answer.emotion });
      } catch (_) { /* best effort */ }
      res.json({ reply: answer.text, emotion: answer.emotion, provider: answer.provider });
    } catch (err) { next(err); }
  });
  return router;
}

module.exports = { createMemoryRouter };
