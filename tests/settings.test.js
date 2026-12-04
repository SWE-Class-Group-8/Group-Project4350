const test = require('node:test');
const assert = require('node:assert');
const Settings = require('../src/settings.js');

function memStorage(initial) {
    const m = new Map(initial ? [[Settings.KEY, initial]] : []);
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), raw: () => m.get(Settings.KEY) };
}

test('load returns defaults when nothing is stored', () => {
    assert.deepStrictEqual(Settings.load(memStorage()), { volume: 5, textSpeed: 5, fullscreen: false });
});

test('load returns defaults for corrupt JSON', () => {
    assert.deepStrictEqual(Settings.load(memStorage('{not json')), Settings.DEFAULTS);
});

test('load fills missing fields with defaults', () => {
    assert.deepStrictEqual(Settings.load(memStorage('{"volume":8}')), { volume: 8, textSpeed: 5, fullscreen: false });
});

test('normalize clamps to 1..10, rounds and rejects junk', () => {
    assert.strictEqual(Settings.normalize({ volume: 0 }).volume, 1);
    assert.strictEqual(Settings.normalize({ volume: 99 }).volume, 10);
    assert.strictEqual(Settings.normalize({ volume: '7' }).volume, 7);
    assert.strictEqual(Settings.normalize({ volume: 6.6 }).volume, 7);
    assert.strictEqual(Settings.normalize({ volume: 'loud' }).volume, 5);
    assert.strictEqual(Settings.normalize({ textSpeed: null }).textSpeed, 5);
    assert.strictEqual(Settings.normalize({ fullscreen: 'yes' }).fullscreen, false);
    assert.deepStrictEqual(Settings.normalize(null), Settings.DEFAULTS);
    assert.deepStrictEqual(Settings.normalize('x'), Settings.DEFAULTS);
});

test('save stores the cleaned values under one key and load reads them back', () => {
    const s = memStorage();
    const saved = Settings.save(s, { volume: 20, textSpeed: 3, fullscreen: true, extra: 1 });
    assert.deepStrictEqual(saved, { volume: 10, textSpeed: 3, fullscreen: true });
    assert.deepStrictEqual(JSON.parse(s.raw()), saved);
    assert.deepStrictEqual(Settings.load(s), saved);
});

test('save survives a storage that throws', () => {
    const s = { getItem: () => null, setItem: () => { throw new Error('blocked'); } };
    assert.deepStrictEqual(Settings.save(s, { volume: 2 }).volume, 2);
});

test('charDelay: slower at low speed, instant at 10', () => {
    assert.strictEqual(Settings.charDelay(1), 80);
    assert.strictEqual(Settings.charDelay(5), 16);
    assert.strictEqual(Settings.charDelay(9), 9);
    assert.strictEqual(Settings.charDelay(10), 0);
    assert.ok(Settings.charDelay(2) > Settings.charDelay(8));
});

test('blipGain scales with volume and stays in range', () => {
    assert.ok(Math.abs(Settings.blipGain(1) - 0.02) < 1e-9);
    assert.ok(Math.abs(Settings.blipGain(10) - 0.2) < 1e-9);
    assert.ok(Math.abs(Settings.blipGain(500) - 0.2) < 1e-9);
});
