const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/dashboard.js');

test('meterFraction maps -100..100 to 0..1 and clamps', () => {
    assert.strictEqual(D.meterFraction(-100), 0);
    assert.strictEqual(D.meterFraction(0), 0.5);
    assert.strictEqual(D.meterFraction(100), 1);
    assert.strictEqual(D.meterFraction(250), 1);
    assert.strictEqual(D.meterFraction(-250), 0);
    assert.strictEqual(D.meterFraction('x'), 0.5);
});

test('markerLeft centres the marker on the score', () => {
    assert.strictEqual(D.markerLeft(0, 288, 14), 137);
    assert.strictEqual(D.markerLeft(-100, 288, 14), -7);
    assert.strictEqual(D.markerLeft(100, 288, 14), 281);
});

test('signed shows a plus for positive scores', () => {
    assert.strictEqual(D.signed(5), '+5');
    assert.strictEqual(D.signed(0), '0');
    assert.strictEqual(D.signed(-10), '-10');
    assert.strictEqual(D.signed(undefined), '0');
});

test('profileBadges formats level and chats, with singular and defaults', () => {
    assert.deepStrictEqual(D.profileBadges({ username: 'sam', totalInteractions: 42, level: 5 }), { name: 'sam', level: 'LV 5', chats: '42 CHATS' });
    assert.strictEqual(D.profileBadges({ totalInteractions: 1 }).chats, '1 CHAT');
    assert.deepStrictEqual(D.profileBadges(null), { name: '', level: 'LV 1', chats: '0 CHATS' });
});

test('npcCard formats facts, status and score', () => {
    const card = D.npcCard({ npcId: 'chef_mario', npcName: 'Chef Mario', facts: { name: 'Sam', favorite_food: 'tacos' }, relationship: { score: 25, status: 'Friendly' } });
    assert.deepStrictEqual(card, { name: 'Chef Mario', status: 'Friendly', score: 25, scoreText: '+25', facts: ['name: Sam', 'favorite food: tacos'] });
});

test('npcCard tolerates missing relationship and facts', () => {
    const card = D.npcCard({ npcId: 'cashier_bruce' });
    assert.deepStrictEqual(card, { name: 'cashier_bruce', status: 'Neutral', score: 0, scoreText: '0', facts: [] });
});
