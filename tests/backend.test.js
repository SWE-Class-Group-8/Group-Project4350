const test = require('node:test');
const assert = require('node:assert');
const { chooseBackend } = require('../src/backend.js');

const deployed = { protocol: 'https:', hostname: 'agent-appetite.onrender.com', port: '', origin: 'https://agent-appetite.onrender.com' };

test('a deployed https address uses the real backend at its own origin', () => {
    assert.strictEqual(chooseBackend({ ...deployed, search: '' }), deployed.origin);
});

test('a deployed address with a custom port still uses its origin', () => {
    const origin = 'http://example.com:8080';
    assert.strictEqual(chooseBackend({ protocol: 'http:', hostname: 'example.com', port: '8080', origin }), origin);
});

test('?mock=1 forces the mock even on a deployed address or with a configured URL', () => {
    assert.strictEqual(chooseBackend({ ...deployed, search: '?mock=1' }), null);
    assert.strictEqual(chooseBackend({ ...deployed, search: '?mock=1', configured: 'https://x.test' }), null);
});

test('localhost on port 3000 uses the real backend at its origin', () => {
    const r = chooseBackend({ protocol: 'http:', hostname: 'localhost', port: '3000', origin: 'http://localhost:3000' });
    assert.strictEqual(r, 'http://localhost:3000');
});

test('localhost or 127.0.0.1 on another port (python http.server) uses the mock', () => {
    assert.strictEqual(chooseBackend({ protocol: 'http:', hostname: 'localhost', port: '8000', origin: 'http://localhost:8000' }), null);
    assert.strictEqual(chooseBackend({ protocol: 'http:', hostname: '127.0.0.1', port: '8000', origin: 'http://127.0.0.1:8000' }), null);
});

test('?api=1 on localhost points at http://localhost:3000', () => {
    const r = chooseBackend({ search: '?api=1', protocol: 'http:', hostname: 'localhost', port: '8000', origin: 'http://localhost:8000' });
    assert.strictEqual(r, 'http://localhost:3000');
});

test('window.API_BASE_URL wins over the host rules', () => {
    assert.strictEqual(chooseBackend({ ...deployed, configured: 'https://api.example.com' }), 'https://api.example.com');
    assert.strictEqual(chooseBackend({ protocol: 'http:', hostname: 'localhost', port: '8000', configured: 'https://api.example.com' }), 'https://api.example.com');
});

test('a file:// page uses the mock', () => {
    assert.strictEqual(chooseBackend({ protocol: 'file:', hostname: '', port: '', origin: 'null' }), null);
});

test('no arguments falls back to the mock', () => {
    assert.strictEqual(chooseBackend(), null);
});
