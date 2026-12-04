'use strict';

const EMOTION_DELTAS = { happy: 5, neutral: 1, sad: -2, annoyed: -5, angry: -10 };

async function getRelationship({ pool, playerId, npcId }) {
  const result = await pool.query(
    `SELECT relationship_score, relationship_status FROM npc_relationship WHERE player_id = $1 AND npc_id = $2`,
    [playerId, npcId]
  );
  if (result.rows.length === 0) return { score: 0, status: 'Neutral' };
  return { score: result.rows[0].relationship_score, status: result.rows[0].relationship_status };
}

async function updateRelationship({ pool, playerId, npcId, emotion }) {
  const delta = EMOTION_DELTAS[emotion] !== undefined ? EMOTION_DELTAS[emotion] : 1;
  
  const current = await getRelationship({ pool, playerId, npcId });
  let newScore = current.score + delta;
  
  // Clamp between -100 and 100
  if (newScore > 100) newScore = 100;
  if (newScore < -100) newScore = -100;
  
  const newStatus = statusForScore(newScore);

  await pool.query(
    `INSERT INTO npc_relationship (player_id, npc_id, relationship_score, relationship_status)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (player_id, npc_id) DO UPDATE SET 
     relationship_score = EXCLUDED.relationship_score,
     relationship_status = EXCLUDED.relationship_status`,
    [playerId, npcId, newScore, newStatus]
  );

  return { score: newScore, status: newStatus };
}

function statusForScore(score) {
  if (score >= 60) return 'Close';
  if (score >= 20) return 'Friendly';
  if (score >= -19) return 'Neutral';
  if (score >= -59) return 'Upset';
  return 'Hostile';
}

module.exports = { getRelationship, updateRelationship, statusForScore, EMOTION_DELTAS };
