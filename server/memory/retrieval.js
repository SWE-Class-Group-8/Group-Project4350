'use strict';

// J0 placeholders. Arturo will replace these implementations after the refactor is merged.
async function retrieveMemories({ pool, playerId, npcId, text, limit = 5 }) {
  return [];
}

async function storeEmbedding({ pool, memoryId, playerId, npcId, text }) {
  if (memoryId === undefined || memoryId === null) return false;
  return false;
}

module.exports = { retrieveMemories, storeEmbedding };
