(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory;
    } else {
        root.createMockApi = factory;
    }
})(typeof self !== 'undefined' ? self : this, (function () {
    // Same numbers as TEAM_PLAN section 6.2 (relationship.js) and 6.3 (profile level).
    const EMOTION_DELTAS = { happy: 5, neutral: 1, sad: -2, annoyed: -5, angry: -10 };
    function statusForScore(score) {
        if (score >= 60) return 'Close';
        if (score >= 20) return 'Friendly';
        if (score >= -19) return 'Neutral';
        if (score >= -59) return 'Upset';
        return 'Hostile';
    }
    function applyEmotion(score, emotion) {
        const delta = EMOTION_DELTAS[emotion] === undefined ? EMOTION_DELTAS.neutral : EMOTION_DELTAS[emotion];
        return Math.max(-100, Math.min(100, score + delta));
    }
    const levelFor = (total) => 1 + Math.floor(total / 10);
    Object.assign(createMockApi, { EMOTION_DELTAS, statusForScore, applyEmotion, levelFor });
    return createMockApi;

    function createMockApi(storage) {
    const KEY = 'agent-appetite-mock-db';
    const load = () => Object.assign({ players: {}, facts: {}, history: {}, rel: {} }, JSON.parse(storage.getItem(KEY) || '{}'));
    const save = (db) => storage.setItem(KEY, JSON.stringify(db));
    const NAMES = { chef_mario: 'Chef Mario', cashier_bruce: 'Cashier Bruce', customer_matthew: 'Customer Matthew' };
    const pair = (player, npcId) => `${player}::${npcId}`;

    async function register(username, password) {
        const name = (username || '').trim();
        if (!name || !password) throw new Error('Username and password are required.');
        const db = load();
        if (db.players[name]) throw new Error('That username is already taken.');
        db.players[name] = { password };
        save(db);
        return { username: name };
    }

    async function login(username, password) {
        const name = (username || '').trim();
        const db = load();
        if (!db.players[name] || db.players[name].password !== password) {
            throw new Error('Incorrect username or password.');
        }
        return { username: name };
    }

    async function talk(username, npcId, message) {
        const db = load();
        const key = pair(username, npcId);
        const facts = db.facts[key] || {};
        const text = message.trim();
        const nameMatch = text.match(/my name is ([\w ]+)/i);
        const hobbyMatch = text.match(/(?:favorite hobby is|i (?:love|like|enjoy)) ([\w ]+)/i);
        if (nameMatch) facts.name = nameMatch[1].trim();
        if (hobbyMatch) facts.hobby = hobbyMatch[1].trim();

        let reply;
        let emotion = 'neutral';
        if (/\b(ugly|stupid|idiot|hate|terrible)\b/i.test(text)) {
            reply = 'That was rude. I will remember that.';
            emotion = 'angry';
        } else if (/what.*(favorite )?hobby/i.test(text)) {
            reply = facts.hobby ? `You told me you like ${facts.hobby}.` : "You haven't told me your hobby yet.";
        } else if (nameMatch) {
            reply = `Nice to meet you, ${facts.name}!`;
            emotion = 'happy';
        } else if (hobbyMatch) {
            reply = `${facts.hobby}? Sounds fun.`;
            emotion = 'happy';
        } else {
            reply = facts.name ? `Hello again, ${facts.name}.` : 'Welcome in! What brings you here?';
        }

        db.facts[key] = facts;
        db.rel[key] = applyEmotion(db.rel[key] || 0, emotion);
        (db.history[key] = db.history[key] || []).push({ player: text, npc: reply });
        save(db);
        return { reply, emotion, provider: 'mock' };
    }

    async function memories(username) {
        const db = load();
        const prefix = `${username}::`;
        return Object.keys(db.facts)
            .filter((k) => k.startsWith(prefix))
            .map((k) => {
                const npcId = k.slice(prefix.length);
                return { npcId, npcName: NAMES[npcId] || npcId, facts: db.facts[k], relationship: relationshipFor(db, k) };
            });
    }

    function relationshipFor(db, key) {
        const score = db.rel[key] || 0;
        return { score, status: statusForScore(score) };
    }

    async function profile(username) {
        const db = load();
        const prefix = `${username}::`;
        const totalInteractions = Object.keys(db.history)
            .filter((k) => k.startsWith(prefix))
            .reduce((n, k) => n + db.history[k].length, 0);
        return { username, totalInteractions, level: levelFor(totalInteractions) };
    }

    function logout() {}

    return { register, login, talk, memories, profile, logout };
    }
})());
