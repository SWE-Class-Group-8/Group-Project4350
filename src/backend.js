(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory();
    } else {
        root.chooseBackend = factory().chooseBackend;
    }
})(typeof self !== 'undefined' ? self : this, function () {
    const LOCAL_HOSTS = ['localhost', '127.0.0.1'];
    const LOCAL_BACKEND = 'http://localhost:3000';

    // Returns the base URL of the real backend, or null to use the in-browser mock.
    function chooseBackend({ search = '', protocol = '', hostname = '', port = '', origin = '', configured = '' } = {}) {
        const params = new URLSearchParams(search);
        if (params.get('mock') === '1') return null;
        if (configured) return configured;
        if (params.get('api') === '1') return LOCAL_BACKEND;
        if (port === '3000') return origin || null;
        const isWeb = protocol === 'http:' || protocol === 'https:';
        if (isWeb && hostname && !LOCAL_HOSTS.includes(hostname)) return origin || null;
        return null;
    }

    return { chooseBackend };
});
