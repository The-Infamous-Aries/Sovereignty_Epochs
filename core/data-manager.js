/**
 * Data Manager for Save/Load and Data Persistence
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 */

class DataManager {
    constructor() {
        this.saveSlots = new Map();
        this.autoSaveEnabled = true;
        this.maxSaveSlots = GameConfig?.SAVE?.MAX_SAVE_SLOTS ?? 10;
        this.compressionEnabled = GameConfig?.SAVE?.COMPRESSION_ENABLED ?? true;
        this.autoSaveTimer = null;
        this.dataIntegration = null;
        this.autoSaveInterval = GameConfig?.SAVE?.AUTO_SAVE_INTERVAL ?? 300000;
        
        this.loadSaveSlots();
        this.setupAutoSave();
        
        // Try to initialize data integration (deferred to avoid GameConfig ordering issues)
        this.initializeDataIntegration();
    }

    /**
     * Save the current game state
     * @param {string} slotName - Name of the save slot
     * @param {Object} gameState - Current game state to save
     * @param {boolean} isAutoSave - Whether this is an auto-save
     * @returns {Promise<boolean>} Success status
     */
    async saveGame(slotName = 'quicksave', gameState = null, isAutoSave = false) {
        try {
            if (!gameState) {
                gameState = this.getCurrentGameState();
            }
var saveData = {
                version: GameConfig.VERSION,
                timestamp: Date.now(),
                gameState: gameState,
                metadata: {
                    nationName: gameState.nation?.name || 'Unknown Nation',
                    gameYear: gameState.time?.year || 1,
                    gameDay: gameState.time?.day || 1,
                    population: gameState.nation?.population || 0,
                    playTime: gameState.playTime || 0,
                    isAutoSave: isAutoSave
                }
            };

            // Compress data if enabled
var processedData = JSON.stringify(saveData);
            if (this.compressionEnabled) {
                processedData = this.compressData(processedData);
            }

            // Save to localStorage
var saveKey = `dominion_wars_save_${slotName}`;
            localStorage.setItem(saveKey, processedData);

            // Update save slots registry
            this.saveSlots.set(slotName, {
                name: slotName,
                timestamp: saveData.timestamp,
                metadata: saveData.metadata,
                compressed: this.compressionEnabled
            });

            this.saveSaveSlots();

            EventBus.emit(GameEvents.GAME_SAVED, {
                slotName: slotName,
                timestamp: saveData.timestamp,
                isAutoSave: isAutoSave
            });

            console.log(`Game saved to slot '${slotName}' ${isAutoSave ? '(auto)' : ''}`);
            return true;

        } catch (error) {
            console.error('Error saving game:', error);
            return false;
        }
    }

    /**
     * Load a game from a save slot
     * @param {string} slotName - Name of the save slot to load
     * @returns {Promise<Object|null>} Loaded game state or null if failed
     */
    async loadGame(slotName = 'quicksave') {
        try {
var saveKey = `dominion_wars_save_${slotName}`;
var saveData = localStorage.getItem(saveKey);

            if (!saveData) {
                console.warn(`No save data found for slot '${slotName}'`);
                return null;
            }

            // Decompress data if needed
var slotInfo = this.saveSlots.get(slotName);
            if (slotInfo && slotInfo.compressed) {
                saveData = this.decompressData(saveData);
            }
var parsedData = JSON.parse(saveData);

            // Validate save data version
            if (!this.validateSaveData(parsedData)) {
                console.error('Invalid or incompatible save data');
                return null;
            }

            EventBus.emit(GameEvents.GAME_LOADED, {
                slotName: slotName,
                timestamp: parsedData.timestamp,
                metadata: parsedData.metadata
            });

            console.log(`Game loaded from slot '${slotName}'`);
            return parsedData.gameState;

        } catch (error) {
            console.error('Error loading game:', error);
            return null;
        }
    }

    /**
     * Delete a save slot
     * @param {string} slotName - Name of the save slot to delete
     * @returns {boolean} Success status
     */
    deleteSave(slotName) {
        try {
var saveKey = `dominion_wars_save_${slotName}`;
            localStorage.removeItem(saveKey);
            this.saveSlots.delete(slotName);
            this.saveSaveSlots();
            
            console.log(`Save slot '${slotName}' deleted`);
            return true;
        } catch (error) {
            console.error('Error deleting save:', error);
            return false;
        }
    }

    /**
     * Get list of all save slots
     * @returns {Array} Array of save slot information
     */
    getSaveSlots() {
        return Array.from(this.saveSlots.values()).sort((a, b) => b.timestamp - a.timestamp);
    }

    /**
     * Check if a save slot exists
     * @param {string} slotName - Name of the save slot
     * @returns {boolean} Whether the slot exists
     */
    hasSave(slotName) {
        return this.saveSlots.has(slotName);
    }

    /**
     * Get current game state from all systems
     * @returns {Object} Current game state
     */
    getCurrentGameState() {
var gameState = {
            timestamp: Date.now(),
            version: GameConfig.VERSION
        };

        // Collect data from all game systems
        // Guard every call with typeof check — these window globals are classes
        // (not instances) in the server-authoritative build, so only call
        // getState/serialize when the method actually exists on the value.
        if (window.GameEngine && typeof GameEngine.getState === 'function') {
            gameState.engine = GameEngine.getState();
        }

        if (window.Nation && typeof Nation.serialize === 'function') {
            gameState.nation = Nation.serialize();
        }

        if (window.EconomySystem && typeof EconomySystem.getState === 'function') {
            gameState.economy = EconomySystem.getState();
        }

        if (window.MilitarySystem && typeof MilitarySystem.getState === 'function') {
            gameState.military = MilitarySystem.getState();
        }

        if (window.PopulationSystem && typeof PopulationSystem.getState === 'function') {
            gameState.population = PopulationSystem.getState();
        }

        if (window.InfrastructureSystem && typeof InfrastructureSystem.getState === 'function') {
            gameState.infrastructure = InfrastructureSystem.getState();
        }

        if (window.ResearchSystem && typeof ResearchSystem.getState === 'function') {
            gameState.research = ResearchSystem.getState();
        }

        if (window.DiplomacySystem && typeof DiplomacySystem.getState === 'function') {
            gameState.diplomacy = DiplomacySystem.getState();
        }

        if (window.AllianceSystem && typeof AllianceSystem.serialize === 'function') {
            gameState.alliance = AllianceSystem.serialize();
        }

        if (window.TerritorySystem && typeof TerritorySystem.getState === 'function') {
            gameState.territory = TerritorySystem.getState();
        }

        if (window.TimeSystem && typeof TimeSystem.getState === 'function') {
            gameState.time = TimeSystem.getState();
        }

        if (window.GlobalSystem) {
            gameState.global = window.GlobalSystem.getState();
        }

        return gameState;
    }

    /**
     * Apply loaded game state to all systems
     * @param {Object} gameState - Game state to apply
     * @returns {Promise<boolean>} Success status
     */
    async applyGameState(gameState) {
        try {
            // Apply state to all game systems
            if (gameState.engine && window.GameEngine) {
                GameEngine.setState(gameState.engine);
            }

            if (gameState.nation && window.Nation) {
                Nation.deserialize(gameState.nation);
            }

            if (gameState.economy && window.EconomySystem) {
                EconomySystem.setState(gameState.economy);
            }

            if (gameState.military && window.MilitarySystem) {
                MilitarySystem.setState(gameState.military);
            }

            if (gameState.population && window.PopulationSystem) {
                PopulationSystem.setState(gameState.population);
            }

            if (gameState.infrastructure && window.InfrastructureSystem) {
                InfrastructureSystem.setState(gameState.infrastructure);
            }

            if (gameState.research && window.ResearchSystem) {
                ResearchSystem.setState(gameState.research);
            }

            if (gameState.diplomacy && window.DiplomacySystem) {
                DiplomacySystem.setState(gameState.diplomacy);
            }

            if (gameState.alliance && window.AllianceSystem) {
                AllianceSystem.deserialize(gameState.alliance);
            }

            if (gameState.territory && window.TerritorySystem) {
                TerritorySystem.setState(gameState.territory);
            }

            if (gameState.time && window.TimeSystem) {
                TimeSystem.setState(gameState.time);
            }

            if (gameState.global && window.GlobalSystem) {
                window.GlobalSystem.setState(gameState.global);
            }

            // Refresh UI after loading
            if (window.GameEngine) {
                GameEngine.refreshUI();
            }

            return true;
        } catch (error) {
            console.error('Error applying game state:', error);
            return false;
        }
    }

    /**
     * Setup automatic saving
     */
    setupAutoSave() {
        if (this.autoSaveEnabled && this.autoSaveInterval > 0) {
            this.autoSaveTimer = setInterval(() => {
                this.saveGame('autosave', null, true);
            }, this.autoSaveInterval);
        }
    }

    /**
     * Stop automatic saving
     */
    stopAutoSave() {
        if (this.autoSaveTimer) {
            clearInterval(this.autoSaveTimer);
            this.autoSaveTimer = null;
        }
    }

    /**
     * Validate save data compatibility
     * @param {Object} saveData - Save data to validate
     * @returns {boolean} Whether the save data is valid
     */
    validateSaveData(saveData) {
        if (!saveData || typeof saveData !== 'object') {
            return false;
        }

        if (!saveData.version || !saveData.timestamp || !saveData.gameState) {
            return false;
        }

        // Check version compatibility (simplified)
var saveVersion = saveData.version.split('.');
var currentVersion = GameConfig.VERSION.split('.');
        
        // Major version must match
        if (saveVersion[0] !== currentVersion[0]) {
            return false;
        }

        return true;
    }

    /**
     * Load save slots registry from localStorage
     */
    loadSaveSlots() {
        try {
var slotsData = localStorage.getItem('dominion_wars_save_slots');
            if (slotsData) {
var slots = JSON.parse(slotsData);
                this.saveSlots = new Map(Object.entries(slots));
            }
        } catch (error) {
            console.error('Error loading save slots:', error);
            this.saveSlots = new Map();
        }
    }

    /**
     * Save save slots registry to localStorage
     */
    saveSaveSlots() {
        try {
var slotsObject = Object.fromEntries(this.saveSlots);
            localStorage.setItem('dominion_wars_save_slots', JSON.stringify(slotsObject));
        } catch (error) {
            console.error('Error saving save slots registry:', error);
        }
    }

    /**
     * Export save data as downloadable file
     * @param {string} slotName - Name of the save slot to export
     * @returns {boolean} Success status
     */
    exportSave(slotName) {
        try {
var saveKey = `dominion_wars_save_${slotName}`;
var saveData = localStorage.getItem(saveKey);
            
            if (!saveData) {
                console.error('Save slot not found');
                return false;
            }
var blob = new Blob([saveData], { type: 'application/json' });
var url = URL.createObjectURL(blob);
var link = document.createElement('a');
            link.href = url;
            link.download = `dominion_wars_${slotName}_${Date.now()}.save`;
            link.click();
            
            URL.revokeObjectURL(url);
            return true;
        } catch (error) {
            console.error('Error exporting save:', error);
            return false;
        }
    }

    /**
     * Import save data from file
     * @param {File} file - Save file to import
     * @param {string} slotName - Name for the imported save slot
     * @returns {Promise<boolean>} Success status
     */
    async importSave(file, slotName) {
        try {
var saveData = await this.readFile(file);
var saveKey = `dominion_wars_save_${slotName}`;
            
            // Validate imported data
var parsedData = JSON.parse(saveData);
            if (!this.validateSaveData(parsedData)) {
                console.error('Invalid save file');
                return false;
            }

            localStorage.setItem(saveKey, saveData);
            
            // Update save slots registry
            this.saveSlots.set(slotName, {
                name: slotName,
                timestamp: parsedData.timestamp,
                metadata: parsedData.metadata,
                compressed: this.compressionEnabled
            });

            this.saveSaveSlots();
            return true;
        } catch (error) {
            console.error('Error importing save:', error);
            return false;
        }
    }

    /**
     * Read file content as text
     * @param {File} file - File to read
     * @returns {Promise<string>} File content
     */
    readFile(file) {
        return new Promise((resolve, reject) => {
var reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsText(file);
        });
    }

    /**
     * Simple data compression (placeholder)
     * @param {string} data - Data to compress
     * @returns {string} Compressed data
     */
    compressData(data) {
        // Simple compression using btoa (base64 encoding)
        // In a real implementation, you might use a proper compression library
        return btoa(data);
    }

    /**
     * Simple data decompression (placeholder)
     * @param {string} data - Data to decompress
     * @returns {string} Decompressed data
     */
    decompressData(data) {
        // Simple decompression using atob (base64 decoding)
        return atob(data);
    }

    /**
     * Get storage usage statistics
     * @returns {Object} Storage statistics
     */
    getStorageStats() {
var totalSize = 0;
var saveCount = 0;

        for (const [key, value] of Object.entries(localStorage)) {
            if (key.startsWith('dominion_wars_save_')) {
                totalSize += key.length + value.length;
                saveCount++;
            }
        }

        return {
            saveCount: saveCount,
            totalSize: totalSize,
            averageSize: saveCount > 0 ? Math.round(totalSize / saveCount) : 0,
            maxSlots: this.maxSaveSlots
        };
    }

    /**
     * Clear all save data
     */
    clearAllSaves() {
        try {
            // Remove all save files
            for (const key of Object.keys(localStorage)) {
                if (key.startsWith('dominion_wars_save_')) {
                    localStorage.removeItem(key);
                }
            }

            // Clear save slots registry
            this.saveSlots.clear();
            localStorage.removeItem('dominion_wars_save_slots');

            console.log('All save data cleared');
            return true;
        } catch (error) {
            console.error('Error clearing save data:', error);
            return false;
        }
    }

    /**
     * Cleanup old saves (keep only the most recent ones)
     * @param {number} maxToKeep - Maximum number of saves to keep
     */
    cleanupOldSaves(maxToKeep = 5) {
var saves = this.getSaveSlots().filter(save => !save.name.includes('autosave'));
        
        if (saves.length > maxToKeep) {
var toDelete = saves.slice(maxToKeep);
            
            for (const save of toDelete) {
                this.deleteSave(save.name);
            }
            
            console.log(`Cleaned up ${toDelete.length} old save files`);
        }
    }

    /**
     * Destroy the data manager and clean up resources
     */
    /**
     * Set global state (GlobalWorld data) on DataManager
     * @param {Object} globalState - Serialized GlobalWorld state
     */
    setGlobalState(globalState) {
        if (!globalState || typeof globalState !== 'object') return false;
        this.globalState = globalState;
        return true;
    }

    /**
     * Get global state from DataManager
     * @returns {Object|null} Serialized GlobalWorld state or null
     */
    getGlobalState() {
        return this.globalState || null;
    }

    destroy() {
        this.stopAutoSave();
        this.saveSlots.clear();
        // Flush any pending data through the write-through system
        if (this.dataIntegration) {
            try {
                this.dataIntegration.databaseManager.saveAll();
            } catch (error) {
                console.error('Failed to flush databases on destroy:', error);
            }
        }
        console.log('Data manager destroyed');
    }

    /**
     * Initialize integration with new data system
     */
    initializeDataIntegration() {
        if (window.DataIntegration) {
            this.dataIntegration = window.DataIntegration;
            console.log('Data Manager: Integrated with enhanced data system');
            
            // Set up event forwarding
            this.setupEventForwarding();
        }
    }

    /**
     * Setup event forwarding to new data system
     */
    setupEventForwarding() {
        // Override save method to use new system
var originalSave = this.saveGame.bind(this);
        this.saveGame = async (slotName, gameState, isAutoSave) => {
            // Call original save method
var result = await originalSave(slotName, gameState, isAutoSave);
            
            // Also sync with new data system
            if (result && this.dataIntegration && gameState) {
                try {
                    await this.syncWithDataSystem(gameState);
                } catch (error) {
                    console.error('Failed to sync with data system:', error);
                }
            }
            
            return result;
        };
    }

    /**
     * Sync game state with new data system
     */
    async syncWithDataSystem(gameState) {
        if (!this.dataIntegration) return;
        
        try {
var syncData = {};
            
            // Extract player data
            if (gameState.player) {
                syncData.players = { [gameState.player.id]: gameState.player };
            }
            
            // Extract nation data  
            if (gameState.nation) {
                syncData.nations = { [gameState.nation.id]: gameState.nation };
            }
            
            // Extract alliance data
            if (gameState.alliance) {
                syncData.alliances = { [gameState.alliance.id]: gameState.alliance };
            }
            
            // Extract other system data
            if (gameState.economy) {
                syncData.economy = gameState.economy;
            }
            
            if (gameState.military) {
                syncData.military = gameState.military;
            }
            
            // Sync with data system
            await this.dataIntegration.databaseManager.syncData(syncData, 'game_save');
            
        } catch (error) {
            console.error('Data system sync failed:', error);
        }
    }

    /**
     * Enhanced save with real-time backup
     */
    async enhancedSave(slotName = 'quicksave', gameState = null, isAutoSave = false) {
        try {
            // Use original save method
var result = await this.saveGame(slotName, gameState, isAutoSave);
            
            // Create enhanced backup if data integration is available
            if (result && this.dataIntegration) {
                try {
                    if (isAutoSave) {
                        await this.dataIntegration.backupSystem.createQuickSave();
                    } else {
                        await this.dataIntegration.backupSystem.createFullBackup('enhanced_save');
                    }
                } catch (error) {
                    console.error('Enhanced backup failed:', error);
                    // Don't fail the save if backup fails
                }
            }
            
            return result;
        } catch (error) {
            console.error('Enhanced save failed:', error);
            return false;
        }
    }

    /**
     * Enhanced load with data system integration
     */
    async enhancedLoad(slotName = 'quicksave') {
        try {
            // Try to load from original system first
var gameState = await this.loadGame(slotName);
            
            if (gameState && this.dataIntegration) {
                // Sync loaded data with new system
                await this.syncWithDataSystem(gameState);
            }
            
            return gameState;
        } catch (error) {
            console.error('Enhanced load failed:', error);
            
            // Try to recover from data system backups
            if (this.dataIntegration) {
                try {
var backups = this.dataIntegration.backupSystem.getBackupList();
                    if (backups.length > 0) {
var latestBackup = backups[0];
                        await this.dataIntegration.backupSystem.restoreFromBackup(latestBackup.id);
                        console.log('Recovered from backup:', latestBackup.id);
                        
                        // Try loading again after recovery
                        return await this.loadGame(slotName);
                    }
                } catch (recoveryError) {
                    console.error('Backup recovery failed:', recoveryError);
                }
            }
            
            return null;
        }
    }

    /**
     * Get enhanced storage statistics
     */
    getEnhancedStorageStats() {
var originalStats = this.getStorageStats();
        
        if (this.dataIntegration) {
var systemStatus = this.dataIntegration.getSystemStatus();
            return {
                ...originalStats,
                enhanced: {
                    databases: systemStatus.databases,
                    backups: systemStatus.backups.length,
                    syncQueue: systemStatus.sync.queueLength,
                    performance: systemStatus.performance
                }
            };
        }
        
        return originalStats;
    }

    /**
     * Create API key for external access
     */
    createApiKey(playerName, permissions = ['public'], description = '') {
        if (this.dataIntegration) {
            return this.dataIntegration.createApiKey(playerName, permissions, description);
        }
        
        throw new Error('Enhanced data system not available');
    }

    /**
     * Export enhanced data
     */
    async exportEnhancedData() {
        if (this.dataIntegration) {
            return await this.dataIntegration.exportAllData();
        }
        
        // Fallback to original export
        return this.exportSave('complete_export');
    }

    /**
     * Import enhanced data
     */
    async importEnhancedData(file) {
        if (this.dataIntegration) {
            return await this.dataIntegration.importData(file);
        }
        
        // Fallback to original import
        return await this.importSave(file, 'imported_data');
    }
}

// Create global data manager instance
var DataManager_Instance = new DataManager();

// Initialize data integration when available
if (typeof window !== 'undefined') {
    window.addEventListener('load', () => {
        // Wait a bit for DataIntegration to initialize
        setTimeout(() => {
            DataManager_Instance.initializeDataIntegration();
        }, 1000);
    });
}

// Export for module systems (if used)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DataManager, DataManager_Instance };
}


