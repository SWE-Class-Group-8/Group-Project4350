'use strict';
const EMBEDDING_DIM = 1536;

async function embed(text) {
  const vector = new Array(EMBEDDING_DIM).fill(0);
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  vector[0] = Math.abs(hash) / 1000000;
  return vector;
}

function toPgVector(values) {
  return `[${values.join(',')}]`;
}

module.exports = { embed, toPgVector, EMBEDDING_DIM };
