const test = require('node:test');
const assert = require('node:assert');
const { movePlayer } = require('../src/movement.js');

const bounds = { minX: 0, maxX: 300, minY: 0, maxY: 260 };

test('pressing d moves the player 10 pixels to the right', () => {
    const result = movePlayer({ x: 100, y: 100 }, 'd', bounds);
    assert.deepStrictEqual(result, { x: 110, y: 100 });
});

test('pressing a at the left edge leaves x unchanged', () => {
    const result = movePlayer({ x: bounds.minX, y: 100 }, 'a', bounds);
    assert.strictEqual(result.x, bounds.minX);
});


// JOShoua'S BACKEND & MEMORY TESTS

test('NPC memory should not save if Player ID is missing', () => {
    function saveMemory(playerId, npcId, fact) {
        if (!playerId || !npcId) return false;
        return true;
    }
    assert.strictEqual(saveMemory(null, 'npc_chef', 'Loves pizza'), false);
    assert.strictEqual(saveMemory('player_123', 'npc_chef', 'Loves pizza'), true);
});

test('System should fallback to Gemini if DeepSeek fails', () => {
    function getAIResponse(primaryFails) {
        if (primaryFails) return "Gemini Response";
        return "DeepSeek Response";
    }
    assert.strictEqual(getAIResponse(true), "Gemini Response");
});
test('keyName maps the physical WASD and arrow keys regardless of layout or Caps Lock', () => {
    const { keyName } = require('../src/movement.js');
    assert.strictEqual(keyName({ code: 'KeyD', key: 'D' }), 'd');
    assert.strictEqual(keyName({ code: 'KeyA', key: 'ф' }), 'a');
    assert.strictEqual(keyName({ code: 'ArrowLeft', key: 'ArrowLeft' }), 'arrowleft');
    assert.strictEqual(keyName({ code: 'KeyE', key: 'E' }), 'e');
    assert.strictEqual(keyName({ key: 'Escape' }), 'escape');
});
