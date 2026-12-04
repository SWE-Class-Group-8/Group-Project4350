'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  EMBEDDING_DIM,
  embed,
  toPgVector
} = require('../server/memory/embed');

// Check the fake embedding works without an API key.
test('embedding fallback is deterministic and normalized', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const first = await embed('I love spicy ramen');
    const second = await embed('I love spicy ramen');

    assert.equal(first.length, EMBEDDING_DIM);
    assert.deepEqual(first, second);
    assert.ok(first.every(Number.isFinite));

    const magnitude = Math.hypot(...first);
    assert.ok(Math.abs(magnitude - 1) < 0.000001);
  } finally {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  }
});

// Check the PostgreSQL vector string format.
test('toPgVector creates a valid vector literal', () => {
  const values = Array(EMBEDDING_DIM).fill(0.5);
  const result = toPgVector(values);

  assert.ok(result.startsWith('['));
  assert.ok(result.endsWith(']'));
  assert.equal(result.slice(1, -1).split(',').length, 1536);
});

// Reject vectors with incorrect dimensions or values.
test('toPgVector rejects invalid embeddings', () => {
  assert.throws(() => toPgVector([1, 2, 3]));

  const invalid = Array(EMBEDDING_DIM).fill(0);
  invalid[0] = Infinity;

  assert.throws(() => toPgVector(invalid));
});