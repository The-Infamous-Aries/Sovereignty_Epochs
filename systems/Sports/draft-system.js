/**
 * Draft System - Global Per-Sport Draft Boards
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Each sport has its own global draft board visible to all users.
 * When a user unlocks a team (stadium wonder built), 100 randomly
 * generated players are added to that sport's draft board.
 * Players regenerate as they retire, keeping the draft ever-changing.
 *
 * Demographics are distributed equally (same number of each age group).
 * Older players have higher base skills on average.
 * Skills are position-appropriate for each sport.
 */

class DraftSystem {
    constructor(sportsSystem) {
        this.sports = sportsSystem;
        this.tps = sportsSystem.teamPlayerSystem;

        this.demographics = ['teen', 'youngAdult', 'adult', 'middleAged', 'older'];

        // Skill bonus per demographic: older players start with better skills
        this.demographicSkillBonus = {
            teen: 0,
            youngAdult: 5,
            adult: 10,
            middleAged: 15,
            older: 20,
        };

        // Players added per team unlock (base, will be scaled by global rates)
        this.playersPerTeamUnlock = 100;

        // Minimum players per sport on draft board to ensure all teams can fill rosters
        this.minPlayersPerSport = 200;

        // Maximum players per sport on draft board (prevents bloat)
        this.maxPlayersPerSport = 1000;

        // Global draft boards per sport
        // sport -> Map of playerId -> player (free agents + drafted)
        this.draftBoards = new Map();
var sportTypes = this.sports.sportTypes || ['basketball', 'hockey', 'soccer', 'football', 'wrestling'];
        for (const sport of sportTypes) {
            this.draftBoards.set(sport, new Map());
        }
    }

    /**
     * Get the number of teams for a sport across all nations.
     */
    getTeamCountForSport(sport) {
var sportsSystem = this.sports;
var count = 0;
        if (sportsSystem && sportsSystem.teams) {
            for (const [nationId, sports] of sportsSystem.teams) {
                if (sports[sport]) count++;
            }
        }
        return count;
    }

    /**
     * Calculate how many players should be on the draft board for a sport.
     * Ensures enough players for all teams to fill rosters, scaled by global skill standard.
     * Based on global sports stats from GlobalSystem.
     *
     * @param {string} sport - Sport type
     * @returns {number} Target player count for this sport's draft board
     */
    calculateTargetPlayerCount(sport) {
var teamCount = this.getTeamCountForSport(sport);

        // Each team needs enough players to fill roster + subs
        // Football needs ~22 positions, others need ~11-15
var rosterSlots = sport === 'football' ? 25 : 15;
var playersNeededForRosters = teamCount * rosterSlots;

        // Base: ensure minimum, scale by team count
var target = Math.max(this.minPlayersPerSport, playersNeededForRosters);

        // Scale by global skill standard (higher standard = more players to choose from)
var globalStandard = window.GlobalSystem
            ? window.GlobalSystem.getGlobalSkillStandard(sport)
            : 50;
var skillMultiplier = 0.5 + (globalStandard / 100); // 0.5 to 1.5
        target = Math.floor(target * skillMultiplier);

        // Cap at maximum
        target = Math.min(target, this.maxPlayersPerSport);

        return target;
    }
    // ══════════════════════════════════════════════════════════════════════
    // INITIALIZE DRAFT BOARD FOR A SPORT (called when first team unlocks)
    // ═════════════════════════════════════════════════════════════════════

    initializeDraftBoard(sport) {
var board = this.draftBoards.get(sport);
        if (!board) return;

        // Calculate target player count based on global rates and team count
var targetCount = this.calculateTargetPlayerCount(sport);
var playersPerDemo = Math.floor(targetCount / this.demographics.length);
var positions = this.tps.playerPositions[sport];
var positionList = Array.isArray(positions) ? positions
    : sport === 'football' && positions.offense && positions.defense
        ? [...positions.offense, ...positions.defense]
        : [];

        for (const demo of this.demographics) {
            for (let i = 0; i < playersPerDemo; i++) {
var position = positionList[Math.floor(Math.random() * positionList.length)];
var player = this.tps.generatePlayer({
                    sport,
                    position,
                    demographic: demo,
                    isDrafted: false,
                });

                // Scale player skills by global skill standard
                this.applyGlobalSkillScaling(player, sport);
var bonus = this.demographicSkillBonus[demo] || 0;
                if (bonus > 0) {
                    for (const attr of Object.keys(player.attributes)) {
                        player.attributes[attr] = Math.min(99, player.attributes[attr] + bonus);
                    }
                }

                // Set contract display
                player.contractDisplay = {
                    seasons: player.contractSeasons,
                    costPerSeason: this.tps.getContractExtensionCost(player, null, null),
                    totalCost: player.contractSeasons * this.tps.getContractExtensionCost(player, null, null),
                };

                // Draft rate for display
                player.draftRate = this.calculateDraftRate(player);

                board.set(player.id, player);
                this.sports.players.set(player.id, player);
            }
        }
    }

    /**
     * Apply global skill standard scaling to a generated player's attributes.
     * Higher global skill standard = players spawn with better base skills.
     *
     * @param {Object} player - Player object
     * @param {string} sport - Sport type
     */
    applyGlobalSkillScaling(player, sport) {
var globalStandard = window.GlobalSystem
            ? window.GlobalSystem.getGlobalSkillStandard(sport)
            : 50;

        // Scale factor: 0.8 at standard 50, up to 1.2 at standard 100
var scaleFactor = 0.8 + (globalStandard - 50) / 500;

        for (const attr of Object.keys(player.attributes)) {
            player.attributes[attr] = Math.min(99, Math.max(1, Math.floor(player.attributes[attr] * scaleFactor)));
        }

        // Scale potential too
        player.potential = Math.min(99, Math.max(1, Math.floor(player.potential * scaleFactor)));
    }

    // ═════════════════════════════════════════════════════════════════════
    // ADD PLAYERS WHEN A TEAM UNLOCKS (100 per team unlock)
    // ═════════════════════════════════════════════════════════════════════

    addPlayersForTeamUnlock(sport) {
var board = this.draftBoards.get(sport);
        if (!board) {
            this.initializeDraftBoard(sport);
            return;
        }

        // Calculate target player count and fill up to it
var targetCount = this.calculateTargetPlayerCount(sport);
var currentCount = board.size;

        if (currentCount >= targetCount) return; // Already enough players
var needed = targetCount - currentCount;
var playersPerDemo = Math.floor(needed / this.demographics.length);
var positions = this.tps.playerPositions[sport];

        for (const demo of this.demographics) {
            for (let i = 0; i < playersPerDemo; i++) {
var position = positions[Math.floor(Math.random() * positions.length)];
var player = this.tps.generatePlayer({
                    sport,
                    position,
                    demographic: demo,
                    isDrafted: false,
                });

                // Scale player skills by global skill standard
                this.applyGlobalSkillScaling(player, sport);
var bonus = this.demographicSkillBonus[demo] || 0;
                if (bonus > 0) {
                    for (const attr of Object.keys(player.attributes)) {
                        player.attributes[attr] = Math.min(99, player.attributes[attr] + bonus);
                    }
                }

                player.contractDisplay = {
                    seasons: player.contractSeasons,
                    costPerSeason: this.tps.getContractExtensionCost(player, null, null),
                    totalCost: player.contractSeasons * this.tps.getContractExtensionCost(player, null, null),
                };

                player.draftRate = this.calculateDraftRate(player);

                board.set(player.id, player);
                this.sports.players.set(player.id, player);
            }
        }
    }

    // ═════════════════════════════════════════════════════════════════════
    // REGENERATE PLAYERS WHEN THEY RETIRE (keep draft ever-changing)
    // ═════════════════════════════════════════════════════════════════════

    regenerateRetiredPlayers(sport) {
var board = this.draftBoards.get(sport);
        if (!board) return;

        // Remove retired players from board and global players map
        for (const [pid, p] of board) {
            if (p.isRetired) {
                board.delete(pid);
                this.sports.players.delete(pid);
            }
        }

        // Calculate target count and regenerate to fill gaps
var targetCount = this.calculateTargetPlayerCount(sport);
var currentCount = board.size;

        if (currentCount >= targetCount) return;
var needed = targetCount - currentCount;
var playersPerDemo = Math.floor(needed / this.demographics.length);
var positions = this.tps.playerPositions[sport];
var positionList = Array.isArray(positions) ? positions
    : sport === 'football' && positions.offense && positions.defense
        ? [...positions.offense, ...positions.defense]
        : [];

        for (const demo of this.demographics) {
            for (let i = 0; i < playersPerDemo; i++) {
var position = positionList[Math.floor(Math.random() * positionList.length)];
var player = this.tps.generatePlayer({
                    sport,
                    position,
                    demographic: demo,
                    isDrafted: false,
                });

                // Scale player skills by global skill standard
                this.applyGlobalSkillScaling(player, sport);
var bonus = this.demographicSkillBonus[demo] || 0;
                if (bonus > 0) {
                    for (const attr of Object.keys(player.attributes)) {
                        player.attributes[attr] = Math.min(99, player.attributes[attr] + bonus);
                    }
                }

                player.contractDisplay = {
                    seasons: player.contractSeasons,
                    costPerSeason: this.tps.getContractExtensionCost(player, null, null),
                    totalCost: player.contractSeasons * this.tps.getContractExtensionCost(player, null, null),
                };

                player.draftRate = this.calculateDraftRate(player);

                board.set(player.id, player);
                this.sports.players.set(player.id, player);
            }
        }
    }

    // ═════════════════════════════════════════════════════════════════════
    // GET DRAFT BOARD (visible to all users)
    // ═════════════════════════════════════════════════════════════════════

    getDraftBoard(sport) {
var board = this.draftBoards.get(sport);
        if (!board) return [];
        // Return only free agents (not on a team, not retired)
        return [...board.values()].filter(p => !p.isRetired && !this.tps.getPlayerTeam(p.id));
    }

    getDraftBoardAll(sport) {
        // All players in the draft board for this sport (including drafted)
var board = this.draftBoards.get(sport);
        if (!board) return [];
        return [...board.values()].filter(p => !p.isRetired);
    }

    // ═════════════════════════════════════════════════════════════════════
    // CALCULATE DRAFT RATE
    // ═════════════════════════════════════════════════════════════════════

    calculateDraftRate(player) {
var values = Object.values(player.attributes);
var avgAttr = values.reduce((a, b) => a + b, 0) / values.length;
var skillRate = avgAttr / 100;
var potentialFactor = player.potential / 100;

        // Older players have higher draft rate due to better base skills
var demoFactor = {
            teen: 0.9,
            youngAdult: 1.0,
            adult: 1.1,
            middleAged: 1.2,
            older: 1.3,
        }[player.demographic] || 1.0;

        // Players never on a team have slightly lower visibility
var onTeamFactor = player.isDrafted ? 1.0 : 0.9;

        return skillRate * potentialFactor * demoFactor * onTeamFactor;
    }

    // ══════════════════════════════════════════════════════════════════════
    // DRAFT PLAYER (from global board to team)
    // ═════════════════════════════════════════════════════════════════════

    draftPlayer(nationId, sport, playerId, team) {
var player = this.sports.players.get(playerId);
        if (!player) throw new Error('Player not found');
        if (player.isRetired) throw new Error('Player is retired');
        if (player.sport !== sport) throw new Error('Player plays a different sport');
var nation = this.sports.getNation(nationId);
        if (!nation) throw new Error('Nation not found');

        // Delegate signing logic (salary, roster, previousTeams) to team-player-system
        this.tps.signPlayer(team, playerId, nation);

        // Draft-specific marking
        player.isDrafted = true;
        player.draftRateMultiplier = 1.0;

        // Remove from draft board if present
var board = this.draftBoards.get(sport);
        if (board) board.delete(playerId);

        if (typeof EventBus !== 'undefined') {
            EventBus.emit('sports:playerDrafted', { nationId, sport, playerId, player, teamId: team.id });
        }

        return player;
    }

    // ═════════════════════════════════════════════════════════════════════
    // UPDATE DRAFT RATE AFTER GAME
    // ═════════════════════════════════════════════════════════════════════

    updateDraftRateAfterGame(player, teamWon, teamStats) {
var values = Object.values(player.attributes);
var avgAttr = values.reduce((a, b) => a + b, 0) / values.length;
var skillRate = avgAttr / 100;
var potentialFactor = player.potential / 100;
var totalGames = teamStats.wins + teamStats.losses + teamStats.draws;
var winRate = totalGames > 0 ? teamStats.wins / totalGames : 0.5;
var recordFactor = 0.5 + winRate;
var demoFactor = {
            teen: 0.9,
            youngAdult: 1.0,
            adult: 1.1,
            middleAged: 1.2,
            older: 1.3,
        }[player.demographic] || 1.0;

        player.draftRate = skillRate * potentialFactor * recordFactor * demoFactor;
        player.draftRateMultiplier = 1.0;

        return player.draftRate;
    }

    // ═════════════════════════════════════════════════════════════════════
    // RETURN PLAYER TO DRAFT BOARD (when released/retired)
    // ═════════════════════════════════════════════════════════════════════

    returnPlayerToBoard(player) {
        if (player.isRetired) return;
        // Remove from current team if on one
var team = this.tps.getPlayerTeam(player.id);
        if (team) {
            team.players.delete(player.id);
            for (const [pos, pid] of team.roster) {
                if (pid === player.id) team.roster.delete(pos);
            }
            for (const [pos, ids] of team.subs) {
var idx = ids.indexOf(player.id);
                if (idx !== -1) ids.splice(idx, 1);
            }
        }
var board = this.draftBoards.get(player.sport);
        if (board) {
            player.isDrafted = false;
            player.draftRateMultiplier = 0.9;
            board.set(player.id, player);
        }
    }

    removePlayerFromBoard(playerId) {
        for (const board of this.draftBoards.values()) {
            board.delete(playerId);
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = DraftSystem;
} else if (typeof window !== 'undefined') {
    window.DraftSystem = DraftSystem;
}

