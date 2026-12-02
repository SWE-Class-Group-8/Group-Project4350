(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory();
    } else {
        root.Settings = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {
    const KEY = 'agent-appetite-settings';
    const DEFAULTS = { volume: 5, textSpeed: 5, fullscreen: false };

    function clampLevel(value, fallback) {
        if (value === null || value === '' || typeof value === 'boolean') return fallback;
        const n = Math.round(Number(value));
        if (!Number.isFinite(n)) return fallback;
        return Math.max(1, Math.min(10, n));
    }

    // Always returns a complete, valid settings object, whatever it is given.
    function normalize(raw) {
        const r = raw && typeof raw === 'object' ? raw : {};
        return {
            volume: clampLevel(r.volume, DEFAULTS.volume),
            textSpeed: clampLevel(r.textSpeed, DEFAULTS.textSpeed),
            fullscreen: r.fullscreen === true
        };
    }

    function load(storage) {
        try {
            return normalize(JSON.parse(storage.getItem(KEY)));
        } catch (e) {
            return normalize(null);
        }
    }

    function save(storage, settings) {
        const clean = normalize(settings);
        try { storage.setItem(KEY, JSON.stringify(clean)); } catch (e) { /* storage full or blocked */ }
        return clean;
    }

    // Milliseconds per character of NPC dialogue. Speed 10 shows the text at once.
    function charDelay(textSpeed) {
        const s = clampLevel(textSpeed, DEFAULTS.textSpeed);
        return s >= 10 ? 0 : Math.round(80 / s);
    }

    // Gain (0.02 to 0.2) for the typing blip, from the 1 to 10 volume setting.
    function blipGain(volume) {
        return clampLevel(volume, DEFAULTS.volume) * 0.02;
    }

    return { KEY, DEFAULTS, normalize, load, save, charDelay, blipGain };
});
