'use strict';

async function retrieveMemories({ pool, playerId, npcId, text, limit = 5 }) {
  return [];
}

async function storeEmbedding({ pool, memoryId, playerId, npcId, text }) {
  return false;
}

module.exports = { retrieveMemories, storeEmbedding };
