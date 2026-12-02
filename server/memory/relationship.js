'use strict';

function statusForScore(score) {
  if (score >= 60) return 'Close';
  if (score >= 20) return 'Friendly';
  if (score <= -60) return 'Hostile';
  if (score <= -20) return 'Upset';
  return 'Neutral';
}

async function getRelationship({ pool, playerId, npcId }) {
  const result = await pool.query(`SELECT relationship_score, relationship_status FROM npc_relationship
    WHERE player_id = $1 AND npc_id = $2`, [playerId, npcId]);
  const rel = result.rows[0];
  return rel ? { score: rel.relationship_score, status: rel.relationship_status }
    : { score: 0, status: 'Neutral' };
}

// J0 placeholder: do not change the score yet. Joshoua owns J4.
async function updateRelationship({ pool, playerId, npcId, emotion }) {
  return getRelationship({ pool, playerId, npcId });
}

module.exports = { getRelationship, updateRelationship, statusForScore };
