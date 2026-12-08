/**
 * Sidebar Toggle System
 * Handles collapsing and expanding of both left and right sidebars
 * Saves user preferences to localStorage
 */

(function() {
    'use strict';

    const STORAGE_KEY = 'sidebar-preferences';
    
    // Initialize on DOM ready
    function init() {
        // Wait for DOM to be fully loaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', setup);
        } else {
            setup();
        }
    }
    
    function setup() {
        createToggleButtons();
        restorePreferences();
        attachEventListeners();
        updateLayoutClasses();
    }
    
    // Create toggle buttons for both sidebars
    function createToggleButtons() {
        const leftSidebar = document.getElementById('left-sidebar');
        const rightSidebar = document.getElementById('right-sidebar');
        
        if (leftSidebar && !leftSidebar.querySelector('.sidebar-toggle')) {
            const leftToggle = document.createElement('button');
            leftToggle.className = 'sidebar-toggle';
            leftToggle.setAttribute('aria-label', 'Toggle navigation sidebar');
            leftToggle.setAttribute('title', 'Collapse/Expand Navigation');
            leftToggle.innerHTML = '<span class="sidebar-toggle-icon">◀</span>';
            leftToggle.onclick = () => toggleSidebar('left');
            leftSidebar.appendChild(leftToggle);
        }
        
        if (rightSidebar && !rightSidebar.querySelector('.sidebar-toggle')) {
            const rightToggle = document.createElement('button');
            rightToggle.className = 'sidebar-toggle';
            rightToggle.setAttribute('aria-label', 'Toggle map controls sidebar');
            rightToggle.setAttribute('title', 'Collapse/Expand Map Controls');
            rightToggle.innerHTML = '<span class="sidebar-toggle-icon">▶</span>';
            rightToggle.onclick = () => toggleSidebar('right');
            rightSidebar.appendChild(rightToggle);
        }
        
        // Add icons to tab buttons if they don't have them
        updateTabButtonsWithIcons();
    }
    
    // Add icons to tab buttons
    function updateTabButtonsWithIcons() {
        const iconMap = {
            'nation': '🏛',
            'alliance': '🤝',
            'news': '📰',
            'world': '🌍',
            'wars': '⚔️',
            'team': '🏆',
            'promotion': '🤼',
            'fortune': '🎰',
            'admin': '⚙️'
        };
        
        const tabButtons = document.querySelectorAll('#bottom-tabs .tab-btn');
        tabButtons.forEach(btn => {
            const tab = btn.dataset.tab;
            const icon = iconMap[tab] || '•';
            
            // Check if icon already exists
            if (!btn.querySelector('.tab-icon')) {
                const iconSpan = document.createElement('span');
                iconSpan.className = 'tab-icon';
                iconSpan.textContent = icon;
                
                const textSpan = document.createElement('span');
                textSpan.className = 'tab-text';
                textSpan.textContent = btn.textContent.trim();
                
                btn.textContent = '';
                btn.appendChild(iconSpan);
                btn.appendChild(textSpan);
            }
        });
    }
    
    // Toggle sidebar
    function toggleSidebar(side) {
        const sidebar = document.getElementById(`${side}-sidebar`);
        if (!sidebar) return;
        
        const isCollapsed = sidebar.classList.contains('collapsed');
        
        if (isCollapsed) {
            sidebar.classList.remove('collapsed');
        } else {
            sidebar.classList.add('collapsed');
        }
        
        updateLayoutClasses();
        savePreferences();
        
        // Trigger window resize event for map renderer
        setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
        }, 300);
    }
    
    // Update body classes based on sidebar states
    function updateLayoutClasses() {
        const leftCollapsed = document.getElementById('left-sidebar')?.classList.contains('collapsed');
        const rightCollapsed = document.getElementById('right-sidebar')?.classList.contains('collapsed');
        
        document.body.classList.toggle('left-sidebar-collapsed', leftCollapsed);
        document.body.classList.toggle('right-sidebar-collapsed', rightCollapsed);
    }
    
    // Save preferences to localStorage
    function savePreferences() {
        try {
            const prefs = {
                leftCollapsed: document.getElementById('left-sidebar')?.classList.contains('collapsed') || false,
                rightCollapsed: document.getElementById('right-sidebar')?.classList.contains('collapsed') || false
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
        } catch (e) {
            console.warn('Failed to save sidebar preferences:', e);
        }
    }
    
    // Restore preferences from localStorage
    function restorePreferences() {
        try {
            const prefs = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
            
            const leftSidebar = document.getElementById('left-sidebar');
            const rightSidebar = document.getElementById('right-sidebar');
            
            if (prefs.leftCollapsed && leftSidebar) {
                leftSidebar.classList.add('collapsed');
            }
            
            if (prefs.rightCollapsed && rightSidebar) {
                rightSidebar.classList.add('collapsed');
            }
            
            updateLayoutClasses();
        } catch (e) {
            console.warn('Failed to restore sidebar preferences:', e);
        }
    }
    
    // Attach keyboard shortcuts
    function attachEventListeners() {
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + [ to toggle left sidebar
            if ((e.ctrlKey || e.metaKey) && e.key === '[') {
                e.preventDefault();
                toggleSidebar('left');
            }
            
            // Ctrl/Cmd + ] to toggle right sidebar
            if ((e.ctrlKey || e.metaKey) && e.key === ']') {
                e.preventDefault();
                toggleSidebar('right');
            }
        });
    }
    
    // Expose public API
    window.SidebarToggle = {
        toggle: toggleSidebar,
        collapse: (side) => {
            const sidebar = document.getElementById(`${side}-sidebar`);
            if (sidebar && !sidebar.classList.contains('collapsed')) {
                toggleSidebar(side);
            }
        },
        expand: (side) => {
            const sidebar = document.getElementById(`${side}-sidebar`);
            if (sidebar && sidebar.classList.contains('collapsed')) {
                toggleSidebar(side);
            }
        },
        isCollapsed: (side) => {
            const sidebar = document.getElementById(`${side}-sidebar`);
            return sidebar ? sidebar.classList.contains('collapsed') : false;
        }
    };
    
    // Initialize
    init();
})();
