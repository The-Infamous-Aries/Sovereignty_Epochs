(function (root, factory) {
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = factory();
    } else {
        root.Diagnostics = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var RING_SIZE = 500;
    var ring = [];
    var context = {
        buildVersion: (typeof window !== 'undefined' && window.BUILD_VERSION) || 'dev',
        sessionId: null,
        userId: null,
        nationId: null,
        currentView: null,
        lastAction: null,
        gameTick: 0,
        recentEvents: []
    };

    function now() { return new Date().toISOString(); }

    function redact(obj) {
        if (!obj || typeof obj !== 'object') return obj;
        var clone = Array.isArray(obj) ? [] : {};
        for (var k in obj) {
            if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
            var v = obj[k];
            if (/token|password|secret|apikey|email/i.test(k)) {
                clone[k] = '[REDACTED]';
            } else if (v && typeof v === 'object') {
                clone[k] = redact(v);
            } else {
                clone[k] = v;
            }
        }
        return clone;
    }

    function push(entry) {
        ring.push(entry);
        if (ring.length > RING_SIZE) ring.shift();
        try {
            if (typeof console !== 'undefined' && console[entry.level]) {
                console[entry.level]('[diag]', entry.message, entry.context || '');
            }
        } catch (e) { /* noop */ }
    }

    function log(level, message, ctx) {
        var entry = {
            ts: now(),
            level: level,
            message: String(message),
            context: redact(Object.assign({}, context, ctx || {}))
        };
        push(entry);
        return entry;
    }

    var api = {
        setContext: function (patch) {
            if (patch && typeof patch === 'object') {
                for (var k in patch) {
                    if (Object.prototype.hasOwnProperty.call(patch, k)) context[k] = patch[k];
                }
            }
        },
        getContext: function () { return Object.assign({}, context); },
        debug: function (m, c) { return log('debug', m, c); },
        info: function (m, c) { return log('info', m, c); },
        warn: function (m, c) { return log('warn', m, c); },
        error: function (m, c) { return log('error', m, c); },
        fatal: function (m, c) { return log('error', m, c); },
        recordEvent: function (name, data) {
            context.recentEvents.push({ ts: now(), name: name, data: redact(data || {}) });
            if (context.recentEvents.length > 50) context.recentEvents.shift();
        },
        getRing: function () { return ring.slice(); },
        clear: function () { ring.length = 0; },
        exportBundle: function () {
            return JSON.stringify({ context: context, entries: ring }, null, 2);
        }
    };

    // Global error hooks (browser)
    if (typeof window !== 'undefined') {
        window.addEventListener('error', function (e) {
            api.error('window.onerror', { message: e.message, filename: e.filename, lineno: e.lineno, colno: e.colno, stack: e.error && e.error.stack });
        });
        window.addEventListener('unhandledrejection', function (e) {
            api.error('unhandledrejection', { reason: String(e.reason && (e.reason.stack || e.reason.message || e.reason)) });
        });
        window.Diagnostics = api;
    }

    return api;
});
