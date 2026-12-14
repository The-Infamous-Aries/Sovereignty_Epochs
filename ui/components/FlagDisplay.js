/**
 * Flag Display Component - Shows nation flags in the UI
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 */

class FlagDisplay {
    constructor(container, options = {}) {
        this.container = container;
        this.options = {
            width: options.width || 60,
            height: options.height || 40,
            showBorder: options.showBorder !== false,
            borderColor: options.borderColor || '#444',
            clickable: options.clickable || false,
            ...options
        };
        
        this.flagData = null;
        this.canvas = options.canvas || null;
        this.ctx = null;
        
        this.createElement();
        this.bindEvents();
    }
    
    /**
     * Create the flag display element
     */
    createElement() {
        // Use provided canvas or create new one
        if (!this.canvas) {
            this.canvas = document.createElement('canvas');
        }
        this.canvas.width = this.options.width;
        this.canvas.height = this.options.height;
        this.canvas.className = 'flag-display';
        
        // Apply styling
        this.canvas.style.cssText = `
            display: block;
            border: ${this.options.showBorder ? `1px solid ${this.options.borderColor}` : 'none'};
            border-radius: 4px;
            ${this.options.clickable ? 'cursor: pointer;' : ''}
            transition: all 0.3s ease;
        `;
        
        // Add hover effect if clickable
        if (this.options.clickable) {
            this.canvas.style.cssText += `
                &:hover {
                    transform: scale(1.05);
                    border-color: var(--accent-color, #4a9eff);
                }
            `;
        }
        
        this.ctx = this.canvas.getContext('2d');
        
        // Only append to container if we created the canvas (not provided externally)
        if (!this.options.canvas && this.container) {
            this.container.appendChild(this.canvas);
        }
        
        // Draw default flag
        this.drawDefaultFlag();
    }
    
    /**
     * Bind events
     */
    bindEvents() {
        this._onFlagUpdated = (event) => {
            this.updateFlag(event.detail.flag);
        };
        document.addEventListener('flagUpdated', this._onFlagUpdated);
        
        // Click handler if clickable
        if (this.options.clickable) {
            this.canvas.addEventListener('click', () => {
                this.handleClick();
            });
        }
    }
    
    /**
     * Update flag display with new flag data
     */
    updateFlag(flagData) {
        this.flagData = flagData;
        this.drawFlag();
    }
    
    /**
     * Draw the flag on canvas
     */
    drawFlag() {
        if (!this.ctx) return;
        
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        if (!this.flagData) {
            this.drawDefaultFlag();
            return;
        }
        
        if (this.flagData.type === 'uploaded' && typeof this.flagData.data === 'string') {
            this.drawUploadedFlag();
        } else if (window.FlagRenderer) {
            window.FlagRenderer.draw(this.ctx, this.flagData, this.canvas.width, this.canvas.height);
        } else {
            this.drawDesignedFlag();
        }
    }
    
    /**
     * Draw default flag
     */
    drawDefaultFlag() {
        if (!this.ctx) return;
        const { width, height } = this.canvas;
        
        // Default flag is simple tricolor
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, width, height);
        
        this.ctx.fillStyle = '#ff4757';
        this.ctx.fillRect(0, 0, width, height / 3);
        
        this.ctx.fillStyle = '#0000ff';
        this.ctx.fillRect(0, height * 2/3, width, height / 3);
        
        // Add simple star in center
        this.drawStar(this.ctx, width/2, height/2, 5, Math.min(width, height)/8, Math.min(width, height)/16, '#ffffff');
    }
    
    /**
     * Draw uploaded flag image
     */
    drawUploadedFlag() {
var img = new Image();
        img.onload = () => {
            this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
        };
        img.src = this.flagData.data;
    }
    
    /**
     * Draw designed flag
     */
    drawDesignedFlag() {
        if (window.FlagRenderer) {
            window.FlagRenderer.draw(this.ctx, this.flagData, this.canvas.width, this.canvas.height);
            return;
        }
        this.drawDefaultFlag();
    }
    
    /**
     * Draw background
     */
    drawBackground(color, width, height) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(0, 0, width, height);
    }
    
    /**
     * Draw pattern (delegates to the shared FlagRenderer)
     */
    drawPattern(patternId, color, width, height) {
        if (window.FlagRenderer) {
            window.FlagRenderer.drawPattern(this.ctx, patternId, color, width, height);
        }
    }
    
    /**
     * Draw symbol (delegates to the shared FlagRenderer)
     */
    drawSymbol(symbolId, color, width, height, size = 0.8) {
        if (window.FlagRenderer) {
            var bg = this.flagData && (this.flagData.background || (this.flagData.data && this.flagData.data.background));
            window.FlagRenderer.drawSymbol(this.ctx, symbolId, color, width, height, size, bg || null);
        }
    }
    
    /**
     * Draw a star symbol
     */
    drawStar(ctx, cx, cy, points, outerRadius, innerRadius, color) {
var angle = -Math.PI / 2;
var angleStep = Math.PI / points;
        
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < points * 2; i++) {
var radius = i % 2 === 0 ? outerRadius : innerRadius;
var x = cx + radius * Math.cos(angle);
var y = cy + radius * Math.sin(angle);
            
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
            angle += angleStep;
        }
        ctx.closePath();
        ctx.fill();
    }
    
    /**
     * Handle click events
     */
    handleClick() {
var event = new CustomEvent('flagClicked', {
            detail: { 
                flagData: this.flagData,
                displayElement: this.canvas
            }
        });
        document.dispatchEvent(event);
    }
    
    /**
     * Get flag data as image
     */
    getFlagAsImage() {
        return this.canvas.toDataURL('image/png');
    }
    
    /**
     * Resize the flag display
     */
    resize(width, height) {
        this.options.width = width;
        this.options.height = height;
        this.canvas.width = width;
        this.canvas.height = height;
        this.drawFlag();
    }
    
    /**
     * Destroy the flag display
     */
    destroy() {
        if (this._onFlagUpdated) {
            document.removeEventListener('flagUpdated', this._onFlagUpdated);
        }
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
        }
    }

    /**
     * Display an Elite custom flag from a URL in place of the generated flag.
     * When eliteFlagUrl is falsy, falls back to the last-set flagData.
     * @param {string|null} eliteFlagUrl - Direct image URL from Elite cosmeticPrefs.flag
     */
    updateEliteFlag(eliteFlagUrl) {
        if (!eliteFlagUrl) {
            // No Elite custom flag; re-draw from stored flagData
            this.drawFlag();
            return;
        }
        if (!this.ctx) return;
        var img = new Image();
        var self = this;
        img.onload = function() {
            if (self.ctx) {
                self.ctx.clearRect(0, 0, self.canvas.width, self.canvas.height);
                self.ctx.drawImage(img, 0, 0, self.canvas.width, self.canvas.height);
            }
        };
        img.onerror = function() {
            // Fall back to the standard flag on load failure
            self.drawFlag();
        };
        img.src = eliteFlagUrl;
    }
}

// Make FlagDisplay globally available
window.FlagDisplay = FlagDisplay;
