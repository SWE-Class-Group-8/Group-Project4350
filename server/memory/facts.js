'use strict';

async function extractFacts({ message, reply, emotion, llm }) {
  const text = message.trim();
  const patterns = [
    ['name', /\bmy name is\s+([a-z][a-z '-]{0,40})/i],
    ['favorite_food', /\bmy favorite food is\s+([a-z][a-z '-]{0,60})/i],
    ['hobby', /\bmy (?:favorite )?hobby is\s+([a-z][a-z '-]{0,60})/i],
  ];
  
  const facts = [];
  for (const [key, re] of patterns) {
    const match = text.match(re);
    if (!match) continue;
    const value = match[1].trim().replace(/[.!?]+$/, '').trim();
    if (value) facts.push({ key, value });
  }
  return facts;
}

async function saveFacts({ pool, playerId, npcId, facts }) {
  for (const fact of facts) {
    const updated = await pool.query(`UPDATE player_fact SET fact_value = $4, created_at = CURRENT_TIMESTAMP
      WHERE player_id = $1 AND npc_id = $2 AND fact_key = $3`, [playerId, npcId, fact.key, fact.value]);
    if (!updated.rowCount) {
      await pool.query(`INSERT INTO player_fact (player_id, npc_id, fact_key, fact_value)
        VALUES ($1, $2, $3, $4)`, [playerId, npcId, fact.key, fact.value]);
    }
  }
}

module.exports = { extractFacts, saveFacts };
