(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory();
    } else {
        root.Dashboard = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {
    const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

    // Relationship score (-100..100) to a 0..1 position along the meter.
    function meterFraction(score) {
        const n = Number(score);
        return clamp(Number.isFinite(n) ? n : 0, -100, 100) / 200 + 0.5;
    }

    // Left offset in px of the marker so its centre sits on the score.
    function markerLeft(score, trackWidth, markerWidth) {
        return Math.round(meterFraction(score) * trackWidth - markerWidth / 2);
    }

    function signed(score) {
        const n = Math.round(Number(score) || 0);
        return n > 0 ? `+${n}` : String(n);
    }

    // Text for the header badges. Tolerates a missing or partial profile.
    function profileBadges(profile) {
        const p = profile || {};
        const total = Math.max(0, Math.floor(Number(p.totalInteractions) || 0));
        const level = Math.max(1, Math.floor(Number(p.level) || 1));
        return { name: p.username || '', level: `LV ${level}`, chats: `${total} ${total === 1 ? 'CHAT' : 'CHATS'}` };
    }

    // One NPC card: name, relationship label and the facts as "key: value" text.
    function npcCard(memory) {
        const m = memory || {};
        const rel = m.relationship || { score: 0, status: 'Neutral' };
        const facts = Object.entries(m.facts || {}).map(([k, v]) => `${String(k).replace(/_/g, ' ')}: ${v}`);
        return {
            name: m.npcName || m.npcId || '',
            status: rel.status || 'Neutral',
            score: Math.round(Number(rel.score) || 0),
            scoreText: signed(rel.score),
            facts
        };
    }

    return { meterFraction, markerLeft, signed, profileBadges, npcCard };
});
