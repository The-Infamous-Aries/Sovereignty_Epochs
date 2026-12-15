/**
 * Buildings System - Empire Builder
 * Unified system for managing Improvements, Projects, and Wonders
 * Implements land-based restrictions and build timers
 */

class BuildingsSystem {
    constructor() {
        this.isInitialized = false;
        
        // Build timers and restrictions
        this.buildTimers = {
            lastProjectBuild: 0,    // Last project build time (game days)
            lastWonderBuild: 0      // Last wonder build time (game days)
        };
        
        // Subsystems
        this.improvementsSystem = null;
        this.projectsSystem = null;
        this.wondersSystem = null;
        
        this.initialize();
    }
    
    /**
     * Initialize the buildings system
     */
    initialize() {
        if (this.isInitialized) return;
        
        // Initialize subsystems
        if (window.ImprovementsSystem) {
            this.improvementsSystem = new ImprovementsSystem();
        }
        if (window.ProjectsSystem) {
            this.projectsSystem = new ProjectsSystem();
        }
        if (window.WondersSystem) {
            this.wondersSystem = new WondersSystem();
        }
        
        this.bindEvents();
        this.isInitialized = true;
        
        console.log('Buildings System initialized');
    }
    
    /**
     * Bind event listeners
     */
    bindEvents() {
        EventBus.on('show_buildings_panel', this.showBuildingsPanel, this);
        EventBus.on('build_improvement', this.buildImprovement, this);
        EventBus.on('build_project', this.buildProject, this);
        EventBus.on('build_wonder', this.buildWonder, this);
        EventBus.on('demolish_improvement', this.demolishImprovement, this);
        EventBus.on('demolish_project', this.demolishProject, this);
        EventBus.on('demolish_wonder', this.demolishWonder, this);
        EventBus.on('get_building_requirements', this.getBuildingRequirements, this);
    }
    
    /**
     * Get nation's territory count
     */
    getNationTerritoryCount(nation) {
        if (window.TerritoryManager) {
var stats = TerritoryManager.getNationTerritoryStats(nation.id);
            return stats.count;
        }
        // Fallback to nation.land divided by 100 (miles per block)
        return Math.floor(nation.land / 100) || 10; // Default to 10 for testing
    }
    
    /**
     * Get current game day for timers
     */
    getCurrentGameDay() {
        if (window.GameTime) {
            return GameTime.getTime().totalDays;
        }
        return 0; // Fallback for testing
    }
    
    /**
     * Calculate improvement slots available
     * 1 slot per 25 infra levels (live - not territory-based)
     */
    getImprovementSlots(nation) {
var infraLevel = nation.infra || 0;
var totalSlots = Math.floor(infraLevel / 25);
var usedSlots = this.getUsedImprovementSlots(nation);
        
        return {
            total: totalSlots,
            used: usedSlots,
            available: totalSlots - usedSlots,
            infraLevel: infraLevel,
            slotsPerInfra: 25
        };
    }
    
    /**
     * Get used improvement slots
     */
    getUsedImprovementSlots(nation) {
        if (!nation.improvements) return 0;
        
        return Object.values(nation.improvements).reduce((total, count) => total + count, 0);
    }
    
    /**
     * Check if nation can build projects
     * Requires: 1 starting slot + 1 slot per 2 territories, 14 day cooldown
     */
    canBuildProject(nation) {
var territoryCount = this.getNationTerritoryCount(nation);
var currentDay = this.getCurrentGameDay();
        
        // 1 starting slot + 1 per 2 territories
var maxProjects = 1 + Math.floor(territoryCount / 2);
var currentProjects = this.getTotalProjectCount(nation);
        
        if (currentProjects >= maxProjects) {
            return {
                canBuild: false,
                reason: `Need ${maxProjects * 2} territories to build another project slot (currently ${territoryCount}, have ${currentProjects}/${maxProjects} slots)`
            };
        }
        
        // Check 14 day cooldown
var daysSinceLastBuild = currentDay - this.buildTimers.lastProjectBuild;
        if (daysSinceLastBuild < 14) {
            return {
                canBuild: false,
                reason: `Must wait ${14 - daysSinceLastBuild} more days before building another project`
            };
        }
        
        return { canBuild: true };
    }
    
    /**
     * Check if nation can build wonders
     * Requires: time-based only — 1 wonder every 28 days, day 1 is free (no cooldown)
     * Not territory-based. Wonders are limited by their individual maxCount (1 each).
     */
    canBuildWonder(nation) {
var currentDay = this.getCurrentGameDay();
        
        // Day 1 free — if never built a wonder, no cooldown
        if (this.buildTimers.lastWonderBuild === 0) {
            return { canBuild: true };
        }
        
        // Check 28 day cooldown from last wonder build
var daysSinceLastBuild = currentDay - this.buildTimers.lastWonderBuild;
        if (daysSinceLastBuild < 28) {
            return {
                canBuild: false,
                reason: `Must wait ${28 - daysSinceLastBuild} more days before building another wonder`
            };
        }
        
        return { canBuild: true };
    }
    
    /**
     * Get total project count for nation (excluding Broadcasting which doesn't occupy slots)
     */
    getTotalProjectCount(nation) {
        if (!nation.projects) return 0;
var totalCount = 0;
        Object.entries(nation.projects).forEach(([projectType, count]) => {
            // Broadcasting doesn't occupy project slots
            if (projectType !== 'broadcasting') {
                totalCount += count;
            }
        });
        
        return totalCount;
    }
    
    /**
     * Get total wonder count for nation
     */
    getTotalWonderCount(nation) {
        if (!nation.wonders) return 0;
        return Object.values(nation.wonders).reduce((total, count) => total + count, 0);
    }
    
    /**
     * Build an improvement (no restrictions other than slots and resources)
     */
    buildImprovement(data) {
        const { improvementType, nation } = data;
        
        // Check improvement slots
var slots = this.getImprovementSlots(nation);
        if (slots.available <= 0) {
            console.warn(`No improvement slots available (${slots.used}/${slots.total} used)`);
            EventBus.emit('building_error', {
                type: 'improvement',
                reason: `No improvement slots available. You need more territory to build additional improvements.`
            });
            return false;
        }
        
        // Delegate to improvements system
        if (this.improvementsSystem) {
var result = this.improvementsSystem.buildImprovement(data);
            if (result) {
                // Award XP for building improvement
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardBuildImprovement(1, { improvementType, nation });
                }
            }
            return result;
        }
        
        return false;
    }
    
    /**
     * Build a project (with territory and timer restrictions)
     */
    buildProject(data) {
        const { projectType, nation } = data;
        
        // Check if it's a Broadcasting project (special case - doesn't occupy slot but activates cooldown)
var isBroadcasting = projectType === 'broadcasting';
        
        // Check if nation can build projects (skip slot check for Broadcasting)
        if (!isBroadcasting) {
var canBuild = this.canBuildProject(nation);
            if (!canBuild.canBuild) {
                console.warn(`Cannot build project: ${canBuild.reason}`);
                EventBus.emit('building_error', {
                    type: 'project',
                    reason: canBuild.reason
                });
                return false;
            }
        } else {
            // For Broadcasting, only check cooldown (not slot count)
var currentDay = this.getCurrentGameDay();
var daysSinceLastBuild = currentDay - this.buildTimers.lastProjectBuild;
            if (daysSinceLastBuild < 14) {
var canBuild = {
                    canBuild: false,
                    reason: `Must wait ${14 - daysSinceLastBuild} more days before building another project`
                };
                console.warn(`Cannot build Broadcasting: ${canBuild.reason}`);
                EventBus.emit('building_error', {
                    type: 'project',
                    reason: canBuild.reason
                });
                return false;
            }
        }
        
        // Delegate to projects system
        if (this.projectsSystem) {
var result = this.projectsSystem.buildProject(data);
            if (result) {
                // Update timer on successful build (both regular and Broadcasting)
                this.buildTimers.lastProjectBuild = this.getCurrentGameDay();
                // Award XP for building project
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardBuildProject(1, { projectType, nation });
                }
            }
            return result;
        }
        
        return false;
    }
    
    /**
     * Build a wonder (with territory and timer restrictions)
     */
    buildWonder(data) {
        const { wonderType, nation } = data;
        
        // Check if nation can build wonders
var canBuild = this.canBuildWonder(nation);
        if (!canBuild.canBuild) {
            console.warn(`Cannot build wonder: ${canBuild.reason}`);
            EventBus.emit('building_error', {
                type: 'wonder',
                reason: canBuild.reason
            });
            return false;
        }
        
        // Delegate to wonders system
        if (this.wondersSystem) {
var result = this.wondersSystem.buildWonder(data);
            if (result) {
                // Update timer on successful build
                this.buildTimers.lastWonderBuild = this.getCurrentGameDay();
                // Award XP for building wonder
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardBuildWonder(1, { wonderType, nation });
                }
            }
            return result;
        }
        
        return false;
    }
    
    /**
     * Demolish an improvement (no timer reset)
     */
    demolishImprovement(data) {
        if (this.improvementsSystem) {
var result = this.improvementsSystem.demolishImprovement(data);
            if (result) {
                if (window.XPGoalsSystem) {
                    window.XPGoalsSystem.awardDestroyImprovement(1, { improvementType: data && data.improvementType });
                }
            }
            return result;
        }
        return false;
    }
    
    /**
     * Demolish a project (resets timer)
     */
    demolishProject(data) {
        if (this.projectsSystem) {
var result = this.projectsSystem.demolishProject(data);
            if (result) {
                // Reset project timer when demolished
                this.buildTimers.lastProjectBuild = this.getCurrentGameDay();
            }
            return result;
        }
        return false;
    }
    
    /**
     * Demolish a wonder (does NOT reset timer)
     */
    demolishWonder(data) {
        if (this.wondersSystem) {
            return this.wondersSystem.demolishWonder(data);
        }
        return false;
    }
    
    /**
     * Get building requirements for UI display
     */
    getBuildingRequirements(data) {
        const { nation } = data;
var territoryCount = this.getNationTerritoryCount(nation);
var currentDay = this.getCurrentGameDay();
var infraLevel = nation.infra || 0;
        
        // Improvement slots: 1 per 25 infra (live)
var improvementSlots = this.getImprovementSlots(nation);
        
        // Project slots: 1 starting + 1 per 2 territories
var maxProjects = 1 + Math.floor(territoryCount / 2);
var currentProjects = this.getTotalProjectCount(nation);
        
        // Wonder slots: time-based only, day 1 free
var wonderCooldownEnd = this.buildTimers.lastWonderBuild === 0
            ? 0
            : this.buildTimers.lastWonderBuild + 28;
var daysUntilWonder = this.buildTimers.lastWonderBuild === 0
            ? 0
            : Math.max(0, wonderCooldownEnd - currentDay);
var requirements = {
            improvements: improvementSlots,
            projects: {
                maxAllowed: maxProjects,
                current: currentProjects,
                territoriesForNextSlot: maxProjects * 2,
                territoryCount: territoryCount,
                nextCooldownEnd: this.buildTimers.lastProjectBuild + 14,
                daysUntilNextBuild: Math.max(0, (this.buildTimers.lastProjectBuild + 14) - currentDay),
                canBuild: this.canBuildProject(nation)
            },
            wonders: {
                maxAllowed: 34, // one per wonder type
                current: this.getTotalWonderCount(nation),
                nextCooldownEnd: wonderCooldownEnd,
                daysUntilNextBuild: daysUntilWonder,
                canBuild: this.canBuildWonder(nation)
            },
            territoryCount: territoryCount,
            infraLevel: infraLevel
        };
        
        EventBus.emit('building_requirements_updated', requirements);
        return requirements;
    }
    
    /**
     * Show the unified buildings panel
     */
    showBuildingsPanel() {
var nation = window.Nation;
        if (!nation) {
            console.warn('No nation found for buildings panel');
            return;
        }
        
        // Get all building data
var improvements = this.improvementsSystem ? this.improvementsSystem.getNationImprovements(nation) : {};
var projects = this.projectsSystem ? this.projectsSystem.getNationProjects(nation) : {};
var wonders = this.wondersSystem ? this.wondersSystem.getNationWonders(nation) : {};
var requirements = this.getBuildingRequirements({ nation });
        
        EventBus.emit('show_buildings_interface', {
            improvements,
            projects,
            wonders,
            requirements,
            nation
        });
    }
    
    /**
     * Process daily building operations
     */
    processDaily(nation) {
        // Delegate daily processing to subsystems
        if (this.improvementsSystem && this.improvementsSystem.processDaily) {
            this.improvementsSystem.processDaily(nation);
        }
        if (this.projectsSystem && this.projectsSystem.processDaily) {
            this.projectsSystem.processDaily(nation);
        }
        if (this.wondersSystem && this.wondersSystem.processDaily) {
            this.wondersSystem.processDaily(nation);
        }
    }

    /**
     * Recalculate improvement effects for a nation
     */
    calculateImprovementEffects(nation) {
var targetNation = nation || window.Nation;
        if (this.improvementsSystem && this.improvementsSystem.rebuildAllImprovementEffects) {
            // Full rebuild resets shared accumulators (pollutionProduction/pollutionReduction)
            // so they never compound across repeated calls.
            this.improvementsSystem.rebuildAllImprovementEffects(targetNation);
        }
    }

    /**
     * Recalculate project effects for a nation
     */
    calculateProjectEffects(nation) {
var targetNation = nation || window.Nation;
        if (this.projectsSystem && this.projectsSystem.rebuildAllProjectEffects) {
            // Full rebuild resets shared accumulators (pollutionProduction/pollutionReduction)
            // so they never compound across repeated calls.
            this.projectsSystem.rebuildAllProjectEffects(targetNation);
        }
    }
    
    /**
     * Get system state for saving
     */
    getState() {
        return {
            buildTimers: { ...this.buildTimers },
            isInitialized: this.isInitialized
        };
    }
    
    /**
     * Set system state from save data
     */
    setState(state) {
        if (state) {
            this.buildTimers = state.buildTimers ? { ...state.buildTimers } : { lastProjectBuild: 0, lastWonderBuild: 0 };
            this.isInitialized = state.isInitialized || false;
        }
    }
    
    /**
     * Destroy the buildings system
     */
    destroy() {
        if (!this.isInitialized) return;
        
        EventBus.off('show_buildings_panel', this.showBuildingsPanel, this);
        EventBus.off('build_improvement', this.buildImprovement, this);
        EventBus.off('build_project', this.buildProject, this);
        EventBus.off('build_wonder', this.buildWonder, this);
        EventBus.off('demolish_improvement', this.demolishImprovement, this);
        EventBus.off('demolish_project', this.demolishProject, this);
        EventBus.off('demolish_wonder', this.demolishWonder, this);
        EventBus.off('get_building_requirements', this.getBuildingRequirements, this);
        
        // Destroy subsystems
        if (this.improvementsSystem && this.improvementsSystem.destroy) {
            this.improvementsSystem.destroy();
        }
        if (this.projectsSystem && this.projectsSystem.destroy) {
            this.projectsSystem.destroy();
        }
        if (this.wondersSystem && this.wondersSystem.destroy) {
            this.wondersSystem.destroy();
        }
        
        this.isInitialized = false;
    }
}

// Export for use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = BuildingsSystem;
} else {
    window.BuildingsSystem = BuildingsSystem;
}
