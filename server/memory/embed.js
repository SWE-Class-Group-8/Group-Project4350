'use strict';

const { createHash } = require('node:crypto');

const EMBEDDING_DIM = 1536;
const MODEL = 'gemini-embedding-001';
const TIMEOUT_MS = 3000;

// Ensure every vector has 1,536 finite numbers
// and a magnitude of 1.
function normalize(values) {
  if (
    !Array.isArray(values) ||
    values.length !== EMBEDDING_DIM ||
    !values.every(Number.isFinite)
  ) {
    throw new Error('Invalid embedding dimensions or values');
  }

  const magnitude = Math.sqrt(
    values.reduce((sum, value) => sum + value * value, 0)
  );

  if (!Number.isFinite(magnitude) || magnitude === 0) {
    throw new Error('Cannot normalize embedding');
  }

  return values.map(value => value / magnitude);
}

// Deterministic fallback for tests without an API key.
function fakeEmbedding(text) {
  const hash = createHash('sha256').update(text).digest();
  let state = hash.readUInt32LE(0) || 1;

  const values = [];

  for (let i = 0; i < EMBEDDING_DIM; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;

    values.push(((state >>> 0) / 4294967295) * 2 - 1);
  }

  return normalize(values);
}

// Convert text into a Gemini embedding.
async function embed(text) {
  const input = String(text ?? '').trim();

  if (!input) {
    throw new Error('Embedding text cannot be empty');
  }

  const key = process.env.GEMINI_API_KEY;

  if (!key || !key.trim()) {
    return fakeEmbedding(input);
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    TIMEOUT_MS
  );

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:embedContent`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        },
        body: JSON.stringify({
          model: `models/${MODEL}`,
          content: {
            parts: [{ text: input }]
          },
          outputDimensionality: EMBEDDING_DIM
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini embedding HTTP ${response.status}`);
    }

    const data = await response.json();

    return normalize(data.embedding?.values);
  } finally {
    clearTimeout(timer);
  }
}

// Convert a JavaScript array into a PostgreSQL
// vector literal for use with a parameterized query.
function toPgVector(values) {
  if (
    !Array.isArray(values) ||
    values.length !== EMBEDDING_DIM ||
    !values.every(Number.isFinite)
  ) {
    throw new Error('Invalid PostgreSQL vector');
  }

  return `[${values.join(',')}]`;
}

module.exports = {
  EMBEDDING_DIM,
  embed,
  toPgVector
};
