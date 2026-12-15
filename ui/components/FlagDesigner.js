/**
 * Flag Designer Component - Custom Flag Creation System
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 */

class FlagDesigner {
    constructor() {
        this.currentFlag = {
            background: '#ffffff',
            pattern1: null,
            pattern1Color: '#ff0000',
            pattern2: null, 
            pattern2Color: '#0000ff',
            symbol: null,
            symbolColor: '#000000',
            symbolSize: 0.8,
            layers: ['background', 'pattern1', 'pattern2', 'symbol'],
            hiddenLayers: [],
            stripes: null,
            uploadedImage: null
        };
        
        this.patterns = this.initializePatterns();
        this.symbols = this.initializeSymbols();
        this.previewCanvas = null;
        this.previewCtx = null;
        
        this.createElement();
        this.bindEvents();
        this.updatePreview();
    }
    /**
     * Initialize available patterns (50 total)
     */
    initializePatterns() {
        return [
            // Basic stripes and divisions
            { id: 'horizontal-stripes-2', name: 'Horizontal Stripes (2)', category: 'stripes' },
            { id: 'horizontal-stripes-3', name: 'Horizontal Stripes (3)', category: 'stripes' },
            { id: 'horizontal-stripes-4', name: 'Horizontal Stripes (4)', category: 'stripes' },
            { id: 'vertical-stripes-2', name: 'Vertical Stripes (2)', category: 'stripes' },
            { id: 'vertical-stripes-3', name: 'Vertical Stripes (3)', category: 'stripes' },
            { id: 'vertical-stripes-4', name: 'Vertical Stripes (4)', category: 'stripes' },
            { id: 'diagonal-left', name: 'Diagonal Left', category: 'diagonal' },
            { id: 'diagonal-right', name: 'Diagonal Right', category: 'diagonal' },
            { id: 'diagonal-cross', name: 'Diagonal Cross', category: 'diagonal' },
            { id: 'saltire', name: 'Saltire (X)', category: 'crosses' },
            
            // Crosses and religious
            { id: 'cross', name: 'Cross', category: 'crosses' },
            { id: 'nordic-cross', name: 'Nordic Cross', category: 'crosses' },
            { id: 'greek-cross', name: 'Greek Cross', category: 'crosses' },
            { id: 'orthodox-cross', name: 'Orthodox Cross', category: 'crosses' },
            
            // Geometric patterns
            { id: 'chevron-up', name: 'Chevron Up', category: 'geometric' },
            { id: 'chevron-down', name: 'Chevron Down', category: 'geometric' },
            { id: 'triangle-top', name: 'Triangle Top', category: 'geometric' },
            { id: 'triangle-bottom', name: 'Triangle Bottom', category: 'geometric' },
            { id: 'diamond', name: 'Diamond', category: 'geometric' },
            { id: 'circle', name: 'Circle', category: 'geometric' },
            
            // Complex patterns
            { id: 'checkered', name: 'Checkered', category: 'complex' },
            { id: 'zigzag', name: 'Zigzag', category: 'complex' },
            { id: 'wavy-horizontal', name: 'Wavy Horizontal', category: 'complex' },
            { id: 'wavy-vertical', name: 'Wavy Vertical', category: 'complex' },
            { id: 'serrated-edge', name: 'Serrated Edge', category: 'complex' },
            
            // Borders and frames
            { id: 'border-thick', name: 'Thick Border', category: 'borders' },
            { id: 'border-thin', name: 'Thin Border', category: 'borders' },
            { id: 'border-double', name: 'Double Border', category: 'borders' },
            { id: 'corner-triangles', name: 'Corner Triangles', category: 'borders' },
            { id: 'frame-ornate', name: 'Ornate Frame', category: 'borders' },
            
            // Quarters and divisions
            { id: 'quarters', name: 'Quarters', category: 'divisions' },
            { id: 'thirds-horizontal', name: 'Thirds Horizontal', category: 'divisions' },
            { id: 'thirds-vertical', name: 'Thirds Vertical', category: 'divisions' },
            { id: 'canton-top-left', name: 'Canton Top Left', category: 'divisions' },
            { id: 'canton-top-right', name: 'Canton Top Right', category: 'divisions' },
            
            // Artistic patterns
            { id: 'sunburst', name: 'Sunburst', category: 'artistic' },
            { id: 'gradient-horizontal', name: 'Gradient Horizontal', category: 'artistic' },
            { id: 'gradient-vertical', name: 'Gradient Vertical', category: 'artistic' },
            { id: 'gradient-radial', name: 'Gradient Radial', category: 'artistic' },
            { id: 'stars-field', name: 'Stars Field', category: 'artistic' },
            
            // Historical patterns  
            { id: 'heraldic-bend', name: 'Heraldic Bend', category: 'heraldic' },
            { id: 'heraldic-pale', name: 'Heraldic Pale', category: 'heraldic' },
            { id: 'heraldic-fess', name: 'Heraldic Fess', category: 'heraldic' },
            { id: 'heraldic-chief', name: 'Heraldic Chief', category: 'heraldic' },
            { id: 'heraldic-base', name: 'Heraldic Base', category: 'heraldic' },
            
            // Special effects
            { id: 'flame-edge', name: 'Flame Edge', category: 'effects' },
            { id: 'torn-edge', name: 'Torn Edge', category: 'effects' },
            { id: 'dotted-pattern', name: 'Dotted Pattern', category: 'effects' },
            { id: 'crosshatch', name: 'Crosshatch', category: 'effects' },
            { id: 'tribal-pattern', name: 'Tribal Pattern', category: 'effects' }
        ];
    }
    /**
     * Initialize available symbols (100 total)
     */
    initializeSymbols() {
        return [
            // Stars and celestial
            { id: 'star-5', name: '5-Point Star', category: 'celestial' },
            { id: 'star-6', name: '6-Point Star', category: 'celestial' },
            { id: 'star-8', name: '8-Point Star', category: 'celestial' },
            { id: 'crescent', name: 'Crescent Moon', category: 'celestial' },
            { id: 'sun', name: 'Sun', category: 'celestial' },
            { id: 'moon-full', name: 'Full Moon', category: 'celestial' },
            { id: 'comet', name: 'Comet', category: 'celestial' },
            { id: 'constellation', name: 'Constellation', category: 'celestial' },
            
            // Animals
            { id: 'eagle', name: 'Eagle', category: 'animals' },
            { id: 'lion', name: 'Lion', category: 'animals' },
            { id: 'bear', name: 'Bear', category: 'animals' },
            { id: 'wolf', name: 'Wolf', category: 'animals' },
            { id: 'dragon', name: 'Dragon', category: 'animals' },
            { id: 'phoenix', name: 'Phoenix', category: 'animals' },
            { id: 'horse', name: 'Horse', category: 'animals' },
            { id: 'bull', name: 'Bull', category: 'animals' },
            { id: 'snake', name: 'Snake', category: 'animals' },
            { id: 'falcon', name: 'Falcon', category: 'animals' },
            { id: 'ram', name: 'Ram', category: 'animals' },
            { id: 'stag', name: 'Stag', category: 'animals' },
            
            // Weapons and military
            { id: 'sword', name: 'Sword', category: 'military' },
            { id: 'crossed-swords', name: 'Crossed Swords', category: 'military' },
            { id: 'shield', name: 'Shield', category: 'military' },
            { id: 'spear', name: 'Spear', category: 'military' },
            { id: 'bow-arrow', name: 'Bow & Arrow', category: 'military' },
            { id: 'axe', name: 'Axe', category: 'military' },
            { id: 'cannon', name: 'Cannon', category: 'military' },
            { id: 'helmet', name: 'Helmet', category: 'military' },
            { id: 'armor', name: 'Armor', category: 'military' },
            { id: 'banner', name: 'War Banner', category: 'military' },
            
            // Nature and plants
            { id: 'tree', name: 'Tree', category: 'nature' },
            { id: 'oak-leaf', name: 'Oak Leaf', category: 'nature' },
            { id: 'rose', name: 'Rose', category: 'nature' },
            { id: 'lily', name: 'Lily', category: 'nature' },
            { id: 'wheat', name: 'Wheat', category: 'nature' },
            { id: 'vine', name: 'Vine', category: 'nature' },
            { id: 'mountain', name: 'Mountain', category: 'nature' },
            { id: 'wave', name: 'Wave', category: 'nature' },
            { id: 'flame', name: 'Flame', category: 'nature' },
            { id: 'lightning', name: 'Lightning', category: 'nature' },
            
            // Religious and spiritual
            { id: 'cross-simple', name: 'Simple Cross', category: 'religious' },
            { id: 'ankh', name: 'Ankh', category: 'religious' },
            { id: 'crescent-star', name: 'Crescent & Star', category: 'religious' },
            { id: 'om', name: 'Om Symbol', category: 'religious' },
            { id: 'yin-yang', name: 'Yin Yang', category: 'religious' },
            { id: 'star-david', name: 'Star of David', category: 'religious' },
            { id: 'dharma-wheel', name: 'Dharma Wheel', category: 'religious' },
            { id: 'trinity', name: 'Trinity Knot', category: 'religious' },
            
            // Geometric shapes
            { id: 'circle-simple', name: 'Circle', category: 'geometric' },
            { id: 'square', name: 'Square', category: 'geometric' },
            { id: 'triangle-up', name: 'Triangle Up', category: 'geometric' },
            { id: 'diamond-simple', name: 'Diamond', category: 'geometric' },
            { id: 'hexagon', name: 'Hexagon', category: 'geometric' },
            { id: 'octagon', name: 'Octagon', category: 'geometric' },
            { id: 'pentagon', name: 'Pentagon', category: 'geometric' },
            { id: 'spiral', name: 'Spiral', category: 'geometric' },
            
            // Tools and objects
            { id: 'hammer', name: 'Hammer', category: 'tools' },
            { id: 'anvil', name: 'Anvil', category: 'tools' },
            { id: 'key', name: 'Key', category: 'tools' },
            { id: 'scales', name: 'Scales', category: 'tools' },
            { id: 'anchor', name: 'Anchor', category: 'tools' },
            { id: 'wheel', name: 'Wheel', category: 'tools' },
            { id: 'gear', name: 'Gear', category: 'tools' },
            { id: 'crown', name: 'Crown', category: 'tools' },
            { id: 'scepter', name: 'Scepter', category: 'tools' },
            { id: 'orb', name: 'Orb', category: 'tools' },
            
            // Abstract and modern
            { id: 'infinity', name: 'Infinity', category: 'abstract' },
            { id: 'atom', name: 'Atom', category: 'abstract' },
            { id: 'DNA', name: 'DNA Helix', category: 'abstract' },
            { id: 'circuit', name: 'Circuit Pattern', category: 'abstract' },
            { id: 'binary', name: 'Binary Code', category: 'abstract' },
            { id: 'wave-sound', name: 'Sound Wave', category: 'abstract' },
            { id: 'network', name: 'Network Node', category: 'abstract' },
            { id: 'matrix', name: 'Matrix Pattern', category: 'abstract' },
            
            // Cultural symbols
            { id: 'fleur-de-lis', name: 'Fleur-de-lis', category: 'cultural' },
            { id: 'shamrock', name: 'Shamrock', category: 'cultural' },
            { id: 'maple-leaf', name: 'Maple Leaf', category: 'cultural' },
            { id: 'cherry-blossom', name: 'Cherry Blossom', category: 'cultural' },
            { id: 'pagoda', name: 'Pagoda', category: 'cultural' },
            { id: 'pyramid', name: 'Pyramid', category: 'cultural' },
            { id: 'totem', name: 'Totem Pole', category: 'cultural' },
            { id: 'mandala', name: 'Mandala', category: 'cultural' },
            
            // Letters and numbers
            { id: 'letter-a', name: 'Letter A', category: 'text' },
            { id: 'letter-omega', name: 'Omega (Ω)', category: 'text' },
            { id: 'letter-alpha', name: 'Alpha (α)', category: 'text' },
            { id: 'roman-i', name: 'Roman I', category: 'text' },
            { id: 'roman-v', name: 'Roman V', category: 'text' },
            { id: 'roman-x', name: 'Roman X', category: 'text' },
            
            // Mythical and fantasy
            { id: 'unicorn', name: 'Unicorn', category: 'mythical' },
            { id: 'griffin', name: 'Griffin', category: 'mythical' },
            { id: 'kraken', name: 'Kraken', category: 'mythical' },
            { id: 'pegasus', name: 'Pegasus', category: 'mythical' },
            { id: 'hydra', name: 'Hydra', category: 'mythical' },
            { id: 'chimera', name: 'Chimera', category: 'mythical' },
            
            // Heraldic symbols
            { id: 'fleur-heraldic', name: 'Heraldic Fleur', category: 'heraldic' },
            { id: 'lion-rampant', name: 'Lion Rampant', category: 'heraldic' },
            { id: 'eagle-spread', name: 'Eagle Displayed', category: 'heraldic' },
            { id: 'castle', name: 'Castle', category: 'heraldic' },
            { id: 'tower', name: 'Tower', category: 'heraldic' },
            { id: 'bridge', name: 'Bridge', category: 'heraldic' }
        ];
    }
    /**
     * Create flag designer DOM structure
     */
    createElement() {
        this.element = document.createElement('div');
        this.element.className = 'flag-designer';
        
        this.element.innerHTML = `
            <div class="flag-designer-content">
                <div class="flag-preview-section">
                    <h3>🏳️ Flag Preview</h3>
                    <div class="flag-preview-container">
                        <canvas id="flag-preview-canvas" width="300" height="200"></canvas>
                        <div class="flag-controls">
                            <button class="btn btn-outline" id="randomize-flag">🎲 Randomize</button>
                            <button class="btn btn-outline" id="clear-flag">🗑️ Clear</button>
                        </div>
                    </div>
                    
                    <div class="flag-upload-section">
                        <h4>📤 Upload Custom Flag</h4>
                        <div class="upload-area" id="flag-upload-area">
                            <input type="file" id="flag-upload" accept="image/*" style="display: none;">
                            <label for="flag-upload" class="upload-label">
                                <div class="upload-icon">📁</div>
                                <div class="upload-text">Click to upload or drag image here</div>
                                <div class="upload-hint">(JPG, PNG, SVG - Max 2MB)</div>
                            </label>
                        </div>
                        <button class="btn btn-secondary" id="clear-uploaded-flag" style="display: none;">Remove Uploaded Flag</button>
                    </div>
                </div>
                
                <div class="flag-editor-section">
                    <div class="editor-tabs">
                        <button class="editor-tab active" data-tab="layers">🎭 Layers</button>
                        <button class="editor-tab" data-tab="patterns">🎨 Patterns</button>
                        <button class="editor-tab" data-tab="symbols">⭐ Symbols</button>
                        <button class="editor-tab" data-tab="colors">🌈 Colors</button>
                    </div>
                    
                    <div class="editor-content">
                        ${this.createLayersTab()}
                        ${this.createPatternsTab()}
                        ${this.createSymbolsTab()}
                        ${this.createColorsTab()}
                    </div>
                </div>
            </div>
        `;
        
        this.setupCanvas();
    }
    /**
     * Create layers tab content
     */
    createLayersTab() {
        return `
            <div class="editor-tab-pane active" data-tab="layers">
                <h4>🎭 Layer Management</h4>
                <p class="tab-description">Reorder layers by dragging. Higher layers appear on top.</p>
                
                <div class="layer-list" id="layer-list">
                    <div class="layer-item" data-layer="symbol" draggable="true">
                        <div class="layer-handle">⋮⋮</div>
                        <div class="layer-info">
                            <span class="layer-name">Symbol</span>
                            <span class="layer-status" id="symbol-status">None</span>
                        </div>
                        <div class="layer-controls">
                            <button class="layer-toggle" data-layer="symbol" title="Toggle visibility">👁️</button>
                        </div>
                    </div>
                    
                    <div class="layer-item" data-layer="pattern2" draggable="true">
                        <div class="layer-handle">⋮⋮</div>
                        <div class="layer-info">
                            <span class="layer-name">Pattern 2</span>
                            <span class="layer-status" id="pattern2-status">None</span>
                        </div>
                        <div class="layer-controls">
                            <button class="layer-toggle" data-layer="pattern2" title="Toggle visibility">👁️</button>
                        </div>
                    </div>
                    
                    <div class="layer-item" data-layer="pattern1" draggable="true">
                        <div class="layer-handle">⋮⋮</div>
                        <div class="layer-info">
                            <span class="layer-name">Pattern 1</span>
                            <span class="layer-status" id="pattern1-status">None</span>
                        </div>
                        <div class="layer-controls">
                            <button class="layer-toggle" data-layer="pattern1" title="Toggle visibility">👁️</button>
                        </div>
                    </div>
                    
                    <div class="layer-item background-layer" data-layer="background">
                        <div class="layer-handle">⋮⋮</div>
                        <div class="layer-info">
                            <span class="layer-name">Background</span>
                            <span class="layer-status" id="background-status">Solid Color</span>
                        </div>
                        <div class="layer-controls">
                            <span class="layer-lock">🔒</span>
                        </div>
                    </div>
                </div>
                
                <div class="layer-help">
                    <h5>💡 Layer Tips</h5>
                    <ul>
                        <li>Drag layers to reorder them</li>
                        <li>Click the eye icon to toggle visibility</li>
                        <li>Background is always at the bottom</li>
                        <li>Use up to 2 patterns and 1 symbol</li>
                    </ul>
                </div>
            </div>
        `;
    }
    /**
     * Create patterns tab content
     */
    createPatternsTab() {
var categories = [...new Set(this.patterns.map(p => p.category))];
        
        return `
            <div class="editor-tab-pane" data-tab="patterns">
                <h4>🎨 Pattern Selection</h4>
                <p class="tab-description">Choose up to 2 patterns to layer on your flag</p>
                
                <div class="pattern-controls">
                    <div class="pattern-slot-selector">
                        <label for="pattern-slot-select">Apply to:</label>
                        <select id="pattern-slot-select">
                            <option value="pattern1">Pattern Layer 1</option>
                            <option value="pattern2">Pattern Layer 2</option>
                        </select>
                    </div>
                    
                    <div class="pattern-category-filter">
                        <label for="pattern-category-filter">Category:</label>
                        <select id="pattern-category-filter">
                            <option value="all">All Categories</option>
                            ${categories.map(cat => `
                                <option value="${cat}">${this.capitalizeFirst(cat)}</option>
                            `).join('')}
                        </select>
                    </div>
                </div>
                
                <div class="pattern-grid" id="pattern-grid">
                    ${this.patterns.map(pattern => `
                        <div class="pattern-item" data-pattern="${pattern.id}" data-category="${pattern.category}">
                            <div class="pattern-preview">
                                <canvas class="pattern-canvas" width="60" height="40" data-pattern="${pattern.id}"></canvas>
                            </div>
                            <div class="pattern-name">${pattern.name}</div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="current-patterns">
                    <h5>Current Patterns:</h5>
                    <div class="current-pattern-list">
                        <div class="current-pattern" id="current-pattern1">
                            <strong>Pattern 1:</strong> <span id="pattern1-name">None</span>
                            <button class="btn-small btn-danger" data-action="flagClearPattern" data-payload='{"slot":"pattern1"}'>Remove</button>
                        </div>
                        <div class="current-pattern" id="current-pattern2">
                            <strong>Pattern 2:</strong> <span id="pattern2-name">None</span>
                            <button class="btn-small btn-danger" data-action="flagClearPattern" data-payload='{"slot":"pattern2"}'>Remove</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    /**
     * Create symbols tab content
     */
    createSymbolsTab() {
var categories = [...new Set(this.symbols.map(s => s.category))];
        
        return `
            <div class="editor-tab-pane" data-tab="symbols">
                <h4>⭐ Symbol Selection</h4>
                <p class="tab-description">Choose one symbol to represent your nation</p>
                
                <div class="symbol-controls">
                    <div class="symbol-category-filter">
                        <label for="symbol-category-filter">Category:</label>
                        <select id="symbol-category-filter">
                            <option value="all">All Categories</option>
                            ${categories.map(cat => `
                                <option value="${cat}">${this.capitalizeFirst(cat)}</option>
                            `).join('')}
                        </select>
                    </div>
                    
                    <div class="symbol-size-control">
                        <label for="symbol-size">Size:</label>
                        <input type="range" id="symbol-size" min="0.3" max="1.5" step="0.1" value="0.8">
                        <span id="symbol-size-display">80%</span>
                    </div>
                </div>
                
                <div class="symbol-grid" id="symbol-grid">
                    ${this.symbols.map(symbol => `
                        <div class="symbol-item" data-symbol="${symbol.id}" data-category="${symbol.category}">
                            <div class="symbol-preview">
                                <canvas class="symbol-canvas" width="50" height="50" data-symbol="${symbol.id}"></canvas>
                            </div>
                            <div class="symbol-name">${symbol.name}</div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="current-symbol">
                    <h5>Current Symbol:</h5>
                    <div class="current-symbol-display">
                        <strong>Symbol:</strong> <span id="current-symbol-name">None</span>
                        <button class="btn-small btn-danger" data-action="flagClearSymbol">Remove</button>
                    </div>
                </div>
            </div>
        `;
    }
    /**
     * Create colors tab content
     */
    createColorsTab() {
var commonColors = [
            '#ffffff', '#000000', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff',
            '#800000', '#008000', '#000080', '#808000', '#800080', '#008080', '#c0c0c0', '#808080',
            '#ffa500', '#a52a2a', '#daa520', '#006400', '#4b0082', '#dc143c', '#00ced1', '#ff1493',
            '#228b22', '#ff69b4', '#cd5c5c', '#4169e1', '#32cd32', '#dda0dd', '#87ceeb', '#98fb98'
        ];
        
        return `
            <div class="editor-tab-pane" data-tab="colors">
                <h4>🌈 Color Customization</h4>
                <p class="tab-description">Customize colors for each layer of your flag</p>
                
                <div class="color-sections">
                    <div class="color-section">
                        <h5>🎨 Background Color</h5>
                        <div class="color-controls">
                            <input type="color" id="background-color" value="${this.currentFlag.background}">
                            <div class="color-presets">
                                ${commonColors.map(color => `
                                    <div class="color-preset" style="background-color: ${color}" data-color="${color}" data-target="background"></div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                    
                    <div class="color-section">
                        <h5>🎨 Pattern 1 Color</h5>
                        <div class="color-controls">
                            <input type="color" id="pattern1-color" value="${this.currentFlag.pattern1Color}">
                            <div class="color-presets">
                                ${commonColors.map(color => `
                                    <div class="color-preset" style="background-color: ${color}" data-color="${color}" data-target="pattern1"></div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                    
                    <div class="color-section">
                        <h5>🎨 Pattern 2 Color</h5>
                        <div class="color-controls">
                            <input type="color" id="pattern2-color" value="${this.currentFlag.pattern2Color}">
                            <div class="color-presets">
                                ${commonColors.map(color => `
                                    <div class="color-preset" style="background-color: ${color}" data-color="${color}" data-target="pattern2"></div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                    
                    <div class="color-section">
                        <h5>🎨 Symbol Color</h5>
                        <div class="color-controls">
                            <input type="color" id="symbol-color" value="${this.currentFlag.symbolColor}">
                            <div class="color-presets">
                                ${commonColors.map(color => `
                                    <div class="color-preset" style="background-color: ${color}" data-color="${color}" data-target="symbol"></div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="color-tools">
                    <h5>🛠️ Color Tools</h5>
                    <div class="color-tool-buttons">
                        <button class="btn btn-outline" data-action="flagRandomColors">🎲 Random Colors</button>
                        <button class="btn btn-outline" data-action="flagHarmoniousColors">🎨 Harmonious Palette</button>
                        <button class="btn btn-outline" data-action="flagResetColors">↩️ Reset Colors</button>
                    </div>
                </div>
            </div>
        `;
    }
    /**
     * Setup canvas for flag preview
     */
    setupCanvas() {
        this.previewCanvas = this.element.querySelector('#flag-preview-canvas');
        this.previewCtx = this.previewCanvas.getContext('2d');
        
        // Setup pattern preview canvases
        this.setupPatternPreviews();
        this.setupSymbolPreviews();
    }
    
    /**
     * Setup pattern preview canvases
     */
    setupPatternPreviews() {
var patternCanvases = this.element.querySelectorAll('.pattern-canvas');
        patternCanvases.forEach(canvas => {
var patternId = canvas.dataset.pattern;
var ctx = canvas.getContext('2d');
            this.drawPatternPreview(ctx, patternId, 60, 40);
        });
    }
    
    /**
     * Setup symbol preview canvases
     */
    setupSymbolPreviews() {
var symbolCanvases = this.element.querySelectorAll('.symbol-canvas');
        symbolCanvases.forEach(canvas => {
var symbolId = canvas.dataset.symbol;
var ctx = canvas.getContext('2d');
            this.drawSymbolPreview(ctx, symbolId, 50, 50);
        });
    }
    
    /**
     * Bind event handlers
     */
    bindEvents() {
        // Tab switching
        this.element.addEventListener('click', (e) => {
            if (e.target.classList.contains('editor-tab')) {
                e.stopPropagation();
                this.switchTab(e.target.dataset.tab);
            }
        });
        
        // Pattern selection
        this.element.addEventListener('click', (e) => {
            if (e.target.closest('.pattern-item')) {
                var slotSelect = this.element.querySelector('#pattern-slot-select');
                var slot = slotSelect.value;
                this.selectPattern(e.target.closest('.pattern-item').dataset.pattern, slot);
                if (slot === 'pattern1') slotSelect.value = 'pattern2';
            }
        });
        
        // Symbol selection
        this.element.addEventListener('click', (e) => {
            if (e.target.closest('.symbol-item')) {
var symbolId = e.target.closest('.symbol-item').dataset.symbol;
                this.selectSymbol(symbolId);
            }
        });

        // Layer visibility toggles
        this.element.addEventListener('click', (e) => {
            var toggleBtn = e.target.closest('.layer-toggle');
            if (toggleBtn) {
                this.toggleLayerVisibility(toggleBtn.dataset.layer, toggleBtn);
            }
        });
        
        // Color changes
        this.element.addEventListener('input', (e) => {
            if (e.target.type === 'color') {
var colorType = e.target.id.replace('-color', '');
                this.updateColor(colorType, e.target.value);
            }
            
            if (e.target.id === 'symbol-size') {
                this.currentFlag.symbolSize = parseFloat(e.target.value);
                this.element.querySelector('#symbol-size-display').textContent = Math.round(e.target.value * 100) + '%';
                this.updatePreview();
            }
        });
        
        // Color presets
        this.element.addEventListener('click', (e) => {
            if (e.target.classList.contains('color-preset')) {
var color = e.target.dataset.color;
var target = e.target.dataset.target;
                this.updateColor(target, color);
                this.element.querySelector(`#${target}-color`).value = color;
            }
        });
        

        this.element.addEventListener('change', (e) => {
            if (e.target.id === 'pattern-category-filter') {
                this.filterPatterns(e.target.value);
            }
            if (e.target.id === 'symbol-category-filter') {
                this.filterSymbols(e.target.value);
            }
        });
        
        // File upload
        this.element.addEventListener('change', (e) => {
            if (e.target.id === 'flag-upload') {
                this.handleFlagUpload(e.target.files[0]);
            }
        });
        
        // Drag and drop for layers
        this.setupLayerDragDrop();
        
        // Control buttons
        this.element.addEventListener('click', (e) => {
            if (e.target.id === 'randomize-flag') {
                this.randomizeFlag();
            }
            if (e.target.id === 'clear-flag') {
                this.clearFlag();
            }
            if (e.target.id === 'clear-uploaded-flag') {
                this.clearUploadedFlag();
            }
        });
    }
    /**
     * Switch between editor tabs
     */
    switchTab(tabName) {
        // Update tab buttons
        this.element.querySelectorAll('.editor-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        this.element.querySelector(`.editor-tab[data-tab="${tabName}"]`).classList.add('active');
        
        // Update tab content
        this.element.querySelectorAll('.editor-tab-pane').forEach(pane => {
            pane.classList.remove('active');
        });
        this.element.querySelector(`.editor-tab-pane[data-tab="${tabName}"]`).classList.add('active');
        this.updatePreview();
    }
    
    /**
     * Select a pattern for a specific slot
     */
    selectPattern(patternId, slot) {
var pattern = this.patterns.find(p => p.id === patternId);
        if (!pattern) return;
        
        this.currentFlag[slot] = patternId;
        this.currentFlag.stripes = null;
        this.element.querySelector(`#${slot}-name`).textContent = pattern.name;
        this.element.querySelector(`#${slot}-status`).textContent = pattern.name;
        this.element.querySelectorAll('.pattern-item').forEach(item => {
            item.classList.toggle('selected', item.dataset.pattern === patternId);
        });
        this.updatePreview();
    }
    
    /**
     * Select a symbol
     */
    selectSymbol(symbolId) {
var symbol = this.symbols.find(s => s.id === symbolId);
        if (!symbol) return;
        
        this.currentFlag.symbol = symbolId;
        this.currentFlag.stripes = null;
        this.element.querySelector('#current-symbol-name').textContent = symbol.name;
        this.element.querySelector('#symbol-status').textContent = symbol.name;
        this.element.querySelectorAll('.symbol-item').forEach(item => {
            item.classList.toggle('selected', item.dataset.symbol === symbolId);
        });
        this.updatePreview();
    }
    
    /**
     * Update color for a layer
     */
    updateColor(layer, color) {
        if (layer === 'background') {
            this.currentFlag.background = color;
        } else if (layer === 'pattern1') {
            this.currentFlag.pattern1Color = color;
        } else if (layer === 'pattern2') {
            this.currentFlag.pattern2Color = color;
        } else if (layer === 'symbol') {
            this.currentFlag.symbolColor = color;
        }
        this.updatePreview();
    }
    
    /**
     * Clear a pattern
     */
    clearPattern(slot) {
        this.currentFlag[slot] = null;
        this.element.querySelector(`#${slot}-name`).textContent = 'None';
        this.element.querySelector(`#${slot}-status`).textContent = 'None';
        var otherSlot = slot === 'pattern1' ? 'pattern2' : 'pattern1';
        this.element.querySelectorAll('.pattern-item').forEach(item => {
            if (item.dataset.pattern === this.currentFlag[otherSlot]) item.classList.add('selected');
            else if (!this.currentFlag[otherSlot]) item.classList.remove('selected');
        });
        this.updatePreview();
    }
    
    /**
     * Clear symbol
     */
    clearSymbol() {
        this.currentFlag.symbol = null;
        this.element.querySelector('#current-symbol-name').textContent = 'None';
        this.element.querySelector('#symbol-status').textContent = 'None';
        this.element.querySelectorAll('.symbol-item.selected').forEach(item => item.classList.remove('selected'));
        this.updatePreview();
    }

    toggleLayerVisibility(layer, button) {
        if (!layer) return;
        var idx = this.currentFlag.hiddenLayers.indexOf(layer);
        var hidden;
        if (idx === -1) {
            this.currentFlag.hiddenLayers.push(layer);
            hidden = true;
        } else {
            this.currentFlag.hiddenLayers.splice(idx, 1);
            hidden = false;
        }
        if (button) button.textContent = hidden ? '\🚫' : '\U0001F441\uFE0F';
        var item = this.element.querySelector(`.layer-item[data-layer="${layer}"]`);
        if (item) item.classList.toggle('layer-hidden', hidden);
        this.updatePreview();
    }
    
    /**
     * Filter patterns by category
     */
    filterPatterns(category) {
var patterns = this.element.querySelectorAll('.pattern-item');
        patterns.forEach(pattern => {
            if (category === 'all' || pattern.dataset.category === category) {
                pattern.style.display = 'block';
            } else {
                pattern.style.display = 'none';
            }
        });
    }
    
    /**
     * Filter symbols by category  
     */
    filterSymbols(category) {
var symbols = this.element.querySelectorAll('.symbol-item');
        symbols.forEach(symbol => {
            if (category === 'all' || symbol.dataset.category === category) {
                symbol.style.display = 'block';
            } else {
                symbol.style.display = 'none';
            }
        });
    }
    /**
     * Update the flag preview
     */
    updatePreview() {
        if (!this.previewCtx) return;
var canvas = this.previewCanvas;
var ctx = this.previewCtx;
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // If uploaded image, show that instead
        if (this.currentFlag.uploadedImage) {
            ctx.drawImage(this.currentFlag.uploadedImage, 0, 0, canvas.width, canvas.height);
            return;
        }
        
        if (window.FlagRenderer) {
            window.FlagRenderer.draw(ctx, this.currentFlag, canvas.width, canvas.height);
        } else {
            this.drawBackground(ctx, canvas.width, canvas.height);
        }
    }

    refresh() {
        this.updatePreview();
    }
    
    /**
     * Draw background
     */
    drawBackground(ctx, width, height) {
        ctx.fillStyle = this.currentFlag.background;
        ctx.fillRect(0, 0, width, height);
    }
    
    /**
     * Draw pattern (delegates to the shared FlagRenderer)
     */
    drawPattern(ctx, patternId, color, width, height) {
        if (window.FlagRenderer) {
            window.FlagRenderer.drawPattern(ctx, patternId, color, width, height);
        }
    }

    /**
     * Draw symbol (delegates to the shared FlagRenderer)
     */
    drawSymbol(ctx, symbolId, color, width, height) {
        if (window.FlagRenderer) {
            window.FlagRenderer.drawSymbol(ctx, symbolId, color, width, height, this.currentFlag.symbolSize || 0.8, this.currentFlag.background);
        }
    }

    /**
     * Draw a star symbol (delegates to the shared FlagRenderer)
     */
    drawStar(ctx, cx, cy, points, outerRadius, innerRadius) {
        if (window.FlagRenderer) {
            window.FlagRenderer.drawStar(ctx, cx, cy, points, outerRadius, innerRadius);
        }
    }

    /**
     * Draw pattern preview
     */
    drawPatternPreview(ctx, patternId, width, height) {
        if (window.FlagRenderer) {
            window.FlagRenderer.patternPreview(ctx, patternId, width, height);
            return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#f0f0f0';
        ctx.fillRect(0, 0, width, height);
        this.drawPattern(ctx, patternId, '#333333', width, height);
    }

    /**
     * Draw symbol preview
     */
    drawSymbolPreview(ctx, symbolId, width, height) {
        if (window.FlagRenderer) {
            window.FlagRenderer.symbolPreview(ctx, symbolId, width, height);
            return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#f0f0f0';
        ctx.fillRect(0, 0, width, height);
        this.drawSymbol(ctx, symbolId, '#333333', width, height);
    }

    /**
     * Handle flag image upload
     */
    handleFlagUpload(file) {
        if (!file) return;
        
        // Check file size (2MB limit)
        if (file.size > 2 * 1024 * 1024) {
            alert('File too large. Please choose an image under 2MB.');
            return;
        }
var reader = new FileReader();
        reader.onload = (e) => {
var img = new Image();
            img.onload = () => {
                this.currentFlag.uploadedImage = img;
                this.element.querySelector('#clear-uploaded-flag').style.display = 'block';
                this.updatePreview();
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }
    
    /**
     * Clear uploaded flag
     */
    clearUploadedFlag() {
        this.currentFlag.uploadedImage = null;
        this.element.querySelector('#flag-upload').value = '';
        this.element.querySelector('#clear-uploaded-flag').style.display = 'none';
        this.updatePreview();
    }
    
    /**
     * Randomize flag design
     */
    randomizeFlag() {
        // Random patterns
        if (Math.random() > 0.3) {
var randomPattern1 = this.patterns[Math.floor(Math.random() * this.patterns.length)];
            this.selectPattern(randomPattern1.id, 'pattern1');
        }
        
        if (Math.random() > 0.6) {
var randomPattern2 = this.patterns[Math.floor(Math.random() * this.patterns.length)];
            this.selectPattern(randomPattern2.id, 'pattern2');
        }
        
        // Random symbol
        if (Math.random() > 0.4) {
var randomSymbol = this.symbols[Math.floor(Math.random() * this.symbols.length)];
            this.selectSymbol(randomSymbol.id);
        }
        
        // Random colors
        this.generateRandomColors();
    }
    
    /**
     * Generate random colors
     */
    generateRandomColors() {
        this.currentFlag.background = this.getRandomColor();
        this.currentFlag.pattern1Color = this.getRandomColor();
        this.currentFlag.pattern2Color = this.getRandomColor();
        this.currentFlag.symbolColor = this.getRandomColor();
        
        // Update color inputs
        this.element.querySelector('#background-color').value = this.currentFlag.background;
        this.element.querySelector('#pattern1-color').value = this.currentFlag.pattern1Color;
        this.element.querySelector('#pattern2-color').value = this.currentFlag.pattern2Color;
        this.element.querySelector('#symbol-color').value = this.currentFlag.symbolColor;
        
        this.updatePreview();
    }
    /**
     * Generate harmonious color palette
     */
    generateHarmoniousColors() {
var baseHue = Math.random() * 360;
        
        // Generate complementary and analogous colors
        this.currentFlag.background = this.hslToHex(baseHue, 20, 90);
        this.currentFlag.pattern1Color = this.hslToHex((baseHue + 180) % 360, 70, 50);
        this.currentFlag.pattern2Color = this.hslToHex((baseHue + 60) % 360, 60, 60);
        this.currentFlag.symbolColor = this.hslToHex((baseHue + 30) % 360, 80, 30);
        
        // Update color inputs
        this.element.querySelector('#background-color').value = this.currentFlag.background;
        this.element.querySelector('#pattern1-color').value = this.currentFlag.pattern1Color;
        this.element.querySelector('#pattern2-color').value = this.currentFlag.pattern2Color;
        this.element.querySelector('#symbol-color').value = this.currentFlag.symbolColor;
        
        this.updatePreview();
    }
    
    /**
     * Reset colors to defaults
     */
    resetColors() {
        this.currentFlag.background = '#ffffff';
        this.currentFlag.pattern1Color = '#ff0000';
        this.currentFlag.pattern2Color = '#0000ff';
        this.currentFlag.symbolColor = '#000000';
        
        // Update color inputs
        this.element.querySelector('#background-color').value = this.currentFlag.background;
        this.element.querySelector('#pattern1-color').value = this.currentFlag.pattern1Color;
        this.element.querySelector('#pattern2-color').value = this.currentFlag.pattern2Color;
        this.element.querySelector('#symbol-color').value = this.currentFlag.symbolColor;
        
        this.updatePreview();
    }
    
    /**
     * Clear entire flag
     */
    clearFlag() {
        this.currentFlag.pattern1 = null;
        this.currentFlag.pattern2 = null;
        this.currentFlag.symbol = null;
        this.currentFlag.uploadedImage = null;
        this.currentFlag.hiddenLayers = [];
        this.currentFlag.stripes = null;
        this.currentFlag.layers = ['background', 'pattern1', 'pattern2', 'symbol'];

        // Update UI
        this.element.querySelector('#pattern1-name').textContent = 'None';
        this.element.querySelector('#pattern2-name').textContent = 'None';
        this.element.querySelector('#current-symbol-name').textContent = 'None';
        this.element.querySelector('#pattern1-status').textContent = 'None';
        this.element.querySelector('#pattern2-status').textContent = 'None';
        this.element.querySelector('#symbol-status').textContent = 'None';
        this.element.querySelector('#flag-upload').value = '';
        this.element.querySelector('#clear-uploaded-flag').style.display = 'none';
        this.element.querySelectorAll('.pattern-item.selected, .symbol-item.selected').forEach(item => item.classList.remove('selected'));
        this.element.querySelectorAll('.layer-toggle').forEach(btn => { btn.textContent = '\U0001F441\uFE0F'; });
        this.element.querySelectorAll('.layer-item.layer-hidden').forEach(item => item.classList.remove('layer-hidden'));
        this.reorderLayerDOM();

        this.resetColors();
    }
    
    /**
     * Setup layer drag and drop
     */
    setupLayerDragDrop() {
var layerList = this.element.querySelector('#layer-list');
var draggedElement = null;
        
        layerList.addEventListener('dragstart', (e) => {
            if (e.target.classList.contains('layer-item') && !e.target.classList.contains('background-layer')) {
                draggedElement = e.target;
                e.target.style.opacity = '0.5';
            }
        });
        
        layerList.addEventListener('dragend', (e) => {
            if (e.target === draggedElement) {
                e.target.style.opacity = '';
                draggedElement = null;
            }
        });
        
        layerList.addEventListener('dragover', (e) => {
            e.preventDefault();
        });
        
        layerList.addEventListener('drop', (e) => {
            e.preventDefault();
            if (draggedElement && e.target.closest('.layer-item') && 
                !e.target.closest('.layer-item').classList.contains('background-layer')) {
var targetElement = e.target.closest('.layer-item');
var allItems = Array.from(layerList.children);
var draggedIndex = allItems.indexOf(draggedElement);
var targetIndex = allItems.indexOf(targetElement);
                
                if (draggedIndex > targetIndex) {
                    layerList.insertBefore(draggedElement, targetElement);
                } else {
                    layerList.insertBefore(draggedElement, targetElement.nextSibling);
                }
                
                // Update layer order
                this.updateLayerOrder();
            }
        });
    }
    /**
     * Update layer rendering order based on DOM position
     */
    updateLayerOrder() {
var layerItems = this.element.querySelectorAll('.layer-item');
var newOrder = [];
        
        // Build order from DOM (reverse since we want top items to render last)
        for (let i = layerItems.length - 1; i >= 0; i--) {
var layer = layerItems[i].dataset.layer;
            if (layer) {
                newOrder.push(layer);
            }
        }
        
        this.currentFlag.layers = newOrder;
        this.updatePreview();
    }
    
    /**
     * Get random color
     */
    getRandomColor() {
var letters = '0123456789ABCDEF';
var color = '#';
        for (let i = 0; i < 6; i++) {
            color += letters[Math.floor(Math.random() * 16)];
        }
        return color;
    }
    
    /**
     * Convert HSL to Hex
     */
    hslToHex(h, s, l) {
        h /= 360;
        s /= 100;
        l /= 100;
var c = (1 - Math.abs(2 * l - 1)) * s;
var x = c * (1 - Math.abs(((h * 6) % 2) - 1));
var m = l - c / 2;
var r = 0, g = 0, b = 0;
        
        if (0 <= h && h < 1/6) {
            r = c; g = x; b = 0;
        } else if (1/6 <= h && h < 2/6) {
            r = x; g = c; b = 0;
        } else if (2/6 <= h && h < 3/6) {
            r = 0; g = c; b = x;
        } else if (3/6 <= h && h < 4/6) {
            r = 0; g = x; b = c;
        } else if (4/6 <= h && h < 5/6) {
            r = x; g = 0; b = c;
        } else if (5/6 <= h && h < 1) {
            r = c; g = 0; b = x;
        }
        
        r = Math.round((r + m) * 255);
        g = Math.round((g + m) * 255);
        b = Math.round((b + m) * 255);
        
        return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }
    
    /**
     * Capitalize first letter
     */
    capitalizeFirst(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }
    
    /**
     * Get current flag data
     */
    getFlagData() {
        if (this.currentFlag.uploadedImage) {
            // Encode as a compact JPEG (PNG data URLs routinely exceed the
            // server request body limit and fail the save with a 400).
            var outCanvas = document.createElement('canvas');
            outCanvas.width = this.previewCanvas.width;
            outCanvas.height = this.previewCanvas.height;
            var outCtx = outCanvas.getContext('2d');
            outCtx.fillStyle = '#ffffff';
            outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
            outCtx.drawImage(this.currentFlag.uploadedImage, 0, 0, outCanvas.width, outCanvas.height);
            return {
                type: 'uploaded',
                data: outCanvas.toDataURL('image/jpeg', 0.82)
            };
        } else {
            // Return flag configuration
            return {
                type: 'designed',
                data: {
                    background: this.currentFlag.background,
                    pattern1: this.currentFlag.pattern1,
                    pattern1Color: this.currentFlag.pattern1Color,
                    pattern2: this.currentFlag.pattern2,
                    pattern2Color: this.currentFlag.pattern2Color,
                    symbol: this.currentFlag.symbol,
                    symbolColor: this.currentFlag.symbolColor,
                    symbolSize: this.currentFlag.symbolSize || 0.8,
                    layers: this.currentFlag.layers.slice(),
                    hiddenLayers: (this.currentFlag.hiddenLayers || []).slice(),
                    stripeCount: this.currentFlag.stripes ? this.currentFlag.stripes.count : 1,
                    stripeOrientation: this.currentFlag.stripes ? this.currentFlag.stripes.orientation : 'horizontal',
                    colors: this.currentFlag.stripes ? this.currentFlag.stripes.colors.slice() : []
                }
            };
        }
    }
    
    /**
     * Load flag from data
     */
    loadFlagData(flagData) {
        var normalized = (window.FlagRenderer && flagData)
            ? window.FlagRenderer.normalize(flagData)
            : null;
        if (normalized && normalized.type === 'uploaded') {
            var img = new Image();
            img.onload = () => {
                this.currentFlag.uploadedImage = img;
                this.element.querySelector('#clear-uploaded-flag').style.display = 'block';
                this.updatePreview();
            };
            img.src = normalized.data;
            return;
        }
        if (!normalized) {
            this.updatePreview();
            return;
        }
        this.currentFlag.background = normalized.background;
        this.currentFlag.pattern1 = normalized.pattern1;
        this.currentFlag.pattern1Color = normalized.pattern1Color;
        this.currentFlag.pattern2 = normalized.pattern2;
        this.currentFlag.pattern2Color = normalized.pattern2Color;
        this.currentFlag.symbol = normalized.symbol;
        this.currentFlag.symbolColor = normalized.symbolColor;
        this.currentFlag.symbolSize = normalized.symbolSize;
        this.currentFlag.layers = normalized.layers.slice();
        this.currentFlag.hiddenLayers = (normalized.hiddenLayers || []).slice();
        this.currentFlag.stripes = normalized.stripes;
        this.currentFlag.uploadedImage = null;

        this.reorderLayerDOM();
        this.updateUIFromFlag();
        this.updatePreview();
    }

    reorderLayerDOM() {
        var layerList = this.element.querySelector('#layer-list');
        if (!layerList) return;
        var itemsByLayer = {};
        layerList.querySelectorAll('.layer-item').forEach(item => {
            itemsByLayer[item.dataset.layer] = item;
        });
        var topToBottom = this.currentFlag.layers.slice().reverse();
        topToBottom.forEach(layer => {
            if (itemsByLayer[layer]) layerList.appendChild(itemsByLayer[layer]);
        });
    }
    
    /**
     * Update UI elements from current flag data
     */
    updateUIFromFlag() {
        // Update color inputs
        this.element.querySelector('#background-color').value = this.currentFlag.background;
        this.element.querySelector('#pattern1-color').value = this.currentFlag.pattern1Color;
        this.element.querySelector('#pattern2-color').value = this.currentFlag.pattern2Color;
        this.element.querySelector('#symbol-color').value = this.currentFlag.symbolColor;
        
        // Update pattern displays
        var pattern1 = this.currentFlag.pattern1 ? this.patterns.find(p => p.id === this.currentFlag.pattern1) : null;
        this.element.querySelector('#pattern1-name').textContent = pattern1 ? pattern1.name : 'None';
        this.element.querySelector('#pattern1-status').textContent = pattern1 ? pattern1.name : 'None';

        var pattern2 = this.currentFlag.pattern2 ? this.patterns.find(p => p.id === this.currentFlag.pattern2) : null;
        this.element.querySelector('#pattern2-name').textContent = pattern2 ? pattern2.name : 'None';
        this.element.querySelector('#pattern2-status').textContent = pattern2 ? pattern2.name : 'None';

        this.element.querySelectorAll('.pattern-item').forEach(item => {
            item.classList.toggle('selected', item.dataset.pattern === this.currentFlag.pattern1 || item.dataset.pattern === this.currentFlag.pattern2);
        });

        // Update symbol display
        var symbol = this.currentFlag.symbol ? this.symbols.find(s => s.id === this.currentFlag.symbol) : null;
        this.element.querySelector('#current-symbol-name').textContent = symbol ? symbol.name : 'None';
        this.element.querySelector('#symbol-status').textContent = symbol ? symbol.name : 'None';
        this.element.querySelectorAll('.symbol-item').forEach(item => {
            item.classList.toggle('selected', item.dataset.symbol === this.currentFlag.symbol);
        });

        // Update layer visibility UI
        this.element.querySelectorAll('.layer-toggle').forEach(btn => {
            var isHidden = (this.currentFlag.hiddenLayers || []).indexOf(btn.dataset.layer) !== -1;
            btn.textContent = isHidden ? '\🚫' : '\U0001F441\uFE0F';
            var item = this.element.querySelector(`.layer-item[data-layer="${btn.dataset.layer}"]`);
            if (item) item.classList.toggle('layer-hidden', isHidden);
        });

        // Update symbol size
var sizeSlider = this.element.querySelector('#symbol-size');
var sizeDisplay = this.element.querySelector('#symbol-size-display');
        if (sizeSlider && sizeDisplay) {
            sizeSlider.value = this.currentFlag.symbolSize || 0.8;
            sizeDisplay.textContent = Math.round((this.currentFlag.symbolSize || 0.8) * 100) + '%';
        }
    }
}

// Make FlagDesigner globally available
window.FlagDesigner = FlagDesigner;
