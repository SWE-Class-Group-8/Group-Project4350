const test = require('node:test');
const assert = require('node:assert/strict');
const Orders = require('../src/orders.js');

test('MENU contains the four required dishes', () => {
    assert.deepEqual(Orders.MENU, [
        'pasta',
        'burger',
        'soup',
        'salad'
    ]);
});

test('pickOrder returns a valid dish', () => {
    assert.ok(Orders.MENU.includes(Orders.pickOrder()));
});

test('pickOrder works with a controlled rng', () => {
    assert.equal(Orders.pickOrder(() => 0), 'pasta');
    assert.equal(Orders.pickOrder(() => 0.3), 'burger');
    assert.equal(Orders.pickOrder(() => 0.6), 'soup');
    assert.equal(Orders.pickOrder(() => 0.9), 'salad');
});

test('correct order returns the correct message', () => {
    const result = Orders.evaluateServe('pasta', 'pasta');

    assert.equal(result.correct, true);
    assert.equal(
        result.message,
        'Here is your pasta, just as you ordered.'
    );
});

test('wrong order returns both dishes', () => {
    const result = Orders.evaluateServe('pasta', 'burger');

    assert.equal(result.correct, false);
    assert.equal(
        result.message,
        'Here is your burger, even though you ordered pasta.'
    );
});

test('pickOrder works with a seeded rng', () => {
    function seeded(seed) {
        return () => {
            seed = (Math.imul(seed, 1664525)
                + 1013904223) >>> 0;
            return seed / 4294967296;
        };
    }

    const first = seeded(42);
    const second = seeded(42);

    for (let i = 0; i < 10; i++) {
        assert.equal(
            Orders.pickOrder(first),
            Orders.pickOrder(second)
        );
    }
});