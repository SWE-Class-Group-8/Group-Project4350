const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Sprites = require('../src/sprites.js');
const World = require('../src/world.js');

const assets = path.join(__dirname, '..', 'assets');

test('every NPC has a portrait for all five emotions', () => {
    assert.deepStrictEqual([...World.EMOTIONS].sort(), ['angry', 'annoyed', 'happy', 'neutral', 'sad']);
    for (const id of Sprites.NPC_IDS) {
        for (const emotion of World.EMOTIONS) {
            assert.ok(fs.existsSync(path.join(assets, 'portraits', id, `${emotion}.png`)), `${id}/${emotion}.png`);
        }
    }
});

test('every emotion with an icon points at an existing indicator image', () => {
    for (const emotion of World.EMOTIONS) {
        const icon = Sprites.emotionIcon(emotion);
        if (icon) assert.ok(fs.existsSync(path.join(assets, 'emotion_indicators', `${icon}.png`)), `${emotion} -> ${icon}`);
    }
    assert.strictEqual(Sprites.emotionIcon('neutral'), null);
    assert.ok(Sprites.emotionIcon('happy') && Sprites.emotionIcon('angry') && Sprites.emotionIcon('sad') && Sprites.emotionIcon('annoyed'));
});

test('an unknown emotion from the model falls back to neutral', () => {
    const st = { emotions: {} };
    assert.strictEqual(World.setEmotion('chef_mario', 'furious', st), 'neutral');
    assert.strictEqual(World.getEmotion('chef_mario', st), 'neutral');
});
