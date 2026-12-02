'use strict';

const { embed, toPgVector } = require('./embed');

const MIN_SIMILARITY = 0.55;

/**
 * A3: save an embedding for a conversation already saved to `memory`.
 * Call this after the memory insert has returned `memory_id`.
 * The route is responsible for catching failures so a reply still succeeds.
 */
async function storeEmbedding({ pool, memoryId, playerId, npcId, text }) {
  if (memoryId === undefined || memoryId === null) return false;

  const vector = await embed(text);
  const result = await pool.query(
    `INSERT INTO memory_embedding
       (memory_id, player_id, npc_id, embedding)
     VALUES ($1, $2, $3, $4::vector)
     ON CONFLICT (memory_id) DO NOTHING`,
    [memoryId, playerId, npcId, toPgVector(vector)]
  );

  return result.rowCount === 1;
}

/**
 * A5: retrieve relevant *older* conversations for exactly one player–NPC pair.
 * Called before the current message is written to `memory`.
 */
async function retrieveMemories({ pool, playerId, npcId, text, limit = 5 }) {
  const count = Number.isInteger(limit) ? Math.max(1, Math.min(limit, 5)) : 5;
  const vector = await embed(text);
  const result = await pool.query(
    `SELECT m.memory_id AS "memoryId",
            m.player_message AS "playerMessage",
            m.npc_response AS "npcResponse",
            1 - (e.embedding <=> $3::vector) AS similarity
       FROM memory_embedding e
       JOIN memory m
         ON m.memory_id = e.memory_id
        AND m.player_id = e.player_id
        AND m.npc_id = e.npc_id
      WHERE e.player_id = $1 AND e.npc_id = $2
        AND m.player_id = $1 AND m.npc_id = $2
      ORDER BY e.embedding <=> $3::vector
      LIMIT $4`,
    [playerId, npcId, toPgVector(vector), count]
  );

  // Apply the team's 0.55 cutoff independently of the database result mapping.
  return result.rows
    .map((row) => ({
      memoryId: row.memoryId,
      playerMessage: row.playerMessage,
      npcResponse: row.npcResponse,
      similarity: Number(row.similarity),
    }))
    .filter((row) => Number.isFinite(row.similarity) && row.similarity >= MIN_SIMILARITY)
    .slice(0, count);
}

module.exports = { storeEmbedding, retrieveMemories };
