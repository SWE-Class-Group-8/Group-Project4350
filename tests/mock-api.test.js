const test = require('node:test');
const assert = require('node:assert');
const createMockApi = require('../src/api.js');

function memStorage() {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
async function newApi(storage = memStorage()) {
    const api = createMockApi(storage);
    await api.register('sam', 'secret123');
    return api;
}

test('statusForScore boundaries match the contract', () => {
    const s = createMockApi.statusForScore;
    assert.strictEqual(s(60), 'Close');
    assert.strictEqual(s(59), 'Friendly');
    assert.strictEqual(s(20), 'Friendly');
    assert.strictEqual(s(19), 'Neutral');
    assert.strictEqual(s(-19), 'Neutral');
    assert.strictEqual(s(-20), 'Upset');
    assert.strictEqual(s(-59), 'Upset');
    assert.strictEqual(s(-60), 'Hostile');
});

test('applyEmotion uses the deltas, treats unknown as neutral and clamps', () => {
    const a = createMockApi.applyEmotion;
    assert.strictEqual(a(0, 'happy'), 5);
    assert.strictEqual(a(0, 'neutral'), 1);
    assert.strictEqual(a(0, 'sad'), -2);
    assert.strictEqual(a(0, 'annoyed'), -5);
    assert.strictEqual(a(0, 'angry'), -10);
    assert.strictEqual(a(0, 'confused'), 1);
    assert.strictEqual(a(98, 'happy'), 100);
    assert.strictEqual(a(-95, 'angry'), -100);
});

test('levelFor is 1 + floor(total / 10)', () => {
    assert.strictEqual(createMockApi.levelFor(0), 1);
    assert.strictEqual(createMockApi.levelFor(9), 1);
    assert.strictEqual(createMockApi.levelFor(10), 2);
    assert.strictEqual(createMockApi.levelFor(42), 5);
});

test('mock profile counts talks across all NPCs for this player only', async () => {
    const storage = memStorage();
    const api = await newApi(storage);
    const other = createMockApi(storage);
    await other.register('kim', 'secret123');
    assert.deepStrictEqual(await api.profile('sam'), { username: 'sam', totalInteractions: 0, level: 1 });
    for (let i = 0; i < 10; i++) await api.talk('sam', i % 2 ? 'chef_mario' : 'cashier_bruce', 'hello');
    await other.talk('kim', 'chef_mario', 'hello');
    assert.deepStrictEqual(await api.profile('sam'), { username: 'sam', totalInteractions: 10, level: 2 });
    assert.strictEqual((await other.profile('kim')).totalInteractions, 1);
});

test('mock relationship rises with kindness and falls with insults, per NPC and player', async () => {
    const storage = memStorage();
    const api = await newApi(storage);
    for (let i = 0; i < 3; i++) await api.talk('sam', 'chef_mario', 'you are stupid');
    for (let i = 0; i < 5; i++) await api.talk('sam', 'cashier_bruce', 'my name is Sam');
    const byNpc = Object.fromEntries((await api.memories('sam')).map((m) => [m.npcId, m.relationship]));
    assert.deepStrictEqual(byNpc.chef_mario, { score: -30, status: 'Upset' });
    assert.deepStrictEqual(byNpc.cashier_bruce, { score: 25, status: 'Friendly' });
    const kim = createMockApi(storage);
    await kim.register('kim', 'secret123');
    await kim.talk('kim', 'chef_mario', 'hello');
    assert.deepStrictEqual((await kim.memories('kim'))[0].relationship, { score: 1, status: 'Neutral' });
});

test('an old stored mock db without relationship data still loads', async () => {
    const storage = memStorage();
    storage.setItem('agent-appetite-mock-db', JSON.stringify({ players: { sam: { password: 'x' } }, facts: { 'sam::chef_mario': { name: 'Sam' } }, history: {} }));
    const api = createMockApi(storage);
    assert.deepStrictEqual((await api.memories('sam'))[0].relationship, { score: 0, status: 'Neutral' });
});
