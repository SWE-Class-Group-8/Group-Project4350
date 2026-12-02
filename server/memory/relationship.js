'use strict';
const EMOTION_DELTAS = { happy: 5, neutral: 1, sad: -2, annoyed: -5, angry: -10 };

async function getRelationship({ pool, playerId, npcId }) {
  return { score: 0, status: 'Neutral' }; 
}

async function updateRelationship({ pool, playerId, npcId, emotion }) {
  return { score: 0, status: 'Neutral' }; 
}

function statusForScore(score) {
  if (score >= 60) return 'Close';
  if (score >= 20) return 'Friendly';
  if (score >= -19) return 'Neutral';
  if (score >= -59) return 'Upset';
  return 'Hostile';
}

module.exports = { getRelationship, updateRelationship, statusForScore, EMOTION_DELTAS };
