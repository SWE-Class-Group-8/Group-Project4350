'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createProfileRouter } = require('../server/routes/profile');

test('GET /api/profile returns user stats', async () => {
  const fakePool = {
    query: async (sql, params) => {
      if (sql.includes('COUNT(*)')) return { rows: [{ count: '42' }] };
      return { rows: [] };
    }
  };
  
  const fakeRequireAuth = (req, res, next) => {
    req.player = { id: 1, username: 'sam' };
    next();
  };

  const router = createProfileRouter({ pool: fakePool, requireAuth: fakeRequireAuth });
  const routeLayer = router.stack.find(l => l.route && l.route.path === '/profile');
  
  const req = { player: { id: 1, username: 'sam' } };
  const res = {
    json: (data) => {
      assert.strictEqual(data.username, 'sam');
      assert.strictEqual(data.totalInteractions, 42);
      assert.strictEqual(data.level, 5);
    }
  };
  
  await routeLayer.route.stack[0].handle(req, res, (err) => { if (err) throw err; });
});
