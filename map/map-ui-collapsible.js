/**
 * Map UI Collapsible Extensions
 * Adds collapsible group functionality to enhanced map renderer
 */

if (window.EnhancedMapRenderer) {
    // Override createMapControls method
    window.EnhancedMapRenderer.prototype.createMapControls = function() {
        // Append to right sidebar instead of creating floating element
        var sidebar = document.getElementById('right-sidebar');
        if (!sidebar) return;
        
        // Create or find container within collapsible groups
        var controls = document.getElementById('map-controls');
        if (!controls) {
            // Create two collapsible groups: Zoom and Display
            var groupsHtml = `
                <div class="map-control-group" data-group="zoom-controls">
                    <div class="map-control-header" data-toggle="zoom-controls">
                        <span class="map-control-title">Zoom Controls</span>
                        <span class="map-control-toggle">▼</span>
                    </div>
                    <div class="map-control-body">
                        <div class="zoom-controls">
                            <button id="zoom-in" class="control-btn"><i class="fas fa-plus"></i> Zoom In</button>
                            <button id="zoom-out" class="control-btn"><i class="fas fa-minus"></i> Zoom Out</button>
                            <button id="center-view" class="control-btn"><i class="fas fa-crosshairs"></i> Center</button>
                        </div>
                    </div>
                </div>
                <div class="map-control-group" data-group="display-controls">
                    <div class="map-control-header" data-toggle="display-controls">
                        <span class="map-control-title">Display Options</span>
                        <span class="map-control-toggle">▼</span>
                    </div>
                    <div class="map-control-body">
                        <div class="display-controls">
                            <button id="toggle-grid" class="control-btn active" title="Toggle Grid"><i class="fas fa-th"></i> Grid</button>
                            <button id="toggle-labels" class="control-btn active" title="Toggle Labels"><i class="fas fa-tag"></i> Labels</button>
                            <button id="toggle-resources" class="control-btn" title="Toggle Resources"><i class="fas fa-gem"></i> Resources</button>
                        </div>
                    </div>
                </div>
            `;
            // Create wrapper container
            controls = document.createElement('div');
            controls.id = 'map-controls';
            controls.innerHTML = groupsHtml;
            sidebar.appendChild(controls);
            
            // Setup collapse toggles
            var zoomHeader = sidebar.querySelector('[data-toggle="zoom-controls"]');
            if (zoomHeader) {
                zoomHeader.onclick = () => this.toggleGroup('zoom-controls');
            }
            var displayHeader = sidebar.querySelector('[data-toggle="display-controls"]');
            if (displayHeader) {
                displayHeader.onclick = () => this.toggleGroup('display-controls');
            }
        }
        
        // Bind button events
        var zoomInBtn = document.getElementById('zoom-in');
        var zoomOutBtn = document.getElementById('zoom-out');
        var centerBtn = document.getElementById('center-view');
        var gridBtn = document.getElementById('toggle-grid');
        var labelsBtn = document.getElementById('toggle-labels');
        var resourceBtn = document.getElementById('toggle-resources');
        
        if (zoomInBtn) zoomInBtn.onclick = () => this.zoomIn();
        if (zoomOutBtn) zoomOutBtn.onclick = () => this.zoomOut();
        if (centerBtn) centerBtn.onclick = () => this.centerView();
        if (gridBtn) gridBtn.onclick = () => this.toggleGrid();
        if (labelsBtn) labelsBtn.onclick = () => this.toggleLabels();
        if (resourceBtn) resourceBtn.onclick = () => this.toggleResources();
        
        // Restore collapsed states
        this.restoreGroupStates();
    };
    
    // Override createViewModeToggle method
    window.EnhancedMapRenderer.prototype.createViewModeToggle = function() {
        // Append to right sidebar instead of creating floating element
        var sidebar = document.getElementById('right-sidebar');
        if (!sidebar) {
            // Fallback: create container if sidebar doesn't exist
            sidebar = document.createElement('div');
            sidebar.id = 'right-sidebar';
            sidebar.className = 'sidebar sidebar-right';
            document.body.appendChild(sidebar);
        }
        
        // Create or find container within collapsible group
        var container = document.getElementById('map-view-toggle');
        if (!container) {
            // Wrap in collapsible group
            var groupHtml = `
                <div class="map-control-group" data-group="map-filters">
                    <div class="map-control-header" data-toggle="map-filters">
                        <span class="map-control-title">Map Filters</span>
                        <span class="map-control-toggle">▼</span>
                    </div>
                    <div class="map-control-body">
                        <div id="map-view-toggle"></div>
                    </div>
                </div>
            `;
            sidebar.insertAdjacentHTML('afterbegin', groupHtml);
            container = document.getElementById('map-view-toggle');
            
            // Setup collapse toggle
            var header = sidebar.querySelector('[data-toggle="map-filters"]');
            if (header) {
                header.onclick = () => this.toggleGroup('map-filters');
            }
        }
        
        var modes = [
            { id: 'nations', label: 'Nations', icon: 'fas fa-flag' },
            { id: 'alliances', label: 'Alliances', icon: 'fas fa-users' },
            { id: 'treaties', label: 'Treaties', icon: 'fas fa-handshake' },
            { id: 'wars', label: 'Wars', icon: 'fas fa-sword' },
            { id: 'currencies', label: 'Currencies', icon: 'fas fa-coins' }
        ];
        var html = '<div class="toggle-container">';
        for (const m of modes) {
            var active = m.id === this.viewMode ? 'active' : '';
            html += `
                <button id="map-view-${m.id}" class="view-toggle-btn ${active}" data-mode="${m.id}">
                    <i class="${m.icon}"></i>
                    ${m.label}
                </button>
            `;
        }
        html += '</div>';
        container.innerHTML = html;
        for (const m of modes) {
            var btn = document.getElementById(`map-view-${m.id}`);
            if (btn) {
                btn.onclick = () => this.setViewMode(m.id);
            }
        }
        
        // Restore collapsed states
        this.restoreGroupStates();
    };
    
    // Add toggle labels method if missing
    if (!window.EnhancedMapRenderer.prototype.toggleLabels) {
        window.EnhancedMapRenderer.prototype.toggleLabels = function() {
            this.displayLabels = !this.displayLabels;
            var btn = document.getElementById('toggle-labels');
            if (btn) {
                if (this.displayLabels) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            }
            this.scheduleRender();
        };
    }
    
    // Add group toggle functionality
    window.EnhancedMapRenderer.prototype.toggleGroup = function(groupName) {
        var group = document.querySelector(`[data-group="${groupName}"]`);
        if (!group) return;
        
        var isCollapsed = group.classList.contains('collapsed');
        if (isCollapsed) {
            group.classList.remove('collapsed');
            // Save preference
            try {
                var prefs = JSON.parse(localStorage.getItem('map-ui-prefs') || '{}');
                prefs[groupName] = 'open';
                localStorage.setItem('map-ui-prefs', JSON.stringify(prefs));
            } catch (e) {}
        } else {
            group.classList.add('collapsed');
            // Save preference
            try {
                var prefs = JSON.parse(localStorage.getItem('map-ui-prefs') || '{}');
                prefs[groupName] = 'collapsed';
                localStorage.setItem('map-ui-prefs', JSON.stringify(prefs));
            } catch (e) {}
        }
    };
    
    // Add restore group states functionality
    window.EnhancedMapRenderer.prototype.restoreGroupStates = function() {
        try {
            var prefs = JSON.parse(localStorage.getItem('map-ui-prefs') || '{}');
            for (const [groupName, state] of Object.entries(prefs)) {
                if (state === 'collapsed') {
                    var group = document.querySelector(`[data-group="${groupName}"]`);
                    if (group) group.classList.add('collapsed');
                }
            }
        } catch (e) {}
    };
    
    console.log('Map UI collapsible extensions loaded');
}
