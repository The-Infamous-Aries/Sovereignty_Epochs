/**
 * core/admin-init.js
 * Admin system initialization — wires event listeners and global shortcuts.
 * Cleaned up: removed window.AdminPanel (non-existent), fixed window.reportBug,
 * removed addTestData(), added safe optional-chaining on all shortcut handlers.
 */

function initializeAdminSystem() {
    if (window.__ADMIN_INIT_DONE__) return;
    window.__ADMIN_INIT_DONE__ = true;

    if (!window.AdminSystem || !window.ErrorSystem) {
        // Dependencies not ready yet — retry up to 30 times (30 s)
        var _retries = (window.__ADMIN_INIT_RETRIES__ = (window.__ADMIN_INIT_RETRIES__ || 0) + 1);
        if (_retries <= 30) {
            window.__ADMIN_INIT_DONE__ = false; // allow retry
            setTimeout(initializeAdminSystem, 1000);
        } else {
            console.log('[admin-init] Admin system did not initialize within 30 seconds.');
        }
        return;
    }

    setupAdminEventListeners();
    console.log('[admin-init] Admin system initialized.');
}

function setupAdminEventListeners() {
    // Listen for errors from the game
    if (typeof EventBus !== 'undefined') {
        EventBus.on('error', function(data) {
            if (window.AdminSystem) {
                window.AdminSystem.logError(data.error || data, data.context || {});
            }
        });
    }

    // Global bug-report shortcut (all users). Uses window.openBugReport exposed by game.js.
    window.reportBug = function() {
        window.openBugReport?.();
    };

    // Keyboard shortcuts
    document.addEventListener('keydown', function(event) {
        // Ctrl+Shift+B — open bug report (all users)
        if (event.ctrlKey && event.shiftKey && event.code === 'KeyB') {
            event.preventDefault();
            window.openBugReport?.();
            return;
        }

        // Ctrl+Shift+E — test error system (admins only)
        if (event.ctrlKey && event.shiftKey && event.code === 'KeyE') {
            if (window.AdminSystem && window.AdminSystem.isAdmin()) {
                event.preventDefault();
                window.reportError?.('TEST_ERROR', { source: 'keyboard_shortcut', test: true });
            }
            return;
        }
    });

    // Global error reporter
    window.reportError = function(error, context) {
        if (window.ErrorSystem) {
            return window.ErrorSystem.handleError(error, context || {});
        }
        console.error('Error System not available:', error);
    };
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeAdminSystem);
} else {
    setTimeout(initializeAdminSystem, 500);
}

// Also initialize when game systems are ready
if (typeof EventBus !== 'undefined') {
    EventBus.on('game_started', function() {
        setTimeout(initializeAdminSystem, 1000);
    });
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { initializeAdminSystem, setupAdminEventListeners };
}
